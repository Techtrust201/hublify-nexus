import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";

// Écarts lot 1 : le formulaire de réservation chiffre le séjour par le moteur (promotion
// « Durée du séjour » comprise) et impose le séjour minimum du logement à une location
// saisonnière directe (message clair, rien n'est enregistré). Mai 2031 : aucune règle de démo.
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
const BIEN = "e2e-lot1-sejour";
const PROMO = "e2e-lot1-duree";
const OCCUPANT = "E2E Lot1 Séjour";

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

let orgId = "";

async function nettoyer(pool: Pool) {
  await pool.query(`delete from public.reservations_cal where bien_id = $1`, [BIEN]);
  await pool.query(`delete from public.reservations_dossier where bien_id = $1`, [BIEN]);
  await pool.query(`delete from public.promotions_auto where id = $1`, [PROMO]);
  await pool.query(`delete from public.biens where id = $1`, [BIEN]);
}

test.beforeAll(async () => {
  await avecBase(async (pool) => {
    const org = await pool.query<{ org_id: string }>(
      `select org_id::text from public.biens where id = 'lavandrix'`,
    );
    orgId = org.rows[0]?.org_id ?? "";
    await nettoyer(pool);
    await pool.query(
      `insert into public.biens (org_id, id, nom, base_nuit, adresse, initiales, sejour_minimum)
       values ($1::uuid, $2, 'E2E Lot1 Suquet', 100, '1 rue du Suquet, 06400 Cannes', 'ES', 3)`,
      [orgId, BIEN],
    );
    await pool.query(
      `insert into public.promotions_auto (org_id, id, type, pourcentage, biens, parametre)
       values ($1::uuid, $2, 'duree_sejour', -10, array[$3], 7)`,
      [orgId, PROMO, BIEN],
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

const reservationsEnBase = () =>
  avecBase((pool) =>
    pool
      .query(
        `select arrivee::text, depart::text from public.reservations_dossier where bien_id = $1`,
        [BIEN],
      )
      .then((r) => r.rows),
  );

test("séjour minimum imposé et promotion « durée du séjour » appliquée au prix", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto(`/reservations/nouveau?bien=${BIEN}&arrivee=2031-05-01`);
  const devis = page.getByTestId("devis-reservation");
  // Une nuit : sous le minimum de 3 nuits.
  await expect(page.getByTestId("alerte-sejour-minimum")).toContainText(
    "Ce logement demande un séjour minimum de 3 nuits pour une arrivée le 01/05/2031 : ce séjour en compte 1.",
    { timeout: 30_000 },
  );
  // Sept nuits : −10 % sur tout le séjour, prix par nuit prérempli.
  await page.locator('input[type="date"]').nth(1).fill("2031-05-08");
  await expect(devis).toContainText("630 € pour 7 nuits");
  await expect(page.getByTestId("devis-promotions")).toContainText("Durée du séjour −10 %");
  await expect(page.getByLabel("Prix / nuit")).toHaveValue("90");
  await expect(page.getByTestId("alerte-sejour-minimum")).toHaveCount(0);

  // Deux nuits : la création est refusée, rien n'est enregistré.
  await page.getByPlaceholder("Nom de l'occupant 1").fill(OCCUPANT);
  await page.getByPlaceholder("prenom.nom@email.fr").fill("lot1.sejour@exemple.test");
  await page.getByPlaceholder("+33 6 12 34 56 78").fill("0600000000");
  await page.locator('input[type="date"]').nth(1).fill("2031-05-03");
  await expect(devis).toContainText("200 € pour 2 nuits");
  await page.getByRole("button", { name: "Créer une réservation" }).click();
  await expect(
    page.getByText("Ce logement demande un séjour minimum de 3 nuits").first(),
  ).toBeVisible();
  await expect(page).toHaveURL(/reservations\/nouveau/);
  expect(await reservationsEnBase()).toEqual([]);

  // Trois nuits : acceptée.
  await page.locator('input[type="date"]').nth(1).fill("2031-05-04");
  await expect(page.getByTestId("alerte-sejour-minimum")).toHaveCount(0);
  await page.getByRole("button", { name: "Créer une réservation" }).click();
  await expect(page.getByText("Réservation créée.")).toBeVisible();
  await expect
    .poll(reservationsEnBase, { timeout: 30_000 })
    .toEqual([{ arrivee: "2031-05-01", depart: "2031-05-04" }]);
});
