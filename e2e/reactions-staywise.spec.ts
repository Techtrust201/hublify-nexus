import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

test("les panneaux Staywise ouvrent les textes du prototype", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/");
  await expect(page).toHaveTitle(/Vue générale/, { timeout: 20_000 });

  await page.getByRole("button", { name: "Définir période de location" }).click();
  const periode = page.getByRole("dialog");
  await expect(periode.getByRole("heading", { name: "Définir période de location" })).toBeVisible();
  await expect(periode.getByText("Choisissez les périodes pour chaque type de location.")).toBeVisible();
  await expect(periode.getByRole("button", { name: "Bail (tout type)" })).toBeVisible();
  await expect(periode.getByRole("button", { name: "Saisonnier" })).toBeVisible();
  await expect(periode.getByLabel("Annonces concernées")).toBeVisible();
  await expect(periode.getByLabel("à partir du")).toBeVisible();
  await expect(periode.getByText("Editer automatiquement en fonction des périodes scolaires.")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/gestion");
  await page.getByRole("button", { name: "Ajouter un document" }).click();
  const document = page.getByRole("dialog");
  await expect(document.getByRole("heading", { name: "Ajouter un document" })).toBeVisible();
  await expect(document.getByText("Nom du document")).toBeVisible();
  await expect(document.getByPlaceholder("ex. DPE - Belleville.pdf")).toBeVisible();
  await expect(document.getByRole("button", { name: "Annuler" })).toBeVisible();
  await expect(document.getByRole("button", { name: "Ajouter" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/outils");
  await page.getByRole("button", { name: "Ajouter un inventaire" }).click();
  const inventaire = page.getByRole("dialog");
  await expect(inventaire.getByRole("heading", { name: "Ajouter un inventaire" })).toBeVisible();
  await expect(inventaire.getByPlaceholder("ex. Inventaire linge de maison")).toBeVisible();
  await expect(
    inventaire.getByText("Articles consommables (calcul du stock selon les réservations)"),
  ).toBeVisible();
  await expect(inventaire.getByRole("button", { name: "Créer" })).toBeVisible();
});

test("le planning reprend les filtres Staywise, y compris en 390 px", async ({ page }) => {
  test.setTimeout(90_000);
  await connecter(page);
  for (const largeur of [1440, 390]) {
    await page.setViewportSize({ width: largeur, height: largeur === 390 ? 844 : 900 });
    await page.goto("/");
    await expect(page).toHaveTitle(/Vue générale/, { timeout: 20_000 });
    await expect(page.getByRole("checkbox", { name: "Check-in", exact: true })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await page.getByRole("checkbox", { name: "Tâches", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: "Tâches", exact: true })).toHaveAttribute(
      "aria-checked",
      "false",
    );
    const mois = page.getByLabel("Mois");
    await expect(mois.locator("option", { hasText: "Novembre" })).toHaveCount(1);
    await expect(mois.locator("option", { hasText: "Décembre" })).toHaveCount(1);
    const canal = page.getByLabel("Canal");
    await expect(canal.locator("option", { hasText: "Airbnb" })).toHaveCount(1);
    await expect(canal.locator("option", { hasText: "Site direct" })).toHaveCount(1);
    await page.getByRole("button", { name: "A–Z" }).click();
    const debordement = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(debordement).toBeLessThanOrEqual(1);
  }
});
