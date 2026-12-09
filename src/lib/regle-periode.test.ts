import { describe, expect, it } from "vitest";
import type { EnsembleRegles, RegleTarif } from "@/data/planning-mo1";
import { prixOngletTarifs } from "@/lib/tarifs-affichage";
import {
  anneeSuivante,
  appliquerRegles,
  ciblesRegle,
  construireRegles,
  libelleAppliquer,
  messageRegle,
  periodeDepuisEvenement,
  periodeDepuisSelection,
  reporterAnneeSuivante,
  saisieDepuisRegle,
  validerSaisieRegle,
  type SaisieRegle,
} from "@/lib/regle-periode";

const base: SaisieRegle = {
  nom: "Festival de Cannes",
  bienIds: ["b1"],
  debut: "2027-05-11",
  depart: "2027-05-23",
  mode: "fixe",
  prixFixe: 400,
  pourcentage: 20,
  sejourMinimum: 4,
  couleur: "#e88fb6",
  type: "evenement",
};

function valide(s: Partial<SaisieRegle> = {}) {
  const v = validerSaisieRegle({ ...base, ...s });
  if (!v.ok) throw new Error(v.message);
  return v.valeur;
}

describe("validerSaisieRegle", () => {
  it("accepte un prix fixe et compte les nuits (départ non inclus)", () => {
    expect(valide().nuits).toBe(12);
  });
  it("refuse un départ le jour même, sans logement, un prix nul ou un % hors bornes", () => {
    expect(validerSaisieRegle({ ...base, depart: base.debut }).ok).toBe(false);
    expect(validerSaisieRegle({ ...base, bienIds: [] }).ok).toBe(false);
    expect(validerSaisieRegle({ ...base, prixFixe: 0 }).ok).toBe(false);
    expect(validerSaisieRegle({ ...base, prixFixe: 12.5 }).ok).toBe(false);
    expect(validerSaisieRegle({ ...base, mode: "ajustement", pourcentage: -100 }).ok).toBe(false);
    expect(validerSaisieRegle({ ...base, mode: "ajustement", pourcentage: 1001 }).ok).toBe(false);
    expect(validerSaisieRegle({ ...base, sejourMinimum: 0 }).ok).toBe(false);
    expect(validerSaisieRegle({ ...base, couleur: "rouge" }).ok).toBe(false);
  });
  it("donne un nom par défaut et dédoublonne les logements", () => {
    const v = valide({ nom: "  ", bienIds: ["b1", "b1", "b2"] });
    expect(v.nom).toBe("Règle tarifaire");
    expect(v.bienIds).toEqual(["b1", "b2"]);
  });
});

