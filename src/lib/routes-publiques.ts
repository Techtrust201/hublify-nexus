/**
 * Chemins accessibles sans session.
 * Les pages d'authentification ne chargent pas la session dans la racine
 * (chaque page la vérifie elle-même). Les pages marketing la chargent si elle
 * existe, pour afficher l'application aux personnes déjà connectées.
 */

export const CHEMINS_AUTH = [
  "/connexion",
  "/inscription",
  "/mot-de-passe-oublie",
  "/reinitialiser-mot-de-passe",
] as const;

export const CHEMINS_MARKETING = [
  "/",
  "/faq",
  "/parrainage",
  "/cgu",
  "/cgv",
  "/confidentialite",
  "/choix-du-profil",
  "/blog",
  "/guides",
  "/modeles",
  "/nouveautes",
] as const;

/** Tableau de bord des gestionnaires (anciennement servi sur `/`). */
export const CHEMIN_VUE_GENERALE = "/vue-generale";

/**
 * Pages publiques dont le rendu serveur est identique pour tout le monde : le serveur ne lit
 * jamais la session pour elles, ce qui permet de les mettre en cache sur le CDN.
 * `/faq` et `/parrainage` n'y sont pas : une personne connectée y voit l'application.
 */
export const CHEMINS_VITRINE_STATIQUE = [
  "/",
  "/cgu",
  "/cgv",
  "/confidentialite",
  "/choix-du-profil",
  "/blog",
  "/guides",
  "/modeles",
  "/nouveautes",
] as const satisfies readonly (typeof CHEMINS_MARKETING)[number][];

/**
 * Pages marketing prévues (plan landing, étapes 3 et 5) mais pas encore créées : réservées
 * ici pour ne jamais être prises par l'application. Elles n'entrent dans `CHEMINS_MARKETING`
 * (donc dans sitemap.xml) que le jour où la page existe. `/tarifs` reste une page privée
 * de l'application : la grille publique vivra sur `/prix`.
 */
export const CHEMINS_MARKETING_RESERVES = ["/prix"] as const;

/** Cookies de session Better Auth (`__Secure-` en production HTTPS). */
export const COOKIES_SESSION = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
] as const;

/** Vrai si l'en-tête Cookie contient un jeton de session (présence seulement, aucune vérification). */
export function aCookieSession(enTeteCookie: string | null | undefined): boolean {
  if (!enTeteCookie) return false;
  return enTeteCookie.split(";").some((morceau) => {
    const egal = morceau.indexOf("=");
    if (egal <= 0) return false;
    const nom = morceau.slice(0, egal).trim();
    const valeur = morceau.slice(egal + 1).trim();
    return (COOKIES_SESSION as readonly string[]).includes(nom) && valeur.length > 0;
  });
}

export function estVitrineStatique(pathname: string): boolean {
  return (CHEMINS_VITRINE_STATIQUE as readonly string[]).includes(pathname);
}

export function estCheminAuth(pathname: string): boolean {
  return (CHEMINS_AUTH as readonly string[]).includes(pathname);
}

export function estCheminMarketing(pathname: string): boolean {
  return (CHEMINS_MARKETING as readonly string[]).includes(pathname);
}

/** Accueil mobile visible sans session : onboarding 374:2271, avant connexion. */
export function estAccueilPortailPublic(pathname: string): boolean {
  return pathname === "/espace" || pathname === "/espace/";
}
