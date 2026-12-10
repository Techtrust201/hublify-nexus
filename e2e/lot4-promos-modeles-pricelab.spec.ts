import { expect, test, type Locator, type Page } from "@playwright/test";
import { Pool } from "pg";

/**
 * 10 h, heure de Paris (été : UTC+2), quel que soit le fuseau de la machine : `new Date(a, m, j, 10)`
 * suit le fuseau local, et la CI tourne en UTC (les seuils de promotion se comptent en heures).
 */
const paris = (annee: number, mois: number, jour: number) =>
  new Date(
    `${annee}-${String(mois).padStart(2, "0")}-${String(jour).padStart(2, "0")}T10:00:00+02:00`,
  );

// Écarts lot 4 : promotion configurable (seuil en heures, heure d'arrivée de la fiche lieu), modèle
// de règle enregistré puis appliqué ailleurs, report sur N+1, Price Lab (état vide et données),
// barre « Bail · X €/mois CC » (Tarifs et vue Mois) et légende. Juin 2027 : aucune règle de la
// démonstration n'y est active. Date figée au 10 juin 2027, 10 h (Paris).
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
const ALPHA = "e2e-l4-alpha"; // fiche lieu : arrivée à 18:00
const BRAVO = "e2e-l4-bravo"; // pas d'heure d'arrivée : secours 15:00
const CHARLIE = "e2e-l4-charlie"; // bail, loyer 650 € + 50 € de charges
const DELTA = "e2e-l4-delta"; // bail, loyer absent
const IDS = [ALPHA, BRAVO, CHARLIE, DELTA];
const MARQUE = "E2E L4";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function avecBase<T>(fn: (pool: Pool) => Promise<T>): Promise<T | undefined> {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) return undefined;
  const pool = new Pool({ connectionString });
  try {
    return await fn(pool);
  } finally {
    await pool.end();
  }
}

let orgId = "";
let promotionsAvant: unknown[] = [];
let reglagesAvant: unknown[] = [];

async function nettoyer(pool: Pool) {
  await pool.query(`delete from public.regles where nom like 'E2E L4%'`);
  await pool.query(`delete from public.modeles_regles where nom like 'E2E L4%'`);
  await pool.query(`delete from public.reservations_dossier where id like 'e2e-l4-%'`);
  await pool.query(`delete from public.dates_bloquees where id like 'e2e-l4-%'`);
  await pool.query(`delete from public.biens where id = any($1::text[])`, [IDS]);
}

test.beforeAll(async () => {
  await avecBase(async (pool) => {
    orgId =
      (
        await pool.query<{ org_id: string }>(
          `select org_id::text from public.biens where id = 'lavandrix'`,
        )
      ).rows[0]?.org_id ?? "";
    await nettoyer(pool);
    promotionsAvant = (
      await pool.query(
        `select coalesce(json_agg(p), '[]'::json) as j from public.promotions_auto p where org_id = $1::uuid`,
        [orgId],
      )
    ).rows[0].j;
    reglagesAvant = (
      await pool.query(
        `select coalesce(json_agg(p), '[]'::json) as j from public.promotions_reglages p where org_id = $1::uuid`,
        [orgId],
      )
    ).rows[0].j;
    await pool.query(`delete from public.promotions_auto where org_id = $1::uuid`, [orgId]);
    await pool.query(`delete from public.promotions_reglages where org_id = $1::uuid`, [orgId]);
    await pool.query(
      `insert into public.biens (org_id, id, nom, base_nuit, adresse, initiales, fiche) values
         ($1::uuid, $2, 'E2E L4 Alpha', 100, '1 boulevard de la Croisette, 06400 Cannes', 'EA', '{"heureArrivee":"18:00"}'::jsonb),
         ($1::uuid, $3, 'E2E L4 Bravo', 100, 'Rue Forville, 06400 Cannes', 'EB', '{}'::jsonb),
         ($1::uuid, $4, 'E2E L4 Charlie', 100, 'Rue d''Antibes, 06400 Cannes', 'EC',
            '{"typeLoyer":"classique","loyerHorsCharges":"650","charges":"50"}'::jsonb),
         ($1::uuid, $5, 'E2E L4 Delta', 100, 'Rue Meynadier, 06400 Cannes', 'ED', '{"bailMarketplace":false}'::jsonb)`,
      [orgId, ALPHA, BRAVO, CHARLIE, DELTA],
    );
    // Bail du 12 au 16 juin pour Charlie et Delta ; Alpha est ouvert en saisonnier tout juin
    // (l'organisation utilise alors des périodes : Price Lab compte les nuits hors période).
    for (const [bien, motif, debut, fin] of [
      [CHARLIE, "Ouverture BAIL", 12, 16],
      [DELTA, "Ouverture BAIL", 12, 16],
      [ALPHA, "Ouverture SAISON", 1, 30],
    ] as const) {
      for (let j = debut; j <= fin; j++) {
        const jour = `2027-06-${String(j).padStart(2, "0")}`;
        await pool.query(
          `insert into public.dates_bloquees (org_id, id, bien_id, jour, motif, note)
           values ($1::uuid, $2, $3, $4::date, $5, 'E2E L4')`,
          [orgId, `e2e-l4-${bien}-${jour}`, bien, jour, motif],
        );
      }
    }
    // Alpha : 27 nuits réservées sur 30 en juin (1er → 28 juin).
    await pool.query(
      `insert into public.reservations_dossier (org_id, id, bien_id, occupant, arrivee, depart, statut, type_sejour)
       values ($1::uuid, 'e2e-l4-resa-alpha', $2, 'E2E L4 Voyageur', '2027-06-01', '2027-06-28', 'Confirmé', 'Location saisonnière')`,
      [orgId, ALPHA],
    );
  });
});

