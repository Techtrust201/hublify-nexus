import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";

// Tarifs T2 : onglet Tarifs → « Paramétrage de l'annonce ». On coche un logement, on règle le
// séjour minimum, le tarif standard et les tarifs spéciaux du week-end : tout s'enregistre seul
// (aucun bouton « Appliquer »), se retrouve après rechargement et se voit sur le prix des jours.
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
const A = "e2e-t2-croisette";
const B = "e2e-t2-forville";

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

test.beforeAll(async () => {
  await avecBase(async (pool) => {
    const org = await pool.query<{ org_id: string }>(
      `select org_id::text from public.biens where id = 'lavandrix'`,
    );
    const orgId = org.rows[0]?.org_id;
    await pool.query(`delete from public.biens where id = any($1::text[])`, [[A, B]]);
    await pool.query(
      `insert into public.biens (org_id, id, nom, base_nuit, adresse, initiales)
       values ($1::uuid, $2, 'E2E T2 Croisette', 100, '1 boulevard de la Croisette, Cannes', 'EC'),
              ($1::uuid, $3, 'E2E T2 Forville', 80, 'Rue Forville, Cannes', 'EF')`,
      [orgId, A, B],
    );
  });
});

test.afterAll(async () => {
  await avecBase((pool) =>
    pool.query(`delete from public.biens where id = any($1::text[])`, [[A, B]]),
  );
});

const ligneBase = (id: string) =>
  avecBase((pool) =>
    pool.query<{ base_nuit: number; sejour_minimum: number | null; majorations_jour: unknown }>(
      `select base_nuit, sejour_minimum, majorations_jour from public.biens where id = $1`,
      [id],
    ),
  ).then((r) => r?.rows[0]);

async function ouvrirTarifs(page: Page) {
  await page.goto("/tarifs");
  await expect(page.getByTestId("parametrage-annonce")).toBeVisible({ timeout: 30_000 });
  await page.getByLabel("Cocher E2E T2 Croisette pour le paramétrage de l'annonce").waitFor();
}

test("régler séjour minimum, tarif standard et week-end : enregistrement automatique", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
  await ouvrirTarifs(page);

  const barre = page.getByTestId("parametrage-annonce");
  // Le premier logement est coché par défaut, comme dans la maquette.
  await expect(page.getByTestId("parametrage-cible")).toContainText("Tout décocher");
  await expect(page.getByTestId("parametrage-sejour")).toBeVisible();
  // Tout décocher : consigne et aucun champ.
  await barre.getByRole("button", { name: "Tout décocher" }).click();
  await expect(barre).toContainText("Cochez un ou plusieurs logements");
  await expect(page.getByTestId("parametrage-sejour")).toHaveCount(0);

  await page.getByLabel("Cocher E2E T2 Croisette pour le paramétrage de l'annonce").check();
  await expect(page.getByTestId("parametrage-cible")).toContainText("E2E T2 Croisette");
  await expect(page.getByTestId("parametrage-tarif")).toHaveValue("100");
  // Maquette Hücasa : un bouton « Appliquer » à côté de « Séjour minimum » et de « Tarif standard ».
  await expect(barre.getByRole("button", { name: "Appliquer" })).toHaveCount(2);

  // Séjour minimum : enregistré seul, avec la confirmation de la maquette.
  await page.getByTestId("parametrage-sejour").fill("4");
  await expect(page.getByText("Séjour minimum enregistré : 4 nuits · 1 logement.")).toBeVisible();
  await expect.poll(async () => (await ligneBase(A))?.sejour_minimum).toBe(4);

  // Tarif standard : 150 €.
  await page.getByTestId("parametrage-tarif").fill("150");
  await expect(page.getByText("Tarif standard enregistré : 150 € · 1 logement.")).toBeVisible();
  await expect.poll(async () => (await ligneBase(A))?.base_nuit).toBe(150);

  // Samedi et dimanche, +20 %.
  await page.getByLabel("Majoration du samedi").click();
  await page.getByLabel("Majoration du dimanche").click();
  await expect(page.getByLabel("Majoration du samedi")).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(async () => (await ligneBase(A))?.majorations_jour)
    .toEqual({ samedi: 20, dimanche: 20 });
  // L'autre logement n'est pas touché.
  expect(await ligneBase(B)).toMatchObject({
    base_nuit: 80,
    sejour_minimum: null,
    majorations_jour: null,
  });

  // Rechargement : tout est conservé et résumé sous le logement.
  await ouvrirTarifs(page);
  const ligne = page.locator(`[data-ligne-tarifs="${A}"]`);
  await expect(ligne.getByTestId("resume-parametrage")).toHaveText("Min. 4 nuits · Sam, Dim +20 %");
  await expect(ligne).toContainText("Base : 150 €/nuit");

  // Prix des jours : une nuit de week-end sans règle est majorée de 20 % (150 → 180).
  // Vue mensuelle de la maquette : pas de sélecteur « Voir les tarifs de : », on lit la ligne du logement.
  await barre.getByRole("button", { name: "Tout décocher" }).click();
  await page.getByLabel("Cocher E2E T2 Croisette pour le paramétrage de l'annonce").check();
  const mois = page.locator(`[data-ligne-tarifs="${A}"]`).getByTestId("majoration-jour");
  await expect(mois.first()).toHaveText("+20 %");
  await expect(
    mois.first().locator("xpath=preceding-sibling::p[contains(., '€')]").first(),
  ).toHaveText("180€");

  // Retirer le dimanche.
  await page.getByLabel("Majoration du dimanche").click();
  await expect.poll(async () => (await ligneBase(A))?.majorations_jour).toEqual({ samedi: 20 });
});

test("plusieurs logements cochés : même réglage pour tous, valeurs différentes en « Mixte »", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  await ouvrirTarifs(page);
  await page
    .getByTestId("parametrage-annonce")
    .getByRole("button", { name: "Tout décocher" })
    .click();
  await page.getByLabel("Cocher E2E T2 Croisette pour le paramétrage de l'annonce").check();
  await page.getByLabel("Cocher E2E T2 Forville pour le paramétrage de l'annonce").check();
  await expect(page.getByTestId("parametrage-cible")).toContainText("2 logements cochés");
  // Tarifs standard différents (150 et 80) : champ vide « Mixte ».
  await expect(page.getByTestId("parametrage-tarif")).toHaveValue("");
  await expect(page.getByTestId("parametrage-tarif")).toHaveAttribute("placeholder", "Mixte");

  await page.getByTestId("parametrage-sejour").fill("2");
  await expect(page.getByText("Séjour minimum enregistré : 2 nuits · 2 logements.")).toBeVisible();
  await expect.poll(async () => (await ligneBase(A))?.sejour_minimum).toBe(2);
  await expect.poll(async () => (await ligneBase(B))?.sejour_minimum).toBe(2);
});
