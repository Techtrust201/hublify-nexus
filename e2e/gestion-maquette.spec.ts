import { expect, test, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

const TITRES = [
  "Occupants logements",
  "États des lieux, Inventaire",
  "Documents logements",
  "Prestataires",
  "Propriétaires",
  "Gestion des accès",
];

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function ouvrirGestion(page: Page) {
  await page.goto("/gestion");
  await expect(page.getByRole("heading", { name: "Gestion", level: 1 })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole("list", { name: "Catégories de documents" })).toBeVisible();
}

function cartes(page: Page) {
  return page.getByRole("list", { name: "Catégories de documents" }).locator(":scope > li");
}

async function colonnes(page: Page) {
  const hauts = await cartes(page).evaluateAll((els) =>
    els.map((el) => Math.round(el.getBoundingClientRect().top)),
  );
  return hauts.filter((haut) => haut === hauts[0]).length;
}

test("la page Gestion reprend la maquette", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirGestion(page);

  const bandeau = page.getByRole("region", { name: "Documents obligatoires" });
  await expect(bandeau).toBeVisible();
  await expect(bandeau).toContainText(
    /Tous les documents obligatoires sont à jour\.|documents? obligatoires? manquants?|Aucun logement/,
  );
  const hautBandeau = (await bandeau.boundingBox())?.y ?? 0;
  const hautTitre =
    (await page.getByRole("heading", { name: "Gestion", level: 1 }).boundingBox())?.y ?? 0;
  expect(hautBandeau, "bandeau au-dessus du titre").toBeLessThan(hautTitre);

  await expect(
    page.getByText("Tous les documents de vos logements, classés par catégorie"),
  ).toBeVisible();
  await expect(page.getByPlaceholder("Rechercher un document…")).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Ajouter un document" })).toBeVisible();

  await expect(cartes(page)).toHaveCount(6);
  for (const [i, titre] of TITRES.entries()) {
    const carte = cartes(page).nth(i);
    await expect(carte.getByRole("heading", { name: titre, exact: true })).toBeVisible();
    await expect(carte.getByText(/^\d+ document\(s\)$/)).toBeVisible();
    await expect(carte.getByRole("link", { name: /Accéder aux documents/ })).toBeVisible();
  }
  await expect(page.locator("#contenu-principal img[src^='/staywise/']")).toHaveCount(0);

  expect(await colonnes(page), "6 colonnes en desktop").toBe(6);
  const dims = await cartes(page).evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      const icone = el.querySelector("span[aria-hidden]");
      const ir = icone?.getBoundingClientRect();
      return {
        h: Math.round(r.height),
        icon: ir ? Math.round(ir.width) : 0,
      };
    }),
  );
  for (const d of dims) {
    expect(d.h, "carte au moins aussi haute que la maquette").toBeGreaterThanOrEqual(220);
    expect(d.icon, "icône agrandie").toBeGreaterThanOrEqual(48);
  }
  const basBoutons = await cartes(page)
    .getByRole("link", { name: /Accéder aux documents/ })
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().bottom)));
  expect(new Set(basBoutons).size, "boutons alignés en bas").toBe(1);

  // 1280 px : 6 colonnes encore étroites, le libellé ne doit pas déborder du bouton.
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect.poll(() => colonnes(page)).toBe(6);
  const debordements = await cartes(page)
    .getByRole("link", { name: /Accéder aux documents/ })
    .evaluateAll((els) =>
      els.map((el) => ({
        texte: el.textContent?.trim() ?? "",
        scroll: el.scrollWidth,
        client: el.clientWidth,
      })),
    );
  for (const bouton of debordements) {
    expect(bouton.texte).toBe("Accéder aux documents");
    expect(bouton.scroll, "libellé contenu dans le bouton à 1280 px").toBeLessThanOrEqual(
      bouton.client + 1,
    );
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(() => colonnes(page)).toBe(6);

  await expect(page.getByRole("region", { name: "Activité récente" })).toBeVisible();
  await page.screenshot({ path: "test-results/gestion-1440.png", fullPage: true });

  await page.setViewportSize({ width: 1024, height: 900 });
  await expect.poll(() => colonnes(page)).toBe(3);
  await page.setViewportSize({ width: 700, height: 900 });
  await expect.poll(() => colonnes(page)).toBe(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => colonnes(page)).toBe(1);
  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(debordement).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/gestion-390.png", fullPage: true });
});

test("Gestion : recherche, liens des catégories et documents manquants", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await ouvrirGestion(page);

  const compteur = cartes(page)
    .nth(2)
    .getByText(/^\d+ document\(s\)$/);
  await page.getByPlaceholder("Rechercher un document…").fill("zzz-aucun-resultat-zzz");
  for (let i = 0; i < 6; i++) {
    await expect(cartes(page).nth(i).getByText("0 document(s)")).toBeVisible();
  }
  await page.getByPlaceholder("Rechercher un document…").fill("");
  await expect(compteur).toBeVisible();

  const manquants = page.getByRole("region", { name: "Documents obligatoires" }).locator("details");
  if ((await manquants.count()) > 0) {
    await manquants.locator("summary").click();
    await page.screenshot({ path: "test-results/gestion-manquants.png" });
    const ajouter = manquants.getByRole("button", { name: /^Ajouter / }).first();
    const libelle = (await ajouter.getAttribute("aria-label")) ?? "";
    const [piece = "", logement = ""] = libelle.replace(/^Ajouter /, "").split(" — ");
    await ajouter.click();
    const dialogue = page.getByRole("dialog");
    await expect(dialogue.getByRole("heading", { name: "Ajouter un document" })).toBeVisible();
    await expect(dialogue.getByPlaceholder("ex. DPE - Belleville.pdf")).toHaveValue(
      `${piece} - ${logement}`,
    );
    await expect(dialogue.getByLabel("Logement")).toHaveValue(logement);
    await expect(dialogue.getByLabel("Catégorie")).toHaveValue("logements");
    await dialogue.getByRole("button", { name: "Annuler" }).click();
    await expect(dialogue).toHaveCount(0);
  }

  const destinations: [string, RegExp][] = [
    [
      "Occupants logements",
      /\/documents\?.*vue=residents.*onglet=locataires|onglet=locataires.*vue=residents/,
    ],
    ["États des lieux, Inventaire", /\/documents\?vue=etats/],
    ["Documents logements", /\/documents\?vue=logements/],
    ["Prestataires", /onglet=prestataires/],
    ["Propriétaires", /\/documents\?vue=proprio/],
    ["Gestion des accès", /\/documents\?vue=fiches/],
  ];
  for (const [titre, url] of destinations) {
    await ouvrirGestion(page);
    await page.getByRole("link", { name: `Accéder aux documents — ${titre}` }).click();
    await expect(page, titre).toHaveURL(url);
  }
});
