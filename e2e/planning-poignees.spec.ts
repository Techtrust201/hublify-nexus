import { expect, test, type Locator, type Page } from "@playwright/test";
import { Pool } from "pg";

// Planning P3 : poignées pour allonger ou raccourcir une période (bail, blocage) en vue Mois.
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
const BIEN = "suzette";
/** Repère des lignes créées par ce test (et de celles que le serveur recopie à partir d'elles). */
const NOTE_TEST = "e2e-p3-poignees";
const MOTIF_BLOCAGE = "Peinture e2e";
const MOTIF_BAIL = "Ouverture BAIL";
const VOYAGEUR = "E2E Poignées";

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

async function purger() {
  await avecBase(async (pool) => {
    await pool.query(
      `delete from public.dates_bloquees where bien_id = $1 and (note = $2 or id like 'e2e-p3-%')`,
      [BIEN, NOTE_TEST],
    );
    await pool.query(`delete from public.reservations_cal where id like 'e2e-p3-%'`);
  });
}

async function nuitsEnBase(motif: string): Promise<string[]> {
  const lignes = await avecBase(async (pool) => {
    const r = await pool.query<{ jour: string }>(
      `select to_char(jour, 'YYYY-MM-DD') as jour from public.dates_bloquees
        where bien_id = $1 and motif = $2 order by jour`,
      [BIEN, motif],
    );
    return r.rows.map((x) => x.jour);
  });
  return lignes ?? [];
}

/** Installe : un bail (cases 11→14), une réservation (arrivée case 18, départ case 20), un blocage (24→26). */
async function installer(jours: string[]) {
  await avecBase(async (pool) => {
    const { rows } = await pool.query<{ org_id: string }>(
      `select org_id from public.biens where id = $1`,
      [BIEN],
    );
    const orgId = rows[0]?.org_id;
    if (!orgId) throw new Error("logement de test introuvable");
    const nuit = (motif: string, prefixe: string, de: number, a: number) =>
      Promise.all(
        jours.slice(de, a + 1).map((jour) =>
          pool.query(
            `insert into public.dates_bloquees (org_id, id, bien_id, jour, motif, note)
             values ($1, $2, $3, $4::date, $5, $6) on conflict do nothing`,
            [orgId, `e2e-p3-${prefixe}-${jour}`, BIEN, jour, motif, NOTE_TEST],
          ),
        ),
      );
    await nuit(MOTIF_BAIL, "ouv", 11, 14);
    await nuit(MOTIF_BLOCAGE, "blk", 24, 26);
    await pool.query(
      `insert into public.reservations_cal (org_id, id, bien_id, voyageur, arrivee, depart)
       values ($1, 'e2e-p3-res', $2, $3, $4::date, $5::date) on conflict do nothing`,
      [orgId, BIEN, VOYAGEUR, jours[18], jours[20]],
    );
  });
}

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function joursDeLaLigne(ligne: Locator) {
  return ligne.evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>("[data-jour]")].map((c) => c.dataset["jour"] ?? ""),
  );
}

async function ouvrirPlanning(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  const ligne = page.locator(`[data-ligne-planning="${BIEN}"]`);
  await expect(ligne).toBeVisible({ timeout: 20_000 });
  await ligne.scrollIntoViewIfNeeded();
  return ligne;
}

async function centreCase(ligne: Locator, index: number) {
  const centre = await ligne.evaluate((el, i) => {
    const c = el.querySelectorAll<HTMLElement>("[data-jour]")[i];
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return { x: r.left + r.width / 2 };
  }, index);
  expect(centre, `case ${index}`).not.toBeNull();
  return centre as { x: number };
}

function poignee(ligne: Locator, genre: "ouverture" | "blocage", bord: "debut" | "fin") {
  return ligne.locator(
    `[data-testid="poignee-periode"][data-genre="${genre}"][data-bord="${bord}"]`,
  );
}

