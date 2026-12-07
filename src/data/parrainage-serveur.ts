import type { Sql } from "@/lib/sql";

export const TABLES_PARRAINAGE = [
  "parrainage_codes",
  "parrainages",
  "parrainage_invitations",
] as const;

let schemaPret = false;

/** Vrai quand la migration 027 est appliquée ; seul le « oui » est mis en cache. */
export async function schemaParrainagePret(sql: Sql): Promise<boolean> {
  if (schemaPret) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from information_schema.tables
      where table_schema = 'public' and table_name = any($1::text[])`,
    [[...TABLES_PARRAINAGE]],
  )) as { n: number | string }[];
  schemaPret = Number(rows[0]?.n ?? 0) === TABLES_PARRAINAGE.length;
  return schemaPret;
}

export function oublierSchemaParrainage() {
  schemaPret = false;
}
