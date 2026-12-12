import { QUESTIONS_FAQ } from "@/design/offres";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CACHE_VITRINE, poserCacheVitrine } from "@/lib/cache-vitrine";
import { genererLlmsTxt } from "@/lib/llms";
import {
  CHEMIN_VUE_GENERALE,
  CHEMINS_AUTH,
  CHEMINS_MARKETING,
  CHEMINS_MARKETING_RESERVES,
  CHEMINS_VITRINE_STATIQUE,
  aCookieSession,
  estVitrineStatique,
} from "@/lib/routes-publiques";
import {
  EDITEUR_RAISON_SOCIALE,
  SEGMENTS_APPLICATION,
  donneesStructureesAccueil,
  estCheminInconnu,
  genererRobots,
  genererSitemap,
  scriptJsonLd,
} from "@/lib/seo";

const RACINE = process.cwd();

describe("aCookieSession", () => {
  it("reconnaît les deux noms de cookie Better Auth", () => {
    expect(aCookieSession("better-auth.session_token=abc")).toBe(true);
    expect(aCookieSession("a=1; __Secure-better-auth.session_token=xyz.sig; b=2")).toBe(true);
  });
  it("ignore l'absence, les valeurs vides et les noms voisins", () => {
    expect(aCookieSession(undefined)).toBe(false);
    expect(aCookieSession(null)).toBe(false);
    expect(aCookieSession("")).toBe(false);
    expect(aCookieSession("better-auth.session_token=")).toBe(false);
    expect(aCookieSession("better-auth.session_data=abc; autre=1")).toBe(false);
    expect(aCookieSession("xbetter-auth.session_token=abc")).toBe(false);
  });
});

describe("estCheminInconnu", () => {
  it("vraie 404 pour une URL qui ne correspond à aucune page", () => {
    for (const c of ["/nexistepas", "/faq/xyz", "/wp-admin", "/prix", "/index.php"]) {
      expect(estCheminInconnu(c), c).toBe(true);
    }
  });
  it("jamais pour les pages publiques, d'authentification, l'API ou l'application", () => {
    for (const c of [...CHEMINS_MARKETING, ...CHEMINS_AUTH, "/espace", "/api/auth/x"]) {
      expect(estCheminInconnu(c), c).toBe(false);
    }
    for (const s of SEGMENTS_APPLICATION) expect(estCheminInconnu(`/${s}/abc`), s).toBe(false);
    expect(estCheminInconnu("/faq/")).toBe(false);
    expect(estCheminInconnu(CHEMIN_VUE_GENERALE)).toBe(false);
  });
});

describe("vitrine statique", () => {
  it("ne contient que des pages marketing, sans /faq ni /parrainage (version appli si connecté)", () => {
    for (const c of CHEMINS_VITRINE_STATIQUE) expect(CHEMINS_MARKETING).toContain(c);
    expect(estVitrineStatique("/")).toBe(true);
    expect(estVitrineStatique("/faq")).toBe(false);
    expect(estVitrineStatique("/parrainage")).toBe(false);
    expect(estVitrineStatique(CHEMIN_VUE_GENERALE)).toBe(false);
  });

  it("le tableau de bord est privé : interdit dans robots.txt, absent du sitemap", () => {
    expect(genererRobots()).toContain("Disallow: /vue-generale");
    expect(genererSitemap()).not.toContain("vue-generale");
  });
});

describe("/prix réservé, /tarifs privé", () => {
  it("/prix est réservé au marketing, pas encore au sitemap tant que la page n'existe pas", () => {
    expect(CHEMINS_MARKETING_RESERVES).toContain("/prix");
    expect(SEGMENTS_APPLICATION as readonly string[]).not.toContain("prix");
    expect(genererSitemap()).not.toContain("/prix");
  });
  it("/tarifs reste une page privée de l'application", () => {
    expect(SEGMENTS_APPLICATION).toContain("tarifs");
    expect(genererSitemap()).not.toContain("/tarifs");
    expect(genererRobots()).toContain("Disallow: /tarifs");
  });
});

describe("poserCacheVitrine", () => {
  const html = (init?: ResponseInit) =>
    new Response("<html></html>", {
      status: 200,
      ...init,
      headers: { "content-type": "text/html; charset=utf-8", ...(init?.headers ?? {}) },
    });
  it("met en cache CDN une page de vitrine anonyme", () => {
    const r = poserCacheVitrine(new Request("https://hublify.fr/"), html());
    expect(r.headers.get("cache-control")).toBe(CACHE_VITRINE);
    expect(CACHE_VITRINE).toContain("s-maxage=");
  });
  it("ne met rien en cache hors vitrine, hors 200, hors HTML, hors GET ou avec cookie", () => {
    const cas: Array<[Request, Response]> = [
      [new Request("https://hublify.fr/faq"), html()],
      [new Request("https://hublify.fr/vue-generale"), html()],
      [new Request("https://hublify.fr/nexistepas"), html({ status: 404 })],
      [new Request("https://hublify.fr/", { method: "POST" }), html()],
      [new Request("https://hublify.fr/"), html({ headers: { "set-cookie": "a=1" } })],
      [
        new Request("https://hublify.fr/"),
        new Response("{}", { headers: { "content-type": "application/json" } }),
      ],
    ];
    for (const [req, rep] of cas) {
      expect(poserCacheVitrine(req, rep).headers.get("cache-control"), req.url).toBeNull();
    }
  });
});

