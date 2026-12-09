import { describe, expect, it } from "vitest";
import { prixOngletTarifs } from "@/lib/tarifs-affichage";
import {
  cibleDepuisCoches,
  libelleRegle,
  phraseCondition,
  validerListePromotions,
  validerPromotion,
  versMoteur,
  type PromotionStockee,
} from "@/lib/promotions-auto";

const creneau: PromotionStockee = {
  id: "pa-1",
  type: "creneau_vacant",
  pourcentage: -12,
  biens: null,
  parametre: 3,
  actif: true,
};

describe("validerPromotion", () => {
  it("accepte une règle valide et dédoublonne les logements", () => {
    const v = validerPromotion({ ...creneau, biens: ["b1", "b1"] });
    expect(v).toEqual({ ok: true, valeur: { ...creneau, biens: ["b1"] } });
  });
  it("refuse une majoration, 0 %, −100 %, un paramètre hors bornes ou un type inconnu", () => {
    expect(validerPromotion({ ...creneau, pourcentage: 10 }).ok).toBe(false);
    expect(validerPromotion({ ...creneau, pourcentage: 0 }).ok).toBe(false);
    expect(validerPromotion({ ...creneau, pourcentage: -100 }).ok).toBe(false);
    expect(validerPromotion({ ...creneau, parametre: 4 }).ok).toBe(false);
    expect(validerPromotion({ ...creneau, type: "inconnu" }).ok).toBe(false);
    expect(validerPromotion({ ...creneau, biens: [] }).ok).toBe(false);
    expect(validerPromotion({ ...creneau, id: "a b" }).ok).toBe(false);
  });
  it("ignore le paramètre d'une condition qui n'en a pas", () => {
    const v = validerPromotion({ ...creneau, type: "nuit_isolee", parametre: 99 });
    expect(v.ok && v.valeur.parametre).toBeNull();
  });
  it("liste : au plus 50 règles, identifiants uniques", () => {
    expect(validerListePromotions([creneau, creneau]).ok).toBe(false);
    expect(
      validerListePromotions(Array.from({ length: 51 }, (_, i) => ({ ...creneau, id: `p${i}` })))
        .ok,
    ).toBe(false);
    expect(validerListePromotions([]).ok).toBe(true);
  });
});

describe("traduction et libellés", () => {
  it("traduit chaque type pour le moteur", () => {
    expect(versMoteur(creneau)).toMatchObject({
      type: "creneau_vacant",
      nuitsMax: 3,
      biens: "tous",
    });
    expect(versMoteur({ ...creneau, type: "derniere_minute", parametre: 7 })).toMatchObject({
      delaiMaxJours: 7,
    });
    expect(versMoteur({ ...creneau, type: "anticipee", parametre: 30 })).toMatchObject({
      delaiMinJours: 30,
    });
    expect(
      versMoteur({ ...creneau, type: "duree_sejour", parametre: 7, biens: ["b1"] }),
    ).toMatchObject({
      nuitsMin: 7,
      biens: ["b1"],
    });
  });
  it("phrase et libellé de la maquette", () => {
    expect(phraseCondition("creneau_vacant", 3)).toBe(
      "Dans le cas où 1 à 3 nuits sont disponibles entre 2 réservations, la règle applique une promotion automatique.",
    );
    expect(libelleRegle(creneau, {})).toBe(
      "Créneau vacant (1 à 3 nuits) · −12 % · Tous les logements",
    );
    expect(cibleDepuisCoches(["b2", "b1"], ["b1", "b2"])).toBeNull();
    expect(cibleDepuisCoches(["b1"], ["b1", "b2"])).toEqual(["b1"]);
  });
});

describe("affichage dans l'onglet Tarifs", () => {
  const bien = { id: "b1", nom: "Croisette", baseNuit: 100 } as Parameters<
    typeof prixOngletTarifs
  >[0]["bien"];
  const reservations = [
    { bienId: "b1", arrivee: "2027-06-01", depart: "2027-06-05" },
    { bienId: "b1", arrivee: "2027-06-07", depart: "2027-06-10" },
    { bienId: "b1", arrivee: "2027-06-11", depart: "2027-06-15" },
  ];
  const jours = ["2027-06-05", "2027-06-06", "2027-06-10", "2027-06-20"];
  it("créneau vacant de 2 nuits et nuit isolée : seule la plus forte s'applique", () => {
    const prix = prixOngletTarifs(
      {
        bien,
        regles: [],
        ensembles: [],
        reservations,
        promotions: [
          creneau,
          { ...creneau, id: "pa-2", type: "nuit_isolee", parametre: null, pourcentage: -20 },
        ],
        aujourdhui: "2027-01-01",
      },
      jours,
    );
    expect(prix.get("2027-06-05")).toMatchObject({
      prix: 88,
      promotion: { type: "creneau_vacant", pourcentage: -12 },
    });
    expect(prix.get("2027-06-06")?.prix).toBe(88);
    // Le 10 est seul entre deux séjours : nuit isolée −20 % l'emporte sur créneau vacant −12 %.
    expect(prix.get("2027-06-10")).toMatchObject({
      prix: 80,
      promotion: { type: "nuit_isolee", pourcentage: -20 },
    });
    expect(prix.get("2027-06-20")).toMatchObject({ prix: 100, promotion: null });
  });
  it("une promotion réservée à un autre logement ou désactivée ne s'applique pas", () => {
    const prix = prixOngletTarifs(
      {
        bien,
        regles: [],
        ensembles: [],
        reservations,
        promotions: [
          { ...creneau, biens: ["b2"] },
          { ...creneau, id: "pa-3", actif: false },
        ],
        aujourdhui: "2027-01-01",
      },
      jours,
    );
    expect(prix.get("2027-06-05")).toMatchObject({ prix: 100, promotion: null });
  });
  it("dernière minute : dépend du jour courant", () => {
    const prix = prixOngletTarifs(
      {
        bien,
        regles: [],
        ensembles: [],
        promotions: [{ ...creneau, type: "derniere_minute", parametre: 7 }],
        aujourdhui: "2027-06-15",
      },
      ["2027-06-16", "2027-06-23"],
    );
    expect(prix.get("2027-06-16")?.prix).toBe(88);
    expect(prix.get("2027-06-23")?.prix).toBe(100);
  });
});
