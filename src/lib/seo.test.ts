import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { originesDeConfiance } from "@/lib/origines";
import { origineInvitation } from "@/lib/mail-invitation";
import { CHEMINS_AUTH, CHEMINS_MARKETING } from "@/lib/routes-publiques";
import {
  genererRobots,
  genererSitemap,
  metaCommunes,
  PAGES_INDEXABLES,
  ROBOTS_INDEXABLE,
  ROBOTS_PAR_DEFAUT,
  SEGMENTS_APPLICATION,
  teteIndexable,
} from "@/lib/seo";
import { CHEMIN_IMAGE_PARTAGE, ORIGINES_SITE, URL_SITE, URL_SITE_WWW, urlDuSite } from "@/lib/site";

const RACINE = process.cwd();
const ROUTES = join(RACINE, "src/routes");

function fichiersSource(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiersSource(chemin);
    return /\.(ts|tsx)$/.test(nom) && !/\.test\.tsx?$/.test(nom) ? [chemin] : [];
  });
}

describe("adresse du site", () => {
  it("est une seule constante, sans vercel.app", () => {
    expect(URL_SITE).toBe("https://hublify.fr");
    expect(URL_SITE_WWW).toBe("https://www.hublify.fr");
    expect(ORIGINES_SITE).toEqual([URL_SITE, URL_SITE_WWW]);
    expect(urlDuSite("/faq")).toBe("https://hublify.fr/faq");
    expect(urlDuSite("/")).toBe("https://hublify.fr/");
    expect(urlDuSite("faq")).toBe("https://hublify.fr/faq");
  });

  it("n'est écrite en dur nulle part ailleurs que dans site.ts", () => {
    const fautifs = fichiersSource(join(RACINE, "src"))
      .filter((f) => !f.endsWith("src/lib/site.ts"))
      .filter((f) => /https:\/\/(www\.)?hublify\.fr/.test(readFileSync(f, "utf8")));
    expect(fautifs).toEqual([]);
  });

  it("ne met aucune URL vercel.app dans les balises ni dans les fichiers SEO", () => {
    const fichiers = [
      join(RACINE, "src/lib/seo.ts"),
      join(RACINE, "src/lib/site.ts"),
      ...fichiersSource(ROUTES),
    ];
    const fautifs = fichiers.filter((f) => /vercel\.app/.test(readFileSync(f, "utf8")));
    expect(fautifs).toEqual([]);
    expect(genererSitemap()).not.toContain("vercel.app");
    expect(genererRobots()).not.toContain("vercel.app");
  });
});

describe("sitemap.xml", () => {
  const xml = genererSitemap();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

  it("liste exactement les pages marketing publiques, en https://hublify.fr", () => {
    expect(urls).toEqual(CHEMINS_MARKETING.map((c) => urlDuSite(c)));
    expect(urls).toContain("https://hublify.fr/");
    expect(new Set(urls).size).toBe(urls.length);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
  });

  it("n'expose ni connexion, ni inscription, ni page d'application", () => {
    for (const chemin of CHEMINS_AUTH) expect(urls).not.toContain(urlDuSite(chemin));
    for (const segment of SEGMENTS_APPLICATION) {
      expect(urls.some((u) => u?.startsWith(urlDuSite(`/${segment}`)))).toBe(false);
    }
  });
});

describe("robots.txt", () => {
  const texte = genererRobots();
  const lignes = texte.split("\n");

  it("déclare le sitemap en https://hublify.fr", () => {
    expect(lignes).toContain("Sitemap: https://hublify.fr/sitemap.xml");
  });

  it("n'a qu'un seul groupe d'agents, qui n'interdit pas tout le site", () => {
    expect(lignes.filter((l) => l.startsWith("User-agent:"))).toEqual(["User-agent: *"]);
    expect(lignes).toContain("Allow: /");
    expect(lignes).not.toContain("Disallow: /");
  });

  it("interdit l'API et chaque segment d'application", () => {
    expect(lignes).toContain("Disallow: /api/");
    for (const segment of SEGMENTS_APPLICATION) expect(lignes).toContain(`Disallow: /${segment}`);
  });

  it("ne bloque aucune page publique à référencer", () => {
    const interdits = lignes.filter((l) => l.startsWith("Disallow: ")).map((l) => l.slice(10));
    for (const chemin of PAGES_INDEXABLES) {
      expect(interdits.some((i) => i !== "" && chemin.startsWith(i))).toBe(false);
    }
  });

  it("laisse les pages d'authentification explorables pour que leur noindex soit lu", () => {
    for (const chemin of CHEMINS_AUTH) expect(lignes).not.toContain(`Disallow: ${chemin}`);
  });
});

