import { aLeDroit } from "@/auth/permissions";
import type { DepsEtat } from "@/data/etat-distant";
import { peutEcrireCollection } from "@/data/portee-role";
import type { AjustementsParBien, SaisieAjustement } from "@/lib/ajustement-ponctuel";
import type { Sql } from "@/lib/sql";

/**
 * Tarifs T3 : ajustements ponctuels (`public.ajustements_tarif`, migration 032), une ligne
 * par logement et par nuit. Tant que la 032 n'est pas appliquée : lecture vide, écriture
 * refusée (`migration_absente`) sans rien écrire. Garde-fous : droit « Modifier les finances »
 * et écriture des logements ; tous les logements doivent appartenir au compte, sinon rien
 * n'est écrit (une seule requête, atomique).
 */

let tablePrete = false;

export async function schemaAjustementsPret(sql: Sql): Promise<boolean> {
  if (tablePrete) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from information_schema.tables
      where table_schema = 'public' and table_name = 'ajustements_tarif'`,
  )) as { n: number | string }[];
  tablePrete = Number(rows[0]?.n ?? 0) === 1;
  return tablePrete;
}

/** Pour les tests : oublie le résultat mis en cache. */
export function oublierSchemaAjustements() {
  tablePrete = false;
}

export type LectureAjustements =
  | { ok: true; parBien: AjustementsParBien; enregistrable: boolean }
  | { ok: false; raison: "non_authentifie" | "non_configure"; message: string };

/** Ajustements du compte, des 400 derniers jours et à venir. */
export async function lireAjustementsTarif(deps: DepsEtat): Promise<LectureAjustements> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  if (!(await schemaAjustementsPret(sql))) return { ok: true, parBien: {}, enregistrable: false };
  const rows = (await sql.query(
    `select bien_id, to_char(jour, 'YYYY-MM-DD') as jour, pourcentage::float8 as pourcentage
       from public.ajustements_tarif
      where org_id = $1::uuid and jour >= current_date - 400`,
    [org.orgId],
  )) as { bien_id: string; jour: string; pourcentage: number | string }[];
  const parBien: AjustementsParBien = {};
  for (const r of rows) {
    (parBien[r.bien_id] ??= {})[r.jour] = Number(r.pourcentage);
  }
  return { ok: true, parBien, enregistrable: true };
}

export type ResultatAjustement =
  | { ok: true; logements: number; nuits: number }
  | {
      ok: false;
      raison:
        "non_authentifie" | "non_configure" | "interdit" | "introuvable" | "migration_absente";
      message: string;
    };

/** Applique (ou retire, `pourcentage: null`) un ajustement ; saisie validée en amont. */
export async function appliquerAjustementTarif(
  deps: DepsEtat,
  saisie: SaisieAjustement,
): Promise<ResultatAjustement> {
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
  if (!(await schemaAjustementsPret(sql))) {
    return {
      ok: false,
      raison: "migration_absente",
      message: "L'ajustement des prix sera disponible après la mise à jour de la base.",
    };
  }
  const params = [org.orgId, saisie.bienIds, saisie.debut, saisie.fin, saisie.pourcentage];
  const ecriture =
    saisie.pourcentage === null
      ? `delete from public.ajustements_tarif a
          where a.org_id = $1::uuid and a.bien_id = any($2::text[])
            and a.jour between $3::date and $4::date
            and (select count(*) from cibles) = cardinality($2::text[])
            and $5::numeric is null -- $5 reste typé (retrait : toujours null)
          returning 1`
      : `insert into public.ajustements_tarif (org_id, bien_id, jour, pourcentage, updated_at)
         select $1::uuid, c.id, j::date, $5::numeric, now()
           from cibles c, generate_series($3::date, $4::date, interval '1 day') as j
          where (select count(*) from cibles) = cardinality($2::text[])
         on conflict (org_id, bien_id, jour) do update
           set pourcentage = excluded.pourcentage, updated_at = now()
         returning 1`;
  const rows = (await sql.query(
    `with cibles as (
       select id from public.biens where org_id = $1::uuid and id = any($2::text[])
     ), ecrit as (${ecriture})
     select (select count(*) from cibles)::int as trouves, (select count(*) from ecrit)::int as lignes`,
    params,
  )) as { trouves: number | string; lignes: number | string }[];
  if (Number(rows[0]?.trouves ?? 0) !== saisie.bienIds.length) {
    return {
      ok: false,
      raison: "introuvable",
      message: "Un des logements sélectionnés est introuvable. Rechargez la page.",
    };
  }
  return { ok: true, logements: saisie.bienIds.length, nuits: Number(rows[0]?.lignes ?? 0) };
}
