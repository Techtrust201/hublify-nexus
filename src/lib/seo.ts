import { CHEMINS_MARKETING } from "@/lib/routes-publiques";
import {
  CHEMIN_IMAGE_PARTAGE,
  HAUTEUR_IMAGE_PARTAGE,
  LARGEUR_IMAGE_PARTAGE,
  NOM_DU_SITE,
  URL_SITE,
  urlDuSite,
} from "@/lib/site";

/** Par défaut, toute page est exclue des moteurs : seules les pages publiques s'ouvrent. */
export const ROBOTS_PAR_DEFAUT = "noindex, nofollow";
export const ROBOTS_INDEXABLE = "index, follow, max-image-preview:large";

/** Pages publiques à référencer : la liste des pages marketing, sans doublon de saisie. */
export const PAGES_INDEXABLES: readonly string[] = CHEMINS_MARKETING;

/**
 * Premiers segments des routes de l'application, derrière la connexion.
 * Interdits d'exploration dans robots.txt. Un test échoue si une route est ajoutée
 * sans être classée (publique, authentification ou privée).
 */
export const SEGMENTS_APPLICATION = [
  "analyse",
  "assistance",
  "documents",
  "dossiers",
  "espace",
  "formations",
  "gestion",
  "inventaire",
  "messagerie",
  "missions",
  "occupants",
  "outils",
  "parametrage",
  "patrimoines",
  "planning",
  "precheckin",
  "prise-en-main",
  "prestataires",
  "profil",
  "reservations",
  "tarifs",
  "team",
] as const;

/** Balises communes à toutes les pages (rendues par la racine). */
export function metaCommunes() {
  return [
    { name: "robots", content: ROBOTS_PAR_DEFAUT },
    { property: "og:site_name", content: NOM_DU_SITE },
    { property: "og:type", content: "website" },
    { property: "og:locale", content: "fr_FR" },
    { property: "og:image", content: urlDuSite(CHEMIN_IMAGE_PARTAGE) },
    { property: "og:image:type", content: "image/png" },
    { property: "og:image:width", content: String(LARGEUR_IMAGE_PARTAGE) },
    { property: "og:image:height", content: String(HAUTEUR_IMAGE_PARTAGE) },
    { property: "og:image:alt", content: "Hublify — Tous vos biens. Un seul tableau de bord." },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: urlDuSite(CHEMIN_IMAGE_PARTAGE) },
  ];
}

/**
 * Tête d'une page publique référençable : titre, description, canonical,
 * og:title / og:description / og:url propres à la page, robots ouvert.
 */
export function teteIndexable(page: { chemin: string; titre: string; description: string }) {
  const url = urlDuSite(page.chemin);
  return {
    meta: [
      { title: page.titre },
      { name: "description", content: page.description },
      { name: "robots", content: ROBOTS_INDEXABLE },
      { property: "og:title", content: page.titre },
      { property: "og:description", content: page.description },
      { property: "og:url", content: url },
      { name: "twitter:title", content: page.titre },
      { name: "twitter:description", content: page.description },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

export function genererSitemap(): string {
  const lignes = PAGES_INDEXABLES.map((chemin) => `  <url><loc>${urlDuSite(chemin)}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...lignes,
    "</urlset>",
    "",
  ].join("\n");
}

export function genererRobots(): string {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    ...SEGMENTS_APPLICATION.map((segment) => `Disallow: /${segment}`),
    "",
    `Sitemap: ${URL_SITE}/sitemap.xml`,
    "",
  ].join("\n");
}