describe("classement des routes", () => {
  it("chaque route est publique, d'authentification, technique ou privée", () => {
    const connus = new Set<string>([
      ...CHEMINS_MARKETING.map((c) => c.slice(1)),
      ...CHEMINS_AUTH.map((c) => c.slice(1)),
      ...SEGMENTS_APPLICATION,
      "",
      "api",
      "__root",
      "README",
      "index",
      "robots[",
      "sitemap[",
      "llms[",
    ]);
    const inconnus = readdirSync(ROUTES)
      .filter((nom) => !/\.test\.tsx?$/.test(nom))
      .map((nom) => nom.split(".")[0] ?? "")
      .filter((segment) => !connus.has(segment));
    expect(inconnus).toEqual([]);
  });

  it("chaque page marketing déclare sa tête indexable avec son propre chemin", () => {
    for (const chemin of CHEMINS_MARKETING) {
      const nom = chemin === "/" ? "index" : chemin.slice(1);
      const source = readFileSync(join(ROUTES, `${nom}.tsx`), "utf8");
      expect(source, nom).toContain("teteIndexable");
      expect(source, nom).toContain(`chemin: "${chemin}"`);
    }
  });

  it("aucune autre route n'ouvre l'indexation", () => {
    const marketing = new Set(CHEMINS_MARKETING.map((c) => (c === "/" ? "index" : c.slice(1))));
    const fautives = readdirSync(ROUTES)
      .filter((nom) => nom.endsWith(".tsx"))
      .filter((nom) => !marketing.has(nom.replace(/\.tsx$/, "")))
      .filter((nom) =>
        /teteIndexable|ROBOTS_INDEXABLE/.test(readFileSync(join(ROUTES, nom), "utf8")),
      );
    expect(fautives).toEqual([]);
  });
});

describe("balises d'une page publique", () => {
  const tete = teteIndexable({
    chemin: "/faq",
    titre: "FAQ — Hublify",
    description: "Questions fréquentes.",
  });
  const meta = (cle: string) =>
    tete.meta.find(
      (m) => ("name" in m && m.name === cle) || ("property" in m && m.property === cle),
    );

  it("pose canonical, og:url, og:title propre à la page et robots ouvert", () => {
    expect(tete.links).toEqual([{ rel: "canonical", href: "https://hublify.fr/faq" }]);
    expect(meta("og:url")).toMatchObject({ content: "https://hublify.fr/faq" });
    expect(meta("og:title")).toMatchObject({ content: "FAQ — Hublify" });
    expect(meta("og:description")).toMatchObject({ content: "Questions fréquentes." });
    expect(meta("description")).toMatchObject({ content: "Questions fréquentes." });
    expect(meta("robots")).toMatchObject({ content: ROBOTS_INDEXABLE });
    expect(ROBOTS_INDEXABLE).not.toMatch(/noindex/);
  });

  it("canonical de l'accueil : https://hublify.fr/", () => {
    const accueil = teteIndexable({ chemin: "/", titre: "A", description: "B" });
    expect(accueil.links[0]?.href).toBe("https://hublify.fr/");
  });
});

