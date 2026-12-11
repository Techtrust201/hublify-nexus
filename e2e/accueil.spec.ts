import { expect, test } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test("sans session, l'accueil est la landing", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Tous vos biens/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Essayer gratuitement" }).first()).toBeVisible();
});

test("une route inconnue affiche une vraie 404, sans redirection vers la connexion", async ({
  page,
}) => {
  const reponse = await page.goto("/page-inconnue-xyz");
  expect(reponse?.status()).toBe(404);
  await expect(page).toHaveURL(/\/page-inconnue-xyz$/);
  await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
});

test("un administrateur accède à la vue générale", async ({ page }) => {
  test.skip(
    !process.env["DATABASE_URL"],
    "DATABASE_URL absent : docker compose up -d && npm run db:prepare",
  );
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill("contact@tech-trust.fr");
  // Le champ voisine un bouton « Afficher le mot de passe » : on vise l'input.
  await page.locator('input[name="password"]').fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/vue-generale$/, { timeout: 15_000 });
  await expect(page).toHaveTitle(/Vue générale/, { timeout: 15_000 });
  await expect(page.getByRole("link", { name: "Réservations" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Gérer l’équipe" })).toBeVisible();
});
