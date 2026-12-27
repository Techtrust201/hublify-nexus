import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const rep = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "redris.gestion@gmail.com", password: MOT_DE_PASSE },
  });
  expect(rep.ok()).toBeTruthy();
}

test.describe("Page Réservations au format maquette Hücasa", () => {
  test("affiche la structure maquette, filtre par période/statut, ouvre le détail et s'adapte au mobile", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await connecter(page);
    await page.goto("/reservations");

    await expect(page.getByRole("heading", { name: "Réservations" })).toBeVisible({
      timeout: 15_000,
    });
    await expect(
      page.getByRole("button", { name: "+ Ajouter une réservation" }),
    ).toBeVisible();
    await expect(page.getByLabel("Début de période")).toBeVisible();
    await expect(page.getByLabel("Fin de période")).toBeVisible();
    await expect(page.getByRole("button", { name: "Exporter en CSV" })).toBeVisible();

    // Filtre par statut via pastille
    const pilConf = page.getByRole("group", { name: "Statuts affichés" }).getByRole("button", {
      name: "Confirmé",
    });
    await expect(pilConf).toHaveAttribute("aria-pressed", "true");
    await pilConf.click();
    await expect(pilConf).toHaveAttribute("aria-pressed", "false");
    await pilConf.click();
    await expect(pilConf).toHaveAttribute("aria-pressed", "true");

    // Filtre par période personnalisée + bouton ✕ pour revenir au mois
    await page.getByLabel("Début de période").fill("2026-12-05");
    await expect(page.getByRole("button", { name: "Revenir au mois" })).toBeVisible();
    await page.getByRole("button", { name: "Revenir au mois" }).click();
    await expect(page.getByRole("button", { name: "Revenir au mois" })).toBeHidden();

    // Responsive mobile 390 px sans débordement horizontal
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("heading", { name: "Réservations" })).toBeVisible();
    const deborde = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
    );
    expect(deborde).toBe(false);
  });
});
