import { expect, test, type Page } from "@playwright/test";
import { MESSAGE_ECHEC_ENVOI_RESET, texteLienValable } from "@/lib/duree-lien-mot-de-passe";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(
  !process.env["DATABASE_URL"] || !MOT_DE_PASSE,
  "DATABASE_URL ou mot de passe démo absent",
);

async function debordement(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

async function connecter(page: Page, email: string) {
  await expect(async () => {
    await page.context().clearCookies();
    await page.goto("/connexion");
    await expect(page.getByRole("button", { name: "Se connecter" })).toBeEnabled();
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.locator('input[name="password"]').fill(MOT_DE_PASSE);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).not.toHaveURL(/connexion/, { timeout: 8_000 });
  }).toPass({ timeout: 40_000 });
}

async function demarrerPortail(page: Page) {
  await expect(page.getByRole("heading", { name: /Bonjour|Ma Journée/ })).toBeVisible();
}

test.describe("pages publiques", () => {
  for (const viewport of [
    { nom: "390", width: 390, height: 844 },
    { nom: "360", width: 360, height: 740 },
  ]) {
    test(`parcours ${viewport.nom}`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const pages = [
        ["/", /Tous vos biens/],
        ["/faq", /Questions fréquemment posées/],
        ["/cgv", /Conditions de vente/],
        ["/inscription", /Créer un compte/],
        ["/connexion", /Se connecter/],
        ["/mot-de-passe-oublie", /Mot de passe oublié/],
      ] as const;
      for (const [route, titre] of pages) {
        await page.goto(route);
        await expect(page.getByRole("heading", { name: titre }).first()).toBeVisible();
        expect(await debordement(page)).toBeLessThanOrEqual(1);
      }
      await page.goto("/cgv");
      await expect(page.getByText(/maquette|frame |Stripe/i)).toHaveCount(0);
      await expect(page.getByText("sans engagement", { exact: false })).toBeVisible();
      await page.goto("/");
      await page.getByRole("link", { name: "Blog" }).click();
      await expect(page).toHaveURL(/\/blog/);
      await expect(page.getByRole("heading", { name: "Notes de gestion" })).toBeVisible();
      await page.goto("/");
      await expect(page.getByRole("link", { name: "Tarifs" }).first()).toBeVisible();
      await page.getByRole("link", { name: "Tarifs" }).first().click();
      await expect(page.locator("#tarifs")).toBeInViewport();
    });
  }

  test("ordinateur : pages publiques sans débordement", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const route of [
      "/",
      "/faq",
      "/cgv",
      "/inscription",
      "/connexion",
      "/mot-de-passe-oublie",
    ]) {
      await page.goto(route);
      expect(await debordement(page)).toBeLessThanOrEqual(1);
    }
    await page.goto("/");
    await page.getByRole("link", { name: "Tarifs" }).first().click();
    await expect(page.locator("#tarifs")).toBeInViewport();
  });

  test("la liste bailleurs survit au rechargement", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const email = `liste.${Date.now().toString(36)}@exemple.test`;
    await page.goto("/");
    const inscrire = page.getByRole("button", { name: "S'inscrire à la liste" });
    await expect(inscrire).toBeEnabled();
    await page.locator("#liste-bailleurs").fill(email);
    // Délai minimal anti-robot (DELAI_MINIMAL_MS) : un envoi immédiat est ignoré.
    await page.waitForTimeout(2200);
    await inscrire.click();
    await expect(page.getByText("Inscription enregistrée")).toBeVisible();
    await page.reload();
    const mails = await page.request.get(
      `/api/test/mails?destinataire=${encodeURIComponent(email)}`,
    );
    expect(mails.ok()).toBeTruthy();
    const corps = (await mails.json()) as { mails: unknown[] };
    expect(corps.mails.length).toBeGreaterThan(0);
  });

  test("liste bailleurs : le champ piège n'archive rien", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const email = `piege.${Date.now().toString(36)}@exemple.test`;
    await page.goto("/");
    const inscrire = page.getByRole("button", { name: "S'inscrire à la liste" });
    await expect(inscrire).toBeEnabled();
    await page.locator("#liste-bailleurs").fill(email);
    await page.locator("#liste-bailleurs-site").fill("https://spam.exemple.test", { force: true });
    await page.waitForTimeout(2200);
    await inscrire.click();
    await expect(page.getByText("Inscription enregistrée")).toBeVisible();
    const mails = await page.request.get(
      `/api/test/mails?destinataire=${encodeURIComponent(email)}`,
    );
    const corps = (await mails.json()) as { mails: unknown[] };
    expect(corps.mails).toHaveLength(0);
  });

  test("mot de passe oublié confirme l'envoi", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/mot-de-passe-oublie");
    await expect(page.getByText(texteLienValable())).toBeVisible();
    // Adresse inconnue : Better Auth n'appelle pas sendResetPassword, message neutre.
    await page.getByLabel("Adresse e-mail").fill("inconnu.nexistepas@exemple.test");
    await page.getByRole("button", { name: "Envoyer le lien de réinitialisation" }).click();
    await expect(page.getByText(/Si le compte existe/)).toBeVisible();
    await expect(page.getByText(MESSAGE_ECHEC_ENVOI_RESET)).toHaveCount(0);
  });

  test("mot de passe oublié reste neutre pour une adresse connue", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/mot-de-passe-oublie");
    await expect(page.getByText(texteLienValable())).toBeVisible();
    // Compte seed : même message et pas d'erreur visible, même si l'envoi échoue.
    await page.getByLabel("Adresse e-mail").fill("amelie.dubois@hublify.app");
    await page.getByRole("button", { name: "Envoyer le lien de réinitialisation" }).click();
    await expect(page.getByText(/Si le compte existe/)).toBeVisible();
    await expect(page.getByText(MESSAGE_ECHEC_ENVOI_RESET)).toHaveCount(0);
  });

  test("mot de passe oublié affiche une erreur quand l'API échoue", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/auth/request-password-reset", async (route) => {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ message: MESSAGE_ECHEC_ENVOI_RESET }),
      });
    });
    await page.goto("/mot-de-passe-oublie");
    await page.getByLabel("Adresse e-mail").fill("amelie.dubois@hublify.app");
    await page.getByRole("button", { name: "Envoyer le lien de réinitialisation" }).click();
    await expect(page.getByText(MESSAGE_ECHEC_ENVOI_RESET)).toBeVisible();
    await expect(page.getByText(/Si le compte existe, un e-mail a été envoyé/)).toHaveCount(0);
  });
});

