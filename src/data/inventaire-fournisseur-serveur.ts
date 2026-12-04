import type { Sql } from "@/lib/sql";

/**
 * Présence de la colonne `inventaire_items.fournisseur` (migration 025).
 *
 * Tant que la migration n'est pas appliquée, la colonne n'est ni lue ni écrite :
 * l'inventaire s'enregistre comme avant. Le code peut donc être déployé avant la
 * migration sans casser la production.
 */

let schemaPret = false;

export async function schemaFournisseurPret(sql: Sql): Promise<boolean> {
  if (schemaPret) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from information_schema.columns
      where table_schema = 'public' and table_name = 'inventaire_items'
        and column_name = 'fournisseur'`,
  )) as { n: number | string }[];
  // On ne retient que le « oui » : une migration appliquée plus tard est vue sans redéployer.
  schemaPret = Number(rows[0]?.n ?? 0) === 1;
  return schemaPret;
}

/** Pour les tests : oublie le résultat mis en cache. */
export function oublierSchemaFournisseur() {
  schemaPret = false;
}
