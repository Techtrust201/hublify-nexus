import { beforeEach, describe, expect, it } from "vitest";
import { DROITS_PAR_ROLE, type RoleId } from "@/auth/permissions";
import {
  appliquerAjustementTarif,
  lireAjustementsTarif,
  oublierSchemaAjustements,
} from "@/data/ajustements-tarif-serveur";
import type { DepsEtat } from "@/data/etat-distant";
import type { Sql } from "@/lib/sql";

const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";

function base(options: { table?: boolean; lignes?: unknown[]; trouves?: number } = {}) {
  const appels: { texte: string; valeurs: unknown[] }[] = [];
  const query = (texte: string, valeurs: unknown[] = []) => {
    appels.push({ texte, valeurs });
    if (texte.includes("information_schema.tables")) {
      return Promise.resolve([{ n: options.table === false ? 0 : 1 }]);
    }
    if (texte.includes("with cibles")) {
      const ids = valeurs[1] as string[];
      return Promise.resolve([{ trouves: options.trouves ?? ids.length, lignes: 2 }]);
    }
    if (texte.includes("from public.ajustements_tarif"))
      return Promise.resolve(options.lignes ?? []);
    return Promise.resolve([]);
  };
  return { tag: Object.assign(async () => [], { query }) as unknown as Sql, appels };
}

function deps(
  e: ReturnType<typeof base>,
  o: { connecte?: boolean; roleId?: RoleId; sql?: boolean } = {},
): DepsEtat {
  const roleId = o.roleId ?? "gestionnaire";
  return {
    sessionOrg: async () =>
      o.connecte === false
        ? null
        : { orgId: ORG, orgType: "gestionnaire", roleId, droits: [...DROITS_PAR_ROLE[roleId]] },
    sql: () => (o.sql === false ? null : e.tag),
  };
}

const ecritures = (e: ReturnType<typeof base>) =>
  e.appels.filter((a) => a.texte.includes("with cibles"));
const saisie = { bienIds: ["a"], debut: "2027-05-13", fin: "2027-05-14", pourcentage: -10 };

beforeEach(() => oublierSchemaAjustements());

describe("lireAjustementsTarif", () => {
  it("refuse sans session ou base ; vide sans la 032", async () => {
    expect((await lireAjustementsTarif(deps(base(), { connecte: false }))).ok).toBe(false);
    expect((await lireAjustementsTarif(deps(base(), { sql: false }))).ok).toBe(false);
    expect(await lireAjustementsTarif(deps(base({ table: false })))).toEqual({
      ok: true,
      parBien: {},
      enregistrable: false,
    });
  });

  it("regroupe par logement et par nuit, pour le compte de la session", async () => {
    const e = base({
      lignes: [
        { bien_id: "a", jour: "2027-05-13", pourcentage: "-10" },
        { bien_id: "a", jour: "2027-05-14", pourcentage: -10 },
        { bien_id: "b", jour: "2027-05-14", pourcentage: 5 },
      ],
    });
    expect(await lireAjustementsTarif(deps(e))).toEqual({
      ok: true,
      enregistrable: true,
      parBien: { a: { "2027-05-13": -10, "2027-05-14": -10 }, b: { "2027-05-14": 5 } },
    });
    expect(e.appels.at(-1)?.valeurs).toEqual([ORG]);
  });
});

describe("appliquerAjustementTarif", () => {
  it("droits, base et migration", async () => {
    for (const [o, raison] of [
      [{ connecte: false }, "non_authentifie"],
      [{ roleId: "lecteur" as RoleId }, "interdit"],
      [{ roleId: "proprietaire" as RoleId }, "interdit"],
      [{ sql: false }, "non_configure"],
    ] as const) {
      const e = base();
      const r = await appliquerAjustementTarif(deps(e, o), saisie);
      expect(r.ok ? null : r.raison).toBe(raison);
      expect(ecritures(e)).toHaveLength(0);
    }
    const e = base({ table: false });
    const r = await appliquerAjustementTarif(deps(e), saisie);
    expect(r.ok ? null : r.raison).toBe("migration_absente");
    expect(ecritures(e)).toHaveLength(0);
  });

  it("insère ou remplace une ligne par nuit, sous condition que tous les logements soient au compte", async () => {
    const e = base();
    expect(await appliquerAjustementTarif(deps(e), saisie)).toEqual({
      ok: true,
      logements: 1,
      nuits: 2,
    });
    const [w] = ecritures(e);
    expect(w?.valeurs).toEqual([ORG, ["a"], "2027-05-13", "2027-05-14", -10]);
    expect(w?.texte).toContain("on conflict (org_id, bien_id, jour) do update");
    expect(w?.texte).toContain("cardinality($2::text[])");
  });

  it("retrait : suppression des nuits", async () => {
    const e = base();
    await appliquerAjustementTarif(deps(e), { ...saisie, pourcentage: null });
    expect(ecritures(e)[0]?.texte).toContain("delete from public.ajustements_tarif");
  });

  it("logement d'un autre compte : refus", async () => {
    const r = await appliquerAjustementTarif(deps(base({ trouves: 1 })), {
      ...saisie,
      bienIds: ["a", "autre"],
    });
    expect(r.ok ? null : r.raison).toBe("introuvable");
  });
});
