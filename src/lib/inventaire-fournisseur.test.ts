import { describe, expect, it } from "vitest";
import {
  FOURNISSEUR_MAX,
  fournisseurInvalide,
  inventaireAvecFournisseurInvalide,
  normaliserFournisseur,
} from "@/lib/inventaire-fournisseur";
import { reduirePatch, validerInsertion } from "@/data/portee-role";

const GESTIONNAIRE = {
  roleId: "gestionnaire",
  orgType: "gestionnaire",
  droits: ["mod-biens", "voir-biens"],
  orgId: "00000000-0000-4000-8000-000000000001",
} as never;

describe("champ Fournisseur", () => {
  it("nettoie la saisie", () => {
    expect(normaliserFournisseur("  Metro   Antibes ")).toBe("Metro Antibes");
    expect(normaliserFournisseur("   ")).toBe("");
  });

  it("n'accepte qu'un texte court, absent ou vide", () => {
    expect(fournisseurInvalide(undefined)).toBe(false);
    expect(fournisseurInvalide(null)).toBe(false);
    expect(fournisseurInvalide("")).toBe(false);
    expect(fournisseurInvalide("x".repeat(FOURNISSEUR_MAX))).toBe(false);
    expect(fournisseurInvalide("x".repeat(FOURNISSEUR_MAX + 1))).toBe(true);
    expect(fournisseurInvalide(42)).toBe(true);
    expect(fournisseurInvalide(["Metro"])).toBe(true);
  });

  it("contrôle les envois en bloc", () => {
    expect(
      inventaireAvecFournisseurInvalide([{ id: "a" }, { id: "b", fournisseur: "Metro" }]),
    ).toBe(false);
    expect(inventaireAvecFournisseurInvalide([{ id: "a", fournisseur: 3 }])).toBe(true);
    expect(inventaireAvecFournisseurInvalide(undefined)).toBe(false);
  });

  it("le serveur refuse un fournisseur invalide à l'insertion et en modification", () => {
    expect(validerInsertion("inventaire", { id: "i1", fournisseur: "Metro" })).toBe("ok");
    expect(validerInsertion("inventaire", { id: "i1", fournisseur: "x".repeat(121) })).toBe(
      "invalide",
    );
    expect(validerInsertion("inventaire", { id: "i1", fournisseur: 12 })).toBe("invalide");
    expect(reduirePatch(GESTIONNAIRE, "inventaire", { fournisseur: "Metro" })).toEqual({
      ok: true,
      patch: { fournisseur: "Metro" },
    });
    expect(reduirePatch(GESTIONNAIRE, "inventaire", { fournisseur: { a: 1 } })).toEqual({
      ok: false,
      raison: "invalide",
    });
  });
});
