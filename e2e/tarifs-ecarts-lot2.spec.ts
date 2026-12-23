import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";

// Écarts lot 2 (maquette Yannick, T2/T3/T4) :
// - règle de période en euros (+30 € la nuit) depuis le panneau « Règle tarifaire » ;
// - « Gérer les règles tarifaires » ouvre la modale PC Vision de gestion des règles ;
// - « Bloquer » avec plusieurs logements sélectionnés ;
// - vue Mois : un mois × tous les logements, ajustement ponctuel sur plusieurs logements.
// Dates en juin 2027 : aucune règle du jeu de démonstration n'y est active.
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
const A = "e2e-l2-croisette";
const B = "e2e-l2-forville";
const NOM_REGLE = "E2E L2 Plus trente";
const NOTE = "E2E lot 2 blocage multiple";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");
test.describe.configure({ mode: "serial" });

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

async function nettoyer(pool: Pool) {
  await pool.query(`delete from public.regles where nom like 'E2E L2%'`);
  await pool.query(`delete from public.dates_bloquees where note = $1`, [NOTE]);
  await pool.query(`delete from public.ajustements_tarif where bien_id = any($1::text[])`, [
    [A, B],
  ]);
  await pool.query(`delete from public.biens where id = any($1::text[])`, [[A, B]]);
}

test.beforeAll(async () => {
  await avecBase(async (pool) => {
    const org = await pool.query<{ org_id: string }>(
      `select org_id::text from public.biens where id = 'lavandrix'`,
    );
    await nettoyer(pool);
    await pool.query(
      `insert into public.biens (org_id, id, nom, base_nuit, adresse, initiales)
       values ($1::uuid, $2, 'E2E L2 Croisette', 200, '1 boulevard de la Croisette, 06400 Cannes', 'EC'),
              ($1::uuid, $3, 'E2E L2 Forville', 100, 'Rue Forville, 06400 Cannes', 'EF')`,
      [org.rows[0]?.org_id ?? "", A, B],
    );
  });
});

test.afterAll(async () => {
  await avecBase(nettoyer);
});

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function ouvrirTarifs(page: Page, vue: "5 jours" | "Mois") {
  await page.clock.setFixedTime(new Date(2027, 5, 10, 10, 0, 0));
  await page.goto("/tarifs");
  await expect(page.getByTestId("parametrage-annonce")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: vue, exact: true }).click();
  await expect(page.locator(`[data-ligne-tarifs="${B}"]`)).toBeVisible({ timeout: 20_000 });
}

const caseTarif = (page: Page, bienId: string, jour: string) =>
  page.locator(`[data-case-tarif="${bienId}|${jour}"]`);

test("règle de période en euros : +30 € la nuit, enregistrée et affichée", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirTarifs(page, "5 jours");

  const n0 = caseTarif(page, B, "2027-06-10");
  const n1 = caseTarif(page, B, "2027-06-11");
  await expect(n0.getByTestId("prix-nuit")).toHaveText("100€");
  await n0.click();
  await n1.click({ modifiers: ["Shift"] });
  await page
    .getByTestId("barre-selection-tarifs")
    .getByRole("button", { name: "Règle tarifaire" })
    .click();

  const panneau = page.getByTestId("panneau-regle-tarifaire");
  await expect(panneau).toBeVisible();
  await panneau.getByRole("radio", { name: "Ajustement" }).click();
  await panneau.getByRole("button", { name: "Passer en euros" }).click();
  await expect(panneau.getByTestId("unite-ajustement")).toHaveText("€");
  await panneau.getByLabel("Montant d'ajustement (€)").fill("30");
  await panneau.getByPlaceholder("Ex : Salon Paris Photo").fill(NOM_REGLE);
  await panneau.getByRole("button", { name: "Appliquer · 2 nuitées" }).click();
  await expect(panneau).toHaveCount(0);

  await expect(n0.getByTestId("prix-nuit")).toHaveText("130€");
  await expect(n1.getByTestId("prix-nuit")).toHaveText("130€");
  await expect(n0.getByTestId("pastille-regle")).toContainText("+30 €");
  await expect(caseTarif(page, B, "2027-06-12").getByTestId("prix-nuit")).toHaveText("100€");

  await expect
    .poll(async () => {
      const r = await avecBase((pool) =>
        pool.query<{ modif: string; montant: number; variation: number; biens: string }>(
          `select modif, montant, variation, biens from public.regles where nom = $1`,
          [NOM_REGLE],
        ),
      );
      return r?.rows ?? [];
    })
    .toEqual([{ modif: "montant", montant: 30, variation: 0, biens: B }]);
});