// Les promotions de ce fichier ne servent qu'au premier test : on repart à zéro pour les suivants.
test.afterEach(async () => {
  await avecBase((pool) =>
    pool.query(`delete from public.promotions_auto where org_id = $1::uuid`, [orgId]),
  );
});

test.afterAll(async () => {
  await avecBase(async (pool) => {
    await nettoyer(pool);
    await pool.query(`delete from public.promotions_auto where org_id = $1::uuid`, [orgId]);
    await pool.query(`delete from public.promotions_reglages where org_id = $1::uuid`, [orgId]);
    await pool.query(
      `insert into public.promotions_auto select * from json_populate_recordset(null::public.promotions_auto, $1::json)`,
      [JSON.stringify(promotionsAvant)],
    );
    await pool.query(
      `insert into public.promotions_reglages select * from json_populate_recordset(null::public.promotions_reglages, $1::json)`,
      [JSON.stringify(reglagesAvant)],
    );
  });
});

async function connecter(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function ouvrirTarifs(
  page: Page,
  vue: "5 jours" | "Mois" = "5 jours",
  date = paris(2027, 6, 10),
) {
  await page.clock.setFixedTime(date);
  await page.goto("/tarifs");
  await expect(page.getByTestId("parametrage-annonce")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: vue, exact: true }).first().click();
  await expect(page.locator(`[data-ligne-tarifs="${ALPHA}"]`)).toBeVisible({ timeout: 20_000 });
}

const cellule = (page: Page, bien: string, jour: string) =>
  page.locator(`[data-case-tarif="${bien}|${jour}"]`);
const prix = (c: Locator) => c.getByTestId("prix-nuit");
const normal = (s: string | null) => (s ?? "").replace(/[\u202f\u00a0]/g, " ").trim();

test("promotion configurable : seuil en heures, heure d'arrivée lue dans la fiche lieu", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await connecter(page);
  await ouvrirTarifs(page);
  // Sans règle : prix standard partout (Alpha arrive à 18:00, Bravo à 15:00 par défaut).
  await expect(prix(cellule(page, ALPHA, "2027-06-11"))).toHaveText("100€");
  await expect(prix(cellule(page, BRAVO, "2027-06-11"))).toHaveText("100€");

  await page.getByRole("button", { name: /Règle automatique de promotion/ }).click();
  const fenetre = page.getByTestId("regle-promotion");
  await fenetre.getByLabel("Condition de déclenchement").selectOption({ label: "Dernière minute" });
  const phrase = fenetre.getByTestId("phrase-condition");
  // Le préréglage remplit la phrase ; chaque seuil reste modifiable, en heures.
  await expect(phrase.getByLabel("Délai avant l'arrivée")).toHaveValue("72");
  await expect(phrase.getByLabel("Unité du délai")).toHaveValue("heures");
  await expect(phrase.getByLabel("Sens du délai")).toHaveValue("au_plus");
  await phrase.getByLabel("Délai avant l'arrivée").fill("36");
  await fenetre.getByLabel("Pourcentage de réduction").fill("10");
  await fenetre.getByRole("button", { name: "Ajouter la règle" }).click();
  await expect(fenetre.getByTestId("regles-definies")).toContainText("36 h");
  await fenetre.getByRole("button", { name: "Appliquer" }).click();
  await expect(fenetre).toHaveCount(0);

  // 10 juin 10:00 → arrivée le 11 : Alpha 32 h (18:00), Bravo 29 h (15:00 de secours) : ≤ 36 h.
  await expect(prix(cellule(page, ALPHA, "2027-06-11"))).toHaveText("90€");
  await expect(prix(cellule(page, BRAVO, "2027-06-11"))).toHaveText("90€");
  // Le 12 : 56 h et 53 h, hors seuil.
  await expect(prix(cellule(page, ALPHA, "2027-06-12"))).toHaveText("100€");

  // Seuil ramené à 30 h : seule l'arrivée à 15:00 (29 h) reste dans le seuil, celle de 18:00 (32 h) sort.
  await page.getByRole("button", { name: /Règle automatique de promotion/ }).click();
  await fenetre.getByRole("button", { name: /Modifier la règle Dernière minute/ }).click();
  await fenetre.getByTestId("phrase-condition").getByLabel("Délai avant l'arrivée").fill("30");
  await fenetre.getByRole("button", { name: "Mettre à jour la règle" }).click();
  await fenetre.getByRole("button", { name: "Appliquer" }).click();
  await expect(fenetre).toHaveCount(0);
  await expect(prix(cellule(page, ALPHA, "2027-06-11"))).toHaveText("100€");
  await expect(prix(cellule(page, BRAVO, "2027-06-11"))).toHaveText("90€");

  await expect
    .poll(async () => {
      const r = await avecBase((pool) =>
        pool.query<{ condition: unknown; pourcentage: number }>(
          `select condition, pourcentage from public.promotions_auto where org_id = $1::uuid`,
          [orgId],
        ),
      );
      return r?.rows ?? [];
    })
    .toEqual([
      {
        condition: { genre: "delai", sens: "au_plus", valeur: 30, unite: "heures" },
        pourcentage: -10,
      },
    ]);
});

