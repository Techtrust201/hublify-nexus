import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";

/**
 * 10 h, heure de Paris (été : UTC+2), quel que soit le fuseau de la machine : `new Date(a, m, j, 10)`
 * suit le fuseau local, et la CI tourne en UTC (les seuils de promotion se comptent en heures).
 */
const paris = (annee: number, mois: number, jour: number) =>
  new Date(
    `${annee}-${String(mois).padStart(2, "0")}-${String(jour).padStart(2, "0")}T10:00:00+02:00`,
  );

// Tarifs T5 : « Règle automatique de promotion ». On ajoute deux règles (créneau vacant −12 %,
// nuit isolée −20 %) : les nuits libres entre deux réservations baissent aussitôt, la plus forte
// promotion l'emporte (pas de cumul), la liste est conservée au rechargement et se modifie.
// Juin 2027 : aucune règle du jeu de démonstration n'y est active.
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
const A = "e2e-t5-croisette";
const B = "e2e-t5-forville";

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

type Ligne = Record<string, unknown>;
let orgId = "";
let promotionsAvant: Ligne[] = [];

test.beforeAll(async () => {
  await avecBase(async (pool) => {
    const org = await pool.query<{ org_id: string }>(
      `select org_id::text from public.biens where id = 'lavandrix'`,
    );
    orgId = org.rows[0]?.org_id ?? "";
    await pool.query(`delete from public.biens where id = any($1::text[])`, [[A, B]]);
    // Les règles de promotion du compte sont mises de côté et remises après le test.
    promotionsAvant = (
      await pool.query(`select * from public.promotions_auto where org_id = $1::uuid`, [orgId])
    ).rows;
    await pool.query(`delete from public.promotions_auto where org_id = $1::uuid`, [orgId]);
    await pool.query(
      `insert into public.biens (org_id, id, nom, base_nuit, adresse, initiales)
       values ($1::uuid, $2, 'E2E T5 Croisette', 100, '1 boulevard de la Croisette, 06400 Cannes', 'EC'),
              ($1::uuid, $3, 'E2E T5 Forville', 100, 'Rue Forville, 06400 Cannes', 'EF')`,
      [orgId, A, B],
    );
    // A : une seule nuit libre le 11 juin. B : trois nuits libres du 11 au 13 juin.
    await pool.query(
      `insert into public.reservations_cal (org_id, id, bien_id, voyageur, arrivee, depart) values
         ($1::uuid, 'e2e-t5-a1', $2, 'E2E T5', '2027-06-01', '2027-06-11'),
         ($1::uuid, 'e2e-t5-a2', $2, 'E2E T5', '2027-06-12', '2027-06-20'),
         ($1::uuid, 'e2e-t5-b1', $3, 'E2E T5', '2027-06-01', '2027-06-11'),
         ($1::uuid, 'e2e-t5-b2', $3, 'E2E T5', '2027-06-14', '2027-06-20')`,
      [orgId, A, B],
    );
  });
});

