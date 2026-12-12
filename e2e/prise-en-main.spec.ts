import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

test("Prise en main : 12 guides, guide pas à pas jusqu'au bout et progression", async ({ page }) => {
  test.setTimeout(90_000);
  await connecter(page);
  await page.goto("/prise-en-main");
  await expect(page.getByRole("heading", { name: "Prise en main Hublify", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith("hublify.guides-termines")) localStorage.removeItem(k);
  });
  await page.reload();
  await page.waitForLoadState("networkidle");
  const cartes = page.locator("#contenu-principal button").filter({ hasText: /étapes ·|Terminé/ });
  await expect(cartes).toHaveCount(12, { timeout: 20_000 });
  await expect(page.getByLabel("Progression des guides")).toContainText("0 / 12");
  await expect(page.getByRole("link", { name: "Je débute" })).toHaveAttribute("href", "/outils/debuter");

  // Guide « Créer une réservation » : ouvre la vraie page et encadre le vrai bouton.
  await cartes.filter({ hasText: "Créer une réservation" }).click();
  const bulle = page.getByRole("dialog", { name: /Guide Créer une réservation/ });
  await expect(bulle).toBeVisible();
  for (let i = 0; i < 10; i += 1) {
    const bouton = bulle.getByRole("button", { name: /Suivant|Terminer/ });
    const texte = (await bouton.textContent()) ?? "";
    await bouton.click();
    if (texte.includes("Terminer")) break;
  }
  await expect(page).toHaveURL(/\/prise-en-main$/, { timeout: 15_000 });
  await expect(page.getByLabel("Progression des guides")).toContainText("1 / 12");
  await expect(cartes.filter({ hasText: "Créer une réservation" })).toContainText("✓ Terminé · revoir");

  // Échap quitte le guide sans le marquer terminé ; le guide survit à un rechargement.
  await cartes.filter({ hasText: "Ajouter un logement" }).click();
  const bulle2 = page.getByRole("dialog", { name: /Guide Ajouter un logement/ });
  await expect(bulle2).toBeVisible();
  await bulle2.getByRole("button", { name: /Suivant/ }).click();
  await page.reload();
  await expect(page.getByRole("dialog", { name: /Guide Ajouter un logement/ })).toContainText("étape 2", {
    timeout: 20_000,
  });
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-guide-overlay]")).toHaveCount(0);
  await page.goto("/prise-en-main");
  await expect(page.getByLabel("Progression des guides")).toContainText("1 / 12");
});

test("Prise en main : mobile sans débordement, bulle dans l'écran", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await page.goto("/prise-en-main");
  await expect(page.getByRole("heading", { name: "Prise en main Hublify", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: /Découvrir Hublify/ }).click();
  const bulle = page.getByRole("dialog", { name: /Guide Découvrir Hublify/ });
  await expect(bulle).toBeVisible({ timeout: 15_000 });
  const r = await bulle.boundingBox();
  expect(r && r.x >= 0 && r.x + r.width <= 390 && r.y >= 0 && r.y + r.height <= 844).toBeTruthy();
  await bulle.getByRole("button", { name: "Quitter le guide" }).click();
  await expect(page.locator("[data-guide-overlay]")).toHaveCount(0);
});