async function verifierFenetreDansEcran(page: Page, largeur: number, hauteur: number) {
  await page.setViewportSize({ width: largeur, height: hauteur });
  await page.waitForTimeout(600); // fin de l'animation d'ouverture
  const fenetre = page.getByTestId("regle-promotion");
  await expect(fenetre).toBeVisible();
  const boite = await fenetre.boundingBox();
  expect(boite, "fenêtre mesurée").not.toBeNull();

  expect(boite!.y, `haut de la fenêtre (${largeur}×${hauteur})`).toBeGreaterThanOrEqual(0);
  expect(boite!.y + boite!.height, `bas de la fenêtre (${largeur}×${hauteur})`).toBeLessThanOrEqual(
    hauteur + 0.5,
  );
  for (const nom of ["Annuler", "Appliquer"]) {
    const bouton = fenetre.getByRole("button", { name: nom, exact: true });
    await expect(bouton, `${nom} visible`).toBeInViewport({ ratio: 1 });
  }
  return boite!;
}

test("fenêtre de promotion : hauteur bornée à l'écran, contenu défilant, boutons visibles (1440×900 et mobile)", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await connecter(page);
  await ouvrirTarifs(page);
  await page.getByRole("button", { name: /Règle automatique de promotion/ }).click();
  const fenetre = page.getByTestId("regle-promotion");
  const corps = fenetre.getByTestId("regle-promotion-corps");

  // 1440×900 : la fenêtre tient dans l'écran, entière.
  await verifierFenetreDansEcran(page, 1440, 900);

  // Écran bas (portable) : le contenu défile, les boutons restent visibles.
  await verifierFenetreDansEcran(page, 1440, 560);
  const defile = await corps.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
  expect(defile, "le contenu défile sur un écran bas").toBe(true);
  await corps.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await expect(fenetre.getByRole("button", { name: "Appliquer", exact: true })).toBeInViewport({
    ratio: 1,
  });

  // Mobile.
  for (const [l, h] of [
    [390, 844],
    [360, 640],
  ] as const) {
    await verifierFenetreDansEcran(page, l, h);
    const b = await fenetre.boundingBox();
    expect(b!.x).toBeGreaterThanOrEqual(0);
    expect(b!.x + b!.width).toBeLessThanOrEqual(l + 0.5);
  }
});

async function selectionnerEtOuvrirPanneau(page: Page, bien: string, jours: string[]) {
  await cellule(page, bien, jours[0] as string).click();
  if (jours.length > 1) {
    await cellule(page, bien, jours[jours.length - 1] as string).click({ modifiers: ["Shift"] });
  }
  await page
    .getByTestId("barre-selection-tarifs")
    .getByRole("button", { name: "Règle tarifaire" })
    .click();
  const panneau = page.getByTestId("panneau-regle-tarifaire");
  await expect(panneau).toBeVisible();
  return panneau;
}

