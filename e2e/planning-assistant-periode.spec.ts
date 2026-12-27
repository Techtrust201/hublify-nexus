import { expect, test, type Locator, type Page } from "@playwright/test";
import { Pool } from "pg";

// Planning P4 : assistant « Définir période de location » en 4 étapes.
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
/** Trois logements de l'organisation de démonstration (ligne de référence : Suzette). */
const BIENS = [
  { id: "colette", nom: "Appartement Colette" },
  { id: "suzette", nom: "Suzette" },
  { id: "lavandrix", nom: "Villa Lavandrix" },
] as const;
const IDS = BIENS.map((b) => b.id);
const VOYAGEUR = "E2E Assistant";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function avecBase<T>(fn: (pool: Pool) => Promise<T>): Promise<T | undefined> {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) return undefined;
  const pool = new Pool({ connectionString });
  try {
    return await fn(pool);
  } finally {
    await pool.end();
  }
}

type LigneBloquee = {
  org_id: string;
  id: string;
  bien_id: string;
  jour: string;
  motif: string;
  note: string | null;
};
let sauvegarde: { nuits: LigneBloquee[]; preparation: { id: string; jp: number | null }[] } = {
  nuits: [],
  preparation: [],
};

/** Mémorise les nuits et le temps de préparation des trois logements, pour tout remettre après. */
async function sauvegarder() {
  await avecBase(async (pool) => {
    const nuits = await pool.query<LigneBloquee>(
      `select org_id::text, id, bien_id, to_char(jour, 'YYYY-MM-DD') as jour, motif, note
         from public.dates_bloquees where bien_id = any($1::text[])`,
      [IDS],
    );
    const prep = await pool.query<{ id: string; jp: number | null }>(
      `select id, jours_preparation as jp from public.biens where id = any($1::text[])`,
      [IDS],
    );
    sauvegarde = { nuits: nuits.rows, preparation: prep.rows };
  });
}

async function restaurer() {
  await avecBase(async (pool) => {
    await pool.query(`delete from public.reservations_cal where id like 'e2e-p4-%'`);
    await pool.query(`delete from public.dates_bloquees where bien_id = any($1::text[])`, [IDS]);
    for (const n of sauvegarde.nuits) {
      await pool.query(
        `insert into public.dates_bloquees (org_id, id, bien_id, jour, motif, note)
         values ($1::uuid, $2, $3, $4::date, $5, $6) on conflict do nothing`,
        [n.org_id, n.id, n.bien_id, n.jour, n.motif, n.note],
      );
    }
    for (const p of sauvegarde.preparation) {
      await pool.query(`update public.biens set jours_preparation = $2 where id = $1`, [
        p.id,
        p.jp,
      ]);
    }
  });
}

async function nuits(bienId: string, motif: string): Promise<string[]> {
  const r = await avecBase((pool) =>
    pool.query<{ jour: string }>(
      `select to_char(jour, 'YYYY-MM-DD') as jour from public.dates_bloquees
        where bien_id = $1 and motif = $2 order by jour`,
      [bienId, motif],
    ),
  );
  return r?.rows.map((x) => x.jour) ?? [];
}

async function joursPreparation(): Promise<Record<string, number | null>> {
  const r = await avecBase((pool) =>
    pool.query<{ id: string; jp: number | null }>(
      `select id, jours_preparation as jp from public.biens where id = any($1::text[])`,
      [IDS],
    ),
  );
  return Object.fromEntries((r?.rows ?? []).map((x) => [x.id, x.jp]));
}

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function ouvrirMois(page: Page) {
  await page.goto("/planning");
  const ligne = page.locator(`[data-ligne-planning="suzette"]`);
  await expect(ligne).toBeVisible({ timeout: 20_000 });
  return ligne;
}

async function joursDeLaLigne(ligne: Locator) {
  return ligne.evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>("[data-jour]")].map((c) => c.dataset["jour"] ?? ""),
  );
}

