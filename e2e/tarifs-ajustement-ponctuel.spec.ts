import { expect, test, type Locator, type Page } from "@playwright/test";
import { Pool } from "pg";

// Tarifs T3 : « Ajuster les prix ». On sélectionne des nuits dans l'onglet Tarifs, on applique
// −10 % et le prix change aussitôt ; l'ajustement se retrouve après rechargement et se retire.
// On vérifie aussi que l'onglet lit le moteur de tarifs (une règle d'un logement ne déborde pas
// sur les autres) et que le trait rouge des événements spéciaux existe en vues 3 et 5 jours.
// Les dates sont en juin et mai 2027 : aucune règle du jeu de démonstration n'y est active.
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
const A = "e2e-t3-croisette";
const B = "e2e-t3-forville";
const ENSEMBLE = "e2e-t3-ensemble";
const REGLE = "e2e-t3-regle";
const FESTIVAL = "spe-festival-cannes-2027";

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

type Choix = { org_id: string; evenement_id: string; actif: boolean };
let orgId = "";
let choixAvant: Choix[] = [];

test.beforeAll(async () => {
  await avecBase(async (pool) => {
    const org = await pool.query<{ org_id: string }>(
      `select org_id::text from public.biens where id = 'lavandrix'`,
    );
    orgId = org.rows[0]?.org_id ?? "";
    await pool.query(`delete from public.biens where id = any($1::text[])`, [[A, B]]);
    await pool.query(`delete from public.ensembles where id = $1`, [ENSEMBLE]);
    await pool.query(
      `insert into public.biens (org_id, id, nom, base_nuit, adresse, initiales)
       values ($1::uuid, $2, 'E2E T3 Croisette', 200, '1 boulevard de la Croisette, 06400 Cannes', 'EC'),
              ($1::uuid, $3, 'E2E T3 Forville', 100, 'Rue Forville, 06400 Cannes', 'EF')`,
      [orgId, A, B],
    );
    // Une règle de +50 % sur tout juin 2027, réservée au logement A.
    await pool.query(
      `insert into public.ensembles (org_id, id, nom, description, actif)
       values ($1::uuid, $2, 'E2E T3', 'Test e2e T3', true)`,
      [orgId, ENSEMBLE],
    );
    await pool.query(
      `insert into public.regles (org_id, id, ensemble_id, nom, type_regle, debut, fin, nuits, biens, variation)
       values ($1::uuid, $2, $3, 'Haute saison E2E', 'haute', '2027-06-01', '2027-07-01', 30, $4, 50)`,
      [orgId, REGLE, ENSEMBLE, A],
    );
    // Le Festival de Cannes doit être actif pour le trait rouge.
    const choix = await pool.query<Choix>(
      `select org_id::text, evenement_id, actif from public.evenements_speciaux_choix
        where org_id = $1::uuid and evenement_id = $2`,
      [orgId, FESTIVAL],
    );
    choixAvant = choix.rows;
    await pool.query(
      `delete from public.evenements_speciaux_choix where org_id = $1::uuid and evenement_id = $2`,
      [orgId, FESTIVAL],
    );
  });
});

test.afterAll(async () => {
  await avecBase(async (pool) => {
    // Les ajustements partent avec les logements (suppression en cascade).
    await pool.query(`delete from public.biens where id = any($1::text[])`, [[A, B]]);
    await pool.query(`delete from public.ensembles where id = $1`, [ENSEMBLE]);
    for (const c of choixAvant) {
      await pool.query(
        `insert into public.evenements_speciaux_choix (org_id, evenement_id, actif)
         values ($1::uuid, $2, $3) on conflict do nothing`,
        [c.org_id, c.evenement_id, c.actif],
      );
    }
  });
});

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

/** Le planning part du jour courant : on fige la date du navigateur pour des jours déterministes. */
async function figerDate(page: Page, jour: Date) {
  await page.clock.setFixedTime(jour);
}

async function ouvrirTarifs(page: Page) {
  // Le 10 juin 2027 : les cinq nuits affichées (10 → 14 juin) sont dans la règle de A.
  await figerDate(page, new Date(2027, 5, 10, 10, 0, 0));
  await page.goto("/tarifs");
  await expect(page.getByTestId("parametrage-annonce")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "5 jours", exact: true }).click();
  await expect(page.locator(`[data-ligne-tarifs="${A}"]`)).toBeVisible({ timeout: 20_000 });
}

/** Les cinq nuits affichées d'un logement : { jour ISO → cellule }. */
async function nuits(page: Page, bienId: string) {
  const cases = page.locator(`[data-case-tarif^="${bienId}|"]`);
  await expect(cases).toHaveCount(5);
  const jours = await cases.evaluateAll((els) =>
    els.map((e) => (e.getAttribute("data-case-tarif") ?? "").split("|")[1] ?? ""),
  );
  return jours.map((jour) => ({
    jour,
    cellule: page.locator(`[data-case-tarif="${bienId}|${jour}"]`),
  }));
}

const prix = (cellule: Locator) => cellule.getByTestId("prix-nuit");

const ajustementsEnBase = (bienId: string) =>
  avecBase((pool) =>
    pool.query<{ jour: string; pourcentage: string }>(
      `select to_char(jour, 'YYYY-MM-DD') as jour, pourcentage::text from public.ajustements_tarif
        where bien_id = $1 order by jour`,
      [bienId],
    ),
  ).then((r) => r?.rows ?? []);

