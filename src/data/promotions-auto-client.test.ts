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
      lire: async () => ({ ok: true, promotions: [promo], enregistrable: true }),
      ecrire: async () =>
        refuse
          ? { ok: false, raison: "migration_absente", message: "plus tard" }
          : { ok: true, regles: 0 },
    });
    await m.charger("org");
    expect(m.lire()).toEqual({ promotions: [promo], charge: true, enregistrable: true });
    expect(await m.enregistrer([])).toEqual({ ok: true });
    expect(m.lire().promotions).toEqual([]);
    refuse = true;
    expect(await m.enregistrer([promo])).toEqual({ ok: false, message: "plus tard" });
    expect(m.lire()).toMatchObject({ promotions: [], enregistrable: false });
  });
});
