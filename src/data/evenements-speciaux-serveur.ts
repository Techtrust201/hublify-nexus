import type { DepsEtat } from "@/data/etat-distant";
import { peutEcrireCollection } from "@/data/portee-role";
import type { ChoixEvenements } from "@/lib/evenements-speciaux";
import type { Sql } from "@/lib/sql";

/**
 * Planning P5 : choix actif / inactif des « Événements spéciaux », par compte
 * (`public.evenements_speciaux_choix`, migration 030).
 *
 * Tant que la migration n'est pas appliquée, la lecture renvoie « aucun choix » (tout est
 * actif) et l'écriture répond `migration_absente` sans rien écrire.
 */

let tablePrete = false;

/** Vrai quand la migration 030 est appliquée ; seul le « oui » est mis en cache. */
export async function schemaChoixEvenementsPret(sql: Sql): Promise<boolean> {
  if (tablePrete) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from information_schema.tables
      where table_schema = 'public' and table_name = 'evenements_speciaux_choix'`,
  )) as { n: number | string }[];
  tablePrete = Number(rows[0]?.n ?? 0) === 1;
  return tablePrete;
}

/** Pour les tests : oublie le résultat mis en cache. */
export function oublierSchemaChoixEvenements() {
  tablePrete = false;
}

export type LectureChoix =
  | { ok: true; choix: ChoixEvenements; enregistrable: boolean }
  | { ok: false; raison: "non_authentifie" | "non_configure"; message: string };

export async function lireChoixEvenements(deps: DepsEtat): Promise<LectureChoix> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  if (!(await schemaChoixEvenementsPret(sql))) return { ok: true, choix: {}, enregistrable: false };
  const rows = (await sql.query(
    `select evenement_id, actif from public.evenements_speciaux_choix where org_id = $1::uuid`,
    [org.orgId],
  )) as { evenement_id: string; actif: boolean }[];
  return {
    ok: true,
    enregistrable: true,
    choix: Object.fromEntries(rows.map((r) => [r.evenement_id, Boolean(r.actif)])),
  };
}

export type ResultatChoix =
  | { ok: true; enregistres: number }
  | {
      ok: false;
      raison: "non_authentifie" | "non_configure" | "interdit" | "migration_absente";
      message: string;
    };

export async function enregistrerChoixEvenements(
  deps: DepsEtat,
  choix: { id: string; actif: boolean }[],
): Promise<ResultatChoix> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  if (!peutEcrireCollection(org, "evenements")) {
    return {
      ok: false,
      raison: "interdit",
      message: "Vous n'avez pas le droit de modifier les événements.",
    };
  }
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  if (!(await schemaChoixEvenementsPret(sql))) {
    return {
      ok: false,
      raison: "migration_absente",
      message:
        "Choix appliqué pour cette visite seulement : l'enregistrement sera disponible après la mise à jour de la base.",
    };
  }
  // Un seul envoi : le dernier choix d'un même identifiant l'emporte.
  const parId = new Map(choix.map((c) => [c.id, c.actif]));
  await sql.query(
    `insert into public.evenements_speciaux_choix (org_id, evenement_id, actif, updated_at)
     select $1::uuid, c.id, c.actif, now()
       from unnest($2::text[], $3::boolean[]) as c(id, actif)
     on conflict (org_id, evenement_id) do update set
       actif = excluded.actif,
       updated_at = now()`,
    [org.orgId, [...parId.keys()], [...parId.values()]],
  );
  return { ok: true, enregistres: parId.size };
}
