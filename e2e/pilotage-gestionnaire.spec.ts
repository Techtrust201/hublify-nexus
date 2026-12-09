import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
const TITRE = "Contrôle pilotage e2e";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function nettoyer() {
  const pool = new Pool({ connectionString: process.env["DATABASE_URL"] });
  try {
    await pool.query(`delete from public.missions where titre = $1`, [TITRE]);
    await pool.query(
      `delete from public.notifications where titre in ('Demande de paiement', 'Relance de paiement', 'Paiement prestataire') and detail ilike $1`,
      [`%${TITRE}%`],
    );
    await pool.query(`delete from public.messages_dash where texte ilike $1`, [`%${TITRE}%`]);
  } finally {
    await pool.end();
  }
}

test.afterAll(async () => {
  await nettoyer();
});

test("le pilotage enregistre prestation, blocage, relance et facture prestataire", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const erreurs: string[] = [];
  page.on("pageerror", (erreur) => erreurs.push(String(erreur)));
  page.on("console", (message) => {
    if (message.type() === "error") erreurs.push(message.text());
  });
  await nettoyer();

  await connecter(page);
  await page.goto("/");
  await expect(page).toHaveTitle(/Vue générale/, { timeout: 20_000 });

  await page.getByRole("button", { name: "+ Nouvelle action" }).click();
  // Le Ménage ouvre l'assistant en 6 étapes (lot 5) : la fenêtre « Créer une Mission » reste atteignable par les autres types.
  await page.getByRole("button", { name: "Check-in", exact: true }).click();
  const dialogue = page.getByRole("dialog");
  await expect(dialogue.getByRole("heading", { name: "Créer une Mission" })).toBeVisible();
  await dialogue.getByLabel("Logement").selectOption({ label: "Appartement Colette" });
  await dialogue.getByLabel("Date", { exact: true }).fill("2026-03-05");
  await dialogue.getByLabel("Titre").fill(TITRE);
  await dialogue.getByLabel("Prestation attribuée au").selectOption("proprietaire");
  await dialogue.getByLabel("Modifier le tarif (€)").fill("60");
  await dialogue.getByLabel("Associer la mission à la réservation").check();
  const sejours = dialogue.getByLabel("Réservation", { exact: true }).locator("option");
  const nb = await sejours.count();
  for (let i = 0; i < nb; i += 1) {
    const valeur = await sejours.nth(i).getAttribute("value");
    if (valeur) {
      await dialogue.getByLabel("Réservation", { exact: true }).selectOption(valeur);
      break;
    }
  }
  await dialogue.getByRole("button", { name: "Enregistrer" }).click();
  await expect(dialogue).toBeHidden({ timeout: 15_000 });

  await page.goto("/analyse?onglet=revenus");
  await expect(page.getByRole("heading", { name: "Paiements en attente" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole("heading", { name: "Facturation prestataires" })).toBeVisible();
  const ligne = page.getByRole("row", { name: new RegExp(TITRE) });
  await expect(ligne).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await expect(page.getByRole("row", { name: new RegExp(TITRE) })).toBeVisible({ timeout: 20_000 });
  await page
    .getByRole("row", { name: new RegExp(TITRE) })
    .getByRole("button", { name: "Payer" })
    .click();
  await expect(page.getByText("Facture prestataire soldée.")).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await expect(page.getByRole("row", { name: new RegExp(TITRE) }).getByText("Payé")).toBeVisible({
    timeout: 20_000,
  });

  const relancer = page.getByRole("button", { name: "Relancer" }).first();
  await expect(relancer).toBeVisible();
  await relancer.click();
  await expect(page.getByText("Relance enregistrée.")).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Paiements en attente" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(async () => {
    await page.getByRole("button", { name: "Notifications" }).click();
    await expect(page.getByText("Relance de paiement").first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await page.keyboard.press("Escape");

  // Le calendrier s'ancre sur « aujourd'hui » (jour du mois conservé quand on change de mois) :
  // sans horloge fixe, deux « Précédent » tombent à côté de la mission du 5 mars selon la date
  // d'exécution du test. On fige donc un jour du mois qui encadre toujours la mission.
  await page.clock.install({ time: new Date(2026, 10, 10, 10, 0, 0) });
  await page.goto("/");
  await page.getByLabel("Mois").selectOption("2");
  await page.getByLabel("Année").selectOption("2026");
  await page.getByRole("button", { name: "Précédent" }).click();
  await page.getByRole("button", { name: "Précédent" }).click();
  await page
    .getByRole("button", { name: /Non assigné/ })
    .first()
    .click();
  const demande = page.getByRole("button", { name: /Demander un paiement|Demande envoyée/ });
  await expect(demande).toBeVisible({ timeout: 15_000 });
  await demande.click();
  await expect(page.getByRole("button", { name: /Demande envoyée le/ })).toBeVisible();
  await page.reload();
  await page.getByLabel("Mois").selectOption("2");
  await page.getByLabel("Année").selectOption("2026");
  await page.getByRole("button", { name: "Précédent" }).click();
  await page.getByRole("button", { name: "Précédent" }).click();
  await page
    .getByRole("button", { name: /Non assigné/ })
    .first()
    .click();
  await expect(page.getByRole("button", { name: /Demande envoyée le/ })).toBeVisible({
    timeout: 15_000,
  });

  await page.goto("/");
  // Le « + » d'un jour ouvre « Nouvelle action » pour ce jour et ce logement ;
  // depuis P2b, la carte « Bloquer des dates » ouvre la fenêtre « Bloquer des dates »
  // (motif pré-rempli) ; on valide avec son bouton « Bloquer », puis la confirmation
  // sombre « Dates bloquées : … » s'affiche.
  const ajout = page.getByRole("button", { name: /Nouvelle action — Studio Raclette/ }).first();
  const fenetre = page.getByRole("dialog", { name: "Nouvelle action" });
  await ajout.click();
  await expect(fenetre).toBeVisible();
  const bloquer = fenetre.getByRole("button", { name: /^Bloquer des dates/ });
  if (await bloquer.isVisible()) {
    await bloquer.click();
  } else {
    await fenetre.getByRole("button", { name: /^Débloquer le/ }).click();
    await expect(page.getByText("Date rouverte.")).toBeVisible({ timeout: 15_000 });
    await page
      .getByRole("button", { name: /Nouvelle action — Studio Raclette/ })
      .first()
      .click();
    await fenetre.getByRole("button", { name: /^Bloquer des dates/ }).click();
  }
  const blocage = page.getByTestId("bloquer-dates");
  await expect(blocage).toBeVisible();
  await blocage.getByRole("button", { name: "Bloquer", exact: true }).click();
  const confirmation = page.getByTestId("confirmation-sombre");
  await expect(confirmation).toBeVisible({ timeout: 15_000 });
  await expect(confirmation).toContainText("Dates bloquées :");
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.getByText("Bloqué", { exact: true }).first()).toBeVisible({ timeout: 20_000 });
  await page
    .getByRole("button", { name: /Nouvelle action — Studio Raclette/ })
    .first()
    .click();
  await fenetre.getByRole("button", { name: /^Débloquer le/ }).click();
  await expect(page.getByText("Date rouverte.")).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(900);
  await page.reload();
  await expect(page.getByText("Bloqué", { exact: true })).toHaveCount(0);

  await page.goto("/reservations");
  await expect(page.getByRole("heading", { name: "Réservations" })).toBeVisible();
  await page
    .getByRole("group", { name: "Statuts affichés" })
    .getByRole("button", { name: "Annulé" })
    .click();
  await expect(page.getByText(/Affichage de \d+ réservation/)).toBeVisible();

  await page.goto("/tarifs");
  await expect(page.getByRole("tab", { name: "Tarifs" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "5 jours", exact: true }).click();
  await page.getByRole("button", { name: "Mois", exact: true }).click();
  await expect(page.getByText(/Tarifs affichés/)).toBeVisible();

  expect(
    erreurs.filter((e) => !e.includes("favicon")),
    erreurs.join("\n"),
  ).toEqual([]);
});
