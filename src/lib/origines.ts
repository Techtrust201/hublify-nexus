import { ORIGINES_SITE } from "@/lib/site";

export function urlPublique(hote: string | undefined) {
  const v = hote?.trim();
  if (!v) return undefined;
  return v.startsWith("http://") || v.startsWith("https://") ? v : `https://${v}`;
}

/**
 * Origines autorisées à appeler l'authentification : production configurée,
 * Preview Vercel, développement local, alias historique et domaine public du site.
 * Le domaine public s'ajoute sans retirer `hublify-nexus.vercel.app` : les liens
 * déjà envoyés par mail restent valables après la bascule.
 */
export function originesDeConfiance(env: Record<string, string | undefined>): string[] {
  const liste = [
    env["BETTER_AUTH_URL"],
    urlPublique(env["VERCEL_URL"]),
    urlPublique(env["VERCEL_BRANCH_URL"]),
    urlPublique(env["VERCEL_PROJECT_PRODUCTION_URL"]),
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "https://hublify-nexus.vercel.app",
    ...ORIGINES_SITE,
  ].filter((x): x is string => Boolean(x));
  return [...new Set(liste)];
}
