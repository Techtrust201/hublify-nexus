import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

test("Parrainage connecté : lien personnel, vrais compteurs, invitation et garde-fous", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await connecter(page);
  await page.goto("/parrainage");
  await expect(page.getByRole("heading", { name: "Parrainage", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await page.waitForLoadState("networkidle");
  const lien = page.locator("[data-lien-parrainage]");
  await expect(lien).toContainText(/\/inscription\?parrainage=1&code=[a-z0-9-]{4,40}$/, {
    timeout: 15_000,
  });
  const code = new URL((await lien.textContent()) ?? "").searchParams.get("code") ?? "";

  const compteurs = page.getByLabel("Compteurs du parrainage");
  await expect(compteurs).toContainText("Mois gagnés0 / 4");
  await expect(page.getByText("+150 points fidélité")).toBeVisible();
  await expect(page.getByText("Points de parrainage doublés")).toBeVisible();
  await expect(page.getByRole("button", { name: /Encore 10 filleuls/ })).toBeDisabled();
  await expect(page.locator("body")).not.toContainText(/REDRIS|THIERRY/);

  // Auto-parrainage et code inconnu refusés (si le compte n'a pas déjà un parrain).
  const champ = page.getByLabel("Code ou lien de parrainage");
  if (await champ.isVisible()) {
    await champ.fill(code);
    await page.getByRole("button", { name: "Valider", exact: true }).click();
    await expect(
      page.getByText("Vous ne pouvez pas vous parrainer vous-même.").first(),
    ).toBeVisible();
    await champ.fill("code-inexistant-0000");
    await page.getByRole("button", { name: "Valider", exact: true }).click();
    await expect(page.getByText("Aucun compte Hücasa ne porte ce code.").first()).toBeVisible();
  }

  // Invitation : validation, enregistrement réel, ouverture de la messagerie (mailto).
  await page.getByRole("button", { name: /Inviter un filleul/ }).click();
  const modale = page.getByRole("dialog", { name: "Proposez votre filleul" });
  await modale.getByRole("button", { name: /Préparer l’e-mail/ }).click();
  await expect(modale.getByRole("alert")).toContainText("prénom");
  const email = `filleul.e2e+${Date.now()}@exemple.fr`;
  await modale.getByLabel("Prénom et nom").fill("Filleul Essai");
  await modale.getByLabel("E-mail").fill(email);
  await modale.getByRole("button", { name: /Préparer l’e-mail/ }).click();
  await expect(modale).toHaveCount(0);
  await page.goto("/parrainage");
  await expect(page.getByText(email)).toBeVisible({ timeout: 15_000 });
});

test("Parrainage : le code du lien est repris à l'inscription ; page publique inchangée", async ({
  page,
}) => {
  await page.goto("/inscription?parrainage=1&code=abcd-1234");
  await expect(page.locator("[data-code-parrain]")).toHaveText("abcd-1234");
  await expect
    .poll(
      () => page.evaluate(() => localStorage.getItem("hublify.parrainage.code-en-attente.v1")),
      {
        timeout: 15_000,
      },
    )
    .toBe("abcd-1234");
  await page.goto("/parrainage");
  await expect(page.getByRole("heading", { name: "Parrainage boosté" })).toBeVisible();
});

test("Parrainage mobile : pas de débordement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await page.goto("/parrainage");
  await expect(page.getByRole("heading", { name: "Parrainage", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await page.waitForLoadState("networkidle");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1);
});
