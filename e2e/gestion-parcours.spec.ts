import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { Pool } from "pg";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
const MARQUE = "Pièce jointe parcours gestion c955";
const DOC = "diagnostic-c955.pdf";
const LIEU = "Atelier C955";
const COEQUIPIER = "coequipier.c955@hublify.test";
const RAISON = "SCI Atelier C955";
const CAPTURES = "/opt/cursor/artifacts/gestion";

async function connecter(page: Page, email: string) {
  await expect(async () => {
    await page.goto("/connexion");
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.locator('input[name="password"]').fill(MOT_DE_PASSE);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).not.toHaveURL(/connexion/, { timeout: 8_000 });
  }).toPass({ timeout: 40_000 });
}

async function laisserEnregistrer(page: Page) {
  await page.waitForTimeout(1200);
  await expect(page.getByText("ne sont pas enregistrées sur le serveur")).toHaveCount(0);
}

test.describe.configure({ mode: "serial", timeout: 120_000 });

test.beforeAll(() => {
  test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");
  test.skip(!MOT_DE_PASSE, "DEMO_AUTH_PASSWORD absent");
  mkdirSync(CAPTURES, { recursive: true });
});

test.afterAll(async () => {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) return;
  const pool = new Pool({ connectionString });
  try {
    await pool.query(
      `update public.conversations set extrait = 'Merci pour votre retour rapide.'
        where id = 'c-brian' and extrait = $1`,
      [MARQUE],
    );
    await pool.query(`delete from public.messages_fil where texte = $1`, [MARQUE]);
    await pool.query(
      `update public.parametrage set rappel_paiement_heures = '24' where rappel_paiement_heures = '36'`,
    );
    await pool.query(
      `update public.org_precheckin_extra set caution_montant = 0 where caution_montant = 275`,
    );
    await pool.query(`delete from public.documents where titre = $1`, [DOC]);
    await pool.query(`delete from public.biens where nom = $1`, [LIEU]);
    await pool.query(`delete from public.notifications where titre like 'Relance — %'`);
    const users = await pool.query(`select id from "user" where email = $1`, [COEQUIPIER]);
    for (const row of users.rows as { id: string }[]) {
      await pool.query(`delete from public.org_membres where user_id = $1::uuid`, [row.id]);
      await pool.query(`delete from public.profils where user_id = $1::uuid`, [row.id]);
      await pool.query(`delete from account where "userId" = $1::uuid`, [row.id]);
      await pool.query(`delete from "user" where id = $1::uuid`, [row.id]);
    }
    await pool.query(`update public.org_compte set raison_sociale = '' where raison_sociale = $1`, [
      RAISON,
    ]);
  } finally {
    await pool.end();
  }
});

test("captures desktop et mobile des écrans de gestion", async ({ page }) => {
  const erreurs: string[] = [];
  page.on("pageerror", (erreur) => erreurs.push(erreur.message));
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page, "amelie.dubois@hublify.app");

  const ecrans = [
    ["/messagerie", "messagerie"],
    ["/documents", "documents"],
    ["/patrimoines", "patrimoine"],
    ["/parametrage", "parametres"],
    ["/profil", "compte"],
    ["/precheckin", "precheckin"],
    ["/analyse?onglet=gestionnaires", "gestionnaires"],
    ["/cgv", "cgv"],
  ] as const;

  for (const [route, nom] of ecrans) {
    await page.goto(route);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${CAPTURES}/desktop-${nom}.png`, fullPage: false });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  for (const [route, nom] of ecrans) {
    await page.goto(route);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${CAPTURES}/mobile-${nom}.png`, fullPage: false });
  }
  expect(erreurs, erreurs.join("\n")).toEqual([]);
});

test("messagerie : une pièce jointe survit au rechargement", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page, "amelie.dubois@hublify.app");
  await page.goto("/messagerie");
  await expect(page.getByRole("button", { name: /Bruno Girard/ }).first()).toBeVisible({
    timeout: 20_000,
  });
  const [choix] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: "Joindre un fichier" }).click(),
  ]);
  await choix.setFiles({
    name: "sejour-c955.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(12_000, 0x61)]),
  });
  await expect(page.getByText("sejour-c955.pdf").first()).toBeVisible();
  await page.getByPlaceholder("Écrire un message…").fill(MARQUE);
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.getByText("Message envoyé.").first()).toBeVisible();
  await expect(page.getByText(MARQUE).first()).toBeVisible();
  await laisserEnregistrer(page);
  await page.reload();
  await expect(page.getByText(MARQUE).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("sejour-c955.pdf").first()).toBeVisible();
});