test("modèle de règle : enregistré sans dates ni logements, puis appliqué à un autre logement et une autre période", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await connecter(page);
  await ouvrirTarifs(page);

  let panneau = await selectionnerEtOuvrirPanneau(page, ALPHA, ["2027-06-10", "2027-06-11"]);
  await panneau.getByRole("radio", { name: "Prix fixe" }).click();
  await panneau.getByLabel("Tarif par nuit (€)").fill("140");
  await panneau.getByLabel("Séjour minimum").selectOption("2");
  await panneau.getByPlaceholder("Ex : Salon Paris Photo").fill("E2E L4 Salon");
  await panneau.getByTestId("enregistrer-modele").click();
  await expect
    .poll(async () => {
      const r = await avecBase((pool) =>
        pool.query<{ nom: string; contenu: Record<string, unknown> }>(
          `select nom, contenu from public.modeles_regles where nom = 'E2E L4 Salon'`,
        ),
      );
      return r?.rows[0] ?? null;
    })
    .toMatchObject({
      nom: "E2E L4 Salon",
      contenu: { mode: "fixe", prixFixe: 140, sejourMinimum: 2 },
    });
  // Le modèle ne contient ni date ni logement.
  const brut = await avecBase((pool) =>
    pool.query<{ t: string }>(
      `select contenu::text as t from public.modeles_regles where nom = 'E2E L4 Salon'`,
    ),
  );
  expect(brut?.rows[0]?.t).not.toMatch(/2027|e2e-l4|debut|depart|bienIds/);
  await panneau.getByRole("button", { name: "Annuler" }).click();
  await expect(panneau).toHaveCount(0);

  // Autre logement, autres nuits : le modèle est dans le groupe « Modèles ».
  panneau = await selectionnerEtOuvrirPanneau(page, BRAVO, ["2027-06-13", "2027-06-14"]);
  const choix = panneau.getByLabel("Partir d'une règle enregistrée");
  await expect(choix.locator('optgroup[label="Modèles"]')).toHaveCount(1);
  await expect(choix.locator('optgroup[label="Règles en place"]')).toHaveCount(1);
  const valeur = await choix
    .locator('optgroup[label="Modèles"] option', { hasText: "E2E L4 Salon" })
    .getAttribute("value");
  expect(valeur).toMatch(/^modele:/);
  await choix.selectOption(valeur as string);
  // Les dates et le logement du panneau sont conservés ; la règle vient du modèle.
  await expect(panneau.locator('input[type="date"]').first()).toHaveValue("2027-06-13");
  await expect(panneau.getByText("E2E L4 Bravo")).toBeVisible();
  await expect(panneau.getByLabel("Tarif par nuit (€)")).toHaveValue("140");
  await expect(panneau.getByLabel("Séjour minimum")).toHaveValue("2");
  await panneau.getByRole("button", { name: /^Appliquer/ }).click();
  await expect(panneau).toHaveCount(0);
  await expect(prix(cellule(page, BRAVO, "2027-06-13"))).toHaveText("140€");
  await expect(prix(cellule(page, BRAVO, "2027-06-14"))).toHaveText("140€");
  await expect(prix(cellule(page, ALPHA, "2027-06-13"))).toHaveText("100€");
});

test("report sur l'année N+1 : garder les dates, puis garder les jours de la semaine", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await connecter(page);
  await ouvrirTarifs(page);
  const panneau = await selectionnerEtOuvrirPanneau(page, ALPHA, ["2027-06-10", "2027-06-11"]);
  const debut = panneau.locator('input[type="date"]').nth(0);
  const depart = panneau.locator('input[type="date"]').nth(1);
  await expect(debut).toHaveValue("2027-06-10");
  await expect(panneau.getByLabel("Nombre d'années à ajouter (k)")).toHaveValue("1");

  // Garder les dates : mêmes jour et mois en 2028.
  await panneau.getByRole("radio", { name: "Garder les dates" }).check();
  await panneau.getByTestId("reporter").click();
  await expect(debut).toHaveValue("2028-06-10");
  await expect(depart).toHaveValue("2028-06-12");
  await panneau.getByRole("button", { name: "Annuler" }).click();

  // Garder les jours de la semaine : le jeudi 10 juin 2027 devient le jeudi 8 juin 2028, 2 nuits.
  const panneau2 = await selectionnerEtOuvrirPanneau(page, ALPHA, ["2027-06-10", "2027-06-11"]);
  await expect(
    panneau2.getByRole("radio", { name: "Garder les jours de la semaine" }),
  ).toBeChecked();
  await panneau2.getByTestId("reporter").click();
  await expect(panneau2.locator('input[type="date"]').nth(0)).toHaveValue("2028-06-08");
  await expect(panneau2.locator('input[type="date"]').nth(1)).toHaveValue("2028-06-10");

  // k = 2 : compté depuis les dates du panneau (2028), soit 2030.
  await panneau2.getByLabel("Nombre d'années à ajouter (k)").fill("2");
  await expect(panneau2.getByTestId("reporter")).toContainText("2030");
});

