import { ORIGINES_SITE } from "@/lib/site";

/** 308 : redirection permanente qui conserve la méthode (un POST ne devient pas un GET). */
export const STATUT_REDIRECTION_HTTPS = 308;

const HOTES_PUBLICS = new Set(ORIGINES_SITE.map((origine) => new URL(origine).host));

function premiereValeur(entete: string | null): string {
  return (entete ?? "").split(",")[0]?.trim() ?? "";
}

function hoteDe(request: Request): string {
  const brut = premiereValeur(
    request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
  );
  return brut.replace(/:\d+$/, "").toLowerCase();
}

/**
 * Redirection HTTP → HTTPS uniquement en production Vercel, et seulement pour
 * hublify.fr / www.hublify.fr. Le développement local, la Preview et les
 * alias *.vercel.app restent inchangés : pas de boucle, pas de surprise en CI.
 *
 * On ne se fie pas à `request.url` pour le protocole : sur Vercel il peut
 * déjà être normalisé. Le signal fiable est `x-forwarded-proto`.
 */
export function reponseRedirectionHttps(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Response | null {
  if (env["VERCEL_ENV"] !== "production") return null;

  const proto = premiereValeur(request.headers.get("x-forwarded-proto")).toLowerCase();
  if (proto !== "http") return null;

  const hote = hoteDe(request);
  if (!HOTES_PUBLICS.has(hote)) return null;

  const arrivee = new URL(request.url);
  arrivee.protocol = "https:";
  arrivee.hostname = hote;
  arrivee.port = "";

  return new Response(null, {
    status: STATUT_REDIRECTION_HTTPS,
    headers: { Location: arrivee.toString() },
  });
}
