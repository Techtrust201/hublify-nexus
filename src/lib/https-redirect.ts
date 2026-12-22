import { ORIGINES_SITE, URL_SITE } from "@/lib/site";

/** 308 : redirection permanente qui conserve la méthode (un POST ne devient pas un GET). */
export const STATUT_REDIRECTION_HTTPS = 308;

/** 301 : redirection permanente de l'ancien domaine hublify.fr vers hucasa.fr. */
export const STATUT_REDIRECTION_ANCIEN_DOMAINE = 301;

const HOTES_PUBLICS = new Set(ORIGINES_SITE.map((origine) => new URL(origine).host));
const ANCIENS_HOTES = new Set(["hublify.fr", "www.hublify.fr"]);
const HOTE_CANONIQUE = new URL(URL_SITE).hostname;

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
 * Redirections d'entrée uniquement en production Vercel :
 * 1. Ancien domaine hublify.fr / www.hublify.fr → 301 vers https://hucasa.fr (chemin et requête conservés).
 * 2. HTTP → HTTPS en 308 sur hucasa.fr / www.hucasa.fr.
 * Le développement local, la Preview (dont test.hublify.fr) et les alias *.vercel.app restent inchangés.
 */
export function reponseRedirectionHttps(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Response | null {
  if (env["VERCEL_ENV"] !== "production") return null;

  const hote = hoteDe(request);

  if (ANCIENS_HOTES.has(hote)) {
    const arrivee = new URL(request.url);
    arrivee.protocol = "https:";
    arrivee.hostname = HOTE_CANONIQUE;
    arrivee.port = "";

    return new Response(null, {
      status: STATUT_REDIRECTION_ANCIEN_DOMAINE,
      headers: { Location: arrivee.toString() },
    });
  }

  const proto = premiereValeur(request.headers.get("x-forwarded-proto")).toLowerCase();
  if (proto !== "http") return null;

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