describe("balises communes", () => {
  const communes = metaCommunes();

  it("ferment l'indexation par défaut", () => {
    expect(communes.find((m) => "name" in m && m.name === "robots")?.content).toBe(
      ROBOTS_PAR_DEFAUT,
    );
    expect(ROBOTS_PAR_DEFAUT).toMatch(/noindex/);
  });

  it("donnent une image de partage absolue en https://hublify.fr", () => {
    const image = communes.find((m) => "property" in m && m.property === "og:image");
    expect(image?.content).toBe(`https://hublify.fr${CHEMIN_IMAGE_PARTAGE}`);
    const fichier = join(RACINE, "public", CHEMIN_IMAGE_PARTAGE);
    expect(existsSync(fichier)).toBe(true);
    const octets = readFileSync(fichier);
    expect(octets.subarray(1, 4).toString("ascii")).toBe("PNG");
    expect(octets.readUInt32BE(16)).toBe(1200);
    expect(octets.readUInt32BE(20)).toBe(630);
    expect(communes.find((m) => "name" in m && m.name === "twitter:card")?.content).toBe(
      "summary_large_image",
    );
  });
});

describe("origines de confiance de l'authentification", () => {
  it("ajoutent hublify.fr et www sans retirer l'alias vercel.app", () => {
    const liste = originesDeConfiance({});
    expect(liste).toContain("https://hublify.fr");
    expect(liste).toContain("https://www.hublify.fr");
    expect(liste).toContain("https://hublify-nexus.vercel.app");
    expect(liste).toContain("http://localhost:8080");
  });

  it("gardent les origines configurées, sans doublon", () => {
    const liste = originesDeConfiance({
      BETTER_AUTH_URL: "https://hublify.fr",
      VERCEL_URL: "hublify-nexus-abc-techtrust.vercel.app",
      VERCEL_PROJECT_PRODUCTION_URL: "hublify.fr",
    });
    expect(liste).toContain("https://hublify-nexus-abc-techtrust.vercel.app");
    expect(liste.filter((o) => o === "https://hublify.fr")).toHaveLength(1);
  });

  it("n'acceptent pas un hôte inconnu", () => {
    expect(originesDeConfiance({})).not.toContain("https://attaquant.exemple");
    expect(originesDeConfiance({})).not.toContain("https://hublify.fr.attaquant.exemple");
  });
});

describe("origine des liens d'invitation avec le domaine public", () => {
  const avant = {
    BETTER_AUTH_URL: "https://hublify-nexus.vercel.app",
    VERCEL_PROJECT_PRODUCTION_URL: "hublify-nexus.vercel.app",
  };

  it("reprend hublify.fr et www quand l'administrateur y travaille", () => {
    expect(origineInvitation("https://hublify.fr", avant)).toBe("https://hublify.fr");
    expect(origineInvitation("https://www.hublify.fr/equipe", avant)).toBe(
      "https://www.hublify.fr",
    );
  });

  it("garde hublify-nexus.vercel.app tant qu'il est l'origine configurée", () => {
    expect(origineInvitation("https://hublify-nexus.vercel.app", avant)).toBe(
      "https://hublify-nexus.vercel.app",
    );
    expect(origineInvitation(undefined, avant)).toBe("https://hublify-nexus.vercel.app");
  });

  it("après la bascule, l'origine configurée devient hublify.fr et l'ancien alias reste accepté", () => {
    const apres = { ...avant, BETTER_AUTH_URL: "https://hublify.fr" };
    expect(origineInvitation(undefined, apres)).toBe("https://hublify.fr");
    expect(origineInvitation("https://hublify-nexus.vercel.app", apres)).toBe(
      "https://hublify-nexus.vercel.app",
    );
  });

  it("refuse un hôte qui ressemble au domaine public", () => {
    expect(origineInvitation("https://hublify.fr.attaquant.exemple", avant)).toBe(
      "https://hublify-nexus.vercel.app",
    );
    expect(origineInvitation("http://hublify.fr", avant)).toBe("https://hublify-nexus.vercel.app");
  });

  it("ne choisit jamais le domaine public par défaut en local", () => {
    expect(origineInvitation(undefined, {})).toBe("http://localhost:8080");
  });
});
