import { describe, expect, it } from "vitest";
import { creerMagasinPromotions } from "@/data/promotions-auto-client";
import type { PromotionStockee } from "@/lib/promotions-auto";

const promo: PromotionStockee = {
  id: "pa-1",
  type: "nuit_isolee",
  pourcentage: -20,
  biens: null,
  parametre: null,
  actif: true,
};

describe("magasin des promotions", () => {
  it("charge, enregistre aussitôt et revient en arrière si le serveur refuse", async () => {
    let refuse = false;
    const m = creerMagasinPromotions({
      lire: async () => ({ ok: true, promotions: [promo], enregistrable: true, majorations: true }),
      ecrire: async () =>
        refuse
          ? { ok: false, raison: "migration_absente", message: "plus tard" }
          : { ok: true, regles: 0 },
    });
    await m.charger("org");
    expect(m.lire()).toEqual({
      promotions: [promo],
      charge: true,
      enregistrable: true,
      majorations: true,
      conditions: false,
      reglages: { resolution: "reduction_prioritaire", pourcentageDefaut: null },
    });
    expect(await m.enregistrer([])).toEqual({ ok: true });
    expect(m.lire().promotions).toEqual([]);
    refuse = true;
    expect(await m.enregistrer([promo])).toEqual({ ok: false, message: "plus tard" });
    expect(m.lire()).toMatchObject({ promotions: [], enregistrable: false });
  });
  it("écarts lot 1 : une majoration refusée faute de 035 ne bloque que les majorations", async () => {
    const m = creerMagasinPromotions({
      lire: async () => ({ ok: true, promotions: [], enregistrable: true, majorations: true }),
      ecrire: async () => ({ ok: false, raison: "migration_absente", message: "plus tard" }),
    });
    await m.charger("org");
    expect(await m.enregistrer([{ ...promo, pourcentage: 10 }])).toMatchObject({ ok: false });
    expect(m.lire()).toMatchObject({ promotions: [], enregistrable: true, majorations: false });
  });
});