test("sélectionner deux nuits, −10 % : le prix change aussitôt, persiste, puis se retire", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirTarifs(page);

  const nuitsB = await nuits(page, B);
  const [n0, n1, n2] = [nuitsB[0], nuitsB[1], nuitsB[2]];
  if (!n0 || !n1 || !n2) throw new Error("cinq nuits attendues");
  await expect(prix(n0.cellule)).toHaveText("100€");
  await expect(page.getByTestId("barre-selection-tarifs")).toHaveCount(0);

  // Un clic, puis Maj + clic : deux nuits sélectionnées, barre de sélection en bas.
  await n0.cellule.click();
  await n1.cellule.click({ modifiers: ["Shift"] });
  await expect(n0.cellule).toHaveAttribute("aria-pressed", "true");
  await expect(n1.cellule).toHaveAttribute("aria-pressed", "true");
  await expect(n2.cellule).toHaveAttribute("aria-pressed", "false");
  const barre = page.getByTestId("barre-selection-tarifs");
  await expect(barre).toBeVisible();
  await expect(page.getByTestId("libelle-selection-tarifs")).toContainText("E2E T3 Forville");
  await expect(page.getByTestId("libelle-selection-tarifs")).toContainText("2 nuits");
  // Le clic sur une case n'ouvre plus « Créer une règle de tarification ».
  await expect(page.getByText("Créer une règle de tarification")).toHaveCount(0);

  // −10 % (valeur par défaut) puis Appliquer.
  await barre.getByRole("button", { name: "Appliquer" }).click();
  await expect(page.getByText(/Promotion −10 % appliquée du .* sur 1 logement\./)).toBeVisible();
  await expect(prix(n0.cellule)).toHaveText("90€");
  await expect(prix(n1.cellule)).toHaveText("90€");
  await expect(n0.cellule.getByTestId("ajustement-nuit")).toHaveText("−10 %");
  // Les autres nuits et l'autre logement ne bougent pas.
  await expect(prix(n2.cellule)).toHaveText("100€");
  await expect(barre).toHaveCount(0);
  const enBase = await ajustementsEnBase(B);
  expect(enBase.map((l) => [l.jour, Number(l.pourcentage)])).toEqual([
    [n0.jour, -10],
    [n1.jour, -10],
  ]);
  expect(await ajustementsEnBase(A)).toEqual([]);

  // Rechargement : l'ajustement est conservé.
  await ouvrirTarifs(page);
  const apres = await nuits(page, B);
  await expect(prix(apres[0]?.cellule as Locator)).toHaveText("90€");

  // Retrait : on resélectionne les deux nuits et on retire l'ajustement.
  await apres[0]?.cellule.click();
  await apres[1]?.cellule.click({ modifiers: ["Shift"] });
  await page.getByRole("button", { name: "Retirer l'ajustement" }).click();
  await expect(page.getByText(/Ajustement retiré du .*/)).toBeVisible();
  await expect(prix(apres[0]?.cellule as Locator)).toHaveText("100€");
  await expect.poll(() => ajustementsEnBase(B)).toEqual([]);
});

test("une règle réservée à un logement ne change pas le prix des autres logements", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirTarifs(page);

  // A : 200 € + règle de +50 % = 300 €. B n'est pas visé par la règle : 100 €.
  for (const n of await nuits(page, A)) {
    await expect(prix(n.cellule)).toHaveText("300€");
    await expect(n.cellule).toContainText("+50 %");
  }
  for (const n of await nuits(page, B)) {
    await expect(prix(n.cellule)).toHaveText("100€");
    await expect(n.cellule).not.toContainText("+50 %");
  }
});

test("le trait rouge des événements spéciaux apparaît aussi en vues 3 et 5 jours", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  // Festival de Cannes : 11 → 22 mai 2027. Le 12 mai, les fenêtres de 3 et 5 jours sont dedans.
  await figerDate(page, new Date(2027, 4, 12, 10, 0, 0));
  await page.goto("/");
  const ligne = page.locator(`[data-ligne-planning="${A}"]`);
  await expect(page.getByRole("button", { name: "Événements locaux" })).toHaveAttribute(
    "aria-pressed",
    "true",
    { timeout: 30_000 },
  );

  for (const [vue, nbJours] of [
    ["5 jours", 5],
    ["3 jours", 3],
  ] as const) {
    await page.getByRole("button", { name: vue, exact: true }).first().click();
    await expect(ligne).toBeVisible({ timeout: 20_000 });
    await ligne.scrollIntoViewIfNeeded();
    await expect(ligne.locator("[data-jour]")).toHaveCount(nbJours);
    // Trait rouge sous la ligne du logement (frère de la grille) : une seule fois, sur toute la fenêtre.
    const traits = ligne
      .locator("xpath=..")
      .locator(`[data-testid="trait-evenement"][data-evenement="${FESTIVAL}"]`);
    await expect(traits).toHaveCount(1);
    const largeurs = await traits.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const p = el.parentElement?.getBoundingClientRect();
      return { trait: r.width, parent: p?.width ?? 0 };
    });
    expect(largeurs.trait / largeurs.parent).toBeCloseTo(1, 1);
    // Et la marque rouge dans l'en-tête de chaque jour.
    await expect(page.getByTestId("entete-evenement")).toHaveCount(nbJours);
  }

  // Filtre « Événements locaux » éteint : plus de trait ni de marque.
  await page.getByRole("button", { name: "Événements locaux" }).click();
  await expect(page.getByTestId("trait-evenement")).toHaveCount(0);
  await expect(page.getByTestId("entete-evenement")).toHaveCount(0);
});