test("Price Lab : état vide honnête, puis recommandations calculées et appliquées au tarif standard", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await connecter(page);
  // Écarts lot 6 : comme sur la maquette, le Price Lab est une fenêtre ouverte depuis l'onglet
  // Tarifs ; il étudie le mois affiché dans le planning.
  await ouvrirTarifs(page);
  await page.getByTestId("ouvrir-price-lab").click();
  const fenetre = page.getByRole("dialog", { name: "Tarifs Price Lab" });
  await expect(fenetre).toBeVisible();
  const lab = fenetre.getByTestId("price-lab");
  await expect(lab.getByTestId("price-lab-mois")).toHaveAttribute("data-valeur", "2027-06");
  // Lot 7 : le mois s'affiche en français, quelle que soit la langue du navigateur.
  await expect(lab.getByTestId("price-lab-mois-mois").locator("option:checked")).toHaveText("juin");
  await expect(lab.getByTestId("price-lab-mois")).not.toContainText(/June|December/);
  // Réglages repliés dans la fenêtre, résumés en une ligne ; dépliés sur demande.
  await expect(lab.getByTestId("price-lab-nuitsMin")).toHaveCount(0);
  await lab.getByTestId("price-lab-reglages").click();

  // État vide : on exige plus de nuits disponibles que le mois n'en compte (31 > 30).
  await lab.getByTestId("price-lab-nuitsMin").fill("31");
  await expect(lab.getByTestId("price-lab-vide")).toContainText("insuffisantes");
  for (const r of await lab.getByTestId("price-lab-recommande").all()) {
    await expect(r).toHaveText("—");
  }
  await expect(lab.getByTestId("price-lab-appliquer")).toHaveCount(0);

  // Avec données : 27 nuits réservées sur 30 pour Alpha → 90 %, au-dessus du seuil haut.
  await lab.getByTestId("price-lab-nuitsMin").fill("14");
  await expect(lab.getByTestId("price-lab-vide")).toHaveCount(0);
  const ligne = lab.getByTestId("price-lab-ligne").filter({ hasText: "E2E L4 Alpha" });
  await expect(ligne).toContainText("90");
  await expect(ligne).toContainText("27/30");
  await expect(ligne).toHaveAttribute("data-statut", "hausser");
  await expect(ligne.getByTestId("price-lab-recommande")).toHaveText("105 €");

  // Seuils et pas modifiables : seuil haut à 95 % → on maintient ; puis pas de 10 %.
  await lab.getByTestId("price-lab-seuilHaut").fill("95");
  await expect(ligne).toHaveAttribute("data-statut", "maintenir");
  await expect(ligne.getByTestId("price-lab-recommande")).toHaveText("—");
  await lab.getByTestId("price-lab-seuilHaut").fill("80");
  await lab.getByTestId("price-lab-pas").fill("10");
  await expect(ligne.getByTestId("price-lab-recommande")).toHaveText("110 €");
  // Réglages invalides : message, derniers réglages valides conservés.
  await lab.getByTestId("price-lab-seuilBas").fill("90");
  await expect(lab.getByTestId("price-lab-erreur")).toBeVisible();
  await expect(ligne.getByTestId("price-lab-recommande")).toHaveText("110 €");
  await lab.getByTestId("price-lab-seuilBas").fill("40");
  await expect(lab.getByTestId("price-lab-erreur")).toHaveCount(0);

  // Appliquer seulement Alpha : les autres logements restent intacts.
  for (const autre of await lab.getByTestId("price-lab-ligne").all()) {
    if (!(await autre.innerText()).includes("E2E L4 Alpha")) {
      const case_ = autre.getByRole("checkbox");
      if (await case_.count()) await case_.uncheck();
    }
  }
  await lab.getByTestId("price-lab-appliquer").click();
  // Application réussie : la fenêtre se ferme.
  await expect(fenetre).toHaveCount(0);
  await expect
    .poll(async () => {
      const r = await avecBase((pool) =>
        pool.query<{ base_nuit: number }>(`select base_nuit from public.biens where id = $1`, [
          ALPHA,
        ]),
      );
      return r?.rows[0]?.base_nuit;
    })
    .toBe(110);
  const demo = await avecBase((pool) =>
    pool.query<{ base_nuit: number }>(`select base_nuit from public.biens where id = 'lavandrix'`),
  );
  expect(demo?.rows[0]?.base_nuit).toBe(180);
});

