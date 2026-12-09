import { describe, expect, it } from "vitest";
import { prixDuJour, type EnsembleRegles, type RegleTarif } from "@/data/planning-mo1";
import { prixOngletTarifs } from "@/lib/tarifs-affichage";

const ens: EnsembleRegles[] = [
  { id: "e1", nom: "Saison", description: "", actif: true },
  { id: "e2", nom: "Coupé", description: "", actif: false },
];
const regle = (r: Partial<RegleTarif> & Pick<RegleTarif, "id" | "debut" | "fin">): RegleTarif => ({
  ensembleId: "e1",
  nom: r.id,
  type: "perso",
  nuits: 0,
  biens: "tous",
  variation: 0,
  ...r,
});
const bien = { id: "californie", nom: "Californie", baseNuit: 180 };
const prix = (m: Map<string, { prix: number | null }>, j: string) => m.get(j)?.prix;

describe("prixOngletTarifs : l'onglet Tarifs passe par le moteur", () => {
  it("tarif standard, majoration du samedi, ajustement ponctuel", () => {
    const m = prixOngletTarifs(
      {
        bien,
        parametrage: { sejourMinimum: 2, majorationsJour: { samedi: 10 } },
        regles: [],
        ensembles: ens,
        ajustements: { "2027-05-13": -10 },
        aujourdhui: "2027-01-01",
      },
      ["2027-05-14", "2027-05-13", "2027-05-15"],
    );
    expect(prix(m, "2027-05-13")).toBe(162);
    expect(m.get("2027-05-13")?.ajustement).toBe(-10);
    expect(prix(m, "2027-05-14")).toBe(180);
    expect(prix(m, "2027-05-15")).toBe(198);
    expect(m.get("2027-05-15")?.majorationJour).toBe(10);
    expect(m.get("2027-05-15")?.sejourMinimum).toBe(2);
  });

  it("défaut corrigé : une règle d'un logement ne s'applique pas aux autres", () => {
    const r = regle({
      id: "r1",
      debut: "2027-05-01",
      fin: "2027-06-01",
      biens: "palm",
      variation: 50,
    });
    const m = prixOngletTarifs({ bien, regles: [r], ensembles: ens, aujourdhui: "2027-01-01" }, [
      "2027-05-10",
    ]);
    expect(prix(m, "2027-05-10")).toBe(180);
    const palm = prixOngletTarifs(
      { bien: { ...bien, id: "palm" }, regles: [r], ensembles: ens, aujourdhui: "2027-01-01" },
      ["2027-05-10"],
    );
    expect(prix(palm, "2027-05-10")).toBe(270);
    expect(palm.get("2027-05-10")?.regle?.id).toBe("r1");
  });

  it("défaut corrigé : deux règles qui se chevauchent ne s'additionnent pas", () => {
    const saison = regle({ id: "saison", debut: "2027-05-01", fin: "2027-06-01", variation: 40 });
    const festival = regle({
      id: "festival",
      debut: "2027-05-11",
      fin: "2027-05-23",
      variation: 50,
    });
    const m = prixOngletTarifs(
      { bien, regles: [saison, festival], ensembles: ens, aujourdhui: "2027-01-01" },
      ["2027-05-12", "2027-05-25"],
    );
    // Ancien calcul : 180 × 1,9 = 342 €. Moteur : la plus courte gagne (+50 %).
    expect(prix(m, "2027-05-12")).toBe(270);
    expect(prixDuJour(bien, "2027-05-12", ens, [saison, festival]).prix).toBe(342);
    expect(prix(m, "2027-05-25")).toBe(252);
  });

  it("défaut corrigé : arrondi (25 € à −34 % donne 17 €)", () => {
    const r = regle({ id: "r", debut: "2027-05-01", fin: "2027-05-10", variation: -34 });
    const m = prixOngletTarifs(
      { bien: { ...bien, baseNuit: 25 }, regles: [r], ensembles: ens, aujourdhui: "2027-01-01" },
      ["2027-05-02"],
    );
    expect(prix(m, "2027-05-02")).toBe(17);
  });

  it("fin de règle exclue, ensemble inactif ignoré, règle invalide écartée sans casser", () => {
    const fin = regle({ id: "we", debut: "2027-05-08", fin: "2027-05-10", variation: 20 });
    const inactive = regle({
      id: "off",
      ensembleId: "e2",
      debut: "2027-05-01",
      fin: "2027-06-01",
      variation: 90,
    });
    const cassee = regle({ id: "ko", debut: "2027-05-01", fin: "2027-06-01", variation: -100 });
    const m = prixOngletTarifs(
      { bien, regles: [fin, inactive, cassee], ensembles: ens, aujourdhui: "2027-01-01" },
      ["2027-05-09", "2027-05-10"],
    );
    expect(prix(m, "2027-05-09")).toBe(216);
    expect(prix(m, "2027-05-10")).toBe(180);
  });

  it("logement sans tarif standard : prix null", () => {
    const m = prixOngletTarifs(
      { bien: { ...bien, baseNuit: 0 }, regles: [], ensembles: ens, aujourdhui: "2027-01-01" },
      ["2027-05-02"],
    );
    expect(prix(m, "2027-05-02")).toBeNull();
    expect(
      prixOngletTarifs({ bien, regles: [], ensembles: ens, aujourdhui: "2027-01-01" }, []).size,
    ).toBe(0);
  });
});
