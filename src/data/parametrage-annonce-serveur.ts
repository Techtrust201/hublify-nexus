import { aLeDroit } from "@/auth/permissions";
import type { DepsEtat } from "@/data/etat-distant";
import { peutEcrireCollection } from "@/data/portee-role";
import {
  normaliserMajorations,
  type ParametrageStocke,
  type SaisieParametrage,
} from "@/lib/parametrage-annonce";
import type { Sql } from "@/lib/sql";

/**
 * Tarifs T2 : paramétrage de l'annonce côté serveur.
 *
 * - tarif standard : `public.biens.base_nuit` (toujours disponible) ;
 * - séjour minimum et majorations par jour : `public.biens.sejour_minimum` et
 *   `public.biens.majorations_jour` (migration 031).
 *
 * Tant que la 031 n'est pas appliquée, la lecture renvoie « rien de réglé » et une écriture du
 * séjour minimum ou des majorations répond `migration_absente` sans rien écrire. Garde-fous :
 * droit « Modifier les finances » et écriture des logements ; tous les logements doivent
 * appartenir au compte, sinon rien n'est écrit (une seule requête, atomique).
 */

let colonnesPretes = false;

/** Vrai quand la migration 031 est appliquée ; seul le « oui » est mis en cache. */
export async function schemaParametragePret(sql: Sql): Promise<boolean> {
  if (colonnesPretes) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from information_schema.columns
      where table_schema = 'public' and table_name = 'biens'
        and column_name in ('sejour_minimum', 'majorations_jour')`,
  )) as { n: number | string }[];
  colonnesPretes = Number(rows[0]?.n ?? 0) === 2;
  return colonnesPretes;
}

/** Pour les tests : oublie le résultat mis en cache. */
export function oublierSchemaParametrage() {
  colonnesPretes = false;
}

export type LectureParametrage =
  | { ok: true; parBien: Record<string, ParametrageStocke>; enregistrable: boolean }
  | { ok: false; raison: "non_authentifie" | "non_configure"; message: string };

export async function lireParametragesAnnonce(deps: DepsEtat): Promise<LectureParametrage> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  if (!(await schemaParametragePret(sql))) return { ok: true, parBien: {}, enregistrable: false };
  const rows = (await sql.query(
    `select id, sejour_minimum, majorations_jour from public.biens
      where org_id = $1::uuid and (sejour_minimum is not null or majorations_jour is not null)`,
    [org.orgId],
  )) as { id: string; sejour_minimum: number | string | null; majorations_jour: unknown }[];
  return {
    ok: true,
    enregistrable: true,
    parBien: Object.fromEntries(
      rows.map((r) => [
        r.id,
        {
          sejourMinimum: r.sejour_minimum === null ? null : Number(r.sejour_minimum),
          majorationsJour: normaliserMajorations(
            typeof r.majorations_jour === "string"
              ? (JSON.parse(r.majorations_jour) as unknown)
              : r.majorations_jour,
          ),
        },
      ]),
    ),
  };
}

export type RaisonParametrage =
  "non_authentifie" | "non_configure" | "interdit" | "introuvable" | "migration_absente";

export type ResultatParametrage =
  { ok: true; logements: number } | { ok: false; raison: RaisonParametrage; message: string };

/** Enregistre UN changement (saisie déjà validée par `validerSaisieParametrage`). */
export async function enregistrerParametrageAnnonce(
  deps: DepsEtat,
  saisie: SaisieParametrage,
): Promise<ResultatParametrage> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  if (!aLeDroit(org.droits, "mod-finances") || !peutEcrireCollection(org, "biens")) {
    return {
      ok: false,
      raison: "interdit",
      message: "Vous n'avez pas le droit de modifier les tarifs.",
    };
  }
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  const avecColonnes = await schemaParametragePret(sql);
  if (!avecColonnes && (saisie.sejourMinimum !== undefined || saisie.majorations !== undefined)) {
    return {
      ok: false,
      raison: "migration_absente",
      message:
        "Séjour minimum et tarifs spéciaux seront enregistrables après la mise à jour de la base.",
    };
  }

  const ajouts: Record<string, number> = {};
  const retraits: string[] = [];
  for (const [jour, v] of Object.entries(saisie.majorations ?? {})) {
    if (v === null || v === undefined || v === 0) retraits.push(jour);
    else ajouts[jour] = v;
  }
  const params: unknown[] = [org.orgId, saisie.bienIds, saisie.tarifStandard ?? null];
  const ensembles = ["base_nuit = coalesce($3::int, base_nuit)", "updated_at = now()"];
  if (avecColonnes) {
    params.push(
      saisie.sejourMinimum ?? null,
      saisie.majorations ? JSON.stringify(ajouts) : null,
      retraits,
    );
    ensembles.push(
      "sejour_minimum = coalesce($4::smallint, sejour_minimum)",
      `majorations_jour = case when $5::jsonb is null then majorations_jour
         else nullif((coalesce(majorations_jour, '{}'::jsonb) || $5::jsonb) - $6::text[], '{}'::jsonb)
       end`,
    );
  }
  const rows = (await sql.query(
    `with cibles as (
       select id from public.biens where org_id = $1::uuid and id = any($2::text[])
     ), maj as (
       update public.biens set ${ensembles.join(", ")}
        where org_id = $1::uuid and id = any($2::text[])
          and (select count(*) from cibles) = cardinality($2::text[])
       returning id
     )
     select (select count(*) from cibles)::int as trouves, (select count(*) from maj)::int as modifies`,
    params,
  )) as { trouves: number | string; modifies: number | string }[];
  const modifies = Number(rows[0]?.modifies ?? 0);
  if (modifies !== saisie.bienIds.length) {
    return {
      ok: false,
      raison: "introuvable",
      message: "Un des logements cochés est introuvable. Rechargez la page.",
    };
  }
  return { ok: true, logements: modifies };
}
