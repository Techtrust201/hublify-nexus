import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const rep = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "redris.gestion@gmail.com", password: MOT_DE_PASSE },
  });
  expect(rep.ok()).toBeTruthy();
}

async function ouvrirTiroir(page: Page) {
  const tiroir = page.getByTestId("tiroir-maintenance");
  await expect(async () => {
    await page.getByTestId("bouton-maintenance").click();
    await expect(tiroir).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  return tiroir;
}

test("tiroir Maintenance : ouverture, filtres, résolution persistée en base, réouverture et mobile", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/vue-generale");

  const bouton = page.getByTestId("bouton-maintenance");
  await expect(bouton).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("badge-maintenance")).toBeVisible({ timeout: 15_000 });

  // Ouverture du tiroir sur ordinateur
  const tiroir = await ouvrirTiroir(page);
  await expect(tiroir.getByRole("heading", { name: "Maintenance" })).toBeVisible();
  await expect(tiroir.getByText(/mitigeur de la douche goutte/i)).toBeVisible({ timeout: 15_000 });

  // Filtres par source (État des lieux, Résidents, Toutes)
  await tiroir.getByRole("button", { name: /État des lieux/ }).click();
  await expect(tiroir.getByText(/mitigeur de la douche goutte/i)).toHaveCount(0);
  await tiroir.getByRole("button", { name: /Résidents/ }).click();
  await expect(tiroir.getByText(/mitigeur de la douche goutte/i)).toBeVisible();
  await tiroir.getByRole("button", { name: /Toutes/ }).click();

  // Marquer comme résolu et vérifier la persistance en base après rechargement
  const carte = tiroir
    .getByTestId("carte-maintenance")
    .filter({ hasText: "mitigeur de la douche goutte" });
  await carte.getByRole("button", { name: /Marquer comme résolu/ }).click();
  await expect(carte).toHaveCount(0);

  await tiroir.getByRole("tab", { name: /Résolues/ }).click();
  await expect(tiroir.getByText(/mitigeur de la douche goutte/i)).toBeVisible();

  await page.reload();
  const tiroirApres = await ouvrirTiroir(page);
  await tiroirApres.getByRole("tab", { name: /Résolues/ }).click();
  const carteResolue = tiroirApres
    .getByTestId("carte-maintenance")
    .filter({ hasText: "mitigeur de la douche goutte" });
  await expect(carteResolue).toBeVisible({ timeout: 15_000 });

  // Rouvrir pour remettre l'état initial propre
  await carteResolue.getByRole("button", { name: "Rouvrir" }).click();
  await expect(carteResolue).toHaveCount(0);
  await tiroirApres.getByRole("tab", { name: /À traiter/ }).click();
  await expect(tiroirApres.getByText(/mitigeur de la douche goutte/i)).toBeVisible();

  // Fermeture par Échap
  await page.keyboard.press("Escape");
  await expect(tiroirApres).toHaveCount(0);

  // Vérification responsive mobile 390 px
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId("bouton-maintenance")).toBeVisible();
  const tiroirMob = await ouvrirTiroir(page);
  const box = await tiroirMob.boundingBox();
  expect(box?.width).toBeLessThanOrEqual(390);
  await tiroirMob.getByRole("button", { name: "Fermer" }).click();
  await expect(tiroirMob).toHaveCount(0);
});
