import { expect, test, type Page } from "@playwright/test";
import { Pool } from "pg";
import { OFFRES } from "../src/design/offres";
import { MODELES_DOCS } from "../src/data/documents-mo1";
import { purgerComptesDeTest } from "./nettoyage";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

const MDP = "Hublify-Adherent-2026!";
const orgsACleaner: string[] = [];
let pool: Pool;

test.beforeAll(() => {
  pool = new Pool({ connectionString: process.env["DATABASE_URL"] });
});
test.afterAll(async () => {
  if (orgsACleaner.length) {
    await pool.query(`delete from public.orgs where id = any($1::uuid[])`, [orgsACleaner]);
  }
  await pool.end();
  await purgerComptesDeTest();
});

async function creerParrain() {
  const suffixe = Date.now().toString(36);
  const org = await pool.query(
    `insert into public.orgs (nom, type) values ($1, 'gestionnaire') returning id`,
    [`Parrain ${suffixe}`],
  );
  const id = String(org.rows[0].id);
  orgsACleaner.push(id);
  const code = `parrain-${suffixe}`;
  await pool.query(`insert into public.parrainage_codes (org_id, code) values ($1::uuid, $2)`, [
    id,
    code,
  ]);
  return { id, code };
}

async function remplir(page: Page, url: string, email: string) {
  await page.goto(url);
  await page.locator('input[name="prenom"]').fill("Nina");
  await page.locator('input[name="nom"]').fill("Choix");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(MDP);
  await page.locator('input[name="confirmation"]').fill(MDP);
  await page.locator('input[name="cgu"]').check();
  await page.getByRole("button", { name: "Continuer" }).click();
  await expect(page).toHaveURL((u) => u.pathname === "/vue-generale", { timeout: 30_000 });
}

async function orgDe(email: string) {
  const r = await pool.query(
    `select m.org_id from public.org_membres m join "user" u on u.id = m.user_id where u.email = $1`,
    [email],
  );
  const id = String(r.rows[0]?.org_id ?? "");
  expect(id, "organisation du nouveau compte").not.toBe("");
  orgsACleaner.push(id);
  return id;
}

test("inscription avec offre et code de parrain : abonnement, parrainage et 11 modèles", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const parrain = await creerParrain();
  const email = `choix.${Date.now().toString(36)}@exemple.test`;
  await remplir(
    page,
    `/inscription?offre=standard&periode=annuel&parrainage=1&code=${parrain.code}`,
    email,
  );
  const orgId = await orgDe(email);

  const abo = await pool.query(
    `select offre, periode, devis_demande, code_parrainage_saisi from public.org_abonnement where org_id = $1::uuid`,
    [orgId],
  );
  expect(abo.rows).toEqual([
    {
      offre: "standard",
      periode: "annuel",
      devis_demande: false,
      code_parrainage_saisi: parrain.code,
    },
  ]);
  const lien = await pool.query(
    `select parrain_org_id, code from public.parrainages where filleul_org_id = $1::uuid`,
    [orgId],
  );
  expect(lien.rows).toEqual([{ parrain_org_id: parrain.id, code: parrain.code }]);
  const modeles = await pool.query(
    `select count(*)::int as n, count(distinct reference)::int as refs,
            coalesce(sum(utilisations), 0)::int as util
       from public.modeles_documents where org_id = $1::uuid`,
    [orgId],
  );
  expect(modeles.rows[0]).toEqual({ n: 11, refs: 11, util: 0 });
  expect(MODELES_DOCS).toHaveLength(11);

  // L'onglet Abonnement affiche la formule choisie, lue dans org_abonnement.
  await page.goto("/profil?onglet=abo");
  const actuel = page.getByRole("region", { name: "Votre abonnement actuel" });
  const standard = OFFRES.find((o) => o.id === "standard");
  await expect(actuel).toContainText(`Hublify ${standard?.titreLanding}`, { timeout: 20_000 });
  await expect(actuel).toContainText("Facturation annuelle");
  await expect(page.getByRole("group", { name: "Formules" })).toContainText("Formule actuelle");
  await expect(
    page.getByRole("group", { name: "Formules" }).getByRole("button", { pressed: true }),
  ).toContainText(standard?.titreLanding ?? "");
  // Les anciennes formules ne sont plus proposées.
  await expect(page.locator("body")).not.toContainText(/Essentiel|Confort|Agence/);
});

test("inscription sans choix : aucune ligne d'abonnement, mais les 11 modèles", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const email = `directe.${Date.now().toString(36)}@exemple.test`;
  await remplir(page, "/inscription", email);
  const orgId = await orgDe(email);
  const abo = await pool.query(`select 1 from public.org_abonnement where org_id = $1::uuid`, [
    orgId,
  ]);
  expect(abo.rows).toHaveLength(0);
  const n = await pool.query(
    `select count(*)::int as n from public.modeles_documents where org_id = $1::uuid`,
    [orgId],
  );
  expect(n.rows[0].n).toBe(11);
  await page.goto("/profil?onglet=abo");
  await expect(page.getByRole("region", { name: "Votre abonnement actuel" })).toContainText(
    "Aucune formule choisie",
    { timeout: 20_000 },
  );
});

test("espace ouvert à la connexion (parcours Google) : le cookie de choix est repris", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const parrain = await creerParrain();
  const email = `orphelin.${Date.now().toString(36)}@exemple.test`;
  await remplir(page, "/inscription", email);
  // On défait l'espace : le compte reste, sans organisation, comme après un échec Google.
  await page.goto("about:blank");
  await page.context().clearCookies();
  const premiere = await orgDe(email);
  await pool.query(`delete from public.org_membres where org_id = $1::uuid`, [premiere]);
  await pool.query(`delete from public.orgs where id = $1::uuid`, [premiere]);
  await page.context().clearCookies();

  const cookie = encodeURIComponent(
    JSON.stringify({ offre: "solo", periode: "annuel", code: parrain.code }),
  );
  const res = await page.request.post("/api/auth/sign-in/email", {
    data: { email, password: MDP },
    headers: {
      cookie: `hublify_choix_inscription=${cookie}`,
      origin: `http://127.0.0.1:${process.env["E2E_PORT"] ?? 8080}`,
    },
  });
  expect(res.ok(), `${res.status()} ${await res.text()}`).toBeTruthy();
  const orgId = await orgDe(email);
  const abo = await pool.query(
    `select offre, periode from public.org_abonnement where org_id = $1::uuid`,
    [orgId],
  );
  expect(abo.rows).toEqual([{ offre: "solo", periode: "annuel" }]);
  const lien = await pool.query(
    `select parrain_org_id from public.parrainages where filleul_org_id = $1::uuid`,
    [orgId],
  );
  expect(lien.rows[0]?.parrain_org_id).toBe(parrain.id);
});
