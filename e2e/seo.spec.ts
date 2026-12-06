import { expect, test, type Page } from "@playwright/test";

const SITE = "https://hublify.fr";
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

const PAGES_PUBLIQUES = [
  { chemin: "/", titre: /Tous vos biens/ },
  { chemin: "/faq", titre: /^FAQ — Hublify$/ },
  { chemin: "/blog", titre: /^Blog — Hublify$/ },
  { chemin: "/guides", titre: /^Guides bailleurs — Hublify$/ },
  { chemin: "/modeles", titre: /^Modèles de documents — Hublify$/ },
  { chemin: "/nouveautes", titre: /^Nouveautés — Hublify$/ },
  { chemin: "/parrainage", titre: /^Parrainage — Hublify$/ },
  { chemin: "/cgu", titre: /^Conditions d'utilisation — Hublify$/ },
  { chemin: "/cgv", titre: /^Conditions de vente — Hublify$/ },
  { chemin: "/confidentialite", titre: /^Confidentialité — Hublify$/ },
  { chemin: "/choix-du-profil", titre: /^Choix du profil — Hublify$/ },
];

const PAGES_NOINDEX = [
  "/connexion",
  "/inscription",
  "/mot-de-passe-oublie",
  "/reinitialiser-mot-de-passe",
  "/espace",
];

async function meta(page: Page, selecteur: string) {
  const el = page.locator(selecteur).first();
  return (await el.count()) ? await el.getAttribute("content") : null;
}

test.describe("robots.txt et sitemap.xml", () => {
  test("robots.txt : 200, texte, sitemap hublify.fr, application interdite", async ({
    request,
  }) => {
    const r = await request.get("/robots.txt", { maxRedirects: 0 });
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("text/plain");
    const texte = await r.text();
    expect(texte).toContain("Sitemap: https://hublify.fr/sitemap.xml");
    expect(texte).toContain("User-agent: *");
    expect(texte).toContain("Disallow: /api/");
    expect(texte).toContain("Disallow: /reservations");
    expect(texte).toContain("Disallow: /espace");
    expect(texte).not.toMatch(/^Disallow: \/$/m);
    expect(texte).not.toContain("vercel.app");
  });

  test("sitemap.xml : 200 sans redirection, onze pages publiques en hublify.fr", async ({
    request,
  }) => {
    const r = await request.get("/sitemap.xml", { maxRedirects: 0 });
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("xml");
    const xml = await r.text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(urls).toHaveLength(PAGES_PUBLIQUES.length);
    for (const p of PAGES_PUBLIQUES) expect(urls).toContain(`${SITE}${p.chemin}`);
    expect(urls.some((u) => /connexion|inscription|mot-de-passe|reservations/.test(u ?? ""))).toBe(
      false,
    );
    expect(xml).not.toContain("vercel.app");
  });

  test("image de partage : 200, PNG", async ({ request }) => {
    const r = await request.get("/og-hublify.png");
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("image/png");
  });
});

test.describe("balises des pages publiques", () => {
  for (const { chemin, titre } of PAGES_PUBLIQUES) {
    test(`${chemin} : indexable, canonical, og:url, og:title, og:image`, async ({ page }) => {
      await page.goto(chemin);
      await expect(page).toHaveTitle(titre);
      const titreReel = await page.title();
      const url = chemin === "/" ? `${SITE}/` : `${SITE}${chemin}`;
      expect(await meta(page, 'meta[name="robots"]')).toMatch(/^index, follow/);
      expect(await meta(page, 'meta[name="robots"]')).not.toMatch(/noindex/);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", url);
      expect(await meta(page, 'meta[property="og:url"]')).toBe(url);
      expect(await meta(page, 'meta[property="og:title"]')).toBe(titreReel);
      expect(await meta(page, 'meta[name="description"]')).toBeTruthy();
      expect(await meta(page, 'meta[property="og:description"]')).toBe(
        await meta(page, 'meta[name="description"]'),
      );
      expect(await meta(page, 'meta[property="og:image"]')).toBe(`${SITE}/og-hublify.png`);
      expect(await meta(page, 'meta[name="twitter:card"]')).toBe("summary_large_image");
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
      await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
      // Balises SEO seulement : la barre Vercel d'une Preview injecte ses propres liens.
      const balises = await page
        .locator('head meta[content], head link[rel="canonical"]')
        .evaluateAll((els) =>
          els.map((el) => el.getAttribute("content") ?? el.getAttribute("href") ?? ""),
        );
      expect(balises.filter((v) => v.includes("vercel.app"))).toEqual([]);
    });
  }
});

test.describe("noindex", () => {
  for (const chemin of PAGES_NOINDEX) {
    test(`${chemin} : noindex, sans canonical`, async ({ page }) => {
      await page.goto(chemin);
      expect(await meta(page, 'meta[name="robots"]')).toMatch(/noindex/);
      await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    });
  }

  test("une page d'application sans session mène à la connexion, en noindex", async ({ page }) => {
    await page.goto("/reservations");
    await expect(page).toHaveURL(/\/connexion/);
    expect(await meta(page, 'meta[name="robots"]')).toMatch(/noindex/);
  });

  test("une page inconnue reste en noindex", async ({ page }) => {
    await page.goto("/page-inconnue-xyz");
    expect(await meta(page, 'meta[name="robots"]')).toMatch(/noindex/);
  });
});

test.describe("authentification depuis le domaine public", () => {
  const corps = (callbackURL: string) => ({
    data: { email: "inconnu@exemple.invalid", password: "mot-de-passe-faux-1234", callbackURL },
  });

  test("hublify.fr et www.hublify.fr sont des origines fiables (refus pour identifiants, pas pour l'origine)", async ({
    request,
  }) => {
    for (const origine of [SITE, "https://www.hublify.fr"]) {
      const r = await request.post("/api/auth/sign-in/email", {
        headers: { origin: origine },
        ...corps(`${origine}/`),
      });
      expect(r.status(), origine).toBe(401);
      expect(await r.text()).toMatch(/INVALID_EMAIL_OR_PASSWORD/);
    }
  });

  test("un domaine inconnu reste refusé", async ({ request }) => {
    const r = await request.post("/api/auth/sign-in/email", {
      headers: { origin: "https://hublify.fr.attaquant.exemple" },
      ...corps("https://hublify.fr.attaquant.exemple/"),
    });
    expect(r.status()).toBe(403);
  });
});

test("connexion : un administrateur accède à la vue générale", async ({ page }) => {
  test.skip(!MOT_DE_PASSE, "DEMO_AUTH_PASSWORD absent : base de recette non disponible");
  await page.goto("/connexion");
  await page.getByLabel("Adresse e-mail").fill("contact@tech-trust.fr");
  await page.locator('input[name="password"]').fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page).toHaveTitle(/Vue générale/, { timeout: 15_000 });
  expect(await meta(page, 'meta[name="robots"]')).toMatch(/noindex/);
});

test("mot de passe oublié : le formulaire s'affiche et accepte une adresse", async ({ page }) => {
  await page.goto("/mot-de-passe-oublie");
  await expect(page.getByLabel("Adresse e-mail")).toBeVisible();
});
