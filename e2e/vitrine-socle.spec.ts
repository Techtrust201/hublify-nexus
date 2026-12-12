import { expect, test, type Page } from "@playwright/test";

// Étape 1 landing : vitrine `/` séparée du tableau de bord `/vue-generale`, vraie 404,
// cache CDN sur la vitrine, JSON-LD et llms.txt.
const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

test.describe("vitrine anonyme", () => {
  test("`/` affiche la vitrine, indexable, avec JSON-LD Organization, WebSite, SoftwareApplication et FAQPage", async ({
    page,
  }) => {
    const reponse = await page.goto("/");
    expect(reponse?.status()).toBe(200);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: /Tous vos biens/ }).first()).toBeVisible();
    const jsonLd = await page.locator('script[type="application/ld+json"]').first().textContent();
    const donnees = JSON.parse(jsonLd ?? "{}") as { "@graph": Array<Record<string, unknown>> };
    const types = donnees["@graph"].map((n) => n["@type"]);
    expect(types).toEqual(["Organization", "WebSite", "SoftwareApplication", "FAQPage"]);
    expect(donnees["@graph"][0]?.["legalName"]).toBe("TECH-TRUST AGENCY");
    expect(jsonLd).not.toMatch(/aggregateRating/);
  });

  test("aucun appel à Google Fonts et aucun code du tableau de bord chargé", async ({ page }) => {
    const urls: string[] = [];
    page.on("request", (r) => urls.push(r.url()));
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(urls.filter((u) => /fonts\.(googleapis|gstatic)\.com/.test(u))).toEqual([]);
    expect(urls.filter((u) => /PlanningGrid|AppShell|DashboardSections/.test(u))).toEqual([]);
  });

  test("en-têtes de cache CDN sur la vitrine, pas sur l'application", async ({ request }) => {
    const accueil = await request.get("/", { maxRedirects: 0 });
    expect(accueil.status()).toBe(200);
    expect(accueil.headers()["cache-control"]).toContain("s-maxage=");
    expect(accueil.headers()["set-cookie"]).toBeUndefined();
    const cgu = await request.get("/cgu", { maxRedirects: 0 });
    expect(cgu.headers()["cache-control"]).toContain("s-maxage=");
    const connexion = await request.get("/connexion", { maxRedirects: 0 });
    expect(connexion.headers()["cache-control"] ?? "").not.toContain("s-maxage=");
  });

  test("le tableau de bord sans session mène à la connexion", async ({ page }) => {
    await page.goto("/vue-generale");
    await expect(page).toHaveURL(/\/connexion/);
  });

  test("llms.txt : 200, texte, factuel", async ({ request }) => {
    const r = await request.get("/llms.txt", { maxRedirects: 0 });
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("text/plain");
    const texte = await r.text();
    expect(texte).toContain("# Hublify");
    expect(texte).toContain("TECH-TRUST AGENCY");
  });
});

test.describe("vraie 404", () => {
  for (const chemin of ["/page-inconnue-xyz", "/faq/inexistante", "/prix"]) {
    test(`${chemin} : statut HTTP 404, sans redirection, noindex`, async ({ page, request }) => {
      const brute = await request.get(chemin, { maxRedirects: 0 });
      expect(brute.status()).toBe(404);
      const reponse = await page.goto(chemin);
      expect(reponse?.status()).toBe(404);
      await expect(page).toHaveURL(new RegExp(`${chemin.replace(/\//g, "\\/")}$`));
      await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
      await expect(page.getByRole("link", { name: "Retour à l'accueil" })).toHaveAttribute(
        "href",
        "/",
      );
      await expect(page.getByRole("link", { name: "Se connecter" })).toHaveAttribute(
        "href",
        "/connexion",
      );
      expect(await page.locator('meta[name="robots"]').getAttribute("content")).toMatch(/noindex/);
    });
  }

  test("une vraie route privée garde sa redirection vers la connexion", async ({ request }) => {
    const r = await request.get("/reservations", { maxRedirects: 0 });
    expect(r.status()).toBe(307);
    expect(r.headers()["location"]).toMatch(/\/connexion$/);
  });
});

test.describe("personne connectée", () => {
  test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

  test("connexion → `/vue-generale` ; `/` redirige vers le tableau de bord", async ({ page }) => {
    await page.goto("/connexion");
    await page
      .getByLabel(/e-mail/i)
      .first()
      .fill("contact@tech-trust.fr");
    await page
      .getByLabel(/mot de passe/i)
      .first()
      .fill(MOT_DE_PASSE);
    await page
      .getByRole("button", { name: /se connecter/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/vue-generale$/, { timeout: 20_000 });
    await expect(page).toHaveTitle(/Vue générale/);

    const brute = await page.request.get("/", { maxRedirects: 0 });
    expect(brute.status()).toBe(307);
    expect(brute.headers()["location"]).toMatch(/\/vue-generale$/);
    expect(brute.headers()["cache-control"] ?? "").not.toContain("s-maxage=");

    await page.goto("/");
    await expect(page).toHaveURL(/\/vue-generale$/);
    await expect(page.getByRole("link", { name: "Vue générale" })).toHaveAttribute(
      "href",
      "/vue-generale",
    );
  });

  test("un cookie de session invalide sur `/` ne montre jamais le tableau de bord", async ({
    page,
    context,
  }) => {
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: "jeton-invalide",
        domain: "127.0.0.1",
        path: "/",
      },
    ]);
    await page.goto("/");
    await expect(page).toHaveURL(/\/connexion/);
  });

  test("/faq reste dans l'application pour une personne connectée", async ({ page }) => {
    await connecter(page);
    await page.goto("/faq");
    await expect(page.getByRole("link", { name: "Vue générale" })).toBeVisible();
  });
});