test("« Gérer les règles tarifaires » ouvre la modale PC Vision de gestion des règles", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirTarifs(page, "5 jours");
  await caseTarif(page, A, "2027-06-12").click();
  await page
    .getByTestId("barre-selection-tarifs")
    .getByRole("button", { name: "Règle tarifaire" })
    .click();
  await page
    .getByTestId("panneau-regle-tarifaire")
    .getByRole("button", { name: "Gérer les règles tarifaires" })
    .click();
  await expect(page.getByTestId("gerer-regles-modal")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Gérer les règles tarifaires" })).toBeVisible();
  await expect(page.getByText("Créer une règle de tarification")).toHaveCount(0);
});

test("« Bloquer » avec deux logements sélectionnés bloque les deux", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirTarifs(page, "5 jours");

  await caseTarif(page, A, "2027-06-12").click();
  await caseTarif(page, B, "2027-06-13").click({ modifiers: ["Shift"] });
  await expect(page.getByTestId("libelle-selection-tarifs")).toContainText("2 logements");
  await page.getByTestId("barre-selection-tarifs").getByRole("button", { name: "Bloquer" }).click();

  const fenetre = page.getByTestId("bloquer-dates");
  await expect(fenetre).toBeVisible();
  const logements = fenetre.getByRole("button", { name: "Logements" });
  await expect(logements).toContainText("E2E L2 Croisette");
  await expect(logements).toContainText("E2E L2 Forville");
  await expect(logements).toContainText(/^.*2\/\d+/);
  await fenetre.getByPlaceholder("ex. Séjour de la famille du propriétaire").fill(NOTE);
  await fenetre.getByRole("button", { name: "Bloquer", exact: true }).click();
  await expect(fenetre).toHaveCount(0);

  await expect
    .poll(async () => {
      const r = await avecBase((pool) =>
        pool.query<{ bien_id: string }>(
          `select distinct bien_id from public.dates_bloquees where note = $1 order by bien_id`,
          [NOTE],
        ),
      );
      return (r?.rows ?? []).map((l) => l.bien_id);
    })
    .toEqual([A, B]);
});

test("vue Mois : un mois × tous les logements, ajustement sur deux logements", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirTarifs(page, "Mois");

  // Juin 2027 : 30 nuits pour chaque logement, chacun sur sa ligne.
  await expect(page.locator(`[data-case-tarif^="${A}|"]`)).toHaveCount(30);
  await expect(page.locator(`[data-case-tarif^="${B}|"]`)).toHaveCount(30);

  await caseTarif(page, A, "2027-06-20").click();
  await caseTarif(page, B, "2027-06-21").click({ modifiers: ["Shift"] });
  await expect(page.getByTestId("libelle-selection-tarifs")).toContainText("2 logements");
  await page
    .getByTestId("barre-selection-tarifs")
    .getByRole("button", { name: "Appliquer" })
    .click();
  await expect(page.getByText(/appliquée du .* sur 2 logements\./)).toBeVisible();
  await expect(caseTarif(page, A, "2027-06-20").getByTestId("prix-nuit")).toHaveText("180€");
  await expect(caseTarif(page, B, "2027-06-21").getByTestId("prix-nuit")).toHaveText("90€");

  await expect
    .poll(async () => {
      const r = await avecBase((pool) =>
        pool.query<{ n: string }>(
          `select count(*)::text as n from public.ajustements_tarif
            where bien_id = any($1::text[]) and jour between '2027-06-20' and '2027-06-21'`,
          [[A, B]],
        ),
      );
      return Number(r?.rows[0]?.n ?? 0);
    })
    .toBe(4);
});
