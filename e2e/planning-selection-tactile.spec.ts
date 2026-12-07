import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");
test.use({ hasTouch: true, viewport: { width: 1440, height: 900 } });

async function preparer(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
  await page.goto("/");
  await page.getByRole("button", { name: "14 jours", exact: true }).first().click();
  const ligne = page.locator("[data-ligne-planning]").first();
  await expect(ligne.locator("[data-jour]")).toHaveCount(14);
  return ligne;
}

/** Point libre au bas d'une case (hors bouton « + » et barres). */
async function pointLibre(page: Page, index: number) {
  const point = await page
    .locator("[data-ligne-planning]")
    .first()
    .evaluate((el, i) => {
      const c = el.querySelectorAll<HTMLElement>("[data-jour]")[i];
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

test("au doigt, un appui long puis un glissement sélectionne une plage", async ({ page }) => {
  test.setTimeout(120_000);
  await preparer(page);
  const jours = await page
    .locator("[data-ligne-planning]")
    .first()
    .evaluate((el) =>
      [...el.querySelectorAll<HTMLElement>("[data-jour]")].map((c) => c.dataset["jour"] ?? ""),
    );
  const depart = await pointLibre(page, 1);
  const arrivee = await pointLibre(page, 5);
  const cdp = await page.context().newCDPSession(page);

  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: depart.x, y: depart.y }],
  });
  await page.waitForTimeout(450);
  await expect(page.getByTestId("selection-plage")).toBeVisible();
  for (let k = 1; k <= 6; k++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: depart.x + ((arrivee.x - depart.x) * k) / 6, y: depart.y }],
    });
  }
  await expect(page.getByTestId("selection-plage")).toHaveAttribute("data-fin", jours[5]!);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

  const fenetre = page.getByRole("dialog", { name: "Nouvelle action" });
  await expect(fenetre).toBeVisible();
  await expect(fenetre.getByLabel("Du")).toHaveValue(jours[1]!);
  await expect(fenetre.getByLabel("Au")).toHaveValue(jours[5]!);
  await expect(fenetre.getByTestId("nouvelle-action-periode")).toHaveText(
    "Période de 5 jours sélectionnée",
  );
});

test("au doigt, un glissement immédiat ne sélectionne rien", async ({ page }) => {
  await preparer(page);
  const depart = await pointLibre(page, 1);
  const arrivee = await pointLibre(page, 5);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: depart.x, y: depart.y }],
  });
  for (let k = 1; k <= 6; k++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: depart.x + ((arrivee.x - depart.x) * k) / 6, y: depart.y }],
    });
  }
  await page.waitForTimeout(450);
  await expect(page.getByTestId("selection-plage")).toHaveCount(0);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(300);
  await expect(page.getByRole("dialog", { name: "Nouvelle action" })).toHaveCount(0);
});
