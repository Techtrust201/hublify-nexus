import { beforeEach, describe, expect, it } from "vitest";
import { DROITS_PAR_ROLE, type RoleId } from "@/auth/permissions";
import type { DepsEtat } from "@/data/etat-distant";
import {
  enregistrerPromotionsAuto,
  lirePromotionsAuto,
  oublierSchemaPromotions,
} from "@/data/promotions-auto-serveur";
import type { PromotionStockee } from "@/lib/promotions-auto";
import type { Sql } from "@/lib/sql";

const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";

function base(
  options: {
    table?: boolean;
    ok?: boolean;
    lignes?: unknown[];
    majorations?: boolean;
    conditions?: boolean;
    reglages?: unknown[];
  } = {},
) {
  const appels: { texte: string; valeurs: unknown[] }[] = [];
  const query = (texte: string, valeurs: unknown[] = []) => {
    appels.push({ texte, valeurs });
    if (texte.includes("promotions_reglages") && texte.includes("information_schema.columns")) {
      return Promise.resolve([{ n: options.conditions ? 3 : 0 }]);
    }
    if (texte.includes("from public.promotions_reglages")) {
      return Promise.resolve(options.reglages ?? []);
    }
    if (texte.includes("information_schema.tables")) {
      return Promise.resolve([{ n: options.table === false ? 0 : 1 }]);
    }
    if (texte.includes("pg_constraint")) {
      return Promise.resolve([{ n: options.majorations === false ? 0 : 1 }]);
    }
    if (texte.includes("with cibles")) {
      return Promise.resolve([{ ok: options.ok ?? true, lignes: 1 }]);
    }
    if (texte.includes("from public.promotions_auto")) return Promise.resolve(options.lignes ?? []);
    return Promise.resolve([]);
  };
  return { tag: Object.assign(async () => [], { query }) as unknown as Sql, appels };
}

function deps(
  e: ReturnType<typeof base>,
  o: { connecte?: boolean; roleId?: RoleId } = {},
): DepsEtat {
  const roleId = o.roleId ?? "gestionnaire";
  return {
    sessionOrg: async () =>
      o.connecte === false
        ? null
        : { orgId: ORG, orgType: "gestionnaire", roleId, droits: [...DROITS_PAR_ROLE[roleId]] },
    sql: () => e.tag,
  };
}

const promo: PromotionStockee = {
  id: "pa-1",
  type: "creneau_vacant",
  pourcentage: -12,
  biens: ["a", "b"],
  parametre: 3,
  actif: true,
};

beforeEach(() => oublierSchemaPromotions());

describe("lirePromotionsAuto", () => {
  it("vide et non enregistrable sans la 034", async () => {
    expect(await lirePromotionsAuto(deps(base({ table: false })))).toEqual({
      ok: true,
      promotions: [],
      enregistrable: false,
      majorations: false,
      conditions: false,
      reglages: { resolution: "reduction_prioritaire", pourcentageDefaut: null },
    });
  });
  it("convertit les lignes", async () => {
    const r = await lirePromotionsAuto(
      deps(base({ lignes: [{ ...promo, pourcentage: "-12", parametre: "3" }] })),
    );
    expect(r).toEqual({
      ok: true,
      enregistrable: true,
      majorations: true,
      conditions: false,
      reglages: { resolution: "reduction_prioritaire", pourcentageDefaut: null },
      promotions: [promo],
    });
  });
  it("lot 4 : sans la 037, la colonne condition n'est pas lue ; avec, conditions et réglages le sont", async () => {
    const sans = base();
    await lirePromotionsAuto(deps(sans));
    const lecture = sans.appels.find((a) => a.texte.includes("from public.promotions_auto"));
    expect(lecture?.texte).not.toContain("condition");
    const condition = { genre: "delai", sens: "au_plus", valeur: 72, unite: "heures" } as const;
    const avec = base({
      conditions: true,
      lignes: [{ ...promo, pourcentage: -12, parametre: null, condition }],
      reglages: [{ resolution: "compensation", pourcentage_defaut: "-8" }],
    });
    const r = await lirePromotionsAuto(deps(avec));
    expect(
      avec.appels.find((a) => a.texte.includes("from public.promotions_auto"))?.texte,
    ).toContain("condition");
    expect(r).toMatchObject({
      conditions: true,
      reglages: { resolution: "compensation", pourcentageDefaut: -8 },
      promotions: [{ id: "pa-1", condition }],
    });
  });
  it("écarts lot 1 : signale l'absence de la 035", async () => {
    const r = await lirePromotionsAuto(deps(base({ majorations: false })));
    expect(r).toMatchObject({ ok: true, enregistrable: true, majorations: false });
  });
  it("refuse sans session", async () => {
    expect((await lirePromotionsAuto(deps(base(), { connecte: false }))).ok).toBe(false);
  });
});

describe("enregistrerPromotionsAuto", () => {
  it("écarts lot 1 : une majoration demande la 035, une remise non", async () => {
    const majoration = { ...promo, id: "pa-2", pourcentage: 15 };
    const sans = base({ majorations: false });
    expect(await enregistrerPromotionsAuto(deps(sans), [promo, majoration])).toMatchObject({
      ok: false,
      raison: "migration_absente",
    });
    expect(sans.appels.some((a) => a.texte.includes("with cibles"))).toBe(false);
    expect(await enregistrerPromotionsAuto(deps(base({ majorations: false })), [promo])).toEqual({
      ok: true,
      regles: 1,
    });
    expect(await enregistrerPromotionsAuto(deps(base()), [majoration])).toEqual({
      ok: true,
      regles: 1,
    });
  });
  it("envoie la liste et les logements visés en une requête", async () => {
    const e = base();
    expect(await enregistrerPromotionsAuto(deps(e), [promo])).toEqual({ ok: true, regles: 1 });
    const ecriture = e.appels.find((a) => a.texte.includes("with cibles"));
    expect(ecriture?.valeurs).toEqual([ORG, ["a", "b"], JSON.stringify([promo])]);
  });
  it("lot 4 : une condition libre demande la 037 ; avec elle, condition et réglages sont écrits", async () => {
    const condition = { genre: "duree", min: 5 } as const;
    const libre = { ...promo, parametre: null, condition };
    const sans = base();
    expect(await enregistrerPromotionsAuto(deps(sans), [libre])).toMatchObject({
      ok: false,
      raison: "migration_absente",
    });
    expect(sans.appels.some((a) => a.texte.includes("with cibles"))).toBe(false);
    const avec = base({ conditions: true });
    const reglages = { resolution: "compensation", pourcentageDefaut: -8 } as const;
    expect(await enregistrerPromotionsAuto(deps(avec), [libre], reglages)).toEqual({
      ok: true,
      regles: 1,
    });
    const w = avec.appels.find((a) => a.texte.includes("with cibles"));
    expect(w?.texte).toContain("condition");
    expect(w?.texte).toContain("promotions_reglages");
    expect(w?.valeurs).toEqual([ORG, ["a", "b"], JSON.stringify([libre]), "compensation", -8]);
  });
  it("refuse sans la 034, sans droit ou avec un logement étranger", async () => {
    expect(await enregistrerPromotionsAuto(deps(base({ table: false })), [promo])).toMatchObject({
      raison: "migration_absente",
    });
    expect(
      await enregistrerPromotionsAuto(deps(base(), { roleId: "prestataire" }), [promo]),
    ).toMatchObject({ raison: "interdit" });
    expect(await enregistrerPromotionsAuto(deps(base({ ok: false })), [promo])).toMatchObject({
      raison: "introuvable",
    });
  });
});