/** Ouvre l'assistant et choisit exactement les trois logements de test. */
async function etape1(page: Page) {
  await page.getByRole("button", { name: "Définir période location" }).first().click();
  const fenetre = page.getByTestId("assistant-periode");
  await expect(fenetre.getByText("Étape 1 sur 4")).toBeVisible();
  await fenetre.getByRole("button", { name: "Logements concernés" }).click();
  const liste = fenetre.getByRole("listbox", { name: "Choisir les logements" });
  // On part de zéro : « Tous les logements » coche tout, un second clic décoche tout.
  const tous = liste.getByRole("option", { name: "Tous les logements" });
  await tous.click();
  if ((await tous.getAttribute("aria-selected")) === "true") await tous.click();
  await expect(fenetre.getByTestId("assistant-compteur")).toContainText(/^0\//);
  for (const b of BIENS) await liste.getByRole("option", { name: b.nom, exact: true }).click();
  await expect(fenetre.getByTestId("assistant-compteur")).toContainText(/^3\//);
  await fenetre.getByRole("button", { name: "Valider et continuer →" }).click();
  await expect(fenetre.getByText("Étape 2 sur 4")).toBeVisible();
  await expect(fenetre.getByTestId("assistant-etape-1")).toHaveAttribute("data-etat", "validee");
  return fenetre;
}

async function etapes234(
  fenetre: Locator,
  p: { debut: string; fin: string; reste: "autre" | "rien"; preparation: number },
) {
  await fenetre.getByRole("radio", { name: "Période de bail" }).click();
  await fenetre.getByLabel("Du", { exact: true }).fill(p.debut);
  await fenetre.getByLabel("Au", { exact: true }).fill(p.fin);
  // Lot 3 : le modèle « vacances scolaires » est branché (calendrier officiel).
  await expect(
    fenetre.getByRole("button", { name: "Vacances scolaires en saisonnier, bail le reste" }),
  ).toBeEnabled();
  await fenetre.getByRole("button", { name: "Valider et continuer →" }).click();
  await expect(fenetre.getByText("Étape 3 sur 4")).toBeVisible();
  await expect(
    fenetre.getByText("Ouvrir le reste de l'année en location saisonnière"),
  ).toBeVisible();
  await fenetre
    .getByRole("radio", {
      name:
        p.reste === "autre" ? /Ouvrir le reste de l'année/ : /Ne rien changer au reste de l'année/,
    })
    .check();
  await fenetre.getByRole("button", { name: "Valider et continuer →" }).click();
  await expect(fenetre.getByText("Étape 4 sur 4")).toBeVisible();
  const champ = fenetre.getByLabel("Temps de préparation en jours");
  // Lot 3 : 2 jours par défaut, comme la maquette live (« Temps de préparation… : 2 jours »).
  await expect(champ).toHaveValue("2");
  await champ.fill(String(p.preparation));
}

test.beforeEach(async ({ page }) => {
  await sauvegarder();
  await restaurer();
  await page.setViewportSize({ width: 1440, height: 900 });
});

test.afterEach(async () => {
  await restaurer();
});

test("trois logements en une fois : bail, préparation, reste en saisonnier, mémorisé et persistant", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  await connecter(page);
  const ligne = await ouvrirMois(page);
  // Période à partir de la 13e case : Appartement Colette a un séjour jusqu'au 10 décembre.
  const jours = await joursDeLaLigne(ligne);
  expect(jours.length, "mois complet affiché").toBeGreaterThanOrEqual(28);

  const fenetre = await etape1(page);
  await etapes234(fenetre, { debut: jours[12]!, fin: jours[17]!, reste: "autre", preparation: 2 });
  await fenetre.getByRole("button", { name: "Appliquer" }).click();

  const confirmation = page.getByTestId("confirmation-sombre");
  await expect(confirmation).toContainText("Période de bail (6 nuits)", { timeout: 20_000 });
  await expect(confirmation).toContainText("préparation 2 j");
  await expect(confirmation).toContainText("reste de l'année en saisonnier");
  await expect(confirmation).toContainText("3 logements");
  await expect(fenetre).toBeHidden();

  // Base : mêmes nuits pour les trois logements, temps de préparation mémorisé.
  for (const id of IDS) {
    expect(await nuits(id, "Ouverture BAIL"), id).toEqual(jours.slice(12, 18));
    expect(await nuits(id, "Préparation"), id).toEqual(jours.slice(18, 20));
    const saison = await nuits(id, "Ouverture SAISON");
    expect(saison[0], id).toBe(jours[20]);
    expect(saison.length, id).toBeGreaterThan(300);
  }
  expect(await joursPreparation()).toEqual({ colette: 2, suzette: 2, lavandrix: 2 });

  // Planning : barre bail, barre « Préparation », barre saisonnière verte.
  const verifierLigne = async (l: Locator) => {
    const bail = l.locator('[data-testid="barre-periode"][data-type="bail"]');
    await expect(bail).toHaveAttribute("data-debut", jours[12]!, { timeout: 20_000 });
    await expect(bail).toHaveAttribute("data-fin", jours[17]!);
    const prep = l.locator('[data-testid="barre-blocage"][data-motif="Préparation"]');
    await expect(prep).toHaveAttribute("data-debut", jours[18]!);
    await expect(prep).toHaveAttribute("data-fin", jours[19]!);
    // Écarts lot 3 : 2 nuits à 1 440 px, libellé jamais tronqué (« Prépa- » / « ration »
    // si « Préparation » ne tient pas sur une ligne) ; l'infobulle garde le libellé complet.
    await expect(prep).toContainText(/Prépa-?\s*ration/);
    await expect(prep.locator("[data-libelle]")).not.toHaveAttribute("data-libelle", "tronque");
    await expect(prep).toHaveAttribute("title", /Bloqué · Préparation/);
    const saison = l.locator('[data-testid="barre-periode"][data-type="saisonnier"]');
    await expect(saison).toHaveAttribute("data-debut", jours[20]!);
  };
  await verifierLigne(ligne);

  // Persistance après rechargement, et pré-remplissage de la préparation mémorisée (2).
  await page.reload();
  for (const id of IDS) {
    await verifierLigne(page.locator(`[data-ligne-planning="${id}"]`));
  }
  const f2 = await etape1(page);
  await expect(f2.getByText("Périodes des logements sélectionnés")).toBeVisible();
  await expect(f2.getByTestId("assistant-periodes-selection")).toContainText("Suzette · Bail");
  await expect(f2.getByTestId("assistant-periodes-selection")).toContainText("préparation 2 j");
  await expect(f2.getByTestId("assistant-periodes-selection")).toContainText(
    "Villa Lavandrix · Saisonnier",
  );
  await f2.getByRole("button", { name: "Valider et continuer →" }).click();
  await f2.getByRole("button", { name: "Valider et continuer →" }).click();
  await expect(f2.getByLabel("Temps de préparation en jours")).toHaveValue("2");
  await f2.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(f2).toBeHidden();
  expect(erreurs, erreurs.join("\n")).toEqual([]);
});

test("refus si la période chevauche une réservation : message nommant le logement, rien d'écrit", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await connecter(page);
  const ligne = await ouvrirMois(page);
  const jours = await joursDeLaLigne(ligne);
  await avecBase(async (pool) => {
    const { rows } = await pool.query<{ org_id: string }>(
      `select org_id::text from public.biens where id = 'lavandrix'`,
    );
    await pool.query(
      `insert into public.reservations_cal (org_id, id, bien_id, voyageur, arrivee, depart)
       values ($1::uuid, 'e2e-p4-res', 'lavandrix', $2, $3::date, $4::date)`,
      [rows[0]?.org_id, VOYAGEUR, jours[14], jours[16]],
    );
  });

  const fenetre = await etape1(page);
  await etapes234(fenetre, { debut: jours[12]!, fin: jours[17]!, reste: "rien", preparation: 1 });
  await fenetre.getByRole("button", { name: "Appliquer" }).click();
  const alerte = fenetre.getByRole("alert");
  await expect(alerte).toContainText("Villa Lavandrix", { timeout: 20_000 });
  await expect(alerte).toContainText(`réservation de ${VOYAGEUR}`);
  await expect(alerte).toContainText("Rien n'a été modifié");
  await expect(fenetre).toBeVisible();
  for (const id of IDS) {
    expect(await nuits(id, "Ouverture BAIL"), id).toEqual([]);
    expect(await nuits(id, "Préparation"), id).toEqual([]);
  }
  expect(await joursPreparation()).toEqual({ colette: null, suzette: null, lavandrix: null });
});

