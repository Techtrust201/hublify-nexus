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

test("Messagerie Hücasa PC 1440px : dossiers, bulles maquette, sélection multiple et envoi", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/messagerie");

  await expect(page.getByRole("heading", { level: 1, name: "Messagerie" })).toBeVisible();

  // Aucun débordement horizontal
  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordement).toBe(false);

  // 4 dossiers exacts de la maquette Hücasa
  const liste = page.getByRole("complementary", { name: "Conversations" });
  await expect(liste.getByRole("button", { name: /Résidents/i })).toBeVisible();
  await expect(liste.getByRole("button", { name: /Mes prospects/i })).toBeVisible();
  await expect(liste.getByRole("button", { name: /Mes prestataires/i })).toBeVisible();
  await expect(liste.getByRole("button", { name: /Team mate/i })).toBeVisible();

  // Couleurs exactes des bulles maquette (#fbe1de reçue, #e2e9fb envoyée)
  const bullesCouleurs = await page.evaluate(() => {
    const divs = [...document.querySelectorAll("div")];
    const bgs = new Set(divs.map((d) => getComputedStyle(d).backgroundColor));
    return {
      recue: bgs.has("rgb(251, 225, 222)"),
      envoyee: bgs.has("rgb(226, 233, 251)"),
    };
  });
  expect(bullesCouleurs.recue).toBe(true);
  expect(bullesCouleurs.envoyee).toBe(true);

  // Mode « Sélectionner pour supprimer »
  await liste.getByRole("button", { name: /Sélectionner pour supprimer/i }).click();
  await expect(liste.getByRole("button", { name: "Terminer" })).toBeVisible();
  await expect(liste.getByRole("button", { name: "Supprimer" })).toBeDisabled();
  await liste.getByRole("checkbox").nth(1).check();
  await expect(liste.getByRole("button", { name: "Supprimer" })).toBeEnabled();
  await liste.getByRole("button", { name: "Terminer" }).click();
  await expect(liste.getByRole("button", { name: /Sélectionner pour supprimer/i })).toBeVisible();

  // Bascule Messages archivés puis retour
  await page.getByRole("button", { name: /Messages archivés/i }).click();
  await expect(page.getByRole("button", { name: /Retour aux messages/i })).toBeVisible();
  await page.getByRole("button", { name: /Retour aux messages/i }).click();
  await expect(page.getByRole("button", { name: /Messages archivés/i })).toBeVisible();

  // Envoi d'un message dans le fil
  const champ = page.getByPlaceholder("Écrire un message…");
  await champ.fill("Test E2E Hücasa Messagerie");
  await page.getByRole("button", { name: "Envoyer", exact: true }).click();
  await expect(page.getByText("Test E2E Hücasa Messagerie")).toBeVisible();
});

test("Messagerie Hücasa mobile 390px : zéro débordement et navigation liste/fil", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await page.goto("/messagerie");

  await expect(page.getByRole("heading", { level: 1, name: "Messagerie" })).toBeVisible();

  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordement).toBe(false);

  // Retour à la liste depuis le fil mobile
  await page.getByRole("button", { name: "Retour à la liste" }).click();
  const liste = page.getByRole("complementary", { name: "Conversations" });
  await expect(liste.getByRole("button", { name: /Résidents/i })).toBeVisible();
  await expect(liste.getByRole("button", { name: /Sélectionner pour supprimer/i })).toBeVisible();
});
