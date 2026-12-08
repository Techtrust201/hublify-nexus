import { expect, test, type Locator, type Page } from "@playwright/test";
import { Pool } from "pg";

// Planning P5 : Outils → Événements spéciaux. Un interrupteur par événement, choix enregistré
// par compte ; le planning (vue Mois) ne trace que les événements actifs de la ville du logement.
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";
const BIEN_ID = "e2e-p5-cannes";
const BIEN_NOM = "E2E Cannes Croisette";
const FESTIVAL = "spe-festival-cannes-2027";
const TITRE = "Festival de Cannes";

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

type Choix = { org_id: string; evenement_id: string; actif: boolean };
let orgId = "";
let choixAvant: Choix[] = [];

test.beforeAll(async () => {
  await avecBase(async (pool) => {
    const org = await pool.query<{ org_id: string }>(
      `select org_id::text from public.biens where id = 'lavandrix'`,
    );
    orgId = org.rows[0]?.org_id ?? "";
    const choix = await pool.query<Choix>(
      `select org_id::text, evenement_id, actif from public.evenements_speciaux_choix
        where org_id = $1::uuid`,
      [orgId],
    );
    choixAvant = choix.rows;
    // Départ propre : aucun choix enregistré, donc tout est actif.
    await pool.query(`delete from public.evenements_speciaux_choix where org_id = $1::uuid`, [
      orgId,
    ]);
    await pool.query(`delete from public.biens where id = $1`, [BIEN_ID]);
    await pool.query(
      `insert into public.biens (org_id, id, nom, adresse, initiales)
       values ($1::uuid, $2, $3, '1 boulevard de la Croisette, 06400 Cannes', 'EC')`,
      [orgId, BIEN_ID, BIEN_NOM],
    );
  });
});

test.afterAll(async () => {
  await avecBase(async (pool) => {
    await pool.query(`delete from public.biens where id = $1`, [BIEN_ID]);
    await pool.query(`delete from public.evenements_speciaux_choix where org_id = $1::uuid`, [
      orgId,
    ]);
    for (const c of choixAvant) {
      await pool.query(
        `insert into public.evenements_speciaux_choix (org_id, evenement_id, actif)
         values ($1::uuid, $2, $3) on conflict do nothing`,
        [c.org_id, c.evenement_id, c.actif],
      );
    }
  });
});

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function choixEnBase(): Promise<boolean | null> {
  const r = await avecBase((pool) =>
    pool.query<{ actif: boolean }>(
      `select actif from public.evenements_speciaux_choix
        where org_id = $1::uuid and evenement_id = $2`,
      [orgId, FESTIVAL],
    ),
  );
  return r?.rows[0]?.actif ?? null;
}

const interrupteur = (page: Page) =>
  page.getByTestId(`evenement-${FESTIVAL}`).getByRole("switch", {
    name: `Afficher ${TITRE} dans le planning`,
  });

function compteur(page: Page) {
  return page.getByTestId("compteur-evenements");
}

async function lireCompteur(page: Page) {
  const texte = (await compteur(page).textContent()) ?? "";
  const m = /(\d+)\/(\d+)/.exec(texte);
  expect(m, `compteur « ${texte} »`).not.toBeNull();
  return { actifs: Number(m?.[1]), total: Number(m?.[2]) };
}

async function ouvrirOutils(page: Page) {
  await page.goto("/outils/evenements");
  await expect(page.getByTestId(`evenement-${FESTIVAL}`)).toBeVisible({ timeout: 20_000 });
  // Toutes les dates : le test ne dépend pas de la date du jour.
  await page.getByLabel("Période").selectOption("tout");
  await expect(compteur(page)).toBeVisible();
}

async function ouvrirPlanningMai2027(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  await page.getByLabel("Année").selectOption("2027");
  await page.getByLabel("Mois", { exact: true }).selectOption({ label: "Mai" });
  const ligne = page.locator(`[data-ligne-planning="${BIEN_ID}"]`);
  await expect(ligne).toBeVisible({ timeout: 20_000 });
  await ligne.scrollIntoViewIfNeeded();
  await expect(ligne.locator('[data-jour="2027-05-15"]')).toBeAttached();
  return ligne;
}

/** Les traits d'événements sont frères de la grille des jours, dans le conteneur de la ligne. */
const conteneur = (ligne: Locator) => ligne.locator("xpath=..");

test("couper le Festival de Cannes : compteur, persistance, puis trait rouge du planning", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);

  // --- Outils : tout est actif au départ, on coupe le Festival de Cannes.
  await ouvrirOutils(page);
  await expect(interrupteur(page)).toBeChecked();
  const avant = await lireCompteur(page);
  expect(avant.actifs).toBe(avant.total);

  await interrupteur(page).click();
  await expect(interrupteur(page)).not.toBeChecked();
  await expect.poll(() => lireCompteur(page).then((c) => c.actifs)).toBe(avant.total - 1);
  await expect.poll(choixEnBase, { message: "choix enregistré en base" }).toBe(false);

  // --- Rechargement : le choix est conservé.
  await page.reload();
  await expect(page.getByTestId(`evenement-${FESTIVAL}`)).toBeVisible({ timeout: 20_000 });
  await page.getByLabel("Période").selectOption("tout");
  await expect(interrupteur(page)).not.toBeChecked();
  expect((await lireCompteur(page)).actifs).toBe(avant.total - 1);

  // --- Planning, mai 2027, filtre « Événements locaux » allumé : événement coupé → pas de trait.
  const ligne = await ouvrirPlanningMai2027(page);
  const locaux = page.getByRole("button", { name: "Événements locaux" });
  await expect(locaux).toHaveAttribute("aria-pressed", "true");
  // Les choix se chargent après l'affichage : on laisse le temps au trait d'apparaître à tort.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1_500);
  await expect(conteneur(ligne).getByTestId("trait-evenement")).toHaveCount(0);
  await expect(page.getByTestId("entete-evenement")).toHaveCount(0);

  // --- On rallume dans Outils : le trait rouge apparaît sur les jours de l'événement.
  await ouvrirOutils(page);
  await interrupteur(page).click();
  await expect(interrupteur(page)).toBeChecked();
  await expect.poll(choixEnBase).toBe(true);

  const ligne2 = await ouvrirPlanningMai2027(page);
  const traits = conteneur(ligne2).locator(
    `[data-testid="trait-evenement"][data-evenement="${FESTIVAL}"]`,
  );
  await expect(traits).toHaveCount(1);
  // 11 → 22 mai : 12 jours sur 31.
  const largeurs = await traits.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const p = el.parentElement?.getBoundingClientRect();
    return { trait: r.width, parent: p?.width ?? 0 };
  });
  expect(largeurs.trait / largeurs.parent).toBeCloseTo(12 / 31, 1);

  // --- Filtre « Événements locaux » éteint : plus de trait, même avec l'événement actif.
  await page.getByRole("button", { name: "Événements locaux" }).click();
  await expect(conteneur(ligne2).getByTestId("trait-evenement")).toHaveCount(0);
});