test("Price Lab : aucune période ouverte ce mois-ci → texte clair, « données insuffisantes » ailleurs", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await connecter(page);
  await page.clock.setFixedTime(paris(2027, 6, 10));
  // Accès conservé depuis Outils › Price Lab : même fenêtre.
  await page.goto("/outils/price-lab");
  await page.getByTestId("price-lab-ouvrir").click({ timeout: 30_000 });
  const fenetre = page.getByRole("dialog", { name: "Tarifs Price Lab" });
  const lab = fenetre.getByTestId("price-lab");
  await expect(lab).toBeVisible();
  await lab.getByTestId("price-lab-mois-mois").selectOption("6");
  await lab.getByTestId("price-lab-mois-annee").selectOption("2027");
  await lab.getByTestId("price-lab-reglages").click();
  await lab.getByTestId("price-lab-nuitsMin").fill("14");
  // Bravo : l'organisation utilise des périodes (Alpha ouvert en saisonnier), mais aucune ne
  // couvre Bravo en juin.
  const bravo = lab.getByTestId("price-lab-ligne").filter({ hasText: "E2E L4 Bravo" });
  await expect(bravo).toContainText("Aucune période ouverte ce mois-ci : rien à analyser");
  await expect(bravo).not.toContainText("insuffisantes");
  // Charlie : en bail du 12 au 16, une période le couvre → « Données insuffisantes » conservé.
  const charlie = lab.getByTestId("price-lab-ligne").filter({ hasText: "E2E L4 Charlie" });
  await expect(charlie).toContainText("Données insuffisantes");
  // « Annuler » ferme la fenêtre sans rien écrire.
  await fenetre.getByRole("button", { name: "Annuler" }).click();
  await expect(fenetre).toHaveCount(0);
});

test("barre bail : « Bail · X €/mois CC » à la place des prix, message neutre sans loyer", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await connecter(page);
  await ouvrirTarifs(page);
  // Charlie : loyer 650 € + charges 50 € = 700 € CC (montantLoyer), barre du 12 au 14 juin (fenêtre de 5 jours).
  const bail = cellule(page, CHARLIE, "2027-06-12");
  await expect(bail.getByTestId("libelle-bail-tarifs")).toHaveText(
    /^Période bail · 700\s€\/mois CC · disponible sur la Market Place$/,
  );
  expect(normal(await bail.getByTestId("libelle-bail-tarifs").textContent())).toBe(
    "Période bail · 700 €/mois CC · disponible sur la Market Place",
  );
  for (const jour of ["2027-06-12", "2027-06-13", "2027-06-14"]) {
    await expect(cellule(page, CHARLIE, jour).getByTestId("prix-nuit")).toHaveCount(0);
    await expect(cellule(page, CHARLIE, jour)).toHaveAttribute("data-bail", "oui");
  }
  // Les nuits avant le bail gardent leurs prix.
  await expect(prix(cellule(page, CHARLIE, "2027-06-11"))).toHaveText("100€");
  // Rappel sous le nom du logement.
  const ligne = page.locator(`[data-ligne-tarifs="${CHARLIE}"]`);
  expect(normal(await ligne.getByTestId("loyer-bail").textContent())).toBe("Bail · 700 €/mois CC");
  // Delta : loyer absent, message neutre.
  await expect(cellule(page, DELTA, "2027-06-12").getByTestId("libelle-bail-tarifs")).toHaveText(
    "Période bail · loyer non renseigné",
  );
  // Delta : la fiche décoche explicitement la Market Place → aucune mention.
  await expect(
    cellule(page, DELTA, "2027-06-12").getByTestId("libelle-bail-tarifs"),
  ).not.toContainText("Market Place");
  // Charlie : champ absent de la fiche → mention affichée par défaut.
  await expect(bail.getByTestId("libelle-bail-tarifs")).toContainText(
    "disponible sur la Market Place",
  );

  // Vue Mois des Tarifs : la barre court du 12 au 16 juin.
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  await expect(cellule(page, CHARLIE, "2027-06-16")).toHaveAttribute("data-bail", "oui");
  await expect(cellule(page, CHARLIE, "2027-06-17")).not.toHaveAttribute("data-bail", "oui");
  await expect(
    cellule(page, CHARLIE, "2027-06-12").getByTestId("libelle-bail-tarifs"),
  ).toBeVisible();

  // Planning, vue Mois : « Période bail · 700 €/mois CC ».
  await page.goto("/");
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  const planning = page.locator(`[data-ligne-planning="${CHARLIE}"]`);
  await expect(planning).toBeVisible({ timeout: 20_000 });
  await planning.scrollIntoViewIfNeeded();
  const barre = planning.locator('[data-testid="barre-periode"]');
  await expect(barre).toBeVisible();
  // Le loyer arrive par une requête séparée de la grille : on attend le texte (lot 7), on ne le
  // lit pas d'un coup au premier affichage de la barre.
  await expect(barre).toHaveText(/^Période bail · 700\s€\/mois CC$/);
  expect(normal(await barre.textContent())).toBe("Période bail · 700 €/mois CC");
  const barreDelta = page
    .locator(`[data-ligne-planning="${DELTA}"]`)
    .locator('[data-testid="barre-periode"]');
  await expect(barreDelta).toContainText("Période bail · loyer non renseigné");
});

/** Réponse de la lecture des loyers (corps JSON de la fonction serveur), repérée par son contenu. */
const estLectureLoyers = (texte: string) => texte.includes("disponible") && texte.includes(CHARLIE);

