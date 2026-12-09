import { aLeDroit } from "@/auth/permissions";
import type { DepsEtat } from "@/data/etat-distant";
import { peutEcrireCollection } from "@/data/portee-role";
import type { PromotionStockee } from "@/lib/promotions-auto";
import {
  RESOLUTION_PROMOTIONS_DEFAUT,
  type ConditionPromotion,
  type ResolutionPromotions,
  type TypePromotion,
} from "@/lib/moteur-tarifs";
import type { Sql } from "@/lib/sql";

/**
 * Tarifs T5 : règles de promotion automatique (`public.promotions_auto`, migration 034).
 * Tant que la 034 n'est pas appliquée : lecture vide, écriture refusée (`migration_absente`).
 * Garde-fous : droit « Modifier les finances » et écriture des logements ; chaque logement visé
 * doit appartenir au compte, sinon rien n'est écrit (une seule requête, atomique).
 */

let tablePrete = false;

export async function schemaPromotionsPret(sql: Sql): Promise<boolean> {
  if (tablePrete) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from information_schema.tables
      where table_schema = 'public' and table_name = 'promotions_auto'`,
  )) as { n: number | string }[];
  tablePrete = Number(rows[0]?.n ?? 0) === 1;
  return tablePrete;
}

let majorationsPretes = false;

/** Écarts lot 1 : vrai quand la migration 035 (majorations permises) est appliquée. */
export async function schemaMajorationsPret(sql: Sql): Promise<boolean> {
  if (majorationsPretes) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from pg_constraint
      where conname = 'promotions_auto_pourcentage_signe'`,
  )) as { n: number | string }[];
  majorationsPretes = Number(rows[0]?.n ?? 0) === 1;
  return majorationsPretes;
}

let conditionsPretes = false;

/**
 * Écarts lot 4 : vrai quand la migration 037 est appliquée (colonne `condition`, tables
 * `promotions_reglages` et `modeles_regles`). Seul le « oui » est retenu : une migration
 * appliquée plus tard est vue sans redéployer.
 */
export async function schemaConditionsPret(sql: Sql): Promise<boolean> {
  if (conditionsPretes) return true;
  const rows = (await sql.query(
    `select (select count(*) from information_schema.columns
               where table_schema = 'public' and table_name = 'promotions_auto'
                 and column_name = 'condition')
          + (select count(*) from information_schema.tables
               where table_schema = 'public'
                 and table_name in ('promotions_reglages', 'modeles_regles')) as n`,
  )) as { n: number | string }[];
  conditionsPretes = Number(rows[0]?.n ?? 0) === 3;
  return conditionsPretes;
}

/** Pour les tests : oublie le résultat mis en cache. */
export function oublierSchemaPromotions() {
  tablePrete = false;
  majorationsPretes = false;
  conditionsPretes = false;
}

/** Écarts lot 4 : réglages du compte (règle de résolution, pourcentage proposé). */
export type ReglagesPromotions = {
  resolution: ResolutionPromotions;
  /** `null` : le pourcentage par défaut du code. */
  pourcentageDefaut: number | null;
};

export const REGLAGES_PROMOTIONS_DEFAUT: ReglagesPromotions = {
  resolution: RESOLUTION_PROMOTIONS_DEFAUT,
  pourcentageDefaut: null,
};

export type LecturePromotions =
  | {
      ok: true;
      promotions: PromotionStockee[];
      enregistrable: boolean;
      /** Écarts lot 1 : faux tant que la migration 035 n'est pas appliquée. */
      majorations: boolean;
      /** Écarts lot 4 : faux tant que la migration 037 n'est pas appliquée. */
      conditions?: boolean;
      reglages?: ReglagesPromotions;
    }
  | { ok: false; raison: "non_authentifie" | "non_configure"; message: string };

export async function lirePromotionsAuto(deps: DepsEtat): Promise<LecturePromotions> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  if (!(await schemaPromotionsPret(sql))) {
    return {
      ok: true,
      promotions: [],
      enregistrable: false,
      majorations: false,
      conditions: false,
      reglages: REGLAGES_PROMOTIONS_DEFAUT,
    };
  }
  const majorations = await schemaMajorationsPret(sql);
  const conditions = await schemaConditionsPret(sql);
  const rows = (await sql.query(
    `select id, type, pourcentage::int as pourcentage, biens, parametre::int as parametre, actif${
      conditions ? ", condition" : ""
    }
       from public.promotions_auto where org_id = $1::uuid order by updated_at, id`,
    [org.orgId],
  )) as {
    id: string;
    type: TypePromotion;
    pourcentage: number | string;
    biens: string[] | null;
    parametre: number | string | null;
    actif: boolean;
    condition?: ConditionPromotion | null;
  }[];
  let reglages = REGLAGES_PROMOTIONS_DEFAUT;
  if (conditions) {
    const r = (await sql.query(
      `select resolution, pourcentage_defaut::int as pourcentage_defaut
         from public.promotions_reglages where org_id = $1::uuid`,
      [org.orgId],
    )) as { resolution: ResolutionPromotions; pourcentage_defaut: number | string | null }[];
    if (r[0]) {
      reglages = {
        resolution: r[0].resolution,
        pourcentageDefaut:
          r[0].pourcentage_defaut === null ? null : Number(r[0].pourcentage_defaut),
      };
    }
  }
  return {
    ok: true,
    enregistrable: true,
    majorations,
    conditions,
    reglages,
    promotions: rows.map((r) => ({
      id: r.id,
      type: r.type,
      pourcentage: Number(r.pourcentage),
      biens: r.biens,
      parametre: r.parametre === null ? null : Number(r.parametre),
      actif: r.actif,
      ...(r.condition ? { condition: r.condition } : {}),
    })),
  };
}