/** Attrape la poignée, la mène au-dessus de la case `cible` (sans relâcher) et renvoie la poignée. */
async function glisserVers(
  page: Page,
  ligne: Locator,
  p: Locator,
  cible: number,
  relacher: boolean,
) {
  await expect(p).toBeVisible();
  const boite = await p.boundingBox();
  if (!boite) throw new Error("poignée sans boîte");
  const y = boite.y + boite.height / 2;
  await page.mouse.move(boite.x + boite.width / 2, y);
  await page.mouse.down();
  const { x } = await centreCase(ligne, cible);
  await page.mouse.move(x, y, { steps: 10 });
  if (relacher) await page.mouse.up();
}

let jours: string[] = [];

test.beforeEach(async ({ page }) => {
  await purger();
  await page.setViewportSize({ width: 1440, height: 900 });
});

test.afterEach(async () => {
  await purger();
});

async function preparer(page: Page) {
  const ligne = await ouvrirPlanning(page);
  jours = await joursDeLaLigne(ligne);
  expect(jours.length, "mois complet affiché").toBeGreaterThanOrEqual(28);
  await installer(jours);
  await page.reload();
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  const apres = page.locator(`[data-ligne-planning="${BIEN}"]`);
  await expect(apres.locator('[data-testid="barre-periode"]')).toBeVisible({ timeout: 20_000 });
  await apres.scrollIntoViewIfNeeded();
  return apres;
}

test("bail : poignées visibles, raccourcir, allonger, Annuler, et persistance après rechargement", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  const ligne = await preparer(page);

  const barre = ligne.locator('[data-testid="barre-periode"]');
  await expect(barre).toHaveAttribute("data-debut", jours[11]!);
  await expect(barre).toHaveAttribute("data-fin", jours[14]!);
  await expect(barre).toContainText("Période bail");
  await expect(poignee(ligne, "ouverture", "debut")).toBeVisible();
  await expect(poignee(ligne, "ouverture", "fin")).toBeVisible();

  // Aperçu pendant le glisser : pastille de date, rien d'enregistré avant le relâcher.
  await glisserVers(page, ligne, poignee(ligne, "ouverture", "fin"), 16, false);
  const pastille = ligne.getByTestId("apercu-poignee");
  await expect(pastille).toBeVisible();
  await expect(pastille).toHaveAttribute("data-bloque", "non");
  await expect(barre).toHaveAttribute("data-fin", jours[16]!);
  expect(await nuitsEnBase(MOTIF_BAIL)).toHaveLength(4);
  await page.mouse.up();

  // Allonger : la fin passe à la case 16 (deux nuits de plus), enregistré.
  const confirmation = page.getByTestId("confirmation-sombre");
  await expect(confirmation).toContainText("Période de bail", { timeout: 15_000 });
  await expect(barre).toHaveAttribute("data-fin", jours[16]!);
  expect(await nuitsEnBase(MOTIF_BAIL)).toEqual(jours.slice(11, 17));

  // Annuler remet l'ancienne plage.
  await page.getByTestId("confirmation-sombre-action").click();
  await expect(confirmation).toContainText("Modification annulée", { timeout: 15_000 });
  await expect(barre).toHaveAttribute("data-fin", jours[14]!);
  expect(await nuitsEnBase(MOTIF_BAIL)).toEqual(jours.slice(11, 15));

  // Raccourcir : la fin recule de deux cases.
  await glisserVers(page, ligne, poignee(ligne, "ouverture", "fin"), 12, true);
  await expect(confirmation).toContainText("Période de bail", { timeout: 15_000 });
  await expect.poll(() => nuitsEnBase(MOTIF_BAIL)).toEqual(jours.slice(11, 13));

  // Persistance après rechargement.
  await page.reload();
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  const barreApres = page
    .locator(`[data-ligne-planning="${BIEN}"]`)
    .locator('[data-testid="barre-periode"]');
  await expect(barreApres).toHaveAttribute("data-fin", jours[12]!, { timeout: 20_000 });
  await expect(barreApres).toHaveAttribute("data-debut", jours[11]!);
  expect(erreurs, erreurs.join("\n")).toEqual([]);
});

