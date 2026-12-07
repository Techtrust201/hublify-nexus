import type { CompteEntreprise } from "@/data/compte-gestionnaire";
import type { Sql } from "@/lib/sql";

/**
 * Colonnes de la fiche société étendue (migration 026), dans l'ordre d'écriture.
 *
 * Tant que la migration n'est pas appliquée, ces colonnes ne sont ni lues ni écrites :
 * le compte s'enregistre comme avant. Le code peut donc être déployé avant la migration.
 */
export const COLONNES_SOCIETE = [
  ["estSociete", "est_societe"],
  ["formeJuridique", "forme_juridique"],
  ["rcs", "rcs"],
  ["tvaIntra", "tva_intra"],
  ["garantieFinanciere", "garantie_financiere"],
  ["assuranceRcp", "assurance_rcp"],
  ["representantLegal", "representant_legal"],
  ["telephoneSociete", "telephone_societe"],
  ["emailSociete", "email_societe"],
] as const satisfies readonly (readonly [keyof CompteEntreprise, string])[];

let schemaPret = false;

export async function schemaSocietePret(sql: Sql): Promise<boolean> {
  if (schemaPret) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from information_schema.columns
      where table_schema = 'public' and table_name = 'org_compte'
        and column_name = any($1::text[])`,
    [COLONNES_SOCIETE.map(([, c]) => c)],
  )) as { n: number | string }[];
  // On ne retient que le « oui » : une migration appliquée plus tard est vue sans redéployer.
  schemaPret = Number(rows[0]?.n ?? 0) === COLONNES_SOCIETE.length;
  return schemaPret;
}

/** Pour les tests : oublie le résultat mis en cache. */
export function oublierSchemaSociete() {
  schemaPret = false;
}

/** Valeur SQL d'un champ étendu : texte vide → NULL (« non renseigné »). */
export function valeurSociete(compte: CompteEntreprise, cle: (typeof COLONNES_SOCIETE)[number][0]) {
  const v = compte[cle];
  if (typeof v === "boolean" || v === null) return v;
  const t = String(v ?? "").trim();
  return t ? t : null;
}
