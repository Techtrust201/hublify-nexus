import { expect, test, type Page } from "@playwright/test";

const EMAIL = process.env.E2E_EMAIL ?? "redris.gestion@gmail.com";
const MOT_DE_PASSE = process.env.DEMO_AUTH_PASSWORD ?? "";

async function connecter(page: Page) {
  await page.goto("/connexion");
  const rep = await page.request.post("/api/auth/sign-in/email", {
    data: { email: EMAIL, password: MOT_DE_PASSE },
  });
  expect(rep.ok(), "connexion gestionnaire").toBeTruthy();
}

test("Mon compte Hücasa PC 1440px : rubriques, palette #002fa7, Abonnement et Sécurité", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/profil");

  await expect(page.getByRole("heading", { level: 1, name: "Mon compte" })).toBeVisible();

  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordement).toBe(false);

  // Bouton primaire en bleu Hücasa #002fa7
  const btnEnregistrer = page.getByRole("button", { name: "Enregistrer" }).first();
  await expect(btnEnregistrer).toBeVisible();
  const bg = await btnEnregistrer.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgb(0, 47, 167)");

  // Navigation vers Abonnement puis Sécurité
  const nav = page.getByRole("navigation", { name: "Rubriques du compte" });
  await nav.getByRole("button", { name: "Abonnement" }).click();
  await expect(page).toHaveURL(/onglet=abo/);
  const debordementAbo = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordementAbo).toBe(false);

  await nav.getByRole("button", { name: "Sécurité" }).click();
  await expect(page).toHaveURL(/onglet=secu/);
  await expect(page.getByRole("heading", { name: "Sessions actives" })).toBeVisible();
});

test("Mon compte Hücasa mobile 390px : zéro débordement et rubriques non rognées", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await page.goto("/profil");

  await expect(page.getByRole("heading", { level: 1, name: "Mon compte" })).toBeVisible();

  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordement).toBe(false);

  // Tous les boutons de rubriques passent à la ligne proprement dans les 390 px
  const nav = page.getByRole("navigation", { name: "Rubriques du compte" });
  const btnSecu = nav.getByRole("button", { name: "Sécurité" });
  await expect(btnSecu).toBeVisible();
  const box = await btnSecu.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
});
