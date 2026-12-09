import { beforeEach, describe, expect, it } from "vitest";
import {
  COLONNES_REGLES_PERIODE,
  oublierSchemaReglesPeriode,
  schemaReglesPeriodePret,
} from "@/data/regles-periode-serveur";
import type { Sql } from "@/lib/sql";

function fausseBase(n: number) {
  const appels: unknown[][] = [];
  const sql = {
    query: async (_texte: string, params: unknown[] = []) => {
      appels.push(params);
      return [{ n }];
    },
  } as unknown as Sql;
  return { sql, appels };
}

beforeEach(() => oublierSchemaReglesPeriode());

describe("schemaReglesPeriodePret", () => {
  it("prêt seulement si les quatre colonnes de la 033 existent", async () => {
    expect(await schemaReglesPeriodePret(fausseBase(3).sql)).toBe(false);
    const { sql, appels } = fausseBase(4);
    expect(await schemaReglesPeriodePret(sql)).toBe(true);
    expect(appels[0]).toEqual([[...COLONNES_REGLES_PERIODE]]);
  });
  it("garde le « oui » en cache", async () => {
    await schemaReglesPeriodePret(fausseBase(4).sql);
    const { sql, appels } = fausseBase(0);
    expect(await schemaReglesPeriodePret(sql)).toBe(true);
    expect(appels).toHaveLength(0);
  });
});