test("bail : refus quand la fin passe sur une réservation, rien n'est enregistré", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const ligne = await preparer(page);
  const barre = ligne.locator('[data-testid="barre-periode"]');

  // Dernière case libre : la veille de l'arrivée (case 17). Au-delà : la réservation.
  await glisserVers(page, ligne, poignee(ligne, "ouverture", "fin"), 19, false);
  const pastille = ligne.getByTestId("apercu-poignee");
  await expect(pastille).toHaveAttribute("data-bloque", "oui");
  await expect(pastille).toContainText(`Réservé · ${VOYAGEUR}`);
  await expect(barre).toHaveAttribute("data-fin", jours[17]!);
  await page.mouse.up();

  const confirmation = page.getByTestId("confirmation-sombre");
  await expect(confirmation).toContainText(VOYAGEUR);
  await expect(confirmation).toContainText("réserv", { ignoreCase: true });
  await expect(confirmation.getByTestId("confirmation-sombre-action")).toHaveCount(0);
  await expect(barre).toHaveAttribute("data-fin", jours[14]!);
  expect(await nuitsEnBase(MOTIF_BAIL)).toEqual(jours.slice(11, 15));
});

test("blocage : raccourcir, allonger jusqu'au jour du départ d'une réservation, Échap et clavier", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const ligne = await preparer(page);
  const barre = ligne.locator(`[data-testid="barre-blocage"][data-debut="${jours[24]!}"]`);
  await expect(barre).toBeVisible();
  await expect(barre).toContainText(MOTIF_BLOCAGE);
  await expect(poignee(ligne, "blocage", "debut")).toBeVisible();
  await expect(poignee(ligne, "blocage", "fin")).toBeVisible();

  // Échap pendant un glisser : rien n'est enregistré.
  await glisserVers(page, ligne, poignee(ligne, "blocage", "fin"), 28, false);
  await expect(ligne.getByTestId("apercu-blocage")).toHaveAttribute("data-fin", jours[28]!);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(ligne.getByTestId("apercu-blocage")).toHaveCount(0);
  expect(await nuitsEnBase(MOTIF_BLOCAGE)).toEqual(jours.slice(24, 27));

  // Raccourcir par la fin : 24 → 25.
  await glisserVers(page, ligne, poignee(ligne, "blocage", "fin"), 25, true);
  await expect(page.getByTestId("confirmation-sombre")).toContainText(MOTIF_BLOCAGE, {
    timeout: 15_000,
  });
  await expect.poll(() => nuitsEnBase(MOTIF_BLOCAGE)).toEqual(jours.slice(24, 26));

  // Allonger par le début jusqu'au jour du départ de la réservation (libre : le départ n'occupe pas la nuit).
  await glisserVers(page, ligne, poignee(ligne, "blocage", "debut"), 20, true);
  await expect(page.getByTestId("confirmation-sombre")).toContainText(MOTIF_BLOCAGE, {
    timeout: 15_000,
  });
  await expect.poll(() => nuitsEnBase(MOTIF_BLOCAGE)).toEqual(jours.slice(20, 26));
  await expect(
    ligne.locator(`[data-testid="barre-blocage"][data-debut="${jours[20]!}"]`),
  ).toBeVisible();

  // Une case de plus : c'est la dernière nuit de la réservation, refus et rien d'enregistré.
  await glisserVers(page, ligne, poignee(ligne, "blocage", "debut"), 19, false);
  await expect(ligne.getByTestId("apercu-poignee")).toHaveAttribute("data-bloque", "oui");
  await page.mouse.up();
  await expect(page.getByTestId("confirmation-sombre")).toContainText(VOYAGEUR);
  expect(await nuitsEnBase(MOTIF_BLOCAGE)).toEqual(jours.slice(20, 26));

  // Clavier : flèche droite sur la poignée de début = un jour de moins, enregistré aussitôt.
  await poignee(ligne, "blocage", "debut").focus();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(() => nuitsEnBase(MOTIF_BLOCAGE), { timeout: 15_000 })
    .toEqual(jours.slice(21, 26));
});
