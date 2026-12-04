import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function ouvrirAnalyse(page: Page, chemin = "/analyse") {
  await page.goto(chemin);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });
}

function onglets(page: Page) {
  return page.getByRole("tablist", { name: "Vues du tableau de bord" });
}

test("la page Analyse reprend la maquette", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirAnalyse(page);

  await expect(page).toHaveTitle("Analyse — Hublify");
  await expect(page.locator("#contenu-principal h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Analyse - Occupation", level: 1 })).toBeVisible();
  await expect(
    page.getByText("Suivez les logements occupés et préparez les prochaines locations."),
  ).toBeVisible();

  // Onglets de la maquette, dans l'ordre.
  await expect(onglets(page).getByRole("tab")).toHaveText([
    "Occupation",
    "Revenus & paiements",
    "Gestionnaires",
  ]);
  await expect(onglets(page).getByRole("tab", { name: "Occupation" })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  // Filtres : ‹ année ›, du … au …, logements, portefeuille total.
  await expect(page.getByRole("button", { name: "Année précédente" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Année" })).toHaveValue("2026");
  await expect(page.getByRole("button", { name: "Année suivante" })).toBeVisible();
  await expect(page.getByLabel("Début", { exact: true })).toHaveValue("2026-01-01");
  await expect(page.getByLabel("Fin", { exact: true })).toHaveValue("2026-12-31");
  await expect(page.getByText("Au", { exact: true })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Logements" })).toHaveValue("tous");
  await expect(
    page.getByText(/^Portefeuille total : \d+ logements? \(\d+ actifs?\)$/),
  ).toBeVisible();

  // Carte du taux et quatre chiffres.
  const taux = page.getByRole("article", { name: "Taux d'occupation" });
  await expect(taux.getByText(/^\d+ %$/)).toBeVisible();
  await expect(taux.getByText(/^\d+ occupés? sur \d+ logements?\.$/)).toBeVisible();
  await expect(taux.locator(".recharts-bar-rectangle").first()).toBeAttached();
  for (const titre of [
    "Nuits disponibles",
    "Total de nuits réservées",
    "Nombre de voyageurs",
    "Nuits bloquées",
  ]) {
    await expect(page.getByRole("heading", { name: titre, level: 2 })).toBeVisible();
  }
  await expect(page.getByText(/^\d+ séjours?$/)).toBeVisible();
  await expect(page.getByText("maintenance & privées")).toBeVisible();

  // Répartition : six lignes, parts à 100 %.
  await expect(page.getByRole("heading", { name: "Répartition de l'occupation" })).toBeVisible();
  const repartition = page.getByRole("list", { name: "Répartition de l'occupation" });
  await expect(repartition.locator(":scope > li")).toHaveCount(6);
  for (const canal of ["Airbnb", "Booking.com", "Direct", "Bail", "Fermé"]) {
    await expect(repartition.getByText(canal, { exact: true })).toBeVisible();
  }
  await expect(repartition.getByText(/^Autre OTA/)).toBeVisible();
  const parts = await repartition.getByText(/^\d+ %$/).allTextContents();
  const somme = parts.reduce((n, t) => n + Number.parseInt(t, 10), 0);
  expect([0, 100]).toContain(somme);

  // Progression, note et durée moyenne.
  await expect(page.getByRole("heading", { name: "Progression de l'occupation" })).toBeVisible();
  await expect(page.getByText("Période sélectionnée", { exact: true })).toBeVisible();
  await expect(page.getByText("Année précédente", { exact: true })).toBeVisible();
  await expect(
    page.getByText(
      /logements? occupés? sur cette période, \d+ logements? occupés? sur la période précédente\./,
    ),
  ).toBeVisible();
  await expect(page.getByText("Durée moyenne de séjour saisonnier :")).toBeVisible();
  await expect(page.getByText(/^\d+,\d jours?$/)).toBeVisible();
  await expect(page.getByText("(hors bail)")).toBeVisible();

  // Exporter en bas à droite de la carte.
  const exporter = page.getByRole("button", { name: "Exporter", exact: true });
  const zone = page.getByRole("region", { name: "Tableau d'analyse" });
  const boiteExport = await exporter.boundingBox();
  const boiteZone = await zone.boundingBox();
  expect(boiteExport && boiteZone).toBeTruthy();
  expect(boiteExport!.x + boiteExport!.width).toBeGreaterThan(boiteZone!.x + boiteZone!.width - 40);
  expect(boiteExport!.y).toBeGreaterThan(boiteZone!.y + boiteZone!.height - 80);

  // Rien ne déborde horizontalement.
  const deborde = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(deborde).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/analyse-1440.png", fullPage: true });
});

test("Analyse : année, dates, logements et export", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirAnalyse(page);

  const annee = page.getByRole("combobox", { name: "Année" });
  await page.getByRole("button", { name: "Année précédente" }).click();
  await expect(page).toHaveURL(/debut=2025-01-01/);
  await expect(page).toHaveURL(/fin=2025-12-31/);
  await expect(annee).toHaveValue("2025");
  await page.getByRole("button", { name: "Année suivante" }).click();
  await expect(annee).toHaveValue("2026");
  await annee.selectOption("2027");
  await expect(page).toHaveURL(/debut=2027-01-01/);
  await expect(page.getByLabel("Début", { exact: true })).toHaveValue("2027-01-01");

  // Une plage libre passe le sélecteur sur « Période libre ».
  await page.getByLabel("Début", { exact: true }).fill("2026-06-01");
  await page.getByLabel("Fin", { exact: true }).fill("2026-06-30");
  await expect(page).toHaveURL(/debut=2026-06-01/);
  await expect(page).toHaveURL(/fin=2026-06-30/);
  await expect(annee).toHaveValue("");
  await expect(annee.locator("option:checked")).toHaveText("Période libre");

  // Fin avant début : message, sans plantage.
  await page.getByLabel("Fin", { exact: true }).fill("2026-05-01");
  await expect(page.getByText("La date de fin précède la date de début.")).toBeVisible();

  const logements = page.getByRole("combobox", { name: "Logements" });
  if ((await logements.locator("option").count()) > 1) {
    await logements.selectOption({ index: 1 });
    await expect(page).toHaveURL(/logement=/);
    await expect(page.getByText(/^\d+ occupés? sur 1 logement\.$/)).toBeVisible();
  }
  // Le portefeuille total ne dépend pas du filtre.
  await expect(page.getByText(/^Portefeuille total : \d+ logements?/)).toBeVisible();

  const telechargement = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exporter", exact: true }).click();
  expect((await telechargement).suggestedFilename()).toContain("encaissements");
});

test("Analyse : onglets, titres et écrans secondaires", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirAnalyse(page);

  await onglets(page).getByRole("tab", { name: "Revenus & paiements" }).click();
  await expect(page).toHaveURL(/onglet=revenus/);
  await expect(
    page.getByRole("heading", { name: "Analyse - Revenus & paiements", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("Loyers attendus")).toBeVisible();

  await onglets(page).getByRole("tab", { name: "Gestionnaires" }).click();
  await expect(
    page.getByRole("heading", { name: "Analyse - Gestionnaires", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Portefeuille en gestion" })).toBeVisible();

  const autres = page.getByRole("group", { name: "Autres écrans d'analyse" });
  await autres.getByRole("button", { name: "Revenus détaillés" }).click();
  await expect(page).toHaveURL(/vue=analyse-2/);
  await expect(
    page.getByRole("heading", { name: "Analyse - Revenus détaillés", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("tab", { name: "Revenus & Paiements" })).toBeVisible();
  await page.getByRole("button", { name: "← Retour au tableau de bord" }).click();
  await expect(page).not.toHaveURL(/vue=/);
  await expect(page.getByRole("heading", { name: "Analyse - Occupation", level: 1 })).toBeVisible();

  await page
    .getByRole("group", { name: "Autres écrans d'analyse" })
    .getByRole("button", { name: "Historique des transactions" })
    .click();
  await expect(page).toHaveURL(/vue=analyse-3/);
  await expect(page.getByRole("heading", { name: "Analyse - Historique", level: 1 })).toBeVisible();
  await expect(page.locator("#contenu-principal h1")).toHaveCount(1);
});

test("Analyse : sur mobile, rien ne déborde et tout reste joignable", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await ouvrirAnalyse(page);
  await expect(page.getByRole("heading", { name: "Analyse - Occupation", level: 1 })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Année" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Répartition de l'occupation" })).toBeAttached();
  await expect(page.getByRole("button", { name: "Exporter", exact: true })).toBeAttached();
  const deborde = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(deborde).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/analyse-390.png", fullPage: true });
});

test.describe("Analyse : fuseau de l'appareil à Los Angeles", () => {
  test.use({ timezoneId: "America/Los_Angeles" });

  test("l'exercice par défaut reste celui de Paris", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await connecter(page);
    await page.clock.setFixedTime(new Date("2026-12-31T23:30:00Z"));
    // Los Angeles : 31/12/2026 15h30. Paris : 01/01/2027 00h30.
    expect(await page.evaluate(() => new Date().getDate())).toBe(31);
    await ouvrirAnalyse(page);
    await expect(page.getByRole("combobox", { name: "Année" })).toHaveValue("2027");
  });
});

test("Analyse : les loyers sont au prorata et l'évolution dit sa base", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirAnalyse(page, "/analyse?onglet=revenus");
  await expect(page.getByText("Loyer des nuits de la période (au prorata)")).toBeVisible();
  await expect(page.getByText("Montant déjà reçu pour ces nuits")).toBeVisible();
  // Jamais de « Restant » négatif : l'écart attendu − encaissé est borné à 0.
  await expect(page.getByText(/^-\d[\d\s\u202f\u00a0,]*\s?€$/)).toHaveCount(0);

  await page.goto("/analyse?vue=analyse-2");
  await expect(
    page.getByRole("heading", { name: "Analyse - Revenus détaillés", level: 1 }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByText(
      /par rapport à la même période de l'année précédente|Pas de période précédente comparable/,
    ),
  ).toBeVisible();
  // « Frais de ménage » ne montre que le ménage : la carte compte les ménages.
  const carte = page.locator("article", { hasText: "Frais de ménage" }).first();
  await expect(carte).toContainText("Missions de ménage de la période");
  await expect(carte).toContainText(/\d+ ménages?/);
});
