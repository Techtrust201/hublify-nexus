import { describe, expect, it } from "vitest";
import { montantLoyer } from "@/data/patrimoine-fiche";
import { formaterLoyerMensuel, libelleBarreBailAvecLoyer } from "@/lib/loyer-bail";

const normal = (s: string) => s.replace(/[\u202f\u00a0]/g, " ");

describe("loyer mensuel de la barre « Période bail »", () => {
  it("« Période bail · X €/mois CC » avec le total de montantLoyer (loyer + charges)", () => {
    const { total } = montantLoyer({
      typeLoyer: "classique",
      loyerHorsCharges: "650",
      charges: "50",
    });
    expect(normal(libelleBarreBailAvecLoyer("Période bail", { total }))).toBe(
      "Période bail · 700 €/mois CC",
    );
  });
  it("bail forfaitaire : le forfait est déjà charges comprises", () => {
    const { total } = montantLoyer({
      typeLoyer: "forfaitaire",
      loyerHorsCharges: "900",
      charges: "50",
    });
    expect(normal(libelleBarreBailAvecLoyer("Période bail", { total }))).toBe(
      "Période bail · 900 €/mois CC",
    );
  });
  it("montants à virgule et milliers (fr-FR)", () => {
    expect(normal(formaterLoyerMensuel(1250.5))).toBe("1 250,5 €/mois CC");
    expect(normal(formaterLoyerMensuel(1060))).toBe("1 060 €/mois CC");
  });
  it("loyer absent : message neutre, aucun montant inventé", () => {
    const { total } = montantLoyer({ typeLoyer: "classique", loyerHorsCharges: "", charges: "" });
    expect(total).toBeNull();
    expect(libelleBarreBailAvecLoyer("Période bail", { total })).toBe(
      "Période bail · loyer non renseigné",
    );
    expect(libelleBarreBailAvecLoyer("Période bail", { total: 0 })).toBe(
      "Période bail · loyer non renseigné",
    );
    expect(libelleBarreBailAvecLoyer("Période bail", { total: Number.NaN })).toBe(
      "Période bail · loyer non renseigné",
    );
    const forfait = montantLoyer({ typeLoyer: "forfaitaire", loyerHorsCharges: "", charges: "80" });
    expect(forfait.total).toBeNull();
  });
  it("fiche non lue (droit manquant, chargement) : la barre garde son libellé", () => {
    expect(libelleBarreBailAvecLoyer("Période bail", undefined)).toBe("Période bail");
  });
  it("charges seules (loyer vide) : le total est celui des charges, c'est la règle de montantLoyer", () => {
    const { total } = montantLoyer({ typeLoyer: "classique", loyerHorsCharges: "", charges: "80" });
    expect(normal(libelleBarreBailAvecLoyer("Période bail", { total }))).toBe(
      "Période bail · 80 €/mois CC",
    );
  });
  it("lecture en cours : « Période bail · … », jamais un libellé qu'on prendrait pour un loyer absent", () => {
    expect(libelleBarreBailAvecLoyer("Période bail", undefined, true)).toBe("Période bail · …");
    expect(libelleBarreBailAvecLoyer("Bail", undefined, true)).toBe("Bail · …");
  });
  it("lecture terminée : le loyer (ou le message neutre) l'emporte sur l'indicateur de chargement", () => {
    expect(normal(libelleBarreBailAvecLoyer("Période bail", { total: 700 }, true))).toBe(
      "Période bail · 700 €/mois CC",
    );
    expect(libelleBarreBailAvecLoyer("Période bail", { total: null }, true)).toBe(
      "Période bail · loyer non renseigné",
    );
  });
  it("mention Market Place : seulement si la fiche le dit ET si la barre la demande (onglet Tarifs)", () => {
    const sans = { total: 700 };
    const avec = { total: 700, marketplace: true };
    expect(normal(libelleBarreBailAvecLoyer("Période bail", avec, false, true))).toBe(
      "Période bail · 700 €/mois CC · disponible sur la Market Place",
    );
    expect(normal(libelleBarreBailAvecLoyer("Période bail", sans, false, true))).toBe(
      "Période bail · 700 €/mois CC",
    );
    expect(normal(libelleBarreBailAvecLoyer("Période bail", avec))).toBe(
      "Période bail · 700 €/mois CC",
    );
    expect(
      libelleBarreBailAvecLoyer("Période bail", { total: null, marketplace: true }, false, true),
    ).toBe("Période bail · loyer non renseigné · disponible sur la Market Place");
  });
});
