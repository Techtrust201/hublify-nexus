import { expect, test, type Locator, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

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
    for (let y = r.bottom - 4; y > r.top + 4; y -= 4) {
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

async function ouvrirPlanning14Jours(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/");
  await page.getByRole("button", { name: "14 jours", exact: true }).first().click();
  const ligne = page.locator("[data-ligne-planning]").first();
  await expect(ligne).toBeVisible({ timeout: 20_000 });
  await expect(ligne.locator("[data-jour]")).toHaveCount(14);
  return ligne;
}

test("glisser sur 10 jours ouvre « Nouvelle action » avec les bonnes dates", async ({ page }) => {
  test.setTimeout(120_000);
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  const ligne = await ouvrirPlanning14Jours(page);
  const jours = await joursDeLaLigne(ligne);
  const depart = await pointLibre(ligne, 0);
  const arrivee = await pointLibre(ligne, 9);

  await page.mouse.move(depart.x, depart.y);
  await page.mouse.down();
  // Le pointeur sort verticalement de la ligne : la sélection reste dans la ligne.
  await page.mouse.move(arrivee.x, arrivee.y + 400, { steps: 12 });
  const surbrillance = page.getByTestId("selection-plage");
  await expect(surbrillance).toBeVisible();
  await expect(surbrillance).toHaveAttribute("data-debut", jours[0]!);
  await expect(surbrillance).toHaveAttribute("data-fin", jours[9]!);
  await expect(surbrillance).toContainText("10 jours");
  await page.mouse.up();

  const fenetre = page.getByRole("dialog", { name: "Nouvelle action" });
  await expect(fenetre).toBeVisible();
  await expect(surbrillance).toHaveCount(0);
  await expect(fenetre.getByLabel("Du")).toHaveValue(jours[0]!);
  await expect(fenetre.getByLabel("Au")).toHaveValue(jours[9]!);
  await expect(fenetre.getByTestId("nouvelle-action-periode")).toHaveText(
    "Période de 10 jours sélectionnée",
  );
  for (const libelle of ["Réservation", "Bail", "Ménage", "Note"]) {
    await expect(fenetre.getByRole("button", { name: new RegExp(`^${libelle}`) })).toBeVisible();
  }
  await expect(fenetre.getByRole("button", { name: /^(Bloquer|Débloquer) du / })).toBeVisible();
  expect(erreurs, erreurs.join("\n")).toEqual([]);
});

test("glisser vers la gauche remet les dates dans l'ordre", async ({ page }) => {
  const ligne = await ouvrirPlanning14Jours(page);
  const jours = await joursDeLaLigne(ligne);
  const depart = await pointLibre(ligne, 9);
  const arrivee = await pointLibre(ligne, 2);
  await page.mouse.move(depart.x, depart.y);
  await page.mouse.down();
  await page.mouse.move(arrivee.x, arrivee.y, { steps: 8 });
  await page.mouse.up();
  const fenetre = page.getByRole("dialog", { name: "Nouvelle action" });
  await expect(fenetre.getByLabel("Du")).toHaveValue(jours[2]!);
  await expect(fenetre.getByLabel("Au")).toHaveValue(jours[9]!);
  await expect(fenetre.getByTestId("nouvelle-action-periode")).toHaveText(
    "Période de 8 jours sélectionnée",
  );
});

test("un clic simple ouvre la même fenêtre pour un seul jour", async ({ page }) => {
  const ligne = await ouvrirPlanning14Jours(page);
  const jours = await joursDeLaLigne(ligne);
  const point = await pointLibre(ligne, 3);
  await page.mouse.click(point.x, point.y);
  const fenetre = page.getByRole("dialog", { name: "Nouvelle action" });
  await expect(fenetre).toBeVisible();
  await expect(fenetre.getByLabel("Du")).toHaveValue(jours[3]!);
  await expect(fenetre.getByLabel("Au")).toHaveValue(jours[3]!);
  await expect(fenetre.getByTestId("nouvelle-action-periode")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Que souhaitez-vous faire à cette date ?" }),
  ).toHaveCount(0);
});

test("Échap annule le glissement sans rien ouvrir", async ({ page }) => {
  const ligne = await ouvrirPlanning14Jours(page);
  const depart = await pointLibre(ligne, 1);
  const arrivee = await pointLibre(ligne, 6);
  await page.mouse.move(depart.x, depart.y);
  await page.mouse.down();
  await page.mouse.move(arrivee.x, arrivee.y, { steps: 6 });
  await expect(page.getByTestId("selection-plage")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("selection-plage")).toHaveCount(0);
  await page.mouse.up();
  await expect(page.getByRole("dialog", { name: "Nouvelle action" })).toHaveCount(0);
});
