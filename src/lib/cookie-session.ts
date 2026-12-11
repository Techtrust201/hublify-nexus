import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { aCookieSession } from "@/lib/routes-publiques";

/**
 * Côté serveur : la requête porte-t-elle un cookie de session ? Simple présence, sans base
 * de données ni Better Auth, pour rediriger `/` vers le tableau de bord sans rendre la
 * vitrine dépendante de la session. Côté navigateur, le cookie est HttpOnly : toujours faux.
 */
export const requeteAvecCookieSession = createIsomorphicFn()
  .server(() => aCookieSession(getRequestHeader("cookie")))
  .client(() => false);
