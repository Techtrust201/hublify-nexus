import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const rep = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "redris.gestion@gmail.com", password: MOT_DE_PASSE },
  });
  expect(rep.ok()).toBeTruthy();
}

test.describe("Page Missions reçues branchée sur la base", () => {
  test("affiche les missions reçues, persiste acceptation/refus/archivage et s'adapte au mobile", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await connecter(page);
    await page.goto("/vue-generale");

    // Entrée sidebar « Missions reçues »
    const lien = page.getByRole("link", { name: /Missions reçues/i }).first();
    await expect(lien).toBeVisible({ timeout: 15_000 });
    await lien.click();
    await page.waitForURL("**/missions-recues");

    await expect(page.getByRole("heading", { name: "Missions reçues" })).toBeVisible();
    await expect(page.getByText("Conciergerie Cannes Lérins").first()).toBeVisible({
      timeout: 15_000,
    });

    // Ouvrir Mon calendrier du jour
    await page.getByRole("button", { name: /Mon calendrier du jour/i }).click();
    const calDialog = page.getByRole("dialog", { name: "Mon calendrier du jour" });
    await expect(calDialog).toBeVisible();
    await calDialog.getByRole("button", { name: "Fermer" }).click();
    await expect(calDialog).toBeHidden();

    // Accepter une mission avec créneau choisi + persistance au rechargement
    const carte1 = page.locator("article[data-mission-id='tm-demo-1']");
    await expect(carte1).toBeVisible();
    await carte1.getByRole("button", { name: "10:00", exact: true }).click();
    await carte1.getByRole("button", { name: "Accepter la mission" }).click();
    await expect(carte1.getByText("✓ Acceptée")).toBeVisible({ timeout: 10_000 });
    await expect(carte1.getByText("10:00")).toBeVisible();

    await page.reload();
    const carte1Apres = page.locator("article[data-mission-id='tm-demo-1']");
    await expect(carte1Apres.getByText("✓ Acceptée")).toBeVisible({ timeout: 15_000 });

    // Refuser une autre mission + archiver + vérifier onglet Archives + désarchiver
    const carte6 = page.locator("article[data-mission-id='tm-demo-6']");
    await expect(carte6).toBeVisible();
    await carte6.getByRole("button", { name: "Refuser" }).click();
    await expect(carte6.getByText("✕ Refusée")).toBeVisible({ timeout: 10_000 });

    await carte6.getByRole("button", { name: /^Archiver$/i }).click();
    await expect(carte6).toBeHidden();

    await page.getByRole("button", { name: /Archives/i }).click();
    const carte6Arch = page.locator("article[data-mission-id='tm-demo-6']");
    await expect(carte6Arch).toBeVisible({ timeout: 10_000 });
    await carte6Arch.getByRole("button", { name: "Désarchiver" }).click();
    await expect(carte6Arch).toBeHidden();

    // Responsive mobile 390 px : aucun débordement horizontal
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Missions en cours" }).click();
    await expect(page.getByRole("heading", { name: "Missions reçues" })).toBeVisible();
    const deborde = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
    );
    expect(deborde).toBe(false);
  });
});
