import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function ouvrirMessagerie(page: Page) {
  await page.goto("/messagerie");
  await expect(page.getByRole("heading", { name: "Messagerie", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
}

function liste(page: Page) {
  return page.locator('aside[aria-label="Conversations"]');
}

function nomExact(nom: string) {
  return new RegExp(nom.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
}

test("la page Messagerie reprend la maquette", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirMessagerie(page);

  await expect(page).toHaveTitle("Messagerie — Hücasa");
  await expect(page.locator("#contenu-principal h1")).toHaveCount(1);

  const bandeau = page.getByRole("region", { name: "Nouveaux messages" });
  await expect(bandeau).toBeVisible();
  await expect(bandeau.getByText(/^\d+ nouveaux? messages?$/)).toBeVisible();
  await expect(bandeau.getByText(/^(Tout est lu|\d+ conversations? à lire)$/)).toBeVisible();
  await expect(bandeau.getByRole("button", { name: "Contacts" })).toBeVisible();
  const hautBandeau = (await bandeau.boundingBox())?.y ?? 0;
  const hautTitre =
    (await page.getByRole("heading", { name: "Messagerie", level: 1 }).boundingBox())?.y ?? 0;
  expect(hautBandeau, "bandeau au-dessus du titre").toBeLessThan(hautTitre);

  await expect(page.getByText("Toutes les messageries unifiées.")).toBeVisible();
  await expect(page.getByPlaceholder("Rechercher", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Nouveau message" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Messages archivés \(\d+\)$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Messages automatiques" })).toBeVisible();
  // Une seule bascule des archives : elle a quitté l'en-tête du fil.
  await expect(page.getByRole("button", { name: /Messages archivés/ })).toHaveCount(1);
  await expect(page.getByText(/^\d+ non lus?$/)).toBeAttached();

  await expect(page).toHaveURL(/conv=/, { timeout: 15_000 });
  await expect(liste(page).getByRole("button").first()).toBeVisible();
  await expect(page.getByPlaceholder("Écrire un message…")).toBeVisible();
  await page.screenshot({ path: "test-results/messagerie-1440.png" });

  // 1280 px : les libellés des boutons de l'en-tête et de la barre restent entiers.
  await page.setViewportSize({ width: 1280, height: 900 });
  const tronques = await page.evaluate(() => {
    const fautifs: string[] = [];
    const zone = document.querySelector("#contenu-principal");
    for (const el of zone?.querySelectorAll<HTMLElement>("button, h1, p") ?? []) {
      if (el.closest('aside[aria-label="Conversations"]')) continue;
      if (el.offsetParent === null) continue;
      if (getComputedStyle(el).textOverflow === "ellipsis") continue;
      if (el.scrollWidth > el.clientWidth + 1) {
        fautifs.push(
          `${el.tagName} « ${el.textContent?.trim()} » ${el.scrollWidth}/${el.clientWidth}`,
        );
      }
    }
    return fautifs;
  });
  expect(tronques, "aucun libellé tronqué à 1280 px").toEqual([]);
  await page.screenshot({ path: "test-results/messagerie-1280.png" });

  await page.setViewportSize({ width: 390, height: 844 });
  // Mobile : depuis la liste, basculer les archives garde la liste affichée.
  await page.getByRole("button", { name: "Retour à la liste" }).click();
  await expect(liste(page)).toBeVisible();
  await page.getByRole("button", { name: /^Messages archivés \(\d+\)$/ }).click();
  await expect(page.getByRole("button", { name: "Retour aux messages" })).toBeVisible();
  await expect(liste(page)).toBeVisible();
  await expect(page.getByPlaceholder("Écrire un message…")).toBeHidden();
  await page.getByRole("button", { name: "Retour aux messages" }).click();
  await expect(liste(page)).toBeVisible();
  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(debordement).toBeLessThanOrEqual(1);
});

test("Messagerie : recherche, archives, contacts et nouveau message", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirMessagerie(page);
  await expect(page).toHaveURL(/conv=/, { timeout: 15_000 });

  const recherche = page.getByPlaceholder("Rechercher", { exact: true });
  await recherche.fill("zzz-aucune-conversation-zzz");
  await expect(liste(page).getByText("Aucune conversation pour cette recherche.")).toBeVisible();
  await expect(page.getByText("Aucune conversation.", { exact: true })).toBeVisible();
  await recherche.fill("");
  const premiere = liste(page).getByRole("button").first();
  await expect(premiere).toBeVisible();

  const archives = page.getByRole("button", { name: /^Messages archivés \(\d+\)$/ });
  const nb = Number((await archives.innerText()).match(/\((\d+)\)/)?.[1] ?? 0);
  await archives.click();
  const retour = page.getByRole("button", { name: "Retour aux messages" });
  await expect(retour).toHaveAttribute("aria-pressed", "true");
  if (nb === 0) {
    await expect(page.getByText("Aucune conversation.", { exact: true })).toBeVisible();
    await expect(
      page,
      "archives vides : l'URL ne garde pas la conversation de la boîte",
    ).not.toHaveURL(/conv=/);
  } else {
    await expect(page).toHaveURL(/conv=/);
  }
  await retour.click();
  await expect(archives).toBeVisible();

  await page.getByRole("button", { name: "Contacts" }).click();
  const dialogue = page.getByRole("dialog");
  await expect(dialogue.getByRole("heading", { name: "Contacts" })).toBeVisible();
  const contacts = dialogue.getByRole("list", { name: "Liste des contacts" }).getByRole("button");
  expect(await contacts.count()).toBeGreaterThan(0);
  const derniere = contacts.last();
  const nom = (await derniere.locator("span span").first().innerText()).trim();
  await derniere.click();
  await expect(dialogue).toHaveCount(0);
  await expect(page).toHaveURL(/conv=/);
  await expect(page.locator("#contenu-principal").getByText(nom).first()).toBeVisible();

  await page.getByRole("button", { name: "Messages automatiques" }).click();
  await expect(page.getByRole("heading", { name: "Automatisation des messages" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page).toHaveURL(/vue=automatiques/);
  // La bascule des archives ne vit qu'avec le fil : elle ne ferme pas une sous-vue.
  await expect(
    page.getByRole("button", { name: /Messages archivés|Retour aux messages/ }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "+ Nouveau message" }).click();
  await expect(page.getByRole("heading", { name: "Nouveau message" })).toBeVisible();
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(page.getByRole("heading", { name: "Nouveau message" })).toHaveCount(0);
});

test("Messagerie : archiver puis désarchiver la conversation ouverte garde la bonne vue", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirMessagerie(page);
  await expect(page).toHaveURL(/conv=/, { timeout: 15_000 });

  const active = liste(page).locator('[aria-current="true"]');
  await expect(active).toBeVisible();
  const nom = ((await active.innerText()).split("\n")[0] ?? "").trim();
  const convAvant = new URL(page.url()).searchParams.get("conv");
  expect(nom).not.toBe("");

  await page.getByRole("button", { name: "Archiver", exact: true }).click();
  // L'URL quitte la conversation archivée et le fil affiche une autre conversation.
  await expect.poll(() => new URL(page.url()).searchParams.get("conv")).not.toBe(convAvant);
  await expect(liste(page).getByRole("button", { name: new RegExp(nom) })).toHaveCount(0);
  await expect(page.getByPlaceholder("Écrire un message…")).toBeVisible();

  // Elle est bien dans les archives ; on la rouvre puis on la désarchive.
  await page.getByRole("button", { name: /^Messages archivés \(\d+\)$/ }).click();
  const ligne = liste(page).getByRole("button", { name: new RegExp(nom) });
  await ligne.click();
  await expect.poll(() => new URL(page.url()).searchParams.get("conv")).toBe(convAvant);
  await expect(liste(page).locator('[aria-current="true"]')).toContainText(nom);
  await page.getByRole("button", { name: "Désarchiver", exact: true }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get("conv")).not.toBe(convAvant);

  await page.getByRole("button", { name: "Retour aux messages" }).click();
  await expect(liste(page).getByRole("button", { name: new RegExp(nom) })).toBeVisible();
});

test("Messagerie : archiver avec une recherche active ouvre un résultat de la recherche", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirMessagerie(page);
  await expect(page).toHaveURL(/conv=/, { timeout: 15_000 });

  // « a » : au moins deux conversations correspondent dans les données de démonstration.
  await page.getByPlaceholder("Rechercher", { exact: true }).fill("a");
  const boutons = liste(page)
    .getByRole("button", { name: /\S/ })
    .filter({
      hasNot: page.locator("[aria-expanded]"),
    });
  const nb = await boutons.count();
  test.skip(nb < 2, "moins de deux conversations pour la recherche");
  await boutons.first().click();
  const actif = liste(page).locator('[aria-current="true"]');
  const nom = ((await actif.innerText()).split("\n")[0] ?? "").trim();
  await page.getByRole("button", { name: "Archiver", exact: true }).click();
  await expect(liste(page).getByRole("button", { name: new RegExp(nom) })).toHaveCount(0);
  // Le fil et la liste restent d'accord : la conversation ouverte est un résultat visible.
  await expect(liste(page).locator('[aria-current="true"]')).toHaveCount(1);
  await expect(page.getByPlaceholder("Écrire un message…")).toBeVisible();

  // Remise en état : désarchiver pour ne pas modifier les données des autres tests.
  await page.getByRole("button", { name: /^Messages archivés \(\d+\)$/ }).click();
  await liste(page)
    .getByRole("button", { name: new RegExp(nom) })
    .click();
  await page.getByRole("button", { name: "Désarchiver", exact: true }).click();
});

test("Messagerie : une recherche sans résultat ne rouvre pas un fil hors liste", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirMessagerie(page);
  await expect(page).toHaveURL(/conv=/, { timeout: 15_000 });

  const nom = `Hors liste ${Date.now()}`;
  await page.getByRole("button", { name: "+ Nouveau message" }).click();
  await page.getByPlaceholder("Destinataire…").fill(nom);
  await page.getByPlaceholder("Rédigez votre message…").fill("Message de contrôle.");
  await page.getByRole("button", { name: "Envoyer" }).click();
  await expect(page.getByText("Conversation créée.")).toBeVisible();
  await expect(page.getByRole("button", { name: /, ouvrir le profil$/ })).toContainText(nom);

  // Cette conversation est la seule à correspondre : l'archiver vide la liste filtrée.
  await page.getByPlaceholder("Rechercher", { exact: true }).fill(nom);
  await expect(liste(page).getByRole("button", { name: nomExact(nom) })).toBeVisible();
  await expect(
    liste(page)
      .getByRole("button")
      .filter({ hasNot: page.locator("[aria-expanded]") })
      .filter({ hasNotText: /Sélectionner pour supprimer/ }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Archiver", exact: true }).click();
  await expect(liste(page).getByText("Aucune conversation pour cette recherche.")).toBeVisible();
  await expect(page.getByText("Aucune conversation.", { exact: true })).toBeVisible();
  await expect(page.getByPlaceholder("Écrire un message…")).toBeHidden();
  await expect.poll(() => new URL(page.url()).searchParams.get("conv")).toBeNull();

  // Revenir à la boîte depuis les archives, recherche toujours active : état vide, pas de fil caché.
  await page.getByRole("button", { name: /^Messages archivés \(\d+\)$/ }).click();
  await expect(liste(page).getByRole("button", { name: nomExact(nom) })).toBeVisible();
  await page.getByRole("button", { name: "Retour aux messages" }).click();
  await expect(liste(page).getByText("Aucune conversation pour cette recherche.")).toBeVisible();
  await expect(page.getByText("Aucune conversation.", { exact: true })).toBeVisible();
  await expect(page.getByPlaceholder("Écrire un message…")).toBeHidden();
  expect(new URL(page.url()).searchParams.get("conv")).toBeNull();

  // Une sous-vue ouverte sans `conv` ne doit pas se fermer si on change la recherche.
  await page.getByRole("button", { name: "Messages automatiques" }).click();
  await expect(page.getByRole("heading", { name: "Automatisation des messages" })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page).toHaveURL(/vue=automatiques/);
  await page.getByPlaceholder("Rechercher", { exact: true }).fill(`${nom} x`);
  await expect(page.getByRole("heading", { name: "Automatisation des messages" })).toBeVisible();
  await expect(page).toHaveURL(/vue=automatiques/);
  await expect(page).not.toHaveURL(/conv=/);
  await page.getByPlaceholder("Rechercher", { exact: true }).fill(nom);
  await page.getByRole("button", { name: "Retour à la conversation" }).click();
  await expect(page).not.toHaveURL(/vue=automatiques/);

  // Remise en état : supprimer la conversation de test.
  await page.getByRole("button", { name: /^Messages archivés \(\d+\)$/ }).click();
  await liste(page)
    .getByRole("button", { name: nomExact(nom) })
    .click();
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Supprimer" }).click();
  await expect(page.getByText("Conversation supprimée.")).toBeVisible();
});

test("Messagerie : sur mobile, une recherche hors fil courant laisse revenir à la liste", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await ouvrirMessagerie(page);
  await expect(page).toHaveURL(/conv=/, { timeout: 15_000 });
  await expect(page.getByPlaceholder("Écrire un message…")).toBeVisible();

  await page.getByPlaceholder("Rechercher", { exact: true }).fill("zzz-aucun-resultat-zzz");
  await expect(page.getByText("Aucune conversation.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Retour à la liste" }).click();
  await expect(liste(page)).toBeVisible();
  await expect(liste(page).getByText("Aucune conversation pour cette recherche.")).toBeVisible();

  // Après archivage du dernier résultat, effacer la recherche ne doit pas ouvrir un fil
  // et recouvrir la liste.
  const nom = `Mobile liste ${Date.now()}`;
  await page.getByPlaceholder("Rechercher", { exact: true }).fill("");
  await page.getByRole("button", { name: "+ Nouveau message" }).click();
  await page.getByPlaceholder("Destinataire…").fill(nom);
  await page.getByPlaceholder("Rédigez votre message…").fill("Message de contrôle.");
  await page.getByRole("button", { name: "Envoyer" }).click();
  await expect(page.getByText("Conversation créée.")).toBeVisible();
  await expect(page.getByRole("button", { name: /, ouvrir le profil$/ })).toContainText(nom);
  await page.getByPlaceholder("Rechercher", { exact: true }).fill(nom);
  await page.getByRole("button", { name: "Archiver", exact: true }).click();
  await expect(page.getByText("Aucune conversation.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Retour à la liste" }).click();
  await expect(liste(page)).toBeVisible();
  await page.getByPlaceholder("Rechercher", { exact: true }).fill("");
  await expect(liste(page)).toBeVisible();
  await expect(page.getByPlaceholder("Écrire un message…")).toBeHidden();
  expect(new URL(page.url()).searchParams.get("conv")).toBeNull();

  await page.getByRole("button", { name: /^Messages archivés \(\d+\)$/ }).click();
  await liste(page)
    .getByRole("button", { name: nomExact(nom) })
    .click();
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Supprimer" }).click();
  await expect(page.getByText("Conversation supprimée.")).toBeVisible();
});

test("Messagerie : sur mobile, Retour à la liste quitte la sous-vue et montre la liste", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await connecter(page);
  await ouvrirMessagerie(page);
  await expect(page).toHaveURL(/conv=/, { timeout: 15_000 });
  await expect(page.getByPlaceholder("Écrire un message…")).toBeVisible();

  await page.getByRole("button", { name: /, ouvrir le profil$/ }).click();
  await expect(page.getByText("Profil", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/vue=profil/);

  await page.getByPlaceholder("Rechercher", { exact: true }).fill("zzz-aucun-resultat-zzz");
  await expect(page.getByText("Aucune conversation.", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/vue=profil/);

  await page.getByRole("button", { name: "Retour à la liste" }).click();
  await expect(liste(page)).toBeVisible();
  await expect(liste(page).getByText("Aucune conversation pour cette recherche.")).toBeVisible();
  await expect(page).not.toHaveURL(/vue=/);
  await expect(page.getByText("Profil", { exact: true })).toHaveCount(0);
});