test("modèle « Vacances scolaires en saisonnier, bail le reste » : 3 étapes, préparation 2 j, Retirer, pastille Période N", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  await connecter(page);
  await ouvrirMois(page);

  const fenetre = await etape1(page);
  await fenetre.getByLabel("Du", { exact: true }).fill("2027-02-01");
  const modele = fenetre.getByRole("button", {
    name: "Vacances scolaires en saisonnier, bail le reste",
  });
  await modele.click();
  // L'étape « Le reste de l'année » disparaît : 3 étapes.
  await expect(fenetre.getByTestId("assistant-modele-vacances")).toContainText(
    "saisonnier pendant les vacances scolaires (A, B, C), bail le reste de l'année",
  );
  await expect(fenetre.getByText("Étape 2 sur 3")).toBeVisible();
  await expect(fenetre.getByTestId("assistant-etape-3")).toHaveCount(0);
  await expect(fenetre.getByTestId("assistant-vacances-fenetre")).toContainText(
    /Du 01 février 2027 au \d{2} \p{L}+ 20\d{2}/u,
  );

  // « Revenir à une période personnalisée » rend les 4 étapes, puis on reprend le modèle.
  await fenetre.getByRole("button", { name: "Revenir à une période personnalisée" }).click();
  await expect(fenetre.getByText("Étape 2 sur 4")).toBeVisible();
  await expect(fenetre.getByTestId("assistant-modele-vacances")).toHaveCount(0);
  await modele.click();
  await expect(fenetre.getByText("Étape 2 sur 3")).toBeVisible();

  await fenetre.getByRole("button", { name: "Valider et continuer →" }).click();
  await expect(fenetre.getByText("Étape 3 sur 3")).toBeVisible();
  await expect(
    fenetre.getByText("Temps de préparation à chaque changement entre bail et saisonnier"),
  ).toBeVisible();
  await expect(fenetre.getByLabel("Temps de préparation en jours")).toHaveValue("2");
  await fenetre.getByRole("button", { name: "Appliquer" }).click();

  const confirmation = page.getByTestId("confirmation-sombre");
  await expect(confirmation).toContainText("Vacances scolaires en saisonnier, bail le reste", {
    timeout: 30_000,
  });
  await expect(confirmation).toContainText("préparation 2 j");
  await expect(confirmation).toContainText("3 logements");
  await expect(fenetre).toBeHidden();

  // Base (zones A, B, C réunies) : hiver 6 février → 7 mars 2027, 2 nuits de préparation avant.
  const tout = async (id: string) =>
    (
      await avecBase((pool) =>
        pool.query<{ jour: string; motif: string }>(
          `select to_char(jour, 'YYYY-MM-DD') as jour, motif from public.dates_bloquees
            where bien_id = $1 and jour between '2027-02-01' and '2027-03-12' order by jour`,
          [id],
        ),
      )
    )?.rows ?? [];
  for (const id of IDS) {
    const m = new Map((await tout(id)).map((x) => [x.jour, x.motif]));
    expect(m.get("2027-02-03"), `${id} 3 fév.`).toBe("Ouverture BAIL");
    expect(m.get("2027-02-06"), `${id} 6 fév.`).toBe("Préparation");
    expect(m.get("2027-02-07"), `${id} 7 fév.`).toBe("Préparation");
    expect(m.get("2027-02-08"), `${id} 8 fév.`).toBe("Ouverture SAISON");
    expect(m.get("2027-03-07"), `${id} 7 mars`).toBe("Ouverture SAISON");
    expect(m.get("2027-03-08"), `${id} 8 mars`).toBe("Préparation");
    expect(m.get("2027-03-10"), `${id} 10 mars`).toBe("Ouverture BAIL");
  }
  expect(await joursPreparation()).toEqual({ colette: 2, suzette: 2, lavandrix: 2 });
  const avant = await avecBase((pool) =>
    pool.query<{ n: string }>(
      `select count(*)::text as n from public.dates_bloquees where bien_id = 'suzette'`,
    ),
  );

  // Pastille « Période N » sous le logement : ouvre la liste, puis l'assistant sur ce logement.
  await page.reload();
  const pastille = page.getByRole("button", { name: /\d+ périodes? définies? pour Suzette/ });
  await expect(pastille).toBeVisible({ timeout: 20_000 });
  await expect(pastille).toContainText(/Période\s*\d+/);
  await pastille.click();
  const listePeriodes = page.getByRole("dialog", { name: /^Périodes de location de .*Suzette/ });
  await expect(listePeriodes).toBeVisible();
  await listePeriodes.getByRole("button", { name: "Ajouter ou redéfinir" }).click();
  const f2 = page.getByTestId("assistant-periode");
  await expect(f2).toBeVisible();
  await expect(f2.getByTestId("assistant-compteur")).toContainText(/^1\//);

  // « Retirer » supprime la période et sa préparation, pas les autres.
  const liste = f2.getByTestId("assistant-periodes-selection");
  const retirer = liste.getByRole("button", { name: /^Retirer la période/ });
  const nbAvant = await retirer.count();
  expect(nbAvant).toBeGreaterThan(3);
  await retirer.first().click();
  await expect(page.getByTestId("confirmation-sombre")).toContainText("Période retirée", {
    timeout: 20_000,
  });
  await expect(retirer).toHaveCount(nbAvant - 1);
  const apres = await avecBase((pool) =>
    pool.query<{ n: string }>(
      `select count(*)::text as n from public.dates_bloquees where bien_id = 'suzette'`,
    ),
  );
  expect(Number(apres?.rows[0]?.n)).toBeLessThan(Number(avant?.rows[0]?.n));
  expect(erreurs, erreurs.join("\n")).toEqual([]);
});

test("modèle vacances, zone Corse : année non publiée = message exact, jamais « API indisponible »", async ({
  page,
}) => {
  test.setTimeout(240_000);
  // Ce test lit le vrai calendrier officiel : il est ignoré si l'API est injoignable depuis ici.
  const joignable = await fetch(
    "https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records?limit=1",
    { signal: AbortSignal.timeout(8000) },
  )
    .then((r) => r.ok)
    .catch(() => false);
  test.skip(!joignable, "API data.education.gouv.fr injoignable depuis cette machine");
  await connecter(page);
  await ouvrirMois(page);
  const fenetre = await etape1(page);
  await fenetre.getByLabel("Du", { exact: true }).fill("2027-02-01");
  await fenetre
    .getByRole("button", { name: "Vacances scolaires en saisonnier, bail le reste" })
    .click();
  await fenetre.getByLabel("Zone de vacances scolaires").selectOption("Corse");
  const phrase = fenetre.getByTestId("assistant-vacances-fenetre");
  await expect(phrase).toContainText(/calendrier officiel/);
  await expect(phrase).not.toContainText("API officielle indisponible");
});
