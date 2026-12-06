import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Sql } from "@/lib/sql";
import { oublierSchemaParrainage, schemaParrainagePret } from "./parrainage-serveur";

function faux(n: number) {
  return { query: vi.fn(async () => [{ n }]) } as unknown as Sql & {
    query: ReturnType<typeof vi.fn>;
  };
}

describe("garde de la migration 027", () => {
  beforeEach(() => oublierSchemaParrainage());

  it("faux tant que les trois tables n'existent pas, sans cacher le « non »", async () => {
    const sql = faux(2);
    expect(await schemaParrainagePret(sql)).toBe(false);
    expect(await schemaParrainagePret(sql)).toBe(false);
    expect(sql.query).toHaveBeenCalledTimes(2);
  });

  it("vrai une fois la migration appliquée, puis mis en cache", async () => {
    const sql = faux(3);
    expect(await schemaParrainagePret(sql)).toBe(true);
    expect(await schemaParrainagePret(sql)).toBe(true);
    expect(sql.query).toHaveBeenCalledTimes(1);
  });
});
