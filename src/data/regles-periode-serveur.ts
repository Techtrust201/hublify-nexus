import type { Sql } from "@/lib/sql";

/**
 * Tarifs T4 : colonnes de la migration 033 sur `public.regles` (mode, prix fixe, séjour minimum
 * de la période, couleur). Tant qu'elles n'existent pas, elles ne sont ni lues ni écrites : la
 * règle s'enregistre comme avant (pourcentage seul).
 */
let reglesPeriodePretes = false;

export const COLONNES_REGLES_PERIODE = ["modif", "prix_fixe", "sejour_minimum", "couleur"] as const;

export async function schemaReglesPeriodePret(sql: Sql): Promise<boolean> {
  if (reglesPeriodePretes) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from information_schema.columns
      where table_schema = 'public' and table_name = 'regles'
        and column_name = any($1::text[])`,
    [[...COLONNES_REGLES_PERIODE]],
  )) as { n: number | string }[];
  // On ne retient que le « oui » : une migration appliquée plus tard est vue sans redéployer.
  reglesPeriodePretes = Number(rows[0]?.n ?? 0) === COLONNES_REGLES_PERIODE.length;
  return reglesPeriodePretes;
}

let montantPret = false;

/** Écarts lot 2 : vrai quand la migration 036 (`regles.montant`, modif « montant ») est appliquée. */
export async function schemaReglesMontantPret(sql: Sql): Promise<boolean> {
  if (montantPret) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from information_schema.columns
      where table_schema = 'public' and table_name = 'regles' and column_name = 'montant'`,
  )) as { n: number | string }[];
  montantPret = Number(rows[0]?.n ?? 0) === 1;
  return montantPret;
}

/** Pour les tests : oublie le résultat mis en cache. */
export function oublierSchemaReglesPeriode() {
  reglesPeriodePretes = false;
  montantPret = false;
}
