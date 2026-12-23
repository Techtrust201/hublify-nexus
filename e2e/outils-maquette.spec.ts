import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function ouvrirOutils(page: Page) {
  await page.goto("/outils");
  await expect(page.getByRole("heading", { name: "Outils - Inventaire", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
}

function onglets(page: Page) {
  return page.getByRole("navigation", { name: "Outils", exact: true });
}

function tableau(page: Page) {
  return page.getByRole("region", { name: "Outils de gestion" }).getByRole("table");
}

test("la page Outils reprend la maquette", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirOutils(page);

  await expect(page).toHaveTitle("Outils — Hücasa");
  await expect(page.locator("#contenu-principal h1")).toHaveCount(1);
  await expect(
    page.getByText(
      "Suivez vos stocks par inventaire et anticipez les besoins des réservations à venir.",
    ),
  ).toBeVisible();
  await expect(page.getByPlaceholder("Produit, marque…")).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Nouvel inventaire" })).toBeVisible();

  await expect(onglets(page).getByRole("link")).toHaveText([
    "Inventaire",
    "Événements spéciaux",
    "Upsells",
    "Livrets d'accueil, Visuels",
    "Automatisation des messages",
    "Modèle de documents",
    "Price Lab",
    "Time line",
  ]);
  // Les huit onglets tiennent sur une ligne à 1440 px, sans défilement.
  const nav = onglets(page);
  expect(await nav.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await expect(onglets(page).getByRole("link", { name: "Inventaire" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  const inventaires = page.getByRole("tablist", { name: "Inventaires" });
  await expect(inventaires.getByRole("tab")).toHaveText([
    "Inventaire consommables 1",
    "Inventaire consommables 2",
    "Consommables ménage",
    "Linge de maison",
  ]);
  await expect(inventaires.getByRole("tab", { selected: true })).toHaveText(
    "Inventaire consommables 1",
  );
  await expect(page.getByText(/^Relié à : /)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Alerte stock/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Paramètres de l'inventaire" })).toBeVisible();
  await expect(page.getByRole("link", { name: "+ Ajouter un produit" })).toBeVisible();

  await expect(tableau(page).getByRole("columnheader")).toHaveText([
    "Marque",
    "Désignation",
    "Fournisseur",
    "Qté",
    "Seuil",
    "Emplacement",
    "Prix unit.",
    "Lieu stockage",
    "Consommation",
  ]);
  await expect(tableau(page).locator("tbody tr").first()).toBeVisible();

  // Les autres outils restent joignables via la barre d'onglets Outils.
  const navOutils = page.getByRole("navigation", { name: "Outils" });
  for (const nom of [
    "Événements spéciaux",
    "Upsells",
    "Livrets d'accueil, Visuels",
    "Modèle de documents",
    "Price Lab",
    "Time line",
  ]) {
    await expect(navOutils.getByRole("link", { name: nom })).toBeVisible();
  }

  const deborde = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(deborde).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/outils-1440.png", fullPage: true });
});

test("Outils : inventaires, recherche, alerte stock et liens", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirOutils(page);

  // Le linge de maison est toujours garni par la page Inventaire : on s'appuie sur ses lignes.
  await page.goto("/inventaire");
  await expect(page.getByRole("heading", { name: "Inventaire", exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await ouvrirOutils(page);
  await page.getByRole("tab", { name: "Linge de maison" }).click();
  await expect(page.getByRole("tab", { name: "Linge de maison" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  const lignes = tableau(page).locator("tbody tr");
  await expect(lignes.first()).toBeVisible();
  const premiere = (await lignes.first().locator("td").nth(1).textContent())?.trim() ?? "";
  expect(premiere.length).toBeGreaterThan(0);

  await page.getByPlaceholder("Produit, marque…").fill(premiere);
  await expect(lignes.first().locator("td").nth(1)).toHaveText(premiere);
  await page.getByPlaceholder("Produit, marque…").fill("zzz-aucun-produit");
  await expect(
    tableau(page).getByText("Aucun produit ne correspond à « zzz-aucun-produit »."),
  ).toBeVisible();
  await page.getByPlaceholder("Produit, marque…").fill("");

  await page.getByRole("button", { name: /^Alerte stock/ }).click();
  const alerte = page.getByRole("dialog");
  await expect(alerte.getByRole("heading", { name: "Alerte stock" })).toBeVisible();
  await expect(alerte.getByText(/Besoin calculé sur \d+ voyageurs?/)).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "+ Ajouter un produit" }).click();
  await expect(page).toHaveURL(/\/inventaire\?.*inventaire=linge/);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("dialog").getByText("L'élément apparaît dans l'onglet Linge de maison."),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await ouvrirOutils(page);
  await page.getByRole("link", { name: "Paramètres de l'inventaire" }).click();
  await expect(page).toHaveURL(/\/inventaire\?inventaire=consommables-1$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await ouvrirOutils(page);
  await onglets(page).getByRole("link", { name: "Automatisation des messages" }).click();
  await expect(page).toHaveURL(/\/outils\/automatisation/);

  await ouvrirOutils(page);
  await onglets(page).getByRole("link", { name: "Événements spéciaux" }).click();
  await expect(page).toHaveURL(/\/outils\/evenements/);

  await ouvrirOutils(page);
  await onglets(page).getByRole("link", { name: "Price Lab" }).click();
  await expect(page).toHaveURL(/\/outils\/price-lab/);
});

test("Outils : sur mobile, rien ne déborde", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await ouvrirOutils(page);
  await expect(page.getByRole("button", { name: "+ Nouvel inventaire" })).toBeVisible();
  await expect(page.getByRole("tablist", { name: "Inventaires" })).toBeVisible();
  const deborde = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  const fautifs = await page.evaluate(() =>
    [...document.querySelectorAll("body *")]
      .filter((el) => el.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
      .filter((el) => {
        for (
          let p = el.parentElement;
          p && p !== document.body && p !== document.documentElement;
          p = p.parentElement
        ) {
          if (["auto", "scroll", "hidden"].includes(getComputedStyle(p).overflowX)) return false;
        }
        return getComputedStyle(el).position !== "fixed";
      })
      .slice(0, 5)
      .map((el) => `${el.tagName}.${el.className}`.slice(0, 120)),
  );
  expect(deborde, fautifs.join("\n")).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/outils-390.png", fullPage: true });
});

test("Outils : un nouvel inventaire apparaît aussitôt dans le tableau", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirOutils(page);
  const nom = `Inventaire e2e ${Date.now().toString(36)}`;

  await page.getByRole("button", { name: "+ Nouvel inventaire" }).click();
  const dialogue = page.getByRole("dialog");
  await dialogue.getByPlaceholder("ex. Inventaire linge de maison").fill(nom);
  await dialogue.getByRole("button", { name: "Créer" }).click();
  await expect(page.getByText("Inventaire ajouté.")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Consommables ménage" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(tableau(page).getByRole("cell", { name: nom })).toBeVisible();

  // Enregistrée en base : elle reste après rechargement.
  await page.waitForTimeout(1500);
  await expect(page.getByText("ne sont pas enregistrées sur le serveur")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Outils - Inventaire", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole("tab", { name: "Consommables ménage" }).click();
  await expect(tableau(page).getByRole("cell", { name: nom })).toBeVisible({ timeout: 20_000 });

  // Nettoyage : la ligne est retirée depuis la page Inventaire.
  await page.getByRole("link", { name: "Paramètres de l'inventaire" }).click();
  await expect(page).toHaveURL(/inventaire=menage/);
  await page.getByPlaceholder("Rechercher par code ou désignation...").fill(nom);
  await page.getByRole("checkbox", { name: `Sélectionner ${nom}` }).check();
  await page.getByRole("button", { name: "Supprimer", exact: true }).first().click();
  await page.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(page.getByText("Élément retiré.")).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByText("ne sont pas enregistrées sur le serveur")).toHaveCount(0);
});

test("les barres d'onglets n'affichent pas de défilement vertical à 1920 px", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await connecter(page);
  await ouvrirOutils(page);
  const barres = [onglets(page), page.getByRole("tablist", { name: "Inventaires" })];
  for (const barre of barres) {
    await expect(barre).toBeVisible();
    const mesure = await barre.evaluate((el) => ({
      overflowY: getComputedStyle(el).overflowY,
      depasseY: el.scrollHeight - el.clientHeight,
      depasseX: el.scrollWidth - el.clientWidth,
    }));
    expect(mesure.overflowY).toBe("hidden");
    expect(mesure.depasseY).toBeLessThanOrEqual(0);
    expect(mesure.depasseX).toBeLessThanOrEqual(1);
  }
  await page.screenshot({ path: "test-results/outils-1920.png" });
});

test("Fournisseur : création, affichage, modification et nettoyage", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  const designation = `Produit e2e ${Date.now().toString(36)}`;
  const enregistre = async () => {
    await page.waitForTimeout(1500);
    await expect(page.getByText("ne sont pas enregistrées sur le serveur")).toHaveCount(0);
  };

  // Création depuis le raccourci « + Ajouter un produit » de la page Outils.
  await ouvrirOutils(page);
  await page.getByRole("link", { name: "+ Ajouter un produit" }).click();
  const formulaire = page.getByRole("dialog");
  await formulaire.getByLabel("Désignation").fill(designation);
  await formulaire.getByLabel("Fournisseur (facultatif)").fill("  Metro   Antibes ");
  await formulaire.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Élément ajouté.")).toBeVisible();
  await enregistre();

  // Affichage dans le tableau Outils, après rechargement (lu depuis la base).
  await ouvrirOutils(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Outils - Inventaire", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  const ligne = tableau(page).getByRole("row").filter({ hasText: designation });
  await expect(ligne).toHaveCount(1, { timeout: 20_000 });
  await expect(ligne.getByRole("cell").nth(2)).toHaveText("Metro Antibes");
  await page.getByPlaceholder("Produit, marque…").fill("metro antibes");
  await expect(ligne).toHaveCount(1);

  // Modification puis effacement depuis la page Inventaire.
  await page.goto("/inventaire?inventaire=consommables-1");
  await page.getByPlaceholder("Rechercher par code ou désignation...").fill(designation);
  await page.getByRole("button", { name: `Modifier ${designation}` }).click();
  await expect(formulaire.getByLabel("Fournisseur (facultatif)")).toHaveValue("Metro Antibes");
  await formulaire.getByLabel("Fournisseur (facultatif)").fill("Amazon");
  await formulaire.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Élément mis à jour.")).toBeVisible();
  await enregistre();
  await page.reload();
  await page.getByPlaceholder("Rechercher par code ou désignation...").fill(designation);
  await page.getByRole("button", { name: `Voir ${designation}` }).click();
  await expect(page.getByRole("dialog").getByText("Fournisseur : Amazon")).toBeVisible({
    timeout: 20_000,
  });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: `Modifier ${designation}` }).click();
  await formulaire.getByLabel("Fournisseur (facultatif)").fill("");
  await formulaire.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Élément mis à jour.")).toBeVisible();
  await enregistre();
  await ouvrirOutils(page);
  await page.reload();
  await expect(
    tableau(page).getByRole("row").filter({ hasText: designation }).getByRole("cell").nth(2),
  ).toHaveText("—", { timeout: 20_000 });

  // Nettoyage.
  await page.goto("/inventaire?inventaire=consommables-1");
  await page.getByPlaceholder("Rechercher par code ou désignation...").fill(designation);
  await page.getByRole("button", { name: `Supprimer ${designation}` }).click();
  await page.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(page.getByText("Élément retiré.")).toBeVisible();
  await enregistre();
});
