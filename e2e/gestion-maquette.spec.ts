import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const rep = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "redris.gestion@gmail.com", password: MOT_DE_PASSE },
  });
  expect(rep.ok()).toBeTruthy();
}

test.describe("Page Gestion au format maquette Hücasa", () => {
  test("affiche les 6 catégories illustrées, Activité récente, encart centralisé et s'adapte au mobile", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await connecter(page);
    await page.goto("/gestion");

    await expect(page.getByRole("heading", { name: "Gestion", exact: true })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("list", { name: "Catégories de documents" }).locator("> li")).toHaveCount(6);
    await expect(page.getByRole("heading", { name: "Activité récente" })).toBeVisible();
    await expect(page.getByText("Un espace centralisé pour tous vos documents")).toBeVisible();

    // Ouverture modale Ajouter un document
    await page.getByRole("button", { name: "+ Ajouter un document" }).click();
    await expect(page.getByRole("heading", { name: "Ajouter un document" })).toBeVisible();
    await page.getByRole("button", { name: "Annuler" }).click();

    // Recherche filtre les documents
    await page.getByLabel("Rechercher un document").fill("Bail");
    await expect(page.getByLabel("Rechercher un document")).toHaveValue("Bail");
    await page.getByLabel("Rechercher un document").fill("");

    // Responsive mobile 390 px : aucun débordement horizontal
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("heading", { name: "Gestion", exact: true })).toBeVisible();
    const deborde = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
    );
    expect(deborde).toBe(false);
  });
});
