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

test("Analyse Hücasa PC 1440px : onglets, filtres, KPIs, graphiques et sous-onglets", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/analyse");

  await expect(page.getByRole("heading", { level: 1, name: "Analyse - Occupation" })).toBeVisible();

  // Zéro débordement horizontal
  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordement).toBe(false);

  // 3 onglets de la maquette dans l'ordre
  const onglets = page.getByRole("tablist", { name: "Vues du tableau de bord" });
  await expect(onglets.getByRole("tab")).toHaveText([
    "Occupation",
    "Revenus & paiements",
    "Gestionnaires",
  ]);

  // Soulignement bleu Hücasa #002fa7 sur l'onglet actif
  const borderColor = await onglets
    .getByRole("tab", { name: "Occupation" })
    .evaluate((el) => getComputedStyle(el).borderBottomColor);
  expect(borderColor).toBe("rgb(0, 47, 167)");

  // Cartes KPI principales + bouton Exporter
  await expect(page.getByRole("article", { name: "Taux d'occupation" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Nuits disponibles" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Répartition de l'occupation" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Exporter" })).toBeVisible();

  // Bascule vers Revenus & paiements
  await onglets.getByRole("tab", { name: "Revenus & paiements" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Analyse - Revenus & paiements" }),
  ).toBeVisible();
  const debordementRev = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordementRev).toBe(false);

  // Bascule vers Gestionnaires
  await onglets.getByRole("tab", { name: "Gestionnaires" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Analyse - Gestionnaires" })).toBeVisible();
});

test("Analyse Hücasa mobile 390px : zéro débordement et onglet Gestionnaires non rogné", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await page.goto("/analyse");

  await expect(page.getByRole("heading", { level: 1, name: "Analyse - Occupation" })).toBeVisible();

  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordement).toBe(false);

  // L'onglet Gestionnaires passe à la ligne proprement et reste 100 % dans le viewport
  const tabGest = page.getByRole("tab", { name: "Gestionnaires" });
  await expect(tabGest).toBeVisible();
  const box = await tabGest.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
});
