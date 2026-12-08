import { beforeEach, describe, expect, it } from "vitest";
import { DROITS_PAR_ROLE, type RoleId } from "@/auth/permissions";
import type { DepsEtat } from "@/data/etat-distant";
import {
  enregistrerParametrageAnnonce,
  lireParametragesAnnonce,
  oublierSchemaParametrage,
} from "@/data/parametrage-annonce-serveur";
import type { Sql } from "@/lib/sql";

const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";

type Ligne = { id: string; sejour_minimum: number | null; majorations_jour: unknown };

function base(options: { colonnes?: boolean; lignes?: Ligne[]; modifies?: number } = {}) {
  const appels: { texte: string; valeurs: unknown[] }[] = [];
  const query = (texte: string, valeurs: unknown[] = []) => {
    appels.push({ texte, valeurs });
    if (texte.includes("information_schema.columns")) {
      return Promise.resolve([{ n: options.colonnes === false ? 0 : 2 }]);
    }
    if (texte.includes("select id, sejour_minimum")) return Promise.resolve(options.lignes ?? []);
    if (texte.includes("update public.biens")) {
      const ids = valeurs[1] as string[];
      const n = options.modifies ?? ids.length;
      return Promise.resolve([{ trouves: n, modifies: n }]);
    }
    return Promise.resolve([]);
  };
  const tag = Object.assign(async () => [], { query }) as unknown as Sql;
  return { tag, appels };
}

function deps(
  espion: ReturnType<typeof base>,
  options: { connecte?: boolean; roleId?: RoleId; sql?: boolean } = {},
): DepsEtat {
  const roleId = options.roleId ?? "gestionnaire";
  return {
    sessionOrg: async () =>
      options.connecte === false
        ? null
        : {
            orgId: ORG,
            orgType: "gestionnaire",
            roleId,
            droits: [...DROITS_PAR_ROLE[roleId]],
          },
    sql: () => (options.sql === false ? null : espion.tag),
  };
}

const ecritures = (e: ReturnType<typeof base>) =>
  e.appels.filter((a) => a.texte.includes("update public.biens"));

beforeEach(() => oublierSchemaParametrage());

describe("lireParametragesAnnonce", () => {
  it("refuse sans session ou sans base", async () => {
    expect((await lireParametragesAnnonce(deps(base(), { connecte: false }))).ok).toBe(false);
    expect((await lireParametragesAnnonce(deps(base(), { sql: false }))).ok).toBe(false);
  });

  it("sans la migration 031 : rien de réglé, non enregistrable", async () => {
    const e = base({ colonnes: false });
    expect(await lireParametragesAnnonce(deps(e))).toEqual({
      ok: true,
      parBien: {},
      enregistrable: false,
    });
    expect(e.appels.some((a) => a.texte.includes("sejour_minimum, majorations_jour"))).toBe(false);
  });

  it("lit le compte de la session et normalise les valeurs", async () => {
    const e = base({
      lignes: [
        { id: "a", sejour_minimum: 2, majorations_jour: { samedi: 20, funday: 3 } },
        { id: "b", sejour_minimum: null, majorations_jour: '{"dimanche": 15}' },
      ],
    });
    expect(await lireParametragesAnnonce(deps(e))).toEqual({
      ok: true,
      enregistrable: true,
      parBien: {
        a: { sejourMinimum: 2, majorationsJour: { samedi: 20 } },
        b: { sejourMinimum: null, majorationsJour: { dimanche: 15 } },
      },
    });
    const lecture = e.appels.find((a) => a.texte.includes("from public.biens"));
    expect(lecture?.valeurs).toEqual([ORG]);
  });
});

describe("enregistrerParametrageAnnonce", () => {
  it("refuse sans session, sans droit finances ou en lecture seule", async () => {
    const saisie = { bienIds: ["a"], tarifStandard: 150 };
    for (const [opts, raison] of [
      [{ connecte: false }, "non_authentifie"],
      [{ roleId: "lecteur" as RoleId }, "interdit"],
      [{ roleId: "proprietaire" as RoleId }, "interdit"],
      [{ roleId: "prestataire" as RoleId }, "interdit"],
      [{ sql: false }, "non_configure"],
    ] as const) {
      const e = base();
      const r = await enregistrerParametrageAnnonce(deps(e, opts), saisie);
      expect(r.ok ? null : r.raison).toBe(raison);
      expect(ecritures(e)).toHaveLength(0);
    }
  });

  it("tarif standard : base_nuit des logements du compte", async () => {
    const e = base();
    expect(
      await enregistrerParametrageAnnonce(deps(e), { bienIds: ["a", "b"], tarifStandard: 150 }),
    ).toEqual({ ok: true, logements: 2 });
    const [w] = ecritures(e);
    expect(w?.valeurs.slice(0, 4)).toEqual([ORG, ["a", "b"], 150, null]);
    expect(w?.texte).toContain("org_id = $1::uuid");
    expect(w?.texte).toContain("cardinality($2::text[])");
  });

  it("tarif standard possible sans la 031 ; séjour minimum et majorations non", async () => {
    const e = base({ colonnes: false });
    expect(
      await enregistrerParametrageAnnonce(deps(e), { bienIds: ["a"], tarifStandard: 150 }),
    ).toEqual({ ok: true, logements: 1 });
    expect(ecritures(e)[0]?.texte).not.toContain("sejour_minimum");
    for (const saisie of [
      { bienIds: ["a"], sejourMinimum: 2 },
      { bienIds: ["a"], majorations: { samedi: 20 } },
    ]) {
      const e2 = base({ colonnes: false });
      const r = await enregistrerParametrageAnnonce(deps(e2), saisie);
      expect(r.ok ? null : r.raison).toBe("migration_absente");
      expect(ecritures(e2)).toHaveLength(0);
    }
  });

  it("majorations : ajouts fusionnés, retraits par clé", async () => {
    const e = base();
    await enregistrerParametrageAnnonce(deps(e), {
      bienIds: ["a"],
      majorations: { samedi: 20, dimanche: null },
    });
    const [w] = ecritures(e);
    expect(w?.valeurs).toEqual([ORG, ["a"], null, null, '{"samedi":20}', ["dimanche"]]);
    expect(w?.texte).toContain("|| $5::jsonb) - $6::text[]");
  });

  it("séjour minimum seul : les majorations ne bougent pas", async () => {
    const e = base();
    await enregistrerParametrageAnnonce(deps(e), { bienIds: ["a"], sejourMinimum: 4 });
    expect(ecritures(e)[0]?.valeurs).toEqual([ORG, ["a"], null, 4, null, []]);
  });

  it("un logement d'un autre compte ou inexistant : rien n'est écrit", async () => {
    const e = base({ modifies: 0 });
    const r = await enregistrerParametrageAnnonce(deps(e), {
      bienIds: ["a", "autre"],
      tarifStandard: 150,
    });
    expect(r.ok ? null : r.raison).toBe("introuvable");
  });
});
