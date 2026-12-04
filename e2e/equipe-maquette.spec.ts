import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function ouvrirEquipe(page: Page) {
  await page.goto("/team");
  await expect(page.getByRole("heading", { name: "Équipe · Team mates", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
}

function membres(page: Page) {
  return page.getByRole("region", { name: /^Membres/ });
}

function matrice(page: Page) {
  return page.getByRole("region", { name: "Droits d'accès", exact: true });
}

async function debordement(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

test("la page Équipe reprend la maquette", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirEquipe(page);

  await expect(page).toHaveTitle("Équipe — Hublify");
  await expect(page.locator("#contenu-principal h1")).toHaveCount(1);
  await expect(
    page.getByText(/^\d+ team mates? · [A-ZÀ-ÖØ-Þ0-9][A-ZÀ-ÖØ-Þ0-9 '’.-]*$/),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Inviter un team mate" })).toBeVisible();

  for (const titre of [
    "Team mates actifs",
    "Missions à venir attribuées à l'équipe",
    "Missions à attribuer",
  ]) {
    await expect(page.getByText(titre, { exact: true })).toBeVisible();
  }
  const lienPlanning = page.getByRole("link", { name: "Voir le planning →" });
  await expect(lienPlanning).toHaveAttribute("href", "/planning");
  const cartePlanning = page.getByText("Missions à attribuer", { exact: true }).locator("..");
  const carteBox = await cartePlanning.boundingBox();
  const lienBox = await lienPlanning.boundingBox();
  expect(carteBox, "carte Missions à attribuer").toBeTruthy();
  expect(lienBox, "lien Voir le planning").toBeTruthy();
  if (carteBox && lienBox) {
    // Aligné à droite dans la carte, comme sur la maquette.
    expect(lienBox.x + lienBox.width).toBeGreaterThan(carteBox.x + carteBox.width / 2);
    expect(lienBox.x + lienBox.width).toBeLessThanOrEqual(carteBox.x + carteBox.width + 1);
  }

  const tableau = membres(page).getByRole("table");
  for (const colonne of ["Nom · rôle", "Contact", "Logements", "Missions", "Statut"]) {
    await expect(tableau.getByRole("columnheader", { name: colonne, exact: true })).toBeVisible();
  }
  // Le compte connecté est super-administrateur : « (moi) », badge Admin, aucune action de retrait.
  const moi = tableau.getByRole("row").filter({ hasText: "(moi)" });
  await expect(moi).toHaveCount(1);
  await expect(moi.getByText("Admin", { exact: true })).toBeVisible();
  await expect(moi.getByText("contact@tech-trust.fr")).toBeVisible();
  await expect(moi.getByRole("button", { name: /^Retirer/ })).toHaveCount(0);
  await expect(moi.getByRole("button", { name: /^Modifier les droits/ })).toHaveCount(0);

  await expect(matrice(page)).toBeVisible();
  await expect(
    matrice(page).getByText(
      "Cochez les modules auxquels chaque team mate a accès dans l'application.",
    ),
  ).toBeVisible();
  // Les comptes protégés n'ont pas de colonne : leurs droits ne se modifient pas.
  const nomMoi = (await moi.getByRole("button").first().innerText()).trim();
  await expect(matrice(page).getByRole("columnheader", { name: nomMoi, exact: true })).toHaveCount(
    0,
  );
  await expect(debordement(page)).resolves.toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/equipe-1440.png", fullPage: true });
});

test("Modifier fait apparaître le panneau des droits dans le viewport", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirEquipe(page);

  const ligne = membres(page)
    .getByRole("row")
    .filter({ has: page.getByRole("button", { name: /^Modifier les droits/ }) })
    .first();
  const bouton = ligne.getByRole("button", { name: /^Modifier les droits/ });
  await expect(bouton).toBeVisible();
  await bouton.click();

  const panneau = page.locator("#panneau-modifier-droits");
  const titre = page.getByRole("heading", { name: /^Droits d'accès de / });
  await expect(panneau).toBeVisible();
  await expect(titre).toBeVisible();
  await expect(panneau).toBeInViewport();
  await expect(titre).toBeInViewport();
  await expect(titre).toBeFocused();
  await expect(panneau.getByRole("button", { name: "Enregistrer" })).toBeVisible();
  await expect(panneau.getByText("Droits d'accès aux biens et événements")).toBeVisible();

  await panneau.getByRole("button", { name: "Annuler" }).first().click();
  await expect(panneau).toHaveCount(0);
  await expect(ligne).toBeInViewport();
  await expect(bouton).toBeFocused();
});

test("la matrice enregistre les droits dans le plafond du rôle", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirEquipe(page);

  const suffixe = `${Date.now()}`.slice(-6);
  const nom = `Matrice${suffixe}`;
  const email = `matrice.${suffixe}@exemple.test`;
  await expect(async () => {
    await page.getByRole("button", { name: "+ Inviter un team mate" }).click();
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  const dialogue = page.getByRole("dialog");
  await dialogue.getByPlaceholder("Prénom", { exact: true }).fill("Equipe");
  await dialogue.getByPlaceholder("Nom", { exact: true }).fill(nom);
  await dialogue.getByPlaceholder("email@exemple.com").fill(email);
  await dialogue.getByRole("button", { name: "Envoyer l'invitation" }).click();
  await expect(
    page.getByText(/Membre ajouté|Invitation envoyée|Invitation créée/).first(),
  ).toBeVisible({ timeout: 20_000 });

  try {
    const ligne = membres(page).getByRole("row").filter({ hasText: email });
    await expect(ligne).toHaveCount(1, { timeout: 20_000 });
    await expect(ligne.getByText("En attente", { exact: true })).toBeVisible();
    await expect(ligne.getByRole("cell", { name: "0 à venir 0 réalisée" })).toBeVisible();

    // Gestionnaire : « Gérer l'équipe » dépasse le plafond du rôle.
    const plafond = matrice(page).getByRole("checkbox", { name: `Gérer l'équipe — Equipe ${nom}` });
    await expect(plafond).toBeDisabled();

    const finances = matrice(page).getByRole("checkbox", {
      name: `Voir les finances — Equipe ${nom}`,
    });
    await expect(finances).toBeEnabled();
    const avant = await finances.isChecked();

    // Le panneau « Modifier », ouvert avant la bascule, ne doit pas réécrire l'ancien état.
    await ligne.getByRole("button", { name: /^Modifier les droits/ }).click();
    const panneau = page.getByText(
      "définissez vos accès personnalisés pour gérer votre bien en toute sécurité.",
    );
    await expect(panneau).toBeVisible();

    await finances.click();
    await expect(page.getByText("Droits de Equipe enregistrés.").first()).toBeVisible({
      timeout: 15_000,
    });
    await panneau
      .locator("xpath=ancestor::section[1]")
      .getByRole("button", { name: "Enregistrer" })
      .click();
    await expect(page.getByText("Droits enregistrés.").first()).toBeVisible({
      timeout: 15_000,
    });
    await page.reload();
    await expect(
      matrice(page).getByRole("checkbox", { name: `Voir les finances — Equipe ${nom}` }),
    ).toBeChecked({ checked: !avant, timeout: 20_000 });

    // Décocher tout ce qui reste ne rend pas le profil complet (liste vide explicite).
    const cases = matrice(page).getByRole("checkbox", { name: new RegExp(`— Equipe ${nom}$`) });
    const total = await cases.count();
    for (let i = 0; i < total; i += 1) {
      const c = cases.nth(i);
      if ((await c.isEnabled()) && (await c.isChecked())) {
        await c.click();
        await expect(c).not.toBeChecked({ timeout: 15_000 });
        await expect(c).toBeEnabled({ timeout: 15_000 });
      }
    }
    await page.reload();
    await expect(
      matrice(page)
        .getByRole("checkbox", { name: /— Equipe / })
        .first(),
    ).toBeVisible({
      timeout: 20_000,
    });
    for (let i = 0; i < total; i += 1) await expect(cases.nth(i)).not.toBeChecked();
    await expect(
      membres(page).getByRole("row").filter({ hasText: email }).getByText("—", { exact: true }),
    ).toBeVisible();
  } finally {
    await page.goto("/team");
    await page.getByPlaceholder("Rechercher un membre…").fill(email);
    await page.getByRole("button", { name: `Retirer Equipe ${nom} de l'équipe` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(page.getByText("Membre retiré de l'équipe.")).toBeVisible({ timeout: 15_000 });
  }
});

test("la page Équipe tient sur mobile", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await ouvrirEquipe(page);
  await expect(membres(page).getByRole("table")).toBeVisible();
  await expect(matrice(page)).toBeVisible();
  await expect(debordement(page)).resolves.toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/equipe-390.png", fullPage: true });
});
