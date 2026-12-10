import { describe, expect, it } from "vitest";
import { DROITS_PAR_ROLE, type RoleId } from "@/auth/permissions";
import type { DepsEtat } from "@/data/etat-distant";
import { lireLoyersBiens } from "@/data/loyers-biens-serveur";
import type { Sql } from "@/lib/sql";

const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";

function deps(rows: unknown[], o: { connecte?: boolean; roleId?: RoleId; sql?: boolean } = {}) {
  const appels: { texte: string; valeurs: unknown[] }[] = [];
  const tag = Object.assign(async () => [], {
    query: (texte: string, valeurs: unknown[] = []) => {
      appels.push({ texte, valeurs });
      return Promise.resolve(rows);
    },
  }) as unknown as Sql;
  const roleId = o.roleId ?? "gestionnaire";
  const d: DepsEtat = {
    sessionOrg: async () =>
      o.connecte === false
        ? null
        : { orgId: ORG, orgType: "gestionnaire", roleId, droits: [...DROITS_PAR_ROLE[roleId]] },
    sql: () => (o.sql === false ? null : tag),
  };
  return { d, appels };
}

describe("lireLoyersBiens : loyer mensuel lu dans la fiche lieu", () => {
  it("calcule le total avec montantLoyer (classique : loyer + charges ; forfaitaire : forfait)", async () => {
    const { d, appels } = deps([
      { id: "a", type_loyer: "classique", loyer: "650", charges: "50", marketplace: "true" },
      { id: "b", type_loyer: "forfaitaire", loyer: "900", charges: "50" },
      { id: "c", type_loyer: "classique", loyer: "1 060,5", charges: null },
    ]);
    expect(await lireLoyersBiens(d)).toEqual({
      ok: true,
      disponible: true,
      loyers: {
        a: { total: 700, marketplace: true },
        b: { total: 900, marketplace: false },
        c: { total: 1060.5, marketplace: false },
      },
    });
    expect(appels[0]?.valeurs).toEqual([ORG]);
  });
  it("loyer absent ou fiche vide : total nul, jamais un montant inventé", async () => {
    const { d } = deps([
      { id: "a", type_loyer: null, loyer: null, charges: null },
      { id: "b", type_loyer: "classique", loyer: "", charges: "" },
      { id: "c", type_loyer: "forfaitaire", loyer: "abc", charges: "10" },
    ]);
    expect(await lireLoyersBiens(d)).toEqual({
      ok: true,
      disponible: true,
      loyers: {
        a: { total: null, marketplace: false },
        b: { total: null, marketplace: false },
        c: { total: null, marketplace: false },
      },
    });
  });
  it("sans le droit de lire les fiches : indisponible (on ne confond pas avec « non renseigné »)", async () => {
    const { d, appels } = deps([], { roleId: "prestataire" });
    expect(await lireLoyersBiens(d)).toEqual({ ok: true, disponible: false, loyers: {} });
    expect(appels).toHaveLength(0);
  });
  it("refuse sans session ou sans base", async () => {
    expect((await lireLoyersBiens(deps([], { connecte: false }).d)).ok).toBe(false);
    expect((await lireLoyersBiens(deps([], { sql: false }).d)).ok).toBe(false);
  });
});
