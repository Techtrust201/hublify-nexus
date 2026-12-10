import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function ouvrir(page: Page, chemin = "/profil") {
  await page.goto(chemin);
  await expect(page.getByRole("heading", { name: "Mon compte", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
}

async function debordement(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

test("Mon compte : en-tête, onglets de la maquette et menu", async ({ page }) => {
  await connecter(page);
  await ouvrir(page);
  await expect(page).toHaveTitle("Mon compte — Hublify");
  const nav = page.getByRole("navigation", { name: "Rubriques du compte" });
  await expect(nav.getByRole("button")).toHaveText([
    "Informations",
    "Informations de paiement",
    "Notifications",
    "Abonnement",
    "Sécurité",
  ]);
  await expect(nav.getByRole("button", { name: "Informations", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("link", { name: "Mon compte" }).first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Statut du compte" })).toContainText("Particulier");
  await expect(page.getByRole("heading", { name: "Zone sensible" })).toBeVisible();
  await expect(page.getByText(/Vous (administrez|faites partie)/)).toBeVisible();
  await expect(page.getByText("THIERRY")).toHaveCount(0);

  await nav.getByRole("button", { name: "Sécurité" }).click();
  await expect(page).toHaveURL(/onglet=secu/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sessions actives" })).toBeVisible();
  await expect(page.getByText("Session actuelle")).toBeVisible();
  await expect(page.getByText(/sessions? ouvertes?/)).toBeVisible();
  await expect(page.getByText("contact@tech-trust.fr").first()).toBeVisible();
  await page.getByRole("button", { name: "Modifier" }).click();
  await expect(page.getByRole("button", { name: "Fermer" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});

test("Mon compte : fiche société enregistrée et statut Professionnel vérifié", async ({ page }) => {
  await connecter(page);
  await ouvrir(page);
  await page
    .getByRole("group", { name: "Société ou auto-entrepreneur" })
    .getByRole("button", { name: "Oui" })
    .click();

  // La sauvegarde de la réponse « Oui » n'efface pas une saisie faite pendant l'enregistrement.
  await page.getByLabel("Numéro SIRET (14 chiffres)").fill("94251277300015");
  await expect(page.getByText("Réponse enregistrée.").first()).toBeVisible();
  await expect(page.getByLabel("Numéro SIRET (14 chiffres)")).toHaveValue("94251277300015");

  // Vérification sans réseau : un SIRET à la clé fausse est refusé avant tout appel.
  await page.getByRole("button", { name: "✓ Vérifier", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("clé valide");

  await page.getByLabel("Raison sociale").fill("Société de recette");
  await page.getByLabel("SIRET", { exact: true }).fill("94251277300014");
  await page.getByLabel("RCS").fill("RCS Cannes 942 512 773");
  await page.getByLabel("E-mail de contact").fill("pas-un-mail");
  const fiche = page.getByRole("region", { name: "Fiche de la société" });
  await fiche.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("L'e-mail de contact de la société n'est pas valide.")).toBeVisible();
  await page.getByLabel("E-mail de contact").fill("contact@recette.fr");
  await fiche.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Fiche de la société enregistrée.")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Mon compte", level: 1 })).toBeVisible();
  await expect(page.getByLabel("RCS")).toHaveValue("RCS Cannes 942 512 773", { timeout: 15_000 });
  await expect(page.getByLabel("E-mail de contact")).toHaveValue("contact@recette.fr");
  await expect(page.getByRole("region", { name: "Statut du compte" })).toContainText(
    "✓ Professionnel vérifié",
  );

  // Carte professionnelle : contrôle du format seulement.
  await page.getByLabel("N° de carte professionnelle").fill("CPI 0605 2025 000 041 21");
  await page.getByRole("button", { name: "✓ Vérifier le format" }).click();
  await expect(page.getByText(/Format invalide : CPI suivi de 17 chiffres/)).toBeVisible();
  await page.getByLabel("N° de carte professionnelle").fill("cpi06052025000041218");
  await page.getByRole("button", { name: "✓ Vérifier le format" }).click();
  await expect(page.getByText(/Numéro au format officiel/)).toBeVisible();

  // Remise à zéro pour les autres tests.
  await page.getByLabel("Raison sociale").fill("");
  await page.getByLabel("SIRET", { exact: true }).fill("");
  await page.getByLabel("RCS").fill("");
  await page.getByLabel("E-mail de contact").fill("");
  await fiche.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Fiche de la société enregistrée.")).toBeVisible();
});

test("Mon compte : RIB, notifications, abonnement et zone sensible", async ({ page }) => {
  await connecter(page);
  await ouvrir(page, "/profil?onglet=paie");
  await page.getByLabel("Titulaire du compte").fill("Recette SAS");
  await page.getByLabel("IBAN").fill("FR76 3000 4000 0312 3456 7890 144");
  await page.getByRole("button", { name: "Ajouter ce compte" }).click();
  await expect(page.getByRole("alert")).toContainText("IBAN");
  await page.getByLabel("IBAN").fill("FR76 3000 4000 0312 3456 7890 143");
  await page.getByRole("button", { name: "Ajouter ce compte" }).click();
  await expect(page.getByText("FR76 •••• •••• 0143")).toBeVisible();
  await expect(page.getByText("Par défaut")).toBeVisible();
  await page.getByRole("button", { name: "Retirer" }).click();
  await page.getByRole("button", { name: "Retirer" }).last().click();
  await expect(page.getByText("Aucun RIB enregistré pour le moment.")).toBeVisible();

  await page
    .getByRole("navigation", { name: "Rubriques du compte" })
    .getByRole("button", { name: "Notifications" })
    .click();
  const push = page.getByRole("switch", { name: "Push navigateur" });
  const avant = await push.getAttribute("aria-checked");
  await push.click();
  await expect(push).toHaveAttribute("aria-checked", avant === "true" ? "false" : "true");
  await push.click();
  await expect(push).toHaveAttribute("aria-checked", avant ?? "true");
  await expect(page.getByRole("link", { name: "Paramétrage" })).toHaveAttribute(
    "href",
    "/parametrage",
  );

  await page
    .getByRole("navigation", { name: "Rubriques du compte" })
    .getByRole("button", { name: "Abonnement" })
    .click();
  await expect(page.getByRole("region", { name: "Votre abonnement actuel" })).toContainText(
    "Votre abonnement actuel",
  );
  // Redris n'a pas choisi de formule à l'inscription : on en choisit une, elle est retenue.
  const formules = page.getByRole("group", { name: "Formules" });
  await formules.getByRole("button", { name: /Solo/ }).click();
  await expect(formules.getByRole("button", { pressed: true })).toContainText("Formule actuelle");
  await expect(page.getByRole("region", { name: "Votre abonnement actuel" })).toContainText(
    "Hüblify Solo",
  );
  await expect(page.getByRole("link", { name: "Parrainer" })).toHaveAttribute(
    "href",
    "/parrainage",
  );

  await expect(page.getByRole("link", { name: "Supprimer mes données" })).toHaveAttribute(
    "href",
    "/assistance",
  );
  await expect(page.getByRole("link", { name: "Me désabonner" })).toHaveAttribute(
    "href",
    "/assistance",
  );
});

test("Mon compte : mobile 390 px sans débordement", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await ouvrir(page);
  expect(await debordement(page)).toBeLessThanOrEqual(0);
  for (const o of ["Informations de paiement", "Notifications", "Abonnement", "Sécurité"]) {
    await page
      .getByRole("navigation", { name: "Rubriques du compte" })
      .getByRole("button", { name: o })
      .click();
    expect(await debordement(page), o).toBeLessThanOrEqual(0);
  }
});
