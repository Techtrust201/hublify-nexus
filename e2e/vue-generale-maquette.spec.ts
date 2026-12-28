import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
  await page.goto("/");
  await expect(page).toHaveTitle(/Vue générale/, { timeout: 20_000 });
}

test("la vue générale reprend la maquette et chaque lien répond", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);

  await expect(page.getByRole("img", { name: "Hücasa" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Vue générale" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Bonjour/ })).toBeVisible();
  const paiements = page.getByRole("button", { name: /Paiements en retard/ });
  await expect(paiements).toBeVisible();
  await paiements.click();
  const tiroirPaiements = page.getByRole("dialog", { name: "Paiements en retard" });
  await expect(tiroirPaiements).toBeVisible();
  await tiroirPaiements.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(tiroirPaiements).toBeHidden();
  await expect(page.getByRole("button", { name: /Check-in \/ Check-out/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Interventions/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Planning" })).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Nouvelle action" })).toBeVisible();

  await page.screenshot({
    path: "test-results/vue-generale-1440.png",
    fullPage: false,
  });
  await page.screenshot({
    path: "/opt/cursor/artifacts/hublify-apres-desktop.png",
    fullPage: false,
  });

  const liens = [
    ["/reservations", "Réservations"],
    ["/gestion", "Gestion"],
    ["/patrimoines", "Patrimoine"],
    ["/messagerie", "Messagerie"],
    ["/analyse", "Analyse"],
    ["/formations/se-former", "Se former"],
    ["/formations/utiliser", "Masterclass"],
    ["/assistance", "Contact 24/24h"],
    ["/parrainage", "Parrainage"],
    ["/prise-en-main", "Prise en main Hücasa"],
    ["/outils", "Outils"],
    ["/team", "Gérer l’équipe"],
  ] as const;

  for (const [url, nom] of liens) {
    await page.goto("/");
    await page.getByRole("link", { name: nom, exact: true }).first().click();
    await expect(page).toHaveURL(new RegExp(url.replaceAll("/", "\\/")), { timeout: 15_000 });
  }

  await page.goto("/");
  await expect(async () => {
    await page.getByRole("button", { name: "Compte gestionnaire" }).click();
    await expect(page.getByRole("menuitem", { name: "Prestataires" })).toBeVisible({
      timeout: 2_000,
    });
  }).toPass({ timeout: 15_000 });
  await page.keyboard.press("Escape");

  await expect(async () => {
    await page.getByRole("button", { name: "Voir les alertes" }).click();
    await expect(page.getByRole("dialog", { name: "Alertes" })).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  await page.keyboard.press("Escape");

  await expect(async () => {
    await page.getByRole("button", { name: "Compte gestionnaire" }).click();
    await expect(page.getByRole("menuitem", { name: "Se déconnecter" })).toBeVisible({
      timeout: 2_000,
    });
  }).toPass({ timeout: 15_000 });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /Check-in \/ Check-out/ }).click();
  await expect(page.getByRole("dialog", { name: "Check-in / Check-out" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Check-in / Check-out" })).toBeHidden();

  await page.getByRole("button", { name: "+ Nouvelle action" }).click();
  const dialogue = page.getByRole("dialog", { name: "Nouvelle action" });
  await expect(dialogue).toBeVisible();
  await dialogue.getByRole("button", { name: "Fermer", exact: true }).click();
  await expect(dialogue).toBeHidden();
  await page.getByRole("button", { name: "+ Nouvelle action" }).click();
  await expect(dialogue).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialogue).toBeHidden();

  const mission = page
    .locator("#planning .overflow-auto button, #planning [role='grid'] button")
    .filter({ hasText: /Ménage|Prestation/ })
    .first();
  if (await mission.isVisible().catch(() => false)) {
    await mission.click();
    await expect(page.getByText("En détails")).toBeVisible();
    await expect(page.getByRole("button", { name: /Prestation/ })).toBeVisible();
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/vue-generale-390.png", fullPage: false });
  await page.screenshot({
    path: "/opt/cursor/artifacts/hublify-apres-mobile.png",
    fullPage: false,
  });
  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(debordement).toBeLessThanOrEqual(1);

  for (const chemin of ["/", "/gestion", "/planning", "/outils"]) {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(chemin);
    // Connecté, « / » mène aussi au back-office : menu de la maquette en largeur étroite.
    await expect(page.getByTestId("barre-nav-mobile")).toBeVisible();
    const largeur = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(largeur, chemin).toBeLessThanOrEqual(1);
  }
});

test("chaque page du back-office n'a qu'un seul titre", async ({ page }) => {
  test.setTimeout(120_000);
  await connecter(page);
  for (const chemin of [
    "/reservations",
    "/gestion",
    "/patrimoines",
    "/messagerie",
    "/analyse",
    "/outils",
    "/team",
    "/parrainage",
    "/outils/debuter",
    "/prise-en-main",
    "/profil",
  ]) {
    await page.goto(chemin);
    await expect(page.locator("#contenu-principal h1"), chemin).toHaveCount(1, { timeout: 20_000 });
  }
});

test("la vue générale montre la carte Bienvenue et les onglets Planning et Tarifs", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await connecter(page);
  await page.goto("/");
  await page.evaluate(() => {
    for (const cle of Object.keys(localStorage)) {
      if (cle.startsWith("hublify.bienvenue.masquee.")) localStorage.removeItem(cle);
    }
  });
  await page.reload();
  await expect(page).toHaveTitle(/Vue générale/, { timeout: 20_000 });

  const carte = page.getByRole("region", { name: "Bienvenue sur Hücasa" });
  await expect(carte.getByRole("heading", { name: "Bienvenue sur Hücasa" })).toBeVisible();
  await expect(carte.getByText(/\/6 terminées/)).toBeVisible();
  for (const titre of [
    "Ajouter votre premier logement",
    "Définir la période de location",
    "Connecter vos canaux de réservation",
    "Configurer vos messages automatiques",
    "Inviter un team mate",
    "Créer votre première réservation",
  ]) {
    await expect(carte.getByText(titre)).toBeVisible();
  }

  await carte.getByRole("button", { name: "Masquer" }).click();
  await expect(carte).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Bienvenue sur Hücasa" })).toHaveCount(0);
  await page.goto("/outils/debuter");
  await page.getByRole("link", { name: "Afficher la carte Bienvenue" }).click();
  await expect(page.getByRole("heading", { name: "Bienvenue sur Hücasa" })).toBeVisible();

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("tab", { name: "Planning", selected: true })).toBeVisible();
  const debordements = await page.locator("[data-barre-outils='planning']").evaluate((barre) => {
    const host = barre.getBoundingClientRect();
    return [...barre.querySelectorAll("button, a")].flatMap((el) => {
      const boite = el.getBoundingClientRect();
      const nom = (el.textContent ?? "").trim() || el.getAttribute("aria-label") || "contrôle";
      const fautes: string[] = [];
      if (boite.right > host.right + 1 || boite.left < host.left - 1) fautes.push(`déborde ${nom}`);
      if (el.scrollWidth > el.clientWidth + 1) fautes.push(`texte coupé ${nom}`);
      if (boite.height > 44) fautes.push(`plusieurs lignes ${nom}`);
      return fautes;
    });
  });
  expect(debordements).toEqual([]);

  await expect(page.getByRole("tab", { name: "Planning", selected: true })).toBeVisible();
  await page.getByRole("tab", { name: "Tarifs" }).click();
  await expect(page.getByRole("tab", { name: "Tarifs", selected: true })).toBeVisible();
  const barreTarifs = page.locator("[data-barre-outils='planning']");
  await expect(barreTarifs.getByRole("checkbox", { name: "Check-in" })).toHaveCount(0);
  await expect(barreTarifs.getByRole("button", { name: "Événements locaux" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Règle automatique de promotion" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Réservations" })).toHaveCount(0);
  await expect(
    page.getByPlaceholder("Rechercher par prestataire, voyageur ou appartement…"),
  ).toBeVisible();
});
