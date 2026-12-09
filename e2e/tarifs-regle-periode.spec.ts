import { expect, test, type Locator, type Page } from "@playwright/test";
import { Pool } from "pg";

// Tarifs T4 : règle tarifaire de période. Depuis la barre de sélection de l'onglet Tarifs, on
// ouvre le panneau « Règle tarifaire », on choisit un prix fixe, un séjour minimum et une couleur ;
// la règle s'enregistre (migration 033), le prix et la pastille colorée s'affichent dans la grille.
// Depuis Outils › Événements spéciaux, le bouton « Règle tarifaire » ouvre le même panneau
// prérempli avec les dates de l'événement. Dates en juin et mai 2027 (aucune règle de démo active).
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
const A = "e2e-t4-croisette";
const B = "e2e-t4-forville";
const NOM = "E2E T4 Prix fixe";
const NOM_EVENEMENT = "E2E T4 Festival";
const FESTIVAL = "spe-festival-cannes-2027";
const COULEUR = "#a6c8f2";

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

async function nettoyer(pool: Pool) {
  await pool.query(`delete from public.regles where nom like 'E2E T4%'`);
  await pool.query(`delete from public.biens where id = any($1::text[])`, [[A, B]]);
}

test.beforeAll(async () => {
  await avecBase(async (pool) => {
    const org = await pool.query<{ org_id: string }>(
      `select org_id::text from public.biens where id = 'lavandrix'`,
    );
    const orgId = org.rows[0]?.org_id ?? "";
    await nettoyer(pool);
    await pool.query(
      `insert into public.biens (org_id, id, nom, base_nuit, adresse, initiales)
       values ($1::uuid, $2, 'E2E T4 Croisette', 200, '1 boulevard de la Croisette, 06400 Cannes', 'EC'),
              ($1::uuid, $3, 'E2E T4 Forville', 100, 'Rue Forville, 06400 Cannes', 'EF')`,
      [orgId, A, B],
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

test("depuis la barre de sélection : prix fixe, séjour minimum et couleur, enregistrés et affichés", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.clock.setFixedTime(new Date(2027, 5, 10, 10, 0, 0));
  await page.goto("/tarifs");
  await expect(page.getByTestId("parametrage-annonce")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "5 jours", exact: true }).click();
  await expect(page.locator(`[data-ligne-tarifs="${B}"]`)).toBeVisible({ timeout: 20_000 });

  const nuitsB = await nuits(page, B);
  const [n0, n1, n2] = [nuitsB[0], nuitsB[1], nuitsB[2]];
  if (!n0 || !n1 || !n2) throw new Error("cinq nuits attendues");
  await expect(prix(n0.cellule)).toHaveText("100€");

  await n0.cellule.click();
  await n1.cellule.click({ modifiers: ["Shift"] });
  const barre = page.getByTestId("barre-selection-tarifs");
  await expect(barre).toBeVisible();
  // « Bloquer » existe pour un seul logement sélectionné.
  await expect(barre.getByRole("button", { name: "Bloquer" })).toBeVisible();
  await barre.getByRole("button", { name: "Règle tarifaire" }).click();

  const panneau = page.getByTestId("panneau-regle-tarifaire");
  await expect(panneau).toBeVisible();
  // Préremplissage : première nuit, départ non inclus (lendemain de la dernière nuit), logement.
  await expect(panneau.locator('input[type="date"]').first()).toHaveValue(n0.jour);
  await expect(panneau.getByRole("button", { name: "Appliquer · 2 nuitées" })).toBeVisible();
  await expect(panneau.getByText("E2E T4 Forville")).toBeVisible();

  await panneau.getByRole("radio", { name: "Prix fixe" }).click();
  await panneau.getByLabel("Tarif par nuit (€)").fill("400");
  await panneau.getByLabel("Séjour minimum").selectOption("3");
  await panneau.getByRole("radio", { name: `Couleur ${COULEUR}` }).click();
  await panneau.getByPlaceholder("Ex : Salon Paris Photo").fill(NOM);
  await panneau.getByRole("button", { name: "Appliquer · 2 nuitées" }).click();
  await expect(panneau).toHaveCount(0);

  // Grille : prix fixe sur les deux nuits, ancien prix barré, pastille colorée ; les autres nuits intactes.
  await expect(prix(n0.cellule)).toHaveText("400€");
  await expect(prix(n1.cellule)).toHaveText("400€");
  await expect(prix(n2.cellule)).toHaveText("100€");
  await expect(n0.cellule.getByTestId("pastille-regle")).toContainText("prix fixe");
  await expect(n0.cellule.getByTestId("pastille-regle")).toHaveAttribute(
    "style",
    /166, ?200, ?242|a6c8f2/i,
  );

  // Base : le prix fixe, le séjour minimum et la couleur sont bien enregistrés (corrige variation 0).
  await expect
    .poll(async () => {
      const r = await avecBase((pool) =>
        pool.query<{
          biens: string;
          modif: string;
          prix_fixe: number;
          sejour_minimum: number;
          couleur: string;
          debut: string;
          fin: string;
        }>(
          `select biens, modif, prix_fixe, sejour_minimum, couleur,
                  to_char(debut,'YYYY-MM-DD') as debut, to_char(fin,'YYYY-MM-DD') as fin
             from public.regles where nom = $1`,
          [NOM],
        ),
      );
      return r?.rows ?? [];
    })
    .toEqual([
      {
        biens: B,
        modif: "fixe",
        prix_fixe: 400,
        sejour_minimum: 3,
        couleur: COULEUR,
        debut: n0.jour,
        fin: new Date(Date.parse(`${n1.jour}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10),
      },
    ]);

  // Rechargement : la règle est conservée et le logement A n'est pas touché.
  await page.reload();
  await page.getByRole("button", { name: "5 jours", exact: true }).click();
  await expect(prix((await nuits(page, B))[0]?.cellule as Locator)).toHaveText("400€");
  await expect(prix((await nuits(page, A))[0]?.cellule as Locator)).toHaveText("200€");
});

test("Outils › Événements spéciaux : « Règle tarifaire » ouvre le panneau prérempli avec les dates", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.clock.setFixedTime(new Date(2027, 4, 1, 10, 0, 0));
  await page.goto("/outils/evenements");
  const ligne = page.getByTestId(`evenement-${FESTIVAL}`);
  await expect(ligne).toBeVisible({ timeout: 30_000 });
  const bouton = ligne.getByRole("button", { name: "Règle tarifaire" });
  await expect(bouton).toBeEnabled();
  await bouton.click();

  const panneau = page.getByTestId("panneau-regle-tarifaire");
  await expect(panneau).toBeVisible();
  // Festival de Cannes : 11 → 22 mai 2027 inclus, donc départ le 23 (12 nuitées).
  const dates = panneau.locator('input[type="date"]');
  await expect(dates.nth(0)).toHaveValue("2027-05-11");
  await expect(dates.nth(1)).toHaveValue("2027-05-23");
  await expect(panneau.getByRole("button", { name: "Appliquer · 12 nuitées" })).toBeVisible();
  await expect(panneau.getByPlaceholder("Ex : Salon Paris Photo")).toHaveValue(
    /Festival de Cannes/,
  );

  await panneau.getByRole("radio", { name: "Ajustement" }).click();
  await panneau.getByPlaceholder("Ex : Salon Paris Photo").fill(NOM_EVENEMENT);
  await panneau.getByRole("button", { name: "Appliquer · 12 nuitées" }).click();
  await expect(panneau).toHaveCount(0);

  await expect
    .poll(async () => {
      const r = await avecBase((pool) =>
        pool.query<{ n: string }>(
          `select count(*)::text as n from public.regles
            where nom = $1 and debut = '2027-05-11' and fin = '2027-05-23' and variation = 20`,
          [NOM_EVENEMENT],
        ),
      );
      return Number(r?.rows[0]?.n ?? 0);
    })
    .toBeGreaterThanOrEqual(1);
});
