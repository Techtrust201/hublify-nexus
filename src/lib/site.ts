/**
 * Adresse publique du site : le SEUL endroit où elle est écrite.
 * Canonical, Open Graph, robots.txt, sitemap.xml et origines de confiance en dérivent.
 * Aucune adresse de plateforme d'hébergement dans les balises destinées aux moteurs de recherche.
 */
export const URL_SITE = "https://hublify.fr";

/** Redirigé en 301 vers `URL_SITE` côté Vercel, mais reconnu comme origine fiable. */
export const URL_SITE_WWW = "https://www.hublify.fr";

export const ORIGINES_SITE: readonly string[] = [URL_SITE, URL_SITE_WWW];

/** Image de partage 1200 × 630 (public/og-hublify.png). */
export const CHEMIN_IMAGE_PARTAGE = "/og-hublify.png";
export const LARGEUR_IMAGE_PARTAGE = 1200;
export const HAUTEUR_IMAGE_PARTAGE = 630;
export const NOM_DU_SITE = "Hublify";

/** URL absolue d'un chemin du site (`/` donne `https://hublify.fr/`). */
export function urlDuSite(chemin: string): string {
  const propre = chemin.startsWith("/") ? chemin : `/${chemin}`;
  return `${URL_SITE}${propre}`;
}
