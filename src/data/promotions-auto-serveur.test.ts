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

function base(options: { table?: boolean; ok?: boolean; lignes?: unknown[] } = {}) {
  const appels: { texte: string; valeurs: unknown[] }[] = [];
  const query = (texte: string, valeurs: unknown[] = []) => {
    appels.push({ texte, valeurs });
    if (texte.includes("information_schema.tables")) {
      return Promise.resolve([{ n: options.table === false ? 0 : 1 }]);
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
    });
  });
  it("convertit les lignes", async () => {
    const r = await lirePromotionsAuto(
      deps(base({ lignes: [{ ...promo, pourcentage: "-12", parametre: "3" }] })),
    );
    expect(r).toEqual({ ok: true, enregistrable: true, promotions: [promo] });
  });
  it("refuse sans session", async () => {
    expect((await lirePromotionsAuto(deps(base(), { connecte: false }))).ok).toBe(false);
  });
});

describe("enregistrerPromotionsAuto", () => {
  it("envoie la liste et les logements visés en une requête", async () => {
    const e = base();
    expect(await enregistrerPromotionsAuto(deps(e), [promo])).toEqual({ ok: true, regles: 1 });
    const ecriture = e.appels.find((a) => a.texte.includes("with cibles"));
    expect(ecriture?.valeurs).toEqual([ORG, ["a", "b"], JSON.stringify([promo])]);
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
