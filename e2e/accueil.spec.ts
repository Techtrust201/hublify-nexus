import { expect, test } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test("sans session, l'accueil est la landing", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Tous vos biens/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Essayer gratuitement" }).first()).toBeVisible();
});

test("vitrine : tarifs du zip, bascule Particuliers / Professionnels", async ({ page }) => {
  await page.goto("/");
  const tarifs = page.locator("#tarifs");
  await expect(tarifs.getByRole("button", { name: /Solo/ })).toContainText("14,90 €");
  await expect(tarifs.getByRole("button", { name: /Multi/ })).toContainText("24,90 €");
  await expect(tarifs.getByRole("button", { name: /Premium/ })).toContainText("39,90 €");
  await expect(tarifs.getByRole("button", { name: /Solo/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(tarifs.locator(".tlg")).toContainText("Inclus avec limite");
  await expect(tarifs.locator(".tlg")).toContainText("En option, payant");
  await expect(tarifs.locator(".tp:not([hidden]) .tc-c")).toHaveCount(6);
  await expect(tarifs).toContainText("Commencer l’aventure");
  await expect(tarifs).toContainText("découverte de la plateforme en version limitée");
  const pro = tarifs.getByRole("button", { name: /Professionnels/ });
  // Le clic n'agit qu'une fois la page hydratée : on le rejoue jusqu'à la bascule.
  await expect(async () => {
    await pro.click();
    await expect(pro).toHaveAttribute("aria-pressed", "true", { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  const starter = tarifs.getByRole("button", { name: /Starter Pro/ });
  await expect(starter).toContainText("69,90 €");
  await expect(starter).toHaveAttribute("aria-pressed", "true");
  await expect(tarifs.getByRole("button", { name: /Business/ })).toContainText("129 €");
  await expect(tarifs.getByRole("button", { name: /Enterprise/ })).toContainText("249 €");
  await expect(tarifs.locator(".tp:not([hidden])")).toHaveAttribute("data-p", "3");
  await tarifs.getByRole("button", { name: /Enterprise/ }).click();
  await expect(tarifs.locator(".tp:not([hidden])")).toHaveAttribute("data-p", "5");
  await tarifs.getByRole("button", { name: /Particuliers/ }).click();
  await expect(tarifs.locator(".tp:not([hidden])")).toHaveAttribute("data-p", "0");
});

test("vitrine : contenu du zip (potentiel, démo, statut), sans tréma", async ({ page }) => {
  await page.goto("/");
  const texte = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  expect(texte).toContain("Données hébergées dans l’UE");
  expect(texte).toContain("Connexion chiffrée");
  expect(texte).toContain("Données issues d’un parc locatif cannois sur l’année 2026.");
  expect(texte).toContain("8,06 %");
  expect(texte).toContain("15 305,30 €");
  expect(texte).toContain("Tous les systèmes sont opérationnels");
  await expect(page.getByRole("link", { name: "Voir la démo" })).toBeVisible();
  expect(texte).not.toMatch(/Hüblify|hébergées en France|TLS 256|★/);
  expect(texte).not.toMatch(/synchronisés au même endroit|Expedia/);
  await expect(page.getByRole("img", { name: "Hublify" }).first()).toBeVisible();
});

test("vitrine mobile : menu du zip, sans bouton d’essai", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const bouton = page.getByRole("button", { name: "Ouvrir le menu" });
  const menu = page.locator("#menu-mobile");
  await expect(async () => {
    await bouton.click();
    await expect(menu).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await expect(menu.getByRole("link")).toHaveText([
    "Produit",
    "Fonctionnalités",
    "Tarifs",
    "Ressources",
    "Se connecter",
  ]);
  await expect(menu.getByText("Essayer gratuitement")).toHaveCount(0);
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
