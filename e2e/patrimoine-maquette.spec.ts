import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function ouvrirPatrimoine(page: Page) {
  await page.goto("/patrimoines");
  await expect(page.getByRole("heading", { name: "Patrimoine", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await expect(liste(page)).toBeVisible();
}

function liste(page: Page) {
  return page.getByRole("list", { name: "Liste des logements" });
}

function cartes(page: Page) {
  return liste(page).locator(":scope > li");
}

async function colonnes(page: Page) {
  const hauts = await cartes(page).evaluateAll((els) =>
    els.map((el) => Math.round(el.getBoundingClientRect().top)),
  );
  return hauts.filter((haut) => haut === hauts[0]).length;
}

test("la page Patrimoine reprend la maquette", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirPatrimoine(page);

  await expect(page).toHaveTitle("Patrimoine — Hublify");
  await expect(page.locator("#contenu-principal h1")).toHaveCount(1);
  await expect(page.getByText(/^\d+ logements? · \d+ couchages?$/)).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Propriétaire" })).toHaveValue("tous");
  await expect(page.getByPlaceholder("Appartement, adresse ou ville")).toBeVisible();
  await expect(page.getByRole("button", { name: "Immeuble", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Ajouter un logement" })).toBeVisible();

  // Fonctions de l'ancienne page, conservées dans la barre d'actions.
  const actions = page.getByRole("toolbar", { name: "Actions sur les logements" });
  for (const libelle of [
    "Filtres",
    "Supprimer",
    "Exporter en CSV",
    "Annonce",
    "Notation",
    "Ajouter un contrat de gestion",
  ]) {
    await expect(actions.getByRole("button", { name: libelle })).toBeVisible();
  }
  await expect(actions.getByText("Importer")).toBeVisible();
  await expect(page.getByRole("region", { name: "Immeubles" })).toBeVisible();

  const total = await cartes(page).count();
  expect(total, "au moins un logement seedé").toBeGreaterThan(0);
  const carte = cartes(page).first();
  await expect(carte.getByRole("heading", { level: 2 })).toBeVisible();
  await expect(carte.getByRole("checkbox", { name: /^Sélectionner / })).toBeVisible();
  await expect(carte.getByRole("button", { name: /^Copier l'adresse de / })).toBeVisible();
  await expect(carte.getByRole("button", { name: /^Fiche config / })).toBeVisible();
  await expect(carte.getByText(/^(Libre|Loué|En travaux)$/)).toBeVisible();
  await expect(carte.getByText(/^Occupation \S+ :/)).toBeVisible();
  await expect(carte.getByRole("progressbar")).toBeVisible();
  await expect(carte.getByText(/^Canaux :/)).toBeVisible();
  await expect(carte.getByRole("button", { name: "Fiche logement" })).toBeVisible();
  await expect(carte.getByRole("button", { name: "Voir au planning →" })).toBeVisible();
  await expect(carte.getByRole("button", { name: "Voir docs" })).toBeVisible();

  if (total >= 4) expect(await colonnes(page), "4 colonnes en desktop").toBe(4);
  const basBoutons = await cartes(page)
    .getByRole("button", { name: "Fiche logement" })
    .evaluateAll((els) =>
      els.map((el) => ({
        top: Math.round(el.closest("li")?.getBoundingClientRect().top ?? 0),
        bas: Math.round(el.getBoundingClientRect().bottom),
      })),
    );
  const premiereRangee = basBoutons.filter((b) => b.top === basBoutons[0]?.top);
  expect(new Set(premiereRangee.map((b) => b.bas)).size, "boutons alignés en bas").toBe(1);
  await page.screenshot({ path: "test-results/patrimoine-1440.png", fullPage: true });

  // 1280 px : aucun libellé ne déborde de son bouton ni de sa carte.
  await page.setViewportSize({ width: 1280, height: 900 });
  if (total >= 4) await expect.poll(() => colonnes(page)).toBe(4);
  const debordements = await liste(page).evaluate((ul) => {
    const fautifs: string[] = [];
    for (const el of ul.querySelectorAll<HTMLElement>("button, h2, p, label")) {
      if (el.scrollWidth > el.clientWidth + 1) {
        fautifs.push(
          `${el.tagName} « ${el.textContent?.trim()} » ${el.scrollWidth}/${el.clientWidth}`,
        );
      }
    }
    for (const li of ul.children) {
      const r = li.getBoundingClientRect();
      for (const el of li.querySelectorAll<HTMLElement>("button, h2, p")) {
        const e = el.getBoundingClientRect();
        if (e.width > 0 && (e.right > r.right + 1 || e.left < r.left - 1)) {
          fautifs.push(`${el.tagName} « ${el.textContent?.trim()} » hors carte`);
        }
      }
    }
    return fautifs;
  });
  expect(debordements, "aucun libellé tronqué à 1280 px").toEqual([]);
  await page.screenshot({ path: "test-results/patrimoine-1280.png" });

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => colonnes(page)).toBe(1);
  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(debordement).toBeLessThanOrEqual(1);
});

test("Patrimoine : recherche, propriétaire et actions des cartes", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirPatrimoine(page);

  const total = await cartes(page).count();
  const nom = (await cartes(page).first().getByRole("heading", { level: 2 }).innerText()).trim();
  await page.getByPlaceholder("Appartement, adresse ou ville").fill("zzz-aucun-resultat-zzz");
  await expect(cartes(page)).toHaveCount(0);
  await expect(page.getByText("Aucun logement ne correspond à ces filtres.")).toBeVisible();
  await page.getByPlaceholder("Appartement, adresse ou ville").fill(nom.toUpperCase());
  await expect(cartes(page).first().getByRole("heading", { name: nom })).toBeVisible();
  await page.getByPlaceholder("Appartement, adresse ou ville").fill("");
  await expect(cartes(page)).toHaveCount(total);

  const proprietaire = page.getByRole("combobox", { name: "Propriétaire" });
  const options = await proprietaire.locator("option").allTextContents();
  if (options.length > 1) {
    const choisi = options[1] ?? "";
    await proprietaire.selectOption({ label: choisi });
    const n = await cartes(page).count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) {
      await expect(cartes(page).nth(i)).toContainText(`Propriétaire : ${choisi}`);
    }
    await proprietaire.selectOption("tous");
    await expect(cartes(page)).toHaveCount(total);
  }

  // Sélection : le bouton Supprimer de la barre s'active et compte la sélection.
  const supprimer = page
    .getByRole("toolbar", { name: "Actions sur les logements" })
    .getByRole("button", { name: /^Supprimer/ });
  await expect(supprimer).toBeDisabled();
  await cartes(page).first().getByRole("checkbox").check();
  await expect(supprimer).toBeEnabled();
  await expect(supprimer).toHaveText(/Supprimer \(1\)/);
  await cartes(page).first().getByRole("checkbox").uncheck();

  await cartes(page).first().getByRole("button", { name: "Fiche logement" }).click();
  await expect(page.getByRole("dialog").getByText("Lieu ou logement")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await cartes(page)
    .first()
    .getByRole("button", { name: /^Fiche config / })
    .click();
  await expect(page.getByRole("dialog").getByText("Lieu ou Logement")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Immeuble", exact: true }).click();
  await expect(page.getByRole("dialog").getByText("Ajouter un immeuble")).toBeVisible();
  await page.keyboard.press("Escape");

  await cartes(page).first().getByRole("button", { name: "Voir au planning →" }).click();
  await expect(page).toHaveURL(/\/reservations\?vue=planning/);
});

test("fiche logement : « Bail proposé sur la Market Place » est cochée par défaut, même pour un logement existant", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirPatrimoine(page);
  await cartes(page).first().getByRole("button", { name: "Fiche logement" }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByText("Lieu ou logement")).toBeVisible();
  const case_ = dlg.getByTestId("fiche-bail-marketplace");
  await case_.scrollIntoViewIfNeeded();
  await expect(case_).toBeChecked();
  // Décocher puis recocher : l'état suit la case.
  await case_.uncheck();
  await expect(case_).not.toBeChecked();
  await case_.check();
  await expect(case_).toBeChecked();
});
