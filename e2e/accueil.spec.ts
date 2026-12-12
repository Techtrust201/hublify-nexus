import { expect, test } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test("sans session, l'accueil est la landing", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Tous vos biens/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Essayer gratuitement" }).first()).toBeVisible();
});

test("vitrine : grille tarifaire de offres.ts et bascule mensuel / annuel", async ({ page }) => {
  await page.goto("/");
  const tarifs = page.locator("#tarifs");
  const standard = tarifs.getByRole("button", { name: /Standard/ });
  await expect(standard).toContainText("29,90 €");
  await expect(standard).toContainText("3 annonces incluses");
  await expect(tarifs.getByRole("button", { name: /Solo/ })).toContainText("14,90 €");
  await expect(tarifs.getByRole("button", { name: /Professionnel et conciergerie/ })).toContainText(
    "99,90 €",
  );
  const annuel = tarifs.getByRole("button", { name: /Annuel/ });
  // Le clic n'agit qu'une fois la page hydratée : on le rejoue jusqu'à la bascule.
  await expect(async () => {
    await annuel.click();
    await expect(annuel).toHaveAttribute("aria-pressed", "true", { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await expect(standard).toContainText("23,92 €");
  await expect(standard).toContainText("287,04 € / an");
  await tarifs.getByRole("button", { name: /Mensuel/ }).click();
  await expect(standard).toContainText("29,90 €");
  // Gabarit du zip : 1re carte choisie, légende et détail en 6 catégories.
  await expect(tarifs.getByRole("button", { name: /Solo/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(tarifs.locator(".tlg")).toContainText("Inclus avec limite");
  await expect(tarifs.locator(".tp:not([hidden]) .tc-c")).toHaveCount(6);
  await expect(tarifs).toContainText("Au-delà de 10 annonces");
  await standard.click();
  await expect(tarifs.locator(".tp:not([hidden])")).toContainText("Onboarding personnalisé");
});

test("vitrine : contenu factuel (UE, sans tréma, sans chiffres ni statut inventés)", async ({
  page,
}) => {
  await page.goto("/");
  const texte = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  expect(texte).toContain("Données hébergées dans l’UE");
  expect(texte).toContain("Connexion chiffrée");
  expect(texte).not.toMatch(/Hüblify|hébergées en France|TLS 256|parc locatif cannois/);
  expect(texte).not.toMatch(/Rendement brut|Tous les systèmes sont opérationnels|★/);
  expect(texte).not.toMatch(/synchronisés au même endroit|Expedia/);
  await expect(page.getByRole("img", { name: "Hublify" }).first()).toBeVisible();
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
