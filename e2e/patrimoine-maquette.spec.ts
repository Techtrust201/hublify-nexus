import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "redris.gestion@gmail.com", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

test("la page Patrimoine reprend la maquette Hücasa (3 colonnes, regroupement Immeuble et mobile 390 px)", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/patrimoines");

  await expect(page).toHaveTitle("Patrimoine — Hücasa");
  await expect(page.getByRole("heading", { name: "Patrimoine", level: 1 })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/^\d+ logements? · \d+ couchages?$/)).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Propriétaire" })).toBeVisible();
  await expect(page.getByPlaceholder("Appartement, adresse ou ville")).toBeVisible();
  await expect(page.getByRole("button", { name: "Immeuble", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Ajouter un logement" })).toBeVisible();

  const liste = page.getByRole("list", { name: "Liste des logements" });
  const cartes = liste.locator(":scope > li");
  const total = await cartes.count();
  expect(total).toBeGreaterThanOrEqual(3);

  // Vérifier 3 colonnes en desktop 1440 px
  const tops = await cartes.evaluateAll((els) =>
    els.map((el) => Math.round(el.getBoundingClientRect().top)),
  );
  expect(tops.filter((t) => t === tops[0]).length).toBe(3);

  // Vérifier les éléments clés de la carte maquette
  const premiere = cartes.first();
  await expect(premiere.getByRole("button", { name: /Annonce en ligne/i })).toBeVisible();
  await expect(premiere.getByText("Synchronisé :")).toBeVisible();
  await expect(premiere.getByRole("button", { name: "Fiche logement" })).toBeVisible();
  await expect(premiere.getByRole("button", { name: "Voir au planning →" })).toBeVisible();

  // Bascule regroupement Immeuble
  const btnImm = page.getByRole("button", { name: "Immeuble", exact: true });
  await btnImm.click();
  await expect(btnImm).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "+ Créer un immeuble" })).toBeVisible();
  await btnImm.click();
  await expect(btnImm).toHaveAttribute("aria-pressed", "false");

  // Responsive mobile 390 px : aucun débordement horizontal
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("heading", { name: "Patrimoine", level: 1 })).toBeVisible();
  const deborde = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
  );
  expect(deborde).toBe(false);
});