test.afterAll(async () => {
  await avecBase(async (pool) => {
    // Les réservations partent avec les logements (suppression en cascade).
    await pool.query(`delete from public.biens where id = any($1::text[])`, [[A, B]]);
    await pool.query(`delete from public.promotions_auto where org_id = $1::uuid`, [orgId]);
    for (const p of promotionsAvant) {
      await pool.query(
        `insert into public.promotions_auto (org_id, id, type, pourcentage, biens, parametre, actif, updated_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          p["org_id"],
          p["id"],
          p["type"],
          p["pourcentage"],
          p["biens"],
          p["parametre"],
          p["actif"],
          p["updated_at"],
        ],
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

async function ouvrirTarifs(page: Page) {
  await page.clock.setFixedTime(paris(2027, 6, 10));
  await page.goto("/tarifs");
  await expect(page.getByTestId("parametrage-annonce")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(`[data-ligne-tarifs="${A}"]`)).toBeVisible({ timeout: 20_000 });
}

const caseTarif = (page: Page, bienId: string, jour: string) =>
  page.locator(`[data-case-tarif="${bienId}|${jour}"]`);
const prix = (page: Page, bienId: string, jour: string) =>
  caseTarif(page, bienId, jour).getByTestId("prix-nuit");

const promotionsEnBase = () =>
  avecBase((pool) =>
    pool.query<{
      type: string;
      pourcentage: number;
      biens: string[] | null;
      condition: unknown;
    }>(
      `select type, pourcentage, biens, condition from public.promotions_auto
        where org_id = $1::uuid order by type`,
      [orgId],
    ),
  ).then((r) => r?.rows ?? []);

test("créneau vacant et nuit isolée : la plus forte promotion s'applique, enregistrée et modifiable", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirTarifs(page);
  await expect(prix(page, A, "2027-06-11")).toHaveText("100€");
  await expect(prix(page, B, "2027-06-12")).toHaveText("100€");
  await expect(page.getByTestId("promotion-nuit")).toHaveCount(0);

  await page.getByRole("button", { name: /Règle automatique de promotion/ }).click();
  const fenetre = page.getByTestId("regle-promotion");
  await expect(
    fenetre.getByRole("heading", { name: "Règle automatique de promotion" }),
  ).toBeVisible();
  await expect(fenetre.getByText("Tous les logements")).toBeVisible();
  await expect(fenetre.getByTestId("regles-definies")).toHaveText("Aucune");

  // Créneau vacant (1 à 3 nuits) −12 %.
  // Écarts lot 1 : le paramètre est un champ DANS la phrase, comme la maquette.
  const phrase = fenetre.getByTestId("phrase-condition");
  await expect(phrase).toContainText("Dans le cas où");
  await expect(phrase.getByLabel("Nuits vacantes minimum")).toHaveValue("1");
  await expect(phrase).toContainText(
    "nuits sont disponibles entre 2 réservations, la règle applique une promotion automatique.",
  );
  await expect(phrase.getByLabel("Nuits vacantes maximum")).toHaveValue("3");
  await fenetre.getByLabel("Pourcentage de réduction").fill("12");
  await fenetre.getByRole("button", { name: "Ajouter la règle" }).click();
  // Nuit isolée −20 %.
  await fenetre.getByLabel("Condition de déclenchement").selectOption({ label: "Nuit isolée" });
  await fenetre.getByLabel("Pourcentage de réduction").fill("20");
  await fenetre.getByRole("button", { name: "Ajouter la règle" }).click();
  const definies = fenetre.getByTestId("regles-definies").getByRole("listitem");
  await expect(definies).toHaveCount(2);
  await expect(definies.nth(0)).toContainText(
    "Créneau vacant · 1 à 3 nuits vacantes · −12 % · Tous les logements",
  );
  await expect(definies.nth(1)).toContainText(
    "Nuit isolée · 1 nuit vacante entre 2 réservations · −20 %",
  );
  await fenetre.getByRole("button", { name: "Appliquer" }).click();
  await expect(fenetre).toHaveCount(0);

  // A, nuit du 11 : seule entre deux séjours → nuit isolée −20 % l'emporte sur créneau vacant −12 %.
  await expect(prix(page, A, "2027-06-11")).toHaveText("80€");
  // Vue mensuelle : pastille compacte, le pourcentage est affiché et le type est dans l'infobulle.
  const promoA = caseTarif(page, A, "2027-06-11").getByTestId("promotion-nuit");
  await expect(promoA).toContainText("−20 %");
  await expect(promoA).toHaveAttribute("title", "Promotion automatique : Nuit isolée");
  // B, trois nuits libres : créneau vacant −12 %.
  for (const jour of ["2027-06-11", "2027-06-12", "2027-06-13"]) {
    await expect(prix(page, B, jour)).toHaveText("88€");
    const promoB = caseTarif(page, B, jour).getByTestId("promotion-nuit");
    await expect(promoB).toContainText("−12 %");
    await expect(promoB).toHaveAttribute("title", "Promotion automatique : Créneau vacant");
  }
  await expect.poll(promotionsEnBase).toEqual([
    {
      type: "creneau_vacant",
      pourcentage: -12,
      biens: null,
      condition: { genre: "creneau", min: 1, max: 3 },
    },
    {
      type: "nuit_isolee",
      pourcentage: -20,
      biens: null,
      condition: { genre: "creneau", min: 1, max: 1 },
    },
  ]);

  // Rechargement : conservé. Puis on retire la nuit isolée : A retombe sur le créneau vacant.
  await ouvrirTarifs(page);
  await expect(prix(page, A, "2027-06-11")).toHaveText("80€");
  await page.getByRole("button", { name: /Règle automatique de promotion/ }).click();
  await expect(fenetre.getByTestId("regles-definies").getByRole("listitem")).toHaveCount(2);
  await fenetre.getByRole("button", { name: "Supprimer la règle Nuit isolée" }).click();
  await fenetre.getByRole("button", { name: "Appliquer" }).click();
  await expect(prix(page, A, "2027-06-11")).toHaveText("88€");
  await expect.poll(async () => (await promotionsEnBase()).length).toBe(1);
});

test("une promotion réservée à un logement ne touche pas les autres", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirTarifs(page);
  await page.getByRole("button", { name: /Règle automatique de promotion/ }).click();
  const fenetre = page.getByTestId("regle-promotion");
  // On vide la liste éventuelle, puis on vise seulement B.
  for (const b of await fenetre.getByRole("button", { name: /Supprimer la règle/ }).all()) {
    await b.click();
  }
  await fenetre.getByRole("button", { name: "Choisir les appartements concernés" }).click();
  await fenetre
    .getByRole("group", { name: "Appartements" })
    .getByLabel("Tous les logements")
    .uncheck();
  await fenetre.getByRole("group", { name: "Appartements" }).getByLabel("E2E T5 Forville").check();
  await fenetre.getByRole("button", { name: "Choisir les appartements concernés" }).click();
  await fenetre.getByLabel("Pourcentage de réduction").fill("30");
  await fenetre.getByRole("button", { name: "Ajouter la règle" }).click();
  await expect(fenetre.getByTestId("regles-definies")).toContainText("E2E T5 Forville");
  await fenetre.getByRole("button", { name: "Appliquer" }).click();
  await expect(prix(page, B, "2027-06-12")).toHaveText("70€");
  await expect(prix(page, A, "2027-06-11")).toHaveText("100€");
  await expect.poll(promotionsEnBase).toEqual([
    {
      type: "creneau_vacant",
      pourcentage: -30,
      biens: [B],
      condition: { genre: "creneau", min: 1, max: 3 },
    },
  ]);
});

test("écarts lot 1 : majoration, pause d'une règle et indicateur « durée du séjour »", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirTarifs(page);
  await page.getByRole("button", { name: /Règle automatique de promotion/ }).click();
  const fenetre = page.getByTestId("regle-promotion");
  for (const b of await fenetre.getByRole("button", { name: /Supprimer la règle/ }).all()) {
    await b.click();
  }
  // Dernière minute (72 h, préréglage) en majoration +10 % : le 11 juin est à 1 jour du 10 juin.
  await fenetre.getByLabel("Condition de déclenchement").selectOption({ label: "Dernière minute" });
  await fenetre.getByTestId("signe-ajustement").click();
  await fenetre.getByLabel("Pourcentage de majoration").fill("10");
  await fenetre.getByRole("button", { name: "Ajouter la règle" }).click();
  // Durée du séjour : 7 nuits ou plus, −15 %.
  await fenetre.getByLabel("Condition de déclenchement").selectOption({ label: "Durée du séjour" });
  await fenetre.getByTestId("signe-ajustement").click();
  await fenetre.getByLabel("Nuits minimum du séjour").fill("7");
  await fenetre.getByLabel("Pourcentage de réduction").fill("15");
  await fenetre.getByRole("button", { name: "Ajouter la règle" }).click();
  const definies = fenetre.getByTestId("regles-definies").getByRole("listitem");
  await expect(definies.nth(0)).toContainText(
    "Dernière minute · arrivée dans 72 h ou moins · +10 %",
  );
  await expect(definies.nth(1)).toContainText(
    "Durée du séjour · séjour de 7 nuits ou plus · −15 %",
  );
  await fenetre.getByRole("button", { name: "Appliquer" }).click();
  await expect(fenetre).toHaveCount(0);

  await expect(prix(page, B, "2027-06-12")).toHaveText("110€");
  await expect(caseTarif(page, B, "2027-06-12").getByTestId("promotion-nuit")).toContainText(
    "+10 %",
  );
  await expect(
    page.locator(`[data-ligne-tarifs="${B}"]`).getByTestId("promotion-duree"),
  ).toContainText("Séjours de 7 nuits ou plus : −15 %");

  // Pause de la majoration : le prix revient au standard, la règle reste en base (actif = faux).
  await page.getByRole("button", { name: /Règle automatique de promotion/ }).click();
  await fenetre.getByRole("button", { name: "Mettre en pause la règle Dernière minute" }).click();
  await expect(definies.nth(0)).toContainText("En pause");
  await fenetre.getByRole("button", { name: "Appliquer" }).click();
  await expect(prix(page, B, "2027-06-12")).toHaveText("100€");
  await expect
    .poll(async () =>
      avecBase((pool) =>
        pool
          .query<{ pourcentage: number; actif: boolean }>(
            `select pourcentage, actif from public.promotions_auto
              where org_id = $1::uuid and type = 'derniere_minute'`,
            [orgId],
          )
          .then((r) => r.rows),
      ),
    )
    .toEqual([{ pourcentage: 10, actif: false }]);
});
