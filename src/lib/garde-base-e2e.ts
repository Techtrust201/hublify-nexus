/**
 * Garde-fou : les tests de bout en bout (et le seed qui les prépare) écrivent, purgent et
 * créent des comptes. Ils ne doivent jamais viser la base de production.
 *
 * Règles, dans l'ordre :
 * 1. Hôte de production connu → refus, sans exception possible. La liste contient
 *    l'identifiant de compute Neon de la prod (`ep-…`, visible dans la console Neon : ce n'est
 *    pas un secret, il ne donne accès à rien sans mot de passe), plus les hôtes ajoutés par
 *    `HUBLIFY_PROD_DB_HOTES` (séparés par des virgules) si la prod change de compute.
 * 2. Base locale (localhost, 127.0.0.1, ::1, service `postgres` de docker compose) → accepté.
 * 3. Toute autre base distante → refus, sauf `E2E_BASE_DISTANTE=1` posé exprès (base de test
 *    séparée, par exemple la branche Neon de test).
 *
 * Aucune URL complète, aucun mot de passe n'apparaît dans les messages : seulement l'hôte.
 */

/** Identifiants de compute Neon de la production (projet small-resonance-98322805). */
export const HOTES_PROD_CONNUS: readonly string[] = ["ep-blue-fire-b23btjs2"];

const HOTES_LOCAUX = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "postgres"]);

type Env = Record<string, string | undefined>;

export type VerdictBase = { ok: true; hote: string | null } | { ok: false; raison: string };

export function hoteDeUrl(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase() || null;
  } catch {
    return null;
  }
}

export function hotesProd(env: Env): string[] {
  const extra = (env["HUBLIFY_PROD_DB_HOTES"] ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return [...HOTES_PROD_CONNUS, ...extra];
}

/**
 * Un hôte Neon de la prod peut s'écrire `ep-xxx.region…`, `ep-xxx-pooler.region…` ou
 * `ep-xxx-t4g…` : on compare donc le premier segment par préfixe d'identifiant.
 */
export function estHoteProd(hote: string, env: Env): boolean {
  const h = hote.toLowerCase();
  const premier = h.split(".")[0] ?? h;
  return hotesProd(env).some(
    (p) => h === p || premier === p || premier.startsWith(`${p}-`) || h.startsWith(`${p}.`),
  );
}

export function verifierBaseE2E(url: string | undefined, env: Env = process.env): VerdictBase {
  if (!url) return { ok: true, hote: null };
  const hote = hoteDeUrl(url);
  if (!hote) {
    return {
      ok: false,
      raison: "DATABASE_URL illisible : impossible de vérifier que ce n'est pas la production.",
    };
  }
  if (estHoteProd(hote, env)) {
    return {
      ok: false,
      raison: `DATABASE_URL vise la base de PRODUCTION (${hote}). Les tests et le seed sont refusés sur cette base.`,
    };
  }
  if (HOTES_LOCAUX.has(hote)) return { ok: true, hote };
  if (env["E2E_BASE_DISTANTE"] === "1") return { ok: true, hote };
  return {
    ok: false,
    raison:
      `DATABASE_URL vise une base distante (${hote}). Les tests tournent sur une base locale ; ` +
      "pour une base de test distante séparée, posez E2E_BASE_DISTANTE=1.",
  };
}

/** Lève une erreur (arrêt immédiat) si la base n'est pas autorisée. */
export function exigerBaseE2E(url: string | undefined, env: Env = process.env) {
  const verdict = verifierBaseE2E(url, env);
  if (!verdict.ok) throw new Error(`Garde-fou base de données : ${verdict.raison}`);
  return verdict;
}
