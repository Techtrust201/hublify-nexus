import { estVitrineStatique } from "@/lib/routes-publiques";

/** Navigateur : revalide toujours. CDN Vercel : 1 h, puis contenu périmé servi 24 h pendant la mise à jour. */
export const CACHE_VITRINE = "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400";

/**
 * Pose l'en-tête de cache CDN sur une page de la vitrine statique : GET/HEAD, 200, HTML,
 * et seulement si la réponse ne dépose aucun cookie (sinon elle serait propre à un visiteur).
 * Les autres réponses gardent leur en-tête d'origine.
 */
export function poserCacheVitrine(requete: Request, reponse: Response): Response {
  if (requete.method !== "GET" && requete.method !== "HEAD") return reponse;
  if (reponse.status !== 200) return reponse;
  if (!(reponse.headers.get("content-type") ?? "").includes("text/html")) return reponse;
  if (reponse.headers.has("set-cookie")) return reponse;
  let chemin: string;
  try {
    chemin = new URL(requete.url).pathname;
  } catch {
    return reponse;
  }
  if (!estVitrineStatique(chemin)) return reponse;
  reponse.headers.set("Cache-Control", CACHE_VITRINE);
  return reponse;
}
