import { describe, expect, it } from "vitest";
import { normaliserPaiementsDossier } from "./paiements-dossier";

describe("normaliserPaiementsDossier", () => {
  it("retourne les paiements valides pour un tableau", () => {
    const liste = [
      { id: "p1", date: "2026-12-01", montant: 450, methode: "Virement" },
      { id: "p2", date: "2026-12-10", montant: 200, methode: "Carte" },
    ];
    expect(normaliserPaiementsDossier(liste)).toEqual(liste);
  });

  it("parse une chaîne JSON contenant un tableau de paiements", () => {
    const json = JSON.stringify([{ id: "p1", date: "2026-12-01", montant: 300, methode: "CB" }]);
    expect(normaliserPaiementsDossier(json)).toHaveLength(1);
    expect(normaliserPaiementsDossier(json)[0]?.montant).toBe(300);
  });

  it("retourne un tableau vide pour un objet {}, null, undefined ou JSON invalide", () => {
    expect(normaliserPaiementsDossier({})).toEqual([]);
    expect(normaliserPaiementsDossier({ montant: 100 })).toEqual([]);
    expect(normaliserPaiementsDossier(null)).toEqual([]);
    expect(normaliserPaiementsDossier(undefined)).toEqual([]);
    expect(normaliserPaiementsDossier("")).toEqual([]);
    expect(normaliserPaiementsDossier("{invalide")).toEqual([]);
    expect(normaliserPaiementsDossier("{}")).toEqual([]);
  });

  it("ignore les entrées mal formées dans un tableau", () => {
    const mixte = [
      null,
      {},
      { id: "ok", date: "2026-12-01", montant: 120, methode: "Virement" },
      { id: "ko", date: "2026-12-01", montant: Number.NaN, methode: "Virement" },
    ];
    expect(normaliserPaiementsDossier(mixte)).toEqual([
      { id: "ok", date: "2026-12-01", montant: 120, methode: "Virement" },
    ]);
  });
});
