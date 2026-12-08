import { expect, test, type Locator, type Page } from "@playwright/test";
import { Pool } from "pg";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
/** Note réservée au test : sert à repérer et supprimer les nuits bloquées créées. */
const NOTE_TEST = "e2e-p2-blocage-motif";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function purgerBlocagesDuTest() {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) return;
  const pool = new Pool({ connectionString });
  try {
    await pool.query(`delete from public.dates_bloquees where note = $1`, [NOTE_TEST]);
  } finally {
    await pool.end();
  }
}

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

/** Point libre d'une case (hors pastille, bouton ou barre de séjour), pour appuyer dessus. */
async function pointLibre(ligne: Locator, index: number) {
  const point = await ligne.evaluate((el, i) => {
    const cases = el.querySelectorAll<HTMLElement>("[data-jour]");
    const c = cases[i];
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const milieu = (r.top + r.bottom) / 2;
    const ys: number[] = [];
    for (let dy = 0; milieu + dy < r.bottom - 2 || milieu - dy > r.top + 2; dy += 4) {
      ys.push(milieu + dy, milieu - dy);
    }
    for (const y of ys) {
      if (y <= r.top + 2 || y >= r.bottom - 2) continue;
      const cible = document.elementFromPoint(x, y);
      if (cible && c.contains(cible) && !cible.closest("button, a")) return { x, y };
    }
    return null;
  }, index);
  expect(point, `point libre dans la case ${index}`).not.toBeNull();
  return point as { x: number; y: number };
}

async function joursDeLaLigne(ligne: Locator) {
  return ligne.evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>("[data-jour]")].map((c) => c.dataset["jour"] ?? ""),
  );
}

async function ouvrirPlanningMois(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  await expect(page.locator("[data-ligne-planning]").first()).toBeVisible({ timeout: 20_000 });
}

/** Glisse du jour `iDebut` au jour `iFin` de la ligne, puis ouvre la fenêtre « Bloquer des dates ». */
async function glisserEtBloquer(page: Page, ligne: Locator, iDebut: number, iFin: number) {
  await ligne.scrollIntoViewIfNeeded();
  const jours = await joursDeLaLigne(ligne);
  const depart = await pointLibre(ligne, iDebut);
  const arrivee = await pointLibre(ligne, iFin);
  await page.mouse.move(depart.x, depart.y);
  await page.mouse.down();
  await page.mouse.move(arrivee.x, arrivee.y, { steps: 12 });
  await page.mouse.up();

  const action = page.getByRole("dialog", { name: "Nouvelle action" });
  await expect(action).toBeVisible();
  await expect(action.getByLabel("Du")).toHaveValue(jours[iDebut]!);
  await expect(action.getByLabel("Au")).toHaveValue(jours[iFin]!);
  await action.getByRole("button", { name: /^Bloquer du / }).click();

  const fenetre = page.getByTestId("bloquer-dates");
  await expect(fenetre).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Bloquer des dates" })).toBeVisible();
  return { fenetre, debut: jours[iDebut]!, fin: jours[iFin]! };
}

test.beforeEach(async () => {
  await purgerBlocagesDuTest();
});

test.afterEach(async () => {
  await purgerBlocagesDuTest();
});

test("bloquer une plage libre avec le motif Travaux affiche la confirmation puis la barre", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  await ouvrirPlanningMois(page);
  const ligne = page.locator("[data-ligne-planning]").first();
  const bienId = await ligne.getAttribute("data-ligne-planning");

  // Plage libre en fin de mois (après les séjours de démonstration du début de mois).
  const { fenetre, debut, fin } = await glisserEtBloquer(page, ligne, 22, 24);
  await fenetre.getByRole("group", { name: "Motifs proposés" }).getByRole("button", {
    name: "Travaux",
    exact: true,
  }).click();
  await fenetre.getByLabel("Note (facultatif)").fill(NOTE_TEST);
  await fenetre.getByRole("button", { name: "Bloquer", exact: true }).click();

  const confirmation = page.getByTestId("confirmation-sombre");
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toContainText("Dates bloquées :");
  await expect(fenetre).toHaveCount(0);

  const cible = page.locator(
    `[data-ligne-planning="${bienId}"] [data-testid="barre-blocage"][data-debut="${debut}"]`,
  );
  await expect(cible).toBeVisible();
  await expect(cible).toHaveAttribute("data-fin", fin);
  await expect(cible).toHaveAttribute("data-motif", "Travaux");
  await expect(cible).toHaveAttribute("title", `Bloqué · Travaux — ${NOTE_TEST}`);
  expect(erreurs, erreurs.join("\n")).toEqual([]);
});

test("bloquer des nuits qui chevauchent une réservation affiche l'erreur en français", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await ouvrirPlanningMois(page);
  // Appartement Colette : réservation de Jean Martin jusqu'au 10/12/2026 (départ).
  const ligne = page.locator('[data-ligne-planning="colette"]');
  await expect(ligne).toBeVisible();
  const jours = await joursDeLaLigne(ligne);
  const iDebut = jours.indexOf("2026-12-07");
  const iFin = jours.indexOf("2026-12-09");
  expect(iDebut, "7 décembre affiché").toBeGreaterThanOrEqual(0);
  expect(iFin, "9 décembre affiché").toBeGreaterThanOrEqual(0);

  const { fenetre } = await glisserEtBloquer(page, ligne, iDebut, iFin);
  await fenetre.getByRole("group", { name: "Motifs proposés" }).getByRole("button", {
    name: "Travaux",
    exact: true,
  }).click();
  await fenetre.getByLabel("Note (facultatif)").fill(NOTE_TEST);
  await fenetre.getByRole("button", { name: "Bloquer", exact: true }).click();

  const erreur = fenetre.getByTestId("bloquer-dates-erreur");
  await expect(erreur).toBeVisible();
  await expect(erreur).toContainText(
    "Impossible de bloquer : ces dates chevauchent une réservation existante",
  );
  await expect(page.getByTestId("confirmation-sombre")).toHaveCount(0);
  await expect(
    ligne.locator('[data-testid="barre-blocage"][data-debut="2026-12-07"]'),
  ).toHaveCount(0);
});
