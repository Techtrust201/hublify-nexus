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

test("Équipe Hücasa PC 1440px : en-tête, Historique des missions, Planning d'un membre et couleurs #002fa7", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/team");

  await expect(page.getByRole("heading", { level: 1, name: "Équipe · Team mates" })).toBeVisible();

  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordement).toBe(false);

  // Bouton primaire en bleu Hücasa #002fa7
  const btnInviter = page.getByRole("button", { name: "+ Inviter un team mate" });
  await expect(btnInviter).toBeVisible();
  const bg = await btnInviter.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgb(0, 47, 167)");

  // Bouton Historique des missions fonctionnel
  await page.getByRole("button", { name: "Historique des missions" }).click();
  await expect(page.getByRole("region", { name: "Historique des missions" })).toBeVisible();
  await page
    .getByRole("region", { name: "Historique des missions" })
    .getByRole("button", { name: "Fermer" })
    .click();

  // Clic sur un membre ouvre la carte « Planning de <Nom> »
  const premierMembre = page.locator("table tbody tr td button").first();
  const nom = (await premierMembre.innerText()).trim();
  await premierMembre.click();
  const planning = page.getByRole("region", { name: `Planning de ${nom}` });
  await expect(planning).toBeVisible();
  await planning.getByRole("button", { name: "Fermer" }).click();
  await expect(planning).toHaveCount(0);
});

test("Équipe Hücasa mobile 390px : zéro débordement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await page.goto("/team");

  await expect(page.getByRole("heading", { level: 1, name: "Équipe · Team mates" })).toBeVisible();

  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(debordement).toBe(false);

  await expect(page.getByRole("button", { name: "Historique des missions" })).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Inviter un team mate" })).toBeVisible();
});