export type ResultatPromotions =
  | { ok: true; regles: number }
  | {
      ok: false;
      raison:
        "non_authentifie" | "non_configure" | "interdit" | "introuvable" | "migration_absente";
      message: string;
    };

/** Remplace la liste des règles du compte par `liste` (validée en amont). */
export async function enregistrerPromotionsAuto(
  deps: DepsEtat,
  liste: PromotionStockee[],
  reglages?: ReglagesPromotions,
): Promise<ResultatPromotions> {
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
  if (!(await schemaPromotionsPret(sql))) {
    return {
      ok: false,
      raison: "migration_absente",
      message: "Les promotions automatiques seront disponibles après la mise à jour de la base.",
    };
  }
  if (liste.some((p) => p.pourcentage > 0) && !(await schemaMajorationsPret(sql))) {
    return {
      ok: false,
      raison: "migration_absente",
      message:
        "Les majorations automatiques seront disponibles après la mise à jour de la base. Les réductions restent enregistrables.",
    };
  }
  const conditions = await schemaConditionsPret(sql);
  if (!conditions && liste.some((p) => p.condition)) {
    return {
      ok: false,
      raison: "migration_absente",
      message:
        "Les seuils libres des promotions seront disponibles après la mise à jour de la base.",
    };
  }
  const biens = [...new Set(liste.flatMap((p) => p.biens ?? []))];
  const rows = (await sql.query(
    `with cibles as (
       select id from public.biens where org_id = $1::uuid and id = any($2::text[])
     ), permis as (
       select (select count(*) from cibles) = cardinality($2::text[]) as ok
     ), entrees as (
       select j.id, j.type, j.pourcentage, j.parametre, j.actif, j.condition,
              case when j.biens is null or jsonb_typeof(j.biens) = 'null' then null
                   else array(select jsonb_array_elements_text(j.biens)) end as biens
         from jsonb_to_recordset($3::jsonb)
           as j(id text, type text, pourcentage int, parametre int, actif boolean, biens jsonb,
                condition jsonb)
     ), supprime as (
       delete from public.promotions_auto p
        where p.org_id = $1::uuid and (select ok from permis)
          and not exists (select 1 from entrees e where e.id = p.id)
       returning 1
     ), ecrit as (
       insert into public.promotions_auto
         (org_id, id, type, pourcentage, biens, parametre, actif, ${conditions ? "condition, " : ""}updated_at)
       select $1::uuid, e.id, e.type, e.pourcentage, e.biens, e.parametre, e.actif,
              ${conditions ? "case when jsonb_typeof(e.condition) = 'object' then e.condition end, " : ""}now()
         from entrees e where (select ok from permis)
       on conflict (org_id, id) do update
         set type = excluded.type, pourcentage = excluded.pourcentage, biens = excluded.biens,
             parametre = excluded.parametre, actif = excluded.actif,${
               conditions ? " condition = excluded.condition," : ""
             } updated_at = now()
       returning 1
     )${
       conditions && reglages
         ? `, reglage as (
       insert into public.promotions_reglages (org_id, resolution, pourcentage_defaut, updated_at)
       select $1::uuid, $4::text, $5::int, now() where (select ok from permis)
       on conflict (org_id) do update
         set resolution = excluded.resolution, pourcentage_defaut = excluded.pourcentage_defaut,
             updated_at = now()
       returning 1
     )`
         : ""
     }
     select (select ok from permis) as ok, (select count(*) from ecrit)::int as lignes,
            (select count(*) from supprime)::int as supprimees${
              conditions && reglages ? ", (select count(*) from reglage)::int as reglages" : ""
            }`,
    conditions && reglages
      ? [org.orgId, biens, JSON.stringify(liste), reglages.resolution, reglages.pourcentageDefaut]
      : [org.orgId, biens, JSON.stringify(liste)],
  )) as { ok: boolean; lignes: number | string }[];
  if (!rows[0]?.ok) {
    return {
      ok: false,
      raison: "introuvable",
      message: "Un des logements choisis est introuvable. Rechargez la page.",
    };
  }
  return { ok: true, regles: Number(rows[0]?.lignes ?? 0) };
}
