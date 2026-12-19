import { beforeEach, describe, expect, it } from "vitest";
import type { DepsEtat } from "@/data/etat-distant";
import {
  accepterMissionRecue,
  archiverMissionRecue,
  archiverMissionsTerminees,
  lireMissionsRecues,
  oublierSchemaMissionsRecues,
  quitterEquipeExterne,
  refuserMissionRecue,
} from "@/data/missions-recues-serveur";
import type { Sql } from "@/lib/sql";

type Appel = { texte: string; params?: unknown[] | undefined };

function fauxSql(options: { tablesPretes?: boolean; equipes?: unknown[]; missions?: unknown[] }) {
  const appels: Appel[] = [];
  const query = async (texte: string, params?: unknown[]) => {
    appels.push({ texte, params });
    if (texte.includes("information_schema.tables")) {
      return [{ n: options.tablesPretes === false ? 0 : 2 }];
    }
    if (texte.includes("from public.equipes_externes")) return options.equipes ?? [];
    if (texte.includes("from public.missions_recues")) return options.missions ?? [];
    return [];
  };
  return { sql: { query } as unknown as Sql, appels };
}

function depsAvec(sql: Sql | null, roleId: "gestionnaire" | "lecteur" = "gestionnaire"): DepsEtat {
  return {
    sessionOrg: async () => ({
      orgId: "00000000-0000-4000-8000-000000000001",
      orgType: "gestionnaire",
      roleId,
      droits: roleId === "lecteur" ? [] : ["mod-missions", "mod-reservations"],
      email: "test@hublify.app",
      prenom: "Yannick",
      nom: "Test",
    }),
    sql: () => sql,
    cleChiffrement: () => undefined,
  };
}

describe("missions-recues-serveur", () => {
  beforeEach(() => {
    oublierSchemaMissionsRecues();
  });

  it("tolère l'absence de la migration 040", async () => {
    const { sql } = fauxSql({ tablesPretes: false });
    expect(await lireMissionsRecues(depsAvec(sql))).toEqual({
      ok: true,
      equipes: [],
      missions: [],
      enregistrable: false,
    });
  });

  it("refuse les mutations à un lecteur et accepte/refuse/archive pour un gestionnaire", async () => {
    const { sql, appels } = fauxSql({});
    const interdit = await accepterMissionRecue(depsAvec(sql, "lecteur"), "m1", "10:00");
    expect(interdit.ok).toBe(false);
    if (!interdit.ok) expect(interdit.raison).toBe("interdit");

    expect((await accepterMissionRecue(depsAvec(sql), "m1", "invalide")).ok).toBe(false);
    expect(await accepterMissionRecue(depsAvec(sql), "m1", "10:00")).toEqual({ ok: true });
    expect(await refuserMissionRecue(depsAvec(sql), "m2")).toEqual({ ok: true });
    expect(await archiverMissionRecue(depsAvec(sql), "m2", true)).toEqual({ ok: true });
    expect(
      await archiverMissionsTerminees(depsAvec(sql), new Date("2026-12-18T10:00:00Z")),
    ).toEqual({ ok: true });
    expect(
      await quitterEquipeExterne(depsAvec(sql), "eq1", new Date("2026-12-18T10:00:00Z")),
    ).toEqual({ ok: true });
    expect(appels.some((a) => a.texte.includes("set statut = 'acc'"))).toBe(true);
    expect(appels.some((a) => a.texte.includes("set actif = false"))).toBe(true);
  });
});
