import { expect, test } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test("sans session, l'accueil est la landing", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Tous vos biens/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Essayer gratuitement" }).first()).toBeVisible();
});

test("vitrine : tarifs du zip, bascule Particuliers / Professionnels", async ({ page }) => {
  await page.goto("/");
  const tarifs = page.locator("#tarifs");
  await expect(tarifs.getByRole("button", { name: /Solo/ })).toContainText("14,90 €");
  await expect(tarifs.getByRole("button", { name: /Multi/ })).toContainText("24,90 €");
  await expect(tarifs.getByRole("button", { name: /Premium/ })).toContainText("39,90 €");
  await expect(tarifs.getByRole("button", { name: /Solo/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(tarifs.locator(".tlg")).toContainText("Inclus avec limite");
  await expect(tarifs.locator(".tlg")).toContainText("En option, payant");
  await expect(tarifs.locator(".tp:not([hidden]) .tc-c")).toHaveCount(6);
  await expect(tarifs).toContainText("Commencer l’aventure");
  await expect(tarifs).toContainText("découverte de la plateforme en version limitée");
  const pro = tarifs.getByRole("button", { name: /Professionnels/ });
  // Le clic n'agit qu'une fois la page hydratée : on le rejoue jusqu'à la bascule.
  await expect(async () => {
    await pro.click();
    await expect(pro).toHaveAttribute("aria-pressed", "true", { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  const starter = tarifs.getByRole("button", { name: /Starter Pro/ });
  await expect(starter).toContainText("69,90 €");
  await expect(starter).toHaveAttribute("aria-pressed", "true");
  await expect(tarifs.getByRole("button", { name: /Business/ })).toContainText("129 €");
  await expect(tarifs.getByRole("button", { name: /Enterprise/ })).toContainText("249 €");
  await expect(tarifs.locator(".tp:not([hidden])")).toHaveAttribute("data-p", "3");
  await tarifs.getByRole("button", { name: /Enterprise/ }).click();
  await expect(tarifs.locator(".tp:not([hidden])")).toHaveAttribute("data-p", "5");
  await tarifs.getByRole("button", { name: /Particuliers/ }).click();
  await expect(tarifs.locator(".tp:not([hidden])")).toHaveAttribute("data-p", "0");
});

test("vitrine : textes du zip sur les 14 sections, sans tréma", async ({ page }) => {
  await page.goto("/");
  const texte = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  const attendus = [
    // Hero
    "documents, comptabilité et ménages",
    "Données hébergées en France",
    // Potentiel, tarifs, pied de page
    "Données issues d’un parc locatif cannois sur l’année 2026.",
    "8,06 %",
    "15 305,30 €",
    "Tous les systèmes sont opérationnels",
    // Gestion complète
    "CRM et Channel manager",
    "Calendriers OTAs, messageries, tarifs. Tous synchronisés au même endroit.",
    "Expedia",
    // Dossier locataire
    "Conforme RGPD · TLS 256 bits",
    // Marketplace
    "Vos logements visibles, vos locataires au même endroit.",
    "Les résidents les retrouvent dans l’application mobile",
    "Ville, dates, nombre de chambres et distance, en liste ou sur la carte.",
    "Professionnel vérifié ou particulier, avec toutes ses annonces.",
    "Le résident enregistre ses coups de cœur et les envoie à ses proches.",
    "Le dossier est partagé avec la candidature, seulement avec le destinataire choisi.",
    // Prestataires
    "Vos prestataires reçoivent leurs missions sur leur téléphone",
    "Missions, horaires et temps de trajet.",
    "Accès au logement",
    "Ménage pièce par pièce",
    "Photos et signalements",
    "Gestion d’équipe",
    "Devis et factures",
    "Envoyez-la sur le marketplace : les prestataires autour du logement la voient sur la carte",
    // Créateurs
    "Hublify est créé par des particuliers devenus professionnels.",
    "Notre expérience de location étudiante et conciergerie",
  ];
  for (const t of attendus) expect(texte, t).toContain(t);
  // Étiquette en capitales par CSS : on compare sans la casse.
  expect(texte.toLowerCase()).toContain("application prestataire");
  await expect(page.getByRole("link", { name: "Voir la démo" })).toBeVisible();
  expect(texte).not.toMatch(/Hüblify|★/);
  expect(texte).not.toMatch(
    /dans l’UE|Connexion chiffrée|Calendrier et réservations|Espace prestataire|Pensé pour les propriétaires|suivi financier/i,
  );
  for (const alt of [
    "Application Hublify : résultats de recherche d’un bail à Cannes",
    "Application Hublify : fiche d’une annonce",
    "Application prestataire : missions proposées sur la carte du marketplace",
    "Application prestataire : missions du jour",
    "Application prestataire : ménage pièce par pièce",
  ]) {
    await expect(page.getByRole("img", { name: alt })).toHaveCount(1);
  }
  await expect(page.getByRole("img", { name: "Hublify" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Hublify, accueil" }).first()).toBeVisible();
});

test("vitrine mobile : menu du zip, sans bouton d’essai", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const bouton = page.getByRole("button", { name: "Ouvrir le menu" });
  const menu = page.locator("#menu-mobile");
  await expect(async () => {
    await bouton.click();
    await expect(menu).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
  await expect(menu.getByRole("link")).toHaveText([
    "Produit",
    "Fonctionnalités",
    "Tarifs",
    "Ressources",
    "Se connecter",
  ]);
  await expect(menu.getByText("Essayer gratuitement")).toHaveCount(0);
});

test("une route inconnue affiche une vraie 404, sans redirection vers la connexion", async ({
  page,
}) => {
  const reponse = await page.goto("/page-inconnue-xyz");
  expect(reponse?.status()).toBe(404);
  await expect(page).toHaveURL(/\/page-inconnue-xyz$/);
  await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
});

test("un administrateur accède à la vue générale", async ({ page }) => {
  test.skip(
    !process.env["DATABASE_URL"],
    "DATABASE_URL absent : docker compose up -d && npm run db:prepare",
  );
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill("contact@tech-trust.fr");
  // Le champ voisine un bouton « Afficher le mot de passe » : on vise l'input.
  await page.locator('input[name="password"]').fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveURL(/\/vue-generale$/, { timeout: 15_000 });
  await expect(page).toHaveTitle(/Vue générale/, { timeout: 15_000 });
  await expect(page.getByRole("link", { name: "Réservations" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Gérer l’équipe" })).toBeVisible();
});