describe("données structurées de l'accueil", () => {
  const graphe = donneesStructureesAccueil()["@graph"];
  it("Organization TECH-TRUST AGENCY et WebSite, sans note ni avis", () => {
    const org = graphe.find((n) => n["@type"] === "Organization");
    const site = graphe.find((n) => n["@type"] === "WebSite");
    expect(EDITEUR_RAISON_SOCIALE).toBe("TECH-TRUST AGENCY");
    expect(org).toMatchObject({ legalName: "TECH-TRUST AGENCY", url: "https://hublify.fr/" });
    expect(site).toMatchObject({ url: "https://hublify.fr/", inLanguage: "fr-FR" });
    const texte = JSON.stringify(donneesStructureesAccueil());
    expect(texte).not.toMatch(/aggregateRating|review/i);
  });
  it("SoftwareApplication avec les offres affichées sur la vitrine (tarifs du zip), et FAQPage de la FAQ affichée", () => {
    const appli = graphe.find((n) => n["@type"] === "SoftwareApplication") as
      { offers: { name: string; price?: string; priceCurrency: string }[] } | undefined;
    expect(graphe.map((n) => n["@type"])).toEqual([
      "Organization",
      "WebSite",
      "SoftwareApplication",
      "FAQPage",
    ]);
    const prix = (nom: string) => appli?.offers.find((o) => o.name === nom)?.price;
    expect(prix("Hublify Solo — mensuel")).toBe("14.90");
    expect(prix("Hublify Multi — mensuel")).toBe("24.90");
    expect(prix("Hublify Premium — mensuel")).toBe("39.90");
    expect(prix("Hublify Starter Pro — mensuel")).toBe("69.90");
    expect(prix("Hublify Business — mensuel")).toBe("129");
    expect(prix("Hublify Enterprise — mensuel")).toBe("249");
    expect(prix("Hublify Freemium")).toBe("0");
    expect(appli?.offers).toHaveLength(7);
    expect(appli?.offers.map((o) => o.name).join(" ")).not.toMatch(
      /Standard|conciergerie|annuel|Au-delà/,
    );
    expect(appli?.offers.every((o) => o.priceCurrency === "EUR")).toBe(true);
    const faq = graphe.find((n) => n["@type"] === "FAQPage") as
      { mainEntity: { name: string }[] } | undefined;
    expect(faq?.mainEntity.map((q) => q.name)).toEqual(QUESTIONS_FAQ.map((q) => q.question));
  });
  it("la balise script échappe `<`", () => {
    expect(scriptJsonLd({ a: "</script>" }).children).not.toContain("</script>");
  });
});

describe("llms.txt", () => {
  const txt = genererLlmsTxt();
  it("présente Hublify, l'éditeur et les limites actuelles", () => {
    expect(txt.startsWith("# Hublify\n")).toBe(true);
    expect(txt).toContain("TECH-TRUST AGENCY");
    expect(txt).toMatch(/Pas de synchronisation automatique avec Airbnb/);
    expect(txt).toContain("https://hublify.fr/");
  });
  it("ne pointe que vers des pages publiques indexables", () => {
    const liens = [...txt.matchAll(/\]\((https:\/\/hublify\.fr[^)]*)\)/g)].map((m) => m[1]);
    expect(liens.length).toBeGreaterThan(3);
    for (const l of liens) {
      expect(CHEMINS_MARKETING.map((c) => `https://hublify.fr${c}`)).toContain(l);
    }
  });
});

describe("règle Vercel avant le cache", () => {
  it("redirige `/` avec cookie de session vers /vue-generale, en no-store", () => {
    const config = readFileSync(join(RACINE, "vite.config.ts"), "utf8");
    expect(config).toContain('"__Secure-better-auth.session_token"');
    expect(config).toContain('"better-auth.session_token"');
    expect(config).toContain('src: "^/$"');
    expect(config).toContain('Location: "/vue-generale"');
    expect(config).toContain('"Cache-Control": "private, no-store"');
  });
  it("plus aucun appel à Google Fonts", () => {
    const racine = readFileSync(join(RACINE, "src/routes/__root.tsx"), "utf8");
    expect(racine).not.toContain("fonts.googleapis.com");
    expect(readFileSync(join(RACINE, "src/styles.css"), "utf8")).toContain("@fontsource/inter");
  });
});
