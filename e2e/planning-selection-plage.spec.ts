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
    // On part du milieu de la case : le bas est occupé par le bouton « + » (24 px),
    // qui dans la frise du mois (colonnes d’environ 30 px) couvre presque toute la largeur.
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

/** Vue mois de la maquette PC : frise du 1er au dernier jour du mois. */
async function ouvrirPlanningMois(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  const ligne = page.locator("[data-ligne-planning]").first();
  await expect(ligne).toBeVisible({ timeout: 20_000 });
  // La carte « Bienvenue sur Hublify » pousse la grille sous une fenêtre de 900 px.
  // Selon que son étape « période de location » est faite ou non (4 px d'écart), le clic
  // sur « Mois » centre le bouton (grille visible) ou défile à peine (grille hors écran).
  // On amène donc la ligne dans la fenêtre avant de chercher un point libre.
  await ligne.scrollIntoViewIfNeeded();
  const n = await ligne.locator("[data-jour]").count();
  expect(n).toBeGreaterThanOrEqual(28);
  expect(n).toBeLessThanOrEqual(31);
  await expect(ligne.locator("[data-jour]").first()).toHaveAttribute(
    "data-jour",
    /\d{4}-\d{2}-01$/,
  );
  return ligne;
}

test("glisser sur 10 jours ouvre « Nouvelle action » avec les bonnes dates", async ({ page }) => {
  test.setTimeout(120_000);
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  const ligne = await ouvrirPlanningMois(page);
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
  const ligne = await ouvrirPlanningMois(page);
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
  const ligne = await ouvrirPlanningMois(page);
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
  const ligne = await ouvrirPlanningMois(page);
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

/** Fait défiler la frise du mois jusqu'au bout à droite (utile quand la fenêtre est étroite, p. ex. 1 024 px). */
async function defilerJusquAuBout(ligne: Locator) {
  return ligne.evaluate((el) => {
    let sc: HTMLElement | null = el.parentElement;
    while (sc && !/(auto|scroll)/.test(getComputedStyle(sc).overflowX)) sc = sc.parentElement;
    if (!sc) return { avant: 0, max: 0 };
    const max = sc.scrollWidth - sc.clientWidth;
    sc.scrollLeft = max;
    return { avant: sc.scrollLeft, max };
  });
}

test("après un défilement horizontal, glisser sur 10 jours en fin de mois donne les bonnes dates", async ({
  page,
}) => {
  const ligne = await ouvrirPlanningMois(page);
  // Jours fluides (28 px minimum) : à 1 440 px, les 31 jours du mois tiennent dans le cadre.
  // On réduit la fenêtre à 1 024 px pour que la frise défile horizontalement.
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.waitForTimeout(500);
  const jours = await joursDeLaLigne(ligne);
  const defilement = await defilerJusquAuBout(ligne);
  expect(defilement.avant, "la frise a bien défilé").toBeGreaterThan(0);
  await page.waitForTimeout(300);
  const dernier = jours.length - 1;
  const depart = await pointLibre(ligne, dernier - 9);
  const arrivee = await pointLibre(ligne, dernier);
  await page.mouse.move(depart.x, depart.y);
  await page.mouse.down();
  await page.mouse.move(arrivee.x, arrivee.y, { steps: 12 });
  const surbrillance = page.getByTestId("selection-plage");
  await expect(surbrillance).toBeVisible();
  await expect(surbrillance).toHaveAttribute("data-debut", jours[dernier - 9]!);
  await expect(surbrillance).toHaveAttribute("data-fin", jours[dernier]!);
  await page.mouse.up();
  const fenetre = page.getByRole("dialog", { name: "Nouvelle action" });
  await expect(fenetre.getByLabel("Du")).toHaveValue(jours[dernier - 9]!);
  await expect(fenetre.getByLabel("Au")).toHaveValue(jours[dernier]!);
  await expect(fenetre.getByTestId("nouvelle-action-periode")).toHaveText(
    "Période de 10 jours sélectionnée",
  );
});

test("« Note avec alerte » ouvre la création de note ou d'événement, dates et logement pré-remplis", async ({
  page,
}) => {
  const ligne = await ouvrirPlanningMois(page);
  const jours = await joursDeLaLigne(ligne);
  // Frise du mois : nom complet du logement porté par la colonne (attribut data-nom-bien),
  // même si l'affichage est tronqué avec des points de suspension.
  const nomBien = await ligne.evaluate(
    (el) =>
      el.parentElement?.previousElementSibling
        ?.querySelector<HTMLElement>("[data-nom-bien]")
        ?.dataset["nomBien"] ?? "",
  );
  expect(nomBien, "nom du logement de la ligne").not.toBe("");
  const depart = await pointLibre(ligne, 2);
  const arrivee = await pointLibre(ligne, 11);
  await page.mouse.move(depart.x, depart.y);
  await page.mouse.down();
  await page.mouse.move(arrivee.x, arrivee.y, { steps: 12 });
  await page.mouse.up();
  const fenetre = page.getByRole("dialog", { name: "Nouvelle action" });
  await expect(fenetre).toBeVisible();
  await expect(fenetre.getByRole("button", { name: /Créer une note ou un événement/ })).toHaveCount(
    0,
  );
  await expect(fenetre.getByRole("button", { name: /Note avec alerte/ })).toHaveCount(1);
  const logementChoisi = await fenetre
    .getByLabel("Logement")
    .evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.textContent?.trim() ?? "");
  expect(logementChoisi).toBe(nomBien);
  await fenetre.getByRole("button", { name: /Note avec alerte/ }).click();
  const creation = page.getByRole("dialog", { name: "Créer un événement" });
  await expect(creation).toBeVisible();
  const dates = creation.locator('input[type="date"]');
  await expect(dates.nth(0)).toHaveValue(jours[2]!);
  await expect(dates.nth(1)).toHaveValue(jours[11]!);
  await expect(creation.getByRole("checkbox", { name: logementChoisi, exact: true })).toBeChecked();
});