test("barre bail, vue Mois : « … » pendant la lecture du loyer, jamais « Période bail » seul, puis le loyer", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await connecter(page);
  await page.clock.setFixedTime(paris(2027, 6, 10));
  // La lecture des loyers est retardée de 4 s : la barre doit l'annoncer au lieu de s'afficher sans loyer.
  let retardees = 0;
  await page.route("**/_serverFn/**", async (route) => {
    const reponse = await route.fetch();
    const corps = await reponse.text();
    if (retardees === 0 && estLectureLoyers(corps)) {
      retardees += 1;
      await new Promise((r) => setTimeout(r, 4000));
    }
    await route.fulfill({ response: reponse, body: corps });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  const planning = page.locator(`[data-ligne-planning="${CHARLIE}"]`);
  await expect(planning).toBeVisible({ timeout: 30_000 });
  await planning.scrollIntoViewIfNeeded();
  const barre = planning.locator('[data-testid="barre-periode"]');
  await expect(barre).toHaveText("Période bail · …");
  await expect(barre).toHaveText(/^Période bail · 700\s€\/mois CC$/, { timeout: 20_000 });
  // Delta : message neutre sans loyer, et non « … » une fois la lecture terminée.
  await expect(
    page.locator(`[data-ligne-planning="${DELTA}"]`).locator('[data-testid="barre-periode"]'),
  ).toHaveText("Période bail · loyer non renseigné");
  expect(retardees).toBe(1);
});

test("barre bail, vue Mois : un échec passager de la lecture est relancé, la barre retrouve le loyer", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await connecter(page);
  await page.clock.setFixedTime(paris(2027, 6, 10));
  // Première lecture des loyers : réponse `{ ok: false }` (session pas encore prête, base
  // injoignable un instant). Avant le lot 7, elle était rendue comme « non disponible » et gardée
  // 5 minutes : la barre restait sans loyer. Désormais la lecture est relancée.
  let echecs = 0;
  await page.route("**/_serverFn/**", async (route) => {
    const reponse = await route.fetch();
    const corps = await reponse.text();
    if (echecs === 0 && estLectureLoyers(corps)) {
      echecs += 1;
      // Corps sérialisé de la fonction serveur : on remplace le résultat par un échec.
      const serialise = JSON.parse(corps);
      serialise.p.v[0] = {
        t: 10,
        i: 1,
        p: {
          k: ["ok", "message"],
          v: [
            { t: 2, s: 3 },
            { t: 1, s: "Vous devez être connecté." },
          ],
        },
        o: 0,
      };
      await route.fulfill({ response: reponse, body: JSON.stringify(serialise) });
      return;
    }
    await route.fulfill({ response: reponse, body: corps });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  const planning = page.locator(`[data-ligne-planning="${CHARLIE}"]`);
  await expect(planning).toBeVisible({ timeout: 30_000 });
  await planning.scrollIntoViewIfNeeded();
  const barre = planning.locator('[data-testid="barre-periode"]');
  await expect(barre).toHaveText(/^Période bail · 700\s€\/mois CC$/, { timeout: 30_000 });
  expect(echecs).toBe(1);
});

/** Étendue réelle du texte d'une cellule d'en-tête (et non de la cellule, qui peut être plus large). */
async function etendueTexte(cellule: Locator) {
  return cellule.evaluate((el) => {
    const plage = document.createRange();
    plage.selectNodeContents(el);
    const r = plage.getBoundingClientRect();
    return { gauche: r.left, droite: r.right };
  });
}

for (const [nom, largeur, hauteur] of [
  ["1440 px", 1440, 900],
  ["390 px", 390, 844],
] as const) {
  test(`Price Lab à ${nom} : en-têtes séparés sur ordinateur, cartes sans défilement latéral sur téléphone`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await connecter(page);
    if (largeur >= 1024) {
      // Ordinateur : fenêtre ouverte depuis l'onglet Tarifs.
      await ouvrirTarifs(page);
      await page.getByTestId("ouvrir-price-lab").click();
    } else {
      // Téléphone : même fenêtre, ouverte depuis Outils › Price Lab.
      await page.setViewportSize({ width: largeur, height: hauteur });
      await page.clock.setFixedTime(paris(2027, 6, 10));
      await page.goto("/outils/price-lab");
      await page.getByTestId("price-lab-ouvrir").click();
    }
    const fenetre = page.getByRole("dialog", { name: "Tarifs Price Lab" });
    await expect(fenetre).toBeVisible();
    const table = fenetre.getByTestId("price-lab-table");
    await expect(table).toBeVisible();
    if (largeur < 640) {
      // Téléphone (lot 7) : cartes empilées, plus de défilement latéral ; chaque valeur est
      // précédée de son libellé (Occupation, Actuel, Recommandé).
      const defile = await table.evaluate((t) => {
        const conteneur = t.parentElement as HTMLElement;
        return {
          conteneur: conteneur.scrollWidth - conteneur.clientWidth,
          fenetre: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          depasse: Array.from(t.querySelectorAll("td")).filter(
            (td) => td.getBoundingClientRect().right > window.innerWidth + 1,
          ).length,
        };
      });
      expect(defile.conteneur).toBeLessThanOrEqual(1);
      expect(defile.fenetre).toBeLessThanOrEqual(1);
      expect(defile.depasse).toBe(0);
      const carte = table.getByTestId("price-lab-ligne").first();
      for (const libelle of ["Occupation", "Actuel", "Recommandé"]) {
        const cellule = carte.locator(`td[data-label="${libelle}"]`);
        await expect(cellule).toBeVisible();
        const avant = await cellule.evaluate((td) =>
          getComputedStyle(td, "::before").content.replace(/"/g, ""),
        );
        expect(avant).toBe(libelle);
      }
      // Les trois valeurs d'une carte sont côte à côte, sans se chevaucher.
      const boites = await carte.locator("td[data-label]").evaluateAll((tds) =>
        tds.map((td) => {
          const r = td.getBoundingClientRect();
          return { gauche: r.left, droite: r.right };
        }),
      );
      for (let i = 1; i < boites.length; i += 1) {
        expect(boites[i]!.gauche).toBeGreaterThanOrEqual(boites[i - 1]!.droite - 1);
      }
      return;
    }
    const entetes = table.locator("thead th");
    const occupation = await etendueTexte(entetes.filter({ hasText: /^Occupation$/ }));
    const actuel = await etendueTexte(entetes.filter({ hasText: /^Actuel$/ }));
    const recommande = await etendueTexte(entetes.filter({ hasText: /^Recommandé$/ }));
    // Au moins 8 px entre deux titres voisins (avant : 0 px, « OccupationActuelRecommandé »).
    expect(actuel.gauche - occupation.droite).toBeGreaterThanOrEqual(8);
    expect(recommande.gauche - actuel.droite).toBeGreaterThanOrEqual(8);
    // Les valeurs d'une ligne restent alignées sous leur titre : bords droits mesurés dans le même
    // instant (la fenêtre s'anime à l'ouverture), tolérance de 2 px.
    const ecarts = await table.evaluate((t) => {
      const th = Array.from(t.querySelectorAll("thead th"));
      const td = Array.from(t.querySelector("tbody tr")?.querySelectorAll("td") ?? []);
      return [2, 3, 4].map((i) =>
        Math.abs(
          (th[i]?.getBoundingClientRect().right ?? 0) -
            (td[i]?.getBoundingClientRect().right ?? 1e6),
        ),
      );
    });
    for (const e of ecarts) expect(e).toBeLessThanOrEqual(2);
  });
}

test("légende de l'onglet Tarifs : seulement ce qui est affiché (bail, événements, vacances)", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await connecter(page);
  const legende = page.getByTestId("legende-tarifs-element");

  // 10 juin : un bail est visible (12 au 14), aucun événement ni vacances.
  await ouvrirTarifs(page);
  await expect(legende.filter({ hasText: "Bail (loyer mensuel CC)" })).toHaveCount(1);
  await expect(
    page.locator('[data-testid="legende-tarifs-element"][data-genre="evenement"]'),
  ).toHaveCount(0);
  await expect(
    page.locator('[data-testid="legende-tarifs-element"][data-genre="vacances"]'),
  ).toHaveCount(0);

  // 12 mai : le Festival de Cannes (11 → 22 mai) est affiché, plus de bail dans la fenêtre.
  await ouvrirTarifs(page, "5 jours", paris(2027, 5, 12));
  await expect(legende.filter({ hasText: /Festival/ })).toHaveCount(1);
  await expect(legende.filter({ hasText: "Bail (loyer mensuel CC)" })).toHaveCount(0);
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  await expect(page.getByTestId("trait-evenement-tarifs").first()).toBeVisible();
  await expect(legende.filter({ hasText: /Festival/ })).toHaveCount(1);

  // Vacances scolaires : rien tant que le bouton est éteint ; allumé, les vacances de la Toussaint 2027.
  await ouvrirTarifs(page, "5 jours", paris(2027, 10, 26));
  await expect(
    page.locator('[data-testid="legende-tarifs-element"][data-genre="vacances"]'),
  ).toHaveCount(0);
  await expect(page.getByTestId("jour-vacances")).toHaveCount(0);
  await page.getByTestId("bascule-vacances-tarifs").click();
  await expect(
    page.locator('[data-testid="legende-tarifs-element"][data-genre="vacances"]').first(),
  ).toContainText(/Toussaint/, { timeout: 20_000 });
  await expect(page.getByTestId("jour-vacances")).toHaveCount(5);
  await page.getByTestId("bascule-vacances-tarifs").click();
  await expect(
    page.locator('[data-testid="legende-tarifs-element"][data-genre="vacances"]'),
  ).toHaveCount(0);
});
