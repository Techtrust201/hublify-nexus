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

test("Outils Hücasa PC 1440px : cartes promo, onglets #002fa7, inventaire et sous-onglet Événements spéciaux", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/outils");

  await expect(page.getByRole("heading", { level: 1, name: "Outils - Inventaire" })).toBeVisible();

  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordement).toBe(false);

  // 2 cartes promo de la maquette Hücasa
  await expect(page.getByText("Kit d’accueil Argan Savons 100 pièces")).toBeVisible();
  await expect(page.getByText("Kit 4 doseurs gel douche & shampoing")).toBeVisible();

  // Onglet Inventaire souligné en bleu Hücasa #002fa7
  const nav = page.getByRole("navigation", { name: "Outils" });
  const invLink = nav.getByRole("link", { name: "Inventaire" });
  await expect(invLink).toHaveAttribute("aria-current", "page");
  const borderColor = await invLink.evaluate((el) => getComputedStyle(el).borderBottomColor);
  expect(borderColor).toBe("rgb(0, 47, 167)");

  // Changement de sous-onglet d'inventaire + modale Alerte stock
  await page.getByRole("tab", { name: "Linge de maison" }).click();
  await expect(page.getByRole("tab", { name: "Linge de maison" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByRole("button", { name: /Alerte stock/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");

  // Navigation vers l'onglet Événements spéciaux
  await nav.getByRole("link", { name: "Événements spéciaux" }).click();
  await expect(page).toHaveURL(/\/outils\/evenements/);
});

test("Outils Hücasa mobile 390px : zéro débordement et onglets passés à la ligne sans rognage", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await page.goto("/outils");

  await expect(page.getByRole("heading", { level: 1, name: "Outils - Inventaire" })).toBeVisible();

  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordement).toBe(false);

  // Tous les onglets Outils sont visibles dans la largeur 390 px (pas rognés à droite)
  const nav = page.getByRole("navigation", { name: "Outils" });
  const lastTab = nav.getByRole("link", { name: "Time line" });
  await expect(lastTab).toBeVisible();
  const box = await lastTab.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
});