describe("construireRegles", () => {
  it("enregistre le prix fixe (corrige la variation 0 perdue de l'ancien formulaire)", () => {
    const r = construireRegles(valide(), {
      tousLesBiens: ["b1", "b2"],
      ensembleId: "en1",
      maintenant: 5,
    });
    expect(r.modification).toBeNull();
    expect(r.ajouts).toEqual([
      {
        id: "rg-5-0",
        ensembleId: "en1",
        biens: "b1",
        nom: "Festival de Cannes",
        type: "evenement",
        debut: "2027-05-11",
        fin: "2027-05-23",
        nuits: 12,
        variation: 0,
        modif: "fixe",
        prixFixe: 400,
        sejourMinimum: 4,
        couleur: "#e88fb6",
      },
    ]);
  });
  it("un ajustement négatif devient une réduction, sans prix fixe", () => {
    const r = construireRegles(
      valide({ mode: "ajustement", pourcentage: -15, sejourMinimum: null }),
      {
        tousLesBiens: ["b1"],
        ensembleId: "en1",
        maintenant: 1,
      },
    );
    expect(r.ajouts[0]).toMatchObject({ variation: -15, modif: "reduction" });
    expect(r.ajouts[0]).not.toHaveProperty("prixFixe");
    expect(r.ajouts[0]).not.toHaveProperty("sejourMinimum");
  });
  it("une règle par logement coché, une seule « tous » si tout est coché", () => {
    expect(ciblesRegle(["b1", "b3"], ["b1", "b2", "b3"])).toEqual(["b1", "b3"]);
    expect(ciblesRegle(["b2", "b1"], ["b1", "b2"])).toEqual(["tous"]);
    expect(ciblesRegle(["b1"], ["b1"])).toEqual(["b1"]);
  });
  it("modifie la règle existante et ajoute les autres logements", () => {
    const existante: RegleTarif = {
      id: "rg9",
      ensembleId: "en2",
      nom: "Ancien",
      type: "haute",
      debut: "2027-01-01",
      fin: "2027-01-05",
      nuits: 4,
      biens: "b1",
      variation: 0,
      modif: "fixe",
      prixFixe: 90,
      sejourMinimum: 3,
    };
    const v = valide({
      mode: "ajustement",
      pourcentage: 30,
      sejourMinimum: null,
      couleur: null,
      bienIds: ["b1", "b2"],
    });
    const r = construireRegles(v, {
      tousLesBiens: ["b1", "b2", "b3"],
      ensembleId: "en1",
      maintenant: 7,
      existante,
    });
    expect(r.modification).toMatchObject({
      id: "rg9",
      ensembleId: "en2",
      biens: "b1",
      variation: 30,
      modif: "majoration",
    });
    expect(r.modification).toMatchObject({ prixFixe: null, sejourMinimum: null, couleur: null });
    expect(r.ajouts.map((x) => x.biens)).toEqual(["b2"]);
    const liste = appliquerRegles([existante], r);
    expect(liste).toHaveLength(2);
    expect(liste[0]?.variation).toBe(30);
    expect(messageRegle(v, r)).toContain("modifiée");
  });
});

describe("dates", () => {
  it("reporte d'un an, 29 février compris", () => {
    expect(anneeSuivante("2026-12-01")).toBe("2027-12-01");
    expect(anneeSuivante("2028-02-29")).toBe("2029-02-28");
    expect(reporterAnneeSuivante({ debut: "2026-05-12", depart: "2026-05-24" })).toEqual({
      debut: "2027-05-12",
      depart: "2027-05-24",
    });
  });
  it("événement : chaque jour couvert ; sélection : nuits incluses", () => {
    expect(periodeDepuisEvenement({ debut: "2027-05-11", fin: "2027-05-22" })).toEqual({
      debut: "2027-05-11",
      depart: "2027-05-23",
    });
    expect(periodeDepuisSelection({ debut: "2026-12-01", fin: "2026-12-01" })).toEqual({
      debut: "2026-12-01",
      depart: "2026-12-02",
    });
    expect(libelleAppliquer(1)).toBe("Appliquer · 1 nuitée");
    expect(libelleAppliquer(3)).toBe("Appliquer · 3 nuitées");
  });
  it("repart d'une règle enregistrée", () => {
    const s = saisieDepuisRegle(
      {
        id: "r",
        ensembleId: "e",
        nom: "N",
        type: "perso",
        debut: "2027-01-01",
        fin: "2027-01-03",
        nuits: 2,
        biens: "tous",
        variation: -10,
      },
      ["b1", "b2"],
    );
    expect(s).toMatchObject({
      mode: "ajustement",
      pourcentage: -10,
      bienIds: ["b1", "b2"],
      depart: "2027-01-03",
      sejourMinimum: null,
    });
  });
});

