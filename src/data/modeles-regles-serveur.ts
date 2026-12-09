import { aLeDroit } from "@/auth/permissions";
import type { DepsEtat } from "@/data/etat-distant";
import { schemaConditionsPret } from "@/data/promotions-auto-serveur";
import { MODELES_MAX, validerModele, type ModeleRegle } from "@/lib/modeles-regles";

/**
 * Écarts lot 4 : modèles de règles tarifaires (`public.modeles_regles`, migration 037).
 * Tant que la 037 n'est pas appliquée : lecture vide et `disponible: false`, écriture refusée
 * (`migration_absente`). Écriture : droit « Modifier les finances », comme les règles.
 */

export type LectureModeles =
  | { ok: true; disponible: boolean; modeles: ModeleRegle[] }
  | { ok: false; raison: "non_authentifie" | "non_configure"; message: string };

export async function lireModelesRegles(deps: DepsEtat): Promise<LectureModeles> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  const sql = deps.sql();
  if (!sql)
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  if (!(await schemaConditionsPret(sql))) return { ok: true, disponible: false, modeles: [] };
  const rows = (await sql.query(
    `select id, nom, contenu from public.modeles_regles where org_id = $1::uuid
      order by updated_at desc, id`,
    [org.orgId],
  )) as { id: string; nom: string; contenu: unknown }[];
  const modeles: ModeleRegle[] = [];
  for (const r of rows) {
    const v = validerModele({ id: r.id, nom: r.nom, contenu: r.contenu });
    if (v.ok) modeles.push(v.valeur); // une ligne illisible est ignorée, jamais fatale
  }
  return { ok: true, disponible: true, modeles };
}

export type ResultatModele =
  | { ok: true }
  | {
      ok: false;
      raison:
        "non_authentifie" | "non_configure" | "interdit" | "migration_absente" | "trop_de_modeles";
      message: string;
    };

async function prepare(deps: DepsEtat) {
  const org = await deps.sessionOrg();
  if (!org) {
    return {
      err: { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." } as const,
    };
  }
  if (!aLeDroit(org.droits, "mod-finances")) {
    return {
      err: {
        ok: false,
        raison: "interdit",
        message: "Vous n'avez pas le droit de modifier les tarifs.",
      } as const,
    };
  }
  const sql = deps.sql();
  if (!sql) {
    return {
      err: {
        ok: false,
        raison: "non_configure",
        message: "Base de données non configurée.",
      } as const,
    };
  }
  if (!(await schemaConditionsPret(sql))) {
    return {
      err: {
        ok: false,
        raison: "migration_absente",
        message: "Les modèles de règles seront disponibles après la mise à jour de la base.",
      } as const,
    };
  }
  return { org, sql };
}

/** Crée ou remplace un modèle (même identifiant). */
export async function enregistrerModeleRegle(
  deps: DepsEtat,
  modele: ModeleRegle,
): Promise<ResultatModele> {
  const p = await prepare(deps);
  if ("err" in p) return p.err;
  const n = (await p.sql.query(
    `select count(*)::int as n from public.modeles_regles
      where org_id = $1::uuid and id <> $2`,
    [p.org.orgId, modele.id],
  )) as { n: number | string }[];
  if (Number(n[0]?.n ?? 0) >= MODELES_MAX) {
    return {
      ok: false,
      raison: "trop_de_modeles",
      message: `Au plus ${MODELES_MAX} modèles de règles.`,
    };
  }
  await p.sql.query(
    `insert into public.modeles_regles (org_id, id, nom, contenu, updated_at)
     values ($1::uuid, $2, $3, $4::jsonb, now())
     on conflict (org_id, id) do update
       set nom = excluded.nom, contenu = excluded.contenu, updated_at = now()`,
    [p.org.orgId, modele.id, modele.nom, JSON.stringify(modele.contenu)],
  );
  return { ok: true };
}

export async function supprimerModeleRegle(deps: DepsEtat, id: string): Promise<ResultatModele> {
  const p = await prepare(deps);
  if ("err" in p) return p.err;
  await p.sql.query(`delete from public.modeles_regles where org_id = $1::uuid and id = $2`, [
    p.org.orgId,
    id,
  ]);
  return { ok: true };
}
