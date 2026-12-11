import { expect, test } from "@playwright/test";

import { purgerComptesDeTest } from "./nettoyage";

test.skip(
  !process.env["DATABASE_URL"],
  "DATABASE_URL absent : docker compose up -d && npm run db:prepare",
);

// Ces deux parcours créent de vrais comptes : on les retire pour que la base de
// démonstration reste présentable après un passage de la suite.
test.afterAll(purgerComptesDeTest);

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test("une inscription crée un org vide, sans parc Redris", async ({ page }) => {
  test.setTimeout(90_000);
  const suffixe = Date.now().toString(36);
  const email = `adherent.${suffixe}@exemple.test`;

  await page.goto("/inscription");
  await page.locator('input[name="prenom"]').fill("Nina");
  await page.locator('input[name="nom"]').fill("Martin");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill("Hublify-Adherent-2026!");
  await page.locator('input[name="confirmation"]').fill("Hublify-Adherent-2026!");
  await page.locator('input[name="cgu"]').check();
  await page.getByRole("button", { name: "Continuer" }).click();

  await expect(page).toHaveURL((u) => u.pathname === "/vue-generale", { timeout: 20_000 });
  await expect(page.getByText("Suzette")).toHaveCount(0);
  await expect(page.getByText("Sophie Martin")).toHaveCount(0);
});

test("l'invitation n'expose aucun mot de passe et envoie un lien de définition", async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const suffixe = Date.now().toString(36);
  const email = `invitee.${suffixe}@exemple.test`;

  let statut = 0;
  for (let essai = 0; essai < 4; essai += 1) {
    const connexion = await page.request.post("/api/auth/sign-in/email", {
      data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
    });
    statut = connexion.status();
    if (connexion.ok()) break;
    if (statut !== 429) break;
    await page.waitForTimeout(20_000);
  }
  expect(statut, "connexion refusée").toBeLessThan(400);
  await page.goto("/team");
  await expect(page.getByRole("heading", { name: "Team Mate" }).first()).toBeVisible({
    timeout: 15_000,
  });

  await expect(async () => {
    await page.getByRole("button", { name: "Inviter un team mate" }).click();
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  const dialogue = page.getByRole("dialog");
  await expect(dialogue.getByText(/mot de passe temporaire/i)).toHaveCount(0);
  await expect(dialogue.getByText(/aucun mot de passe n'est écrit/i)).toBeVisible();
  await dialogue.getByPlaceholder("Prénom").fill("Inès");
  await dialogue.getByPlaceholder("email@exemple.com").fill(email);
  await dialogue.getByRole("button", { name: "Envoyer l'invitation" }).click();

  await expect(page.getByText(/Mot de passe temporaire/)).toHaveCount(0);
  // Sans fournisseur d'envoi configuré, l'app annonce que le membre est ajouté et
  // que l'e-mail suivra, plutôt que de prétendre un envoi qui n'a pas eu lieu.
  await expect(page.getByText(/Invitation envoyée par e-mail|Membre ajouté/).first()).toBeVisible({
    timeout: 15_000,
  });

  const mails = await page.request.get(`/api/test/mails?destinataire=${encodeURIComponent(email)}`);
  expect(mails.ok()).toBeTruthy();
  const corps = (await mails.json()) as { mails: Array<{ html: string; sujet: string }> };
  expect(corps.mails.length).toBeGreaterThan(0);
  const html = corps.mails[0]?.html ?? "";
  expect(corps.mails[0]?.sujet ?? "").toMatch(/^Invitation Hublify — /);
  expect(html).not.toMatch(/mot de passe temporaire/i);
  expect(html).not.toMatch(/Hublify-[A-Za-z0-9_-]{10,}/);
  expect(JSON.stringify(corps)).not.toContain("motDePasseTemporaire");
  const lien = /href="([^"]*\/reinitialiser-mot-de-passe\?token=[^"]+)"/.exec(html)?.[1];
  expect(lien, "lien de définition du mot de passe").toBeTruthy();

  // L'invité choisit son mot de passe via le lien, sans session administrateur.
  const invite = await browser.newContext();
  const pageInvite = await invite.newPage();
  const cible = new URL(lien ?? "");
  await pageInvite.goto(cible.toString());
  const nouveau = "Invite-Choisi-2026!";
  await pageInvite.locator('input[name="password"]').fill(nouveau);
  await pageInvite.locator('form button[type="submit"]').click();
  await expect(pageInvite).toHaveURL((u) => u.pathname === "/connexion", { timeout: 20_000 });
  // Le mot de passe est bien posé, mais l'accès reste fermé tant que l'admin n'a pas validé.
  const essai = await pageInvite.request.post(`${cible.origin}/api/auth/sign-in/email`, {
    data: { email, password: nouveau },
  });
  expect(essai.status()).toBe(403);
  // Le jeton est à usage unique.
  const rejeu = await pageInvite.request.post(`${cible.origin}/api/auth/reset-password`, {
    data: { token: cible.searchParams.get("token"), newPassword: "Autre-Choix-2026!" },
  });
  expect(rejeu.ok()).toBe(false);
  // Deuxième clic sur le même lien : message clair, pas d'erreur technique.
  await pageInvite.goto(cible.toString());
  await pageInvite.locator('input[name="password"]').fill("Encore-Un-Choix-2026!");
  await pageInvite.locator('form button[type="submit"]').click();
  await expect(pageInvite.getByRole("alert")).toContainText(
    "Ce lien a déjà été utilisé ou a expiré.",
  );
  await expect(pageInvite.getByRole("link", { name: "Mot de passe oublié" })).toBeVisible();
  await invite.close();
});