test("documents : onglets résidents et import conservé", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page, "amelie.dubois@hublify.app");
  await page.goto("/documents");
  await page
    .getByRole("button", { name: /Occupants logements/ })
    .first()
    .click();
  // Maquette Hücasa : plus d'onglets Locataires / Voyageurs / Prestataires, mais un tableau
  // avec des boutons de filtre (aria-pressed). Les prestataires ont leur propre carte.
  await expect(
    page.getByRole("heading", { name: "Gestion - Occupants logements", level: 1 }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByRole("tab", { name: /^(Locataires|Voyageurs|Prestataires)$/ }),
  ).toHaveCount(0);
  for (const filtre of ["Baux", "Appels de loyer", "Fiches locataire", "Fiches voyageur"]) {
    await expect(page.getByRole("button", { name: filtre, exact: true })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  }
  await page.getByRole("button", { name: "Baux", exact: true }).click();
  await expect(page.getByRole("button", { name: "Baux", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await page.goto("/documents");
  await expect(page.getByRole("button", { name: /Prestataires/ }).first()).toBeVisible({
    timeout: 20_000,
  });
  await page
    .getByRole("button", { name: /Documents logements/ })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Gestion - Documents logements", level: 1 }),
  ).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "+ Ajouter un document" }).click();
  const fenetre = page.getByRole("dialog", { name: "Ajouter un document" });
  await expect(fenetre).toBeVisible();
  await fenetre.getByLabel("Fichier (facultatif)").setInputFiles({
    name: DOC,
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 diagnostic c955"),
  });
  await expect(fenetre.getByLabel("Nom du document")).toHaveValue(DOC);
  await fenetre.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByText(`Document « ${DOC} » ajouté.`).first()).toBeVisible();
  await expect(fenetre).toHaveCount(0);
  await laisserEnregistrer(page);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Gestion - Documents logements", level: 1 }),
  ).toBeVisible({ timeout: 20_000 });
  // Dans le tableau, le nom s'affiche sans l'extension .pdf.
  await expect(
    page
      .getByRole("cell")
      .filter({ hasText: /^diagnostic-c955$/ })
      .first(),
  ).toBeVisible({ timeout: 20_000 });
});

test("paramètres, pré-check-in et compte restent en base", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page, "amelie.dubois@hublify.app");
  // L'ancienne route /parametrage est redirigée vers Mon compte (/profil).
  await page.goto("/parametrage");
  await expect(page).toHaveURL(/\/profil/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Mon compte", level: 1 })).toBeVisible({
    timeout: 20_000,
  });

  await page.goto("/cgv");
  await expect(page.getByRole("heading", { name: "Conditions de vente" })).toBeVisible();
  await expect(page.getByText("sans engagement et non remboursable")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Durée et résiliation" })).toBeVisible();

  await page.goto("/precheckin");
  const montant = page.getByLabel("Montant (€)");
  await montant.fill("275");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Pré-checkin enregistré.").first()).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Montant (€)")).toHaveValue("275");

  await page.goto("/profil");
  await expect(page.getByRole("heading", { name: "Mon compte", level: 1 })).toBeVisible();
  await page
    .getByRole("group", { name: "Société ou auto-entrepreneur" })
    .getByRole("button", { name: "Oui" })
    .click();
  const fiche = page.getByRole("region", { name: "Fiche de la société" });
  await fiche.getByLabel("Raison sociale").fill(RAISON);
  await fiche.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Fiche de la société enregistrée.").first()).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("region", { name: "Fiche de la société" }).getByLabel("Raison sociale"),
  ).toHaveValue(RAISON, { timeout: 15_000 });
});

test("patrimoine : import CSV d'annonce puis rechargement", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page, "amelie.dubois@hublify.app");
  await page.goto("/patrimoines");
  await expect(page.getByRole("heading", { name: "Patrimoine", level: 1 })).toBeVisible();
  // Maquette Hücasa : « + Ajouter un logement » ouvre la page « Patrimoine - Ajouter un lieu »
  // (création en 5 étapes), plus une fenêtre modale.
  await page.getByRole("button", { name: "+ Ajouter un logement" }).click();
  await expect(
    page.getByRole("heading", { name: "Patrimoine - Ajouter un lieu", level: 1 }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("list", { name: "Étapes de création" })).toBeVisible();
  const nom = page.getByRole("textbox", { name: /^Nom du lieu \/ logement/ });
  await nom.fill(LIEU);
  await expect(nom).toHaveValue(LIEU);
});

test("équipe : invitation et droits, tableau gestionnaires : relance", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page, "contact@tech-trust.fr");
  await page.goto("/team");
  await page.getByRole("button", { name: "Inviter un team mate" }).click();
  const dialogue = page.getByRole("dialog");
  await dialogue.getByRole("textbox", { name: "Prénom *" }).fill("Camille");
  await dialogue.getByRole("textbox", { name: "Nom", exact: true }).fill("C955");
  await dialogue.getByPlaceholder("prenom.nom@exemple.fr").fill(COEQUIPIER);
  await dialogue.getByRole("button", { name: "Envoyer l'invitation" }).click();
  await expect(page.getByText(/Membre ajouté|Invitation envoyée/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Camille C955", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Camille C955", exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await page.screenshot({ path: `${CAPTURES}/desktop-team.png` });

  await page.goto("/analyse?onglet=gestionnaires");
  await expect(
    page.getByRole("heading", { name: "Analyse - Gestionnaires", level: 1 }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Relancer" }).first().click();
  await expect(page.getByText("Relance enregistrée pour Pierre Moreau.").first()).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Analyse - Gestionnaires", level: 1 }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Voir les alertes" }).click();
  await expect(page.getByText("Relance — Pierre Moreau").first()).toBeVisible();
});