describe("affichage par le moteur", () => {
  const ensembles: EnsembleRegles[] = [{ id: "en1", nom: "E", description: "", actif: true }];
  const bien = { id: "b1", nom: "Croisette", baseNuit: 150 } as Parameters<
    typeof prixOngletTarifs
  >[0]["bien"];
  it("un prix fixe enregistré s'affiche, avec le séjour minimum de la période", () => {
    const r = construireRegles(valide({ debut: "2027-05-11", depart: "2027-05-13" }), {
      tousLesBiens: ["b1"],
      ensembleId: "en1",
      maintenant: 1,
    });
    const prix = prixOngletTarifs({ bien, regles: r.ajouts, ensembles, aujourdhui: "2027-01-01" }, [
      "2027-05-10",
      "2027-05-11",
      "2027-05-12",
      "2027-05-13",
    ]);
    expect(prix.get("2027-05-10")).toMatchObject({ prix: 150, sejourMinimum: 1 });
    expect(prix.get("2027-05-11")).toMatchObject({
      prix: 400,
      sejourMinimum: 4,
      pourcentageRegle: null,
    });
    expect(prix.get("2027-05-12")?.prix).toBe(400);
    expect(prix.get("2027-05-13")?.prix).toBe(150);
  });
  it("un ajustement de +20 % part du tarif standard", () => {
    const r = construireRegles(
      valide({ mode: "ajustement", pourcentage: 20, debut: "2027-05-11", depart: "2027-05-12" }),
      {
        tousLesBiens: ["b1"],
        ensembleId: "en1",
        maintenant: 1,
      },
    );
    const prix = prixOngletTarifs({ bien, regles: r.ajouts, ensembles, aujourdhui: "2027-01-01" }, [
      "2027-05-11",
    ]);
    expect(prix.get("2027-05-11")).toMatchObject({ prix: 180, pourcentageRegle: 20 });
  });
});

describe("écarts lot 2 : ajustement en euros", () => {
  const enEuros: SaisieRegle = { ...base, mode: "ajustement", unite: "€", montant: 30 };
  it("valide un montant entier non nul", () => {
    expect(validerSaisieRegle(enEuros).ok).toBe(true);
    expect(validerSaisieRegle({ ...enEuros, montant: 0 }).ok).toBe(false);
    expect(validerSaisieRegle({ ...enEuros, montant: 2.5 }).ok).toBe(false);
    expect(validerSaisieRegle({ ...enEuros, montant: null }).ok).toBe(false);
  });
  it("enregistre modif « montant », variation 0, et le prix suit le tarif standard + montant", () => {
    const v = validerSaisieRegle({ ...enEuros, montant: -20 });
    if (!v.ok) throw new Error(v.message);
    const r = construireRegles(v.valeur, {
      tousLesBiens: ["b1", "b2"],
      ensembleId: "e1",
      maintenant: 1,
    });
    const regle = r.ajouts[0]!;
    expect(regle).toMatchObject({ modif: "montant", montant: -20, variation: 0 });
    expect(messageRegle(v.valeur, r)).toContain("−20 € la nuit");
    const ensembles: EnsembleRegles[] = [{ id: "e1", nom: "E", description: "", actif: true }];
    const prix = prixOngletTarifs(
      {
        bien: { id: "b1", nom: "B1", baseNuit: 150 },
        regles: [regle],
        ensembles,
        aujourdhui: "2027-01-01",
      },
      ["2027-05-11", "2027-05-23"],
    );
    expect(prix.get("2027-05-11")?.prix).toBe(130);
    expect(prix.get("2027-05-23")?.prix).toBe(150); // jour de départ : hors période
    expect(saisieDepuisRegle(regle, ["b1"])).toMatchObject({ unite: "€", montant: -20 });
  });
  it("le prix d'une nuit ne descend pas sous 1 €", () => {
    const regle: RegleTarif = {
      id: "r",
      ensembleId: "e1",
      nom: "Promo",
      type: "perso",
      debut: "2027-05-11",
      fin: "2027-05-12",
      nuits: 1,
      biens: "tous",
      variation: 0,
      modif: "montant",
      montant: -500,
    };
    const prix = prixOngletTarifs(
      {
        bien: { id: "b1", nom: "B1", baseNuit: 150 },
        regles: [regle],
        ensembles: [{ id: "e1", nom: "E", description: "", actif: true }],
        aujourdhui: "2027-01-01",
      },
      ["2027-05-11"],
    );
    expect(prix.get("2027-05-11")?.prix).toBe(1);
  });
});