test.describe("portails", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("locataire : onglets, note, retour et déconnexion", async ({ page }) => {
    test.setTimeout(90_000);
    const note = `Note mobile ${Date.now().toString(36)}`;
    await connecter(page, "jean.martin@hublify.app");
    await page.goto("/espace");
    await demarrerPortail(page);
    await expect(page.getByRole("heading", { name: /Bonjour/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Commencer" })).toHaveCount(0);
    await page.getByRole("link", { name: "Agenda" }).click();
    await expect(page.getByRole("heading", { name: "Calendrier" })).toBeVisible();
    expect(await debordement(page)).toBeLessThanOrEqual(1);
    await page.goBack();
    await expect(page).toHaveURL(/\/espace\/?$/);

    await page.getByRole("button", { name: "Ajouter" }).click();
    await page.getByRole("button", { name: "Ajouter une note dans le calendrier" }).click();
    await page.getByLabel("Note du calendrier").fill(note);
    await page.getByRole("button", { name: "Enregistrer la note" }).click();
    await expect(page.getByText(note)).toBeVisible();
    await page.reload();
    await expect(page.getByText(note)).toBeVisible();
    await page.getByRole("button", { name: "Supprimer" }).click();

    await page.goto("/espace/documents");
    await page.getByRole("button", { name: /Ma location/ }).click();
    await page.goBack();
    await expect(page).toHaveURL(/\/espace\/documents\/?$/);

    await page.goto("/espace");
    await page.getByRole("button", { name: "Mon profil" }).click();
    await page.getByRole("button", { name: "Se déconnecter" }).click();
    await expect(page.getByRole("heading", { name: "Se connecter" })).toBeVisible();
  });

  test("voyageur : pré-check-in conservé", async ({ page }) => {
    test.setTimeout(90_000);
    await connecter(page, "sophie.martin@hublify.app");
    await page.goto("/espace");
    await demarrerPortail(page);
    await page.getByRole("button", { name: "Ajouter" }).click();
    await page.getByRole("button", { name: "Préparer mon arrivée" }).click();
    await page.getByRole("button", { name: "Continuer" }).click();
    await expect(page.getByRole("heading", { name: "Formulaire de check-in" })).toBeVisible();
    const identite = page.getByLabel("Identité");
    const avant = await identite.inputValue();
    await identite.fill("Sophie Martin mobile");
    await page.getByRole("button", { name: "Envoyer" }).click();
    await expect(page.getByText("Pré-checkin envoyé")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Identité")).toHaveValue("Sophie Martin mobile");
    await page.getByLabel("Identité").fill(avant || "Sophie Martin");
    await page.getByRole("button", { name: "Envoyer" }).click();
    await expect(page.getByText("Pré-checkin envoyé")).toBeVisible();
  });

  test("propriétaire : espace utile, note et messages", async ({ page }) => {
    test.setTimeout(90_000);
    await connecter(page, "pierre.moreau@hublify.app");
    await page.goto("/espace");
    await expect(page.getByText("plus tard")).toHaveCount(0);
    await demarrerPortail(page);
    await expect(page.getByRole("heading", { name: /Bonjour/ })).toBeVisible();
    expect(await debordement(page)).toBeLessThanOrEqual(1);
    await page.getByRole("button", { name: "Ajouter" }).click();
    await expect(page.getByRole("button", { name: "Voir les loyers" })).toBeVisible();
    await page.getByRole("button", { name: "Contacter le gestionnaire" }).click();
    await expect(page.getByRole("heading", { name: "Messagerie" })).toBeVisible();
  });

  test("prestataire : missions depuis le menu", async ({ page }) => {
    test.setTimeout(90_000);
    await connecter(page, "lucas.menage@hublify.app");
    await page.goto("/espace");
    await expect(page.getByRole("heading", { name: "Ma Journée" })).toBeVisible();
    await demarrerPortail(page);
    await page.getByRole("button", { name: "Ajouter" }).click();
    await page.getByRole("button", { name: "Rapport d'intervention" }).click();
    await expect(page).toHaveURL(/\/espace\/missions/);
    expect(await debordement(page)).toBeLessThanOrEqual(1);
  });
});

test.describe("gestionnaire mobile", () => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 360, height: 740 },
  ]) {
    test(`navigation et réservations ${viewport.width}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize(viewport);
      await connecter(page, "amelie.dubois@hublify.app");
      await page.goto("/");
      // Menu de la maquette en largeur étroite : bandeau blanc en haut, entrées qui défilent.
      const barre = page.getByTestId("barre-nav-mobile");
      await expect(barre).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole("button", { name: "Ouvrir la navigation" })).toHaveCount(0);
      await expect(page.getByRole("navigation", { name: "Navigation rapide" })).toHaveCount(0);
      const patrimoine = barre.getByRole("link", { name: "Patrimoine", exact: true });
      await patrimoine.scrollIntoViewIfNeeded();
      await patrimoine.click();
      await expect(page).toHaveURL(/\/patrimoines/);
      await page.goto("/");
      await expect(page.getByTestId("barre-nav-mobile")).toBeVisible({ timeout: 20_000 });

      // Le bandeau s'hydrate après la redirection vers /vue-generale : on réessaie l'ouverture.
      await expect(async () => {
        await page.getByRole("button", { name: "Voir les alertes" }).click();
        await expect(page.getByRole("dialog", { name: "Alertes" })).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 20_000 });
      await page.keyboard.press("Escape");

      for (const route of ["/reservations", "/messagerie", "/analyse", "/documents"]) {
        await page.goto(route);
        await expect(page).toHaveURL(new RegExp(route));
        expect(await debordement(page)).toBeLessThanOrEqual(1);
      }

      await page.goto("/reservations");
      const fiche = page.getByRole("button", { name: /Sophie Martin|Jean Martin/ }).first();
      if (await fiche.isVisible().catch(() => false)) {
        await fiche.click();
        const dialogue = page.getByRole("dialog");
        if (await dialogue.isVisible().catch(() => false)) {
          await page.keyboard.press("Escape");
          await expect(dialogue).toBeHidden();
        }
      }
    });
  }
});
