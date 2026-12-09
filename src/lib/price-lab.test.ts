import { describe, expect, it } from "vitest";
import {
  calculerPriceLab,
  estApplicable,
  estSejourSaisonnier,
  lireReglagesStockes,
  nuitsDuMois,
  REGLAGES_PRICE_LAB_DEFAUT,
  validerReglagesPriceLab,
  type EntreesPriceLab,
  type ReglagesPriceLab,
} from "@/lib/price-lab";

const NOV = nuitsDuMois("2026-11"); // 30 nuits
const REGLAGES: ReglagesPriceLab = { seuilBas: 40, seuilHaut: 80, pas: 5, nuitsMin: 10 };

/** Séjour de `n` nuits à partir du jour `debut` de novembre 2026. */
const sejour = (bienId: string, debut: number, n: number, extra: object = {}) => ({
  bienId,
  arrivee: `2026-11-${String(debut).padStart(2, "0")}`,
  depart: new Date(Date.UTC(2026, 10, debut + n, 12)).toISOString().slice(0, 10),
  ...extra,
});

function entrees(o: Partial<EntreesPriceLab> = {}): EntreesPriceLab {
  return {
    nuits: NOV,
    biens: [{ id: "b1", nom: "Studio", prixStandard: 100 }],
    sejours: [],
    nuitsBloquees: [],
    reglages: REGLAGES,
    ...o,
  };
}

describe("fenêtre", () => {
  it("nuits d'un mois, y compris février bissextile", () => {
    expect(nuitsDuMois("2026-11")).toHaveLength(30);
    expect(nuitsDuMois("2026-12")).toHaveLength(31);
    expect(nuitsDuMois("2028-02")).toHaveLength(29);
    expect(nuitsDuMois("2027-02")).toHaveLength(28);
    expect(nuitsDuMois("2026-11")[0]).toBe("2026-11-01");
    expect(nuitsDuMois("2026-11").at(-1)).toBe("2026-11-30");
    expect(nuitsDuMois("2026-13")).toEqual([]);
    expect(nuitsDuMois("")).toEqual([]);
  });
});

describe("états vides honnêtes", () => {
  it("aucune réservation dans le compte : aucune valeur, aucune ligne", () => {
    const r = calculerPriceLab(entrees());
    expect(r.lignes).toEqual([]);
    expect(r.vide).toContain("Aucune réservation");
  });
  it("seules des réservations annulées ou des baux : toujours aucune donnée", () => {
    const r = calculerPriceLab(
      entrees({
        sejours: [
          sejour("b1", 1, 10, { statut: "Annulé" }),
          sejour("b1", 12, 5, { type: "Bail meublé" }),
        ],
      }),
    );
    expect(r.lignes).toEqual([]);
    expect(r.vide).toContain("Aucune réservation");
  });
  it("aucun logement, mois invalide", () => {
    expect(calculerPriceLab(entrees({ biens: [] })).vide).toContain("Aucun logement");
    expect(calculerPriceLab(entrees({ nuits: [] })).vide).toContain("invalide");
  });
  it("tous les logements ont trop peu de nuits disponibles : vide, mais chaque raison est donnée", () => {
    const bloquees = NOV.slice(0, 25).map((date) => ({ bienId: "b1", date, motif: "Travaux" }));
    const r = calculerPriceLab(
      entrees({ sejours: [sejour("b1", 27, 3)], nuitsBloquees: bloquees }),
    );
    expect(r.vide).toContain("insuffisantes");
    expect(r.lignes[0]).toMatchObject({
      statut: "insuffisant",
      occupation: null,
      prixRecommande: null,
      variation: null,
    });
    expect(r.lignes[0]?.raison).toContain("minimum 10");
  });
  it("tarif standard absent : occupation connue, mais aucun prix recommandé inventé", () => {
    const r = calculerPriceLab(
      entrees({
        biens: [{ id: "b1", nom: "Studio", prixStandard: null }],
        sejours: [sejour("b1", 1, 5)],
      }),
    );
    expect(r.lignes[0]).toMatchObject({ statut: "insuffisant", prixRecommande: null });
    expect(r.lignes[0]?.occupation).toBeCloseTo(16.7, 1);
    expect(r.lignes[0]?.raison).toContain("tarif standard");
  });
});

describe("occupation = nuits réservées / nuits disponibles", () => {
  it("compte les nuits de la fenêtre seulement (une nuit = arrivée incluse, départ exclu)", () => {
    // Séjour du 28 nov. au 3 déc. : 3 nuits dans novembre (28, 29, 30).
    const r = calculerPriceLab(entrees({ sejours: [sejour("b1", 28, 5)] }));
    expect(r.lignes[0]).toMatchObject({ nuitsReservees: 3, nuitsDisponibles: 30 });
  });
  it("les nuits bloquées et de bail sortent des nuits disponibles, pas les nuits réservées", () => {
    const r = calculerPriceLab(
      entrees({
        sejours: [sejour("b1", 1, 6)], // 6 nuits réservées (1 → 6)
        nuitsBloquees: [
          // Le compte utilise des périodes : tout le mois est ouvert en saisonnier, sauf ci-dessous.
          ...NOV.filter((d) => !["2026-11-03", "2026-11-20", "2026-11-21"].includes(d)).map(
            (date) => ({ bienId: "b1", date, motif: "Ouverture SAISON" }),
          ),
          { bienId: "b1", date: "2026-11-03", motif: "Peinture" }, // bloquée mais déjà réservée
          { bienId: "b1", date: "2026-11-20", motif: "Peinture" },
          { bienId: "b1", date: "2026-11-21", motif: "Ouverture BAIL" },
        ],
      }),
    );
    expect(r.lignes[0]).toMatchObject({ nuitsReservees: 6, nuitsDisponibles: 28 });
    expect(r.lignes[0]?.occupation).toBeCloseTo(21.4, 1);
  });
  it("une réservation de bail n'est pas une occupation et retire ses nuits des nuits disponibles", () => {
    const r = calculerPriceLab(
      entrees({
        sejours: [sejour("b1", 1, 4), sejour("b1", 10, 10, { type: "Bail nu" })],
      }),
    );
    expect(r.lignes[0]).toMatchObject({ nuitsReservees: 4, nuitsDisponibles: 20 });
    expect(r.lignes[0]?.occupation).toBe(20);
  });
  it("les réservations annulées ne comptent pas, celles des autres logements non plus", () => {
    const r = calculerPriceLab(
      entrees({
        sejours: [
          sejour("b1", 1, 5, { statut: "Annulé" }),
          sejour("b1", 10, 2, { statut: "Confirmé" }),
          sejour("b2", 1, 20),
        ],
      }),
    );
    expect(r.lignes[0]).toMatchObject({ nuitsReservees: 2 });
  });
  it("organisation avec périodes : les nuits « Bloqué · aucune période » ne sont pas disponibles", () => {
    // Le logement b1 est ouvert en saisonnier du 1er au 20 novembre ; le reste du mois n'a aucune période.
    const ouverture = NOV.slice(0, 20).map((date) => ({
      bienId: "b1",
      date,
      motif: "Ouverture SAISON",
    }));
    const r = calculerPriceLab(
      entrees({ sejours: [sejour("b1", 1, 5)], nuitsBloquees: ouverture }),
    );
    expect(r.lignes[0]).toMatchObject({ nuitsReservees: 5, nuitsDisponibles: 20 });
    expect(r.lignes[0]?.occupation).toBe(25);
    // Une nuit réservée hors de toute période reste une nuit réservée et disponible.
    const hors = calculerPriceLab(
      entrees({ sejours: [sejour("b1", 24, 3)], nuitsBloquees: ouverture }),
    );
    expect(hors.lignes[0]).toMatchObject({ nuitsReservees: 3, nuitsDisponibles: 23 });
  });
  it("période d'un autre logement seulement : ce logement-ci n'a aucune période, toutes ses nuits sont bloquées", () => {
    const r = calculerPriceLab(
      entrees({
        biens: [
          { id: "b1", nom: "A", prixStandard: 100 },
          { id: "b2", nom: "B", prixStandard: 100 },
        ],
        sejours: [sejour("b2", 1, 5)],
        nuitsBloquees: NOV.map((date) => ({ bienId: "b2", date, motif: "Ouverture SAISON" })),
      }),
    );
    expect(r.lignes[0]).toMatchObject({ bienId: "b1", nuitsDisponibles: 0, statut: "insuffisant" });
    expect(r.lignes[1]).toMatchObject({ bienId: "b2", nuitsDisponibles: 30 });
  });
  it("compte avec périodes, aucune période ouverte ce mois-ci pour le logement : texte clair", () => {
    const r = calculerPriceLab(
      entrees({
        biens: [
          { id: "b1", nom: "A", prixStandard: 100 },
          { id: "b2", nom: "B", prixStandard: 100 },
        ],
        // b2 est ouvert tout le mois ; b1 n'a aucune période ce mois-ci (seulement en décembre).
        sejours: [sejour("b2", 1, 3)],
        nuitsBloquees: [
          ...NOV.map((date) => ({ bienId: "b2", date, motif: "Ouverture SAISON" })),
          { bienId: "b1", date: "2026-12-03", motif: "Ouverture SAISON" },
        ],
      }),
    );
    expect(r.lignes[0]).toMatchObject({
      bienId: "b1",
      nuitsDisponibles: 0,
      statut: "insuffisant",
      raison: "Aucune période ouverte ce mois-ci : rien à analyser",
    });
    expect(r.lignes[1]?.raison ?? "").not.toContain("Aucune période");
  });
  it("0 nuit disponible pour une autre raison : « Données insuffisantes » est conservé", () => {
    // Compte sans périodes : tout le mois est bloqué (travaux).
    const travaux = calculerPriceLab(
      entrees({
        biens: [
          { id: "b1", nom: "A", prixStandard: 100 },
          { id: "b2", nom: "B", prixStandard: 100 },
        ],
        sejours: [sejour("b2", 10, 2)],
        nuitsBloquees: NOV.map((date) => ({ bienId: "b1", date, motif: "Travaux" })),
      }),
    );
    expect(travaux.lignes[0]?.nuitsDisponibles).toBe(0);
    expect(travaux.lignes[0]?.raison).toMatch(/^Données insuffisantes : 0 nuit disponible/);
    // Compte avec périodes : le logement est en bail tout le mois, une période le couvre.
    const bail = calculerPriceLab(
      entrees({
        biens: [
          { id: "b1", nom: "A", prixStandard: 100 },
          { id: "b2", nom: "B", prixStandard: 100 },
        ],
        sejours: [sejour("b2", 10, 2)],
        nuitsBloquees: NOV.map((date) => ({ bienId: "b1", date, motif: "Ouverture BAIL" })),
      }),
    );
    expect(bail.lignes[0]?.nuitsDisponibles).toBe(0);
    expect(bail.lignes[0]?.raison).toMatch(/^Données insuffisantes : 0 nuit disponible/);
  });
  it("organisation sans aucune période : rien ne change", () => {
    // Seul un blocage « Travaux » : aucune période définie, les nuits libres restent disponibles.
    const r = calculerPriceLab(
      entrees({
        sejours: [sejour("b1", 1, 5)],
        nuitsBloquees: [{ bienId: "b1", date: "2026-11-20", motif: "Travaux" }],
      }),
    );
    expect(r.lignes[0]).toMatchObject({ nuitsReservees: 5, nuitsDisponibles: 29 });
  });
  it("estSejourSaisonnier", () => {
    expect(estSejourSaisonnier({})).toBe(true);
    expect(estSejourSaisonnier({ type: "Location saisonnière", statut: "En attente" })).toBe(true);
    expect(estSejourSaisonnier({ type: "Bail mobilité" })).toBe(false);
    expect(estSejourSaisonnier({ statut: "Annulé" })).toBe(false);
  });
});

describe("recommandations : seuils et pas modifiables", () => {
  const avecOccupation = (nuitsReservees: number, reglages = REGLAGES, prix = 100) =>
    calculerPriceLab(
      entrees({
        biens: [{ id: "b1", nom: "Studio", prixStandard: prix }],
        sejours: [sejour("b1", 1, nuitsReservees)],
        reglages,
      }),
    ).lignes[0]!;

  it("sous le seuil bas : baisse du pas ; au-dessus du seuil haut : hausse du pas", () => {
    const bas = avecOccupation(6); // 20 %
    expect(bas).toMatchObject({
      occupation: 20,
      statut: "baisser",
      variation: -5,
      prixRecommande: 95,
    });
    const haut = avecOccupation(27); // 90 %
    expect(haut).toMatchObject({
      occupation: 90,
      statut: "hausser",
      variation: 5,
      prixRecommande: 105,
    });
  });
  it("entre les deux seuils (bornes incluses) : on maintient, sans prix recommandé", () => {
    for (const n of [12, 18, 24]) {
      // 40 %, 60 %, 80 %
      const l = avecOccupation(n);
      expect(l.statut, `${n} nuits`).toBe("maintenir");
      expect(l.variation).toBe(0);
      expect(estApplicable(l)).toBe(false);
    }
  });
  it("changer les seuils change la recommandation", () => {
    expect(avecOccupation(15).statut).toBe("maintenir"); // 50 %
    expect(avecOccupation(15, { ...REGLAGES, seuilBas: 60, seuilHaut: 90 }).statut).toBe("baisser");
    expect(avecOccupation(15, { ...REGLAGES, seuilBas: 10, seuilHaut: 45 }).statut).toBe("hausser");
  });
  it("changer le pas change le prix, arrondi à l'euro", () => {
    expect(avecOccupation(6, { ...REGLAGES, pas: 10 }).prixRecommande).toBe(90);
    expect(avecOccupation(6, { ...REGLAGES, pas: 7 }, 85).prixRecommande).toBe(79); // 79,05
    expect(avecOccupation(27, { ...REGLAGES, pas: 3 }, 85).prixRecommande).toBe(88); // 87,55
  });
  it("une variation qui ne change pas le prix arrondi n'est pas une recommandation", () => {
    const l = avecOccupation(6, { ...REGLAGES, pas: 1 }, 10); // 10 × 0,99 = 9,9 → 10
    expect(l.statut).toBe("maintenir");
    expect(estApplicable(l)).toBe(false);
  });
  it("jamais en dessous de 1 €", () => {
    expect(avecOccupation(3, { ...REGLAGES, pas: 50 }, 1).prixRecommande).toBe(1);
  });
  it("le minimum de nuits est réglable", () => {
    const e = entrees({
      sejours: [sejour("b1", 1, 2)],
      nuitsBloquees: NOV.slice(0, 20)
        .filter((d) => d > "2026-11-03")
        .map((date) => ({ bienId: "b1", date, motif: "Travaux" })),
    });
    // 30 − 17 bloquées = 13 nuits disponibles.
    expect(
      calculerPriceLab({ ...e, reglages: { ...REGLAGES, nuitsMin: 14 } }).lignes[0]?.statut,
    ).toBe("insuffisant");
    expect(
      calculerPriceLab({ ...e, reglages: { ...REGLAGES, nuitsMin: 13 } }).lignes[0]?.statut,
    ).toBe("baisser");
  });
  it("plusieurs logements : chacun a sa propre occupation", () => {
    const r = calculerPriceLab(
      entrees({
        biens: [
          { id: "b1", nom: "A", prixStandard: 100 },
          { id: "b2", nom: "B", prixStandard: 200 },
        ],
        sejours: [sejour("b1", 1, 6), sejour("b2", 1, 28)],
      }),
    );
    expect(r.vide).toBeNull();
    expect(r.lignes.map((l) => [l.nom, l.statut, l.prixRecommande])).toEqual([
      ["A", "baisser", 95],
      ["B", "hausser", 210],
    ]);
    expect(r.lignes.filter(estApplicable)).toHaveLength(2);
  });
});

describe("réglages", () => {
  it("valide les bornes", () => {
    expect(validerReglagesPriceLab(REGLAGES_PRICE_LAB_DEFAUT).ok).toBe(true);
    expect(validerReglagesPriceLab({ ...REGLAGES, seuilBas: 80, seuilHaut: 40 }).ok).toBe(false);
    expect(validerReglagesPriceLab({ ...REGLAGES, seuilBas: 50, seuilHaut: 50 }).ok).toBe(false);
    expect(validerReglagesPriceLab({ ...REGLAGES, seuilBas: -1 }).ok).toBe(false);
    expect(validerReglagesPriceLab({ ...REGLAGES, seuilHaut: 101 }).ok).toBe(false);
    expect(validerReglagesPriceLab({ ...REGLAGES, pas: 0 }).ok).toBe(false);
    expect(validerReglagesPriceLab({ ...REGLAGES, pas: 51 }).ok).toBe(false);
    expect(validerReglagesPriceLab({ ...REGLAGES, pas: 2.5 }).ok).toBe(false);
    expect(validerReglagesPriceLab({ ...REGLAGES, nuitsMin: 0 }).ok).toBe(false);
    expect(validerReglagesPriceLab({ ...REGLAGES, nuitsMin: 32 }).ok).toBe(false);
    expect(validerReglagesPriceLab({ ...REGLAGES, pas: "" }).ok).toBe(false);
    expect(validerReglagesPriceLab(null).ok).toBe(false);
  });
  it("accepte les saisies textuelles du formulaire", () => {
    const v = validerReglagesPriceLab({ seuilBas: "30", seuilHaut: "70", pas: "8", nuitsMin: "7" });
    expect(v).toEqual({ ok: true, valeur: { seuilBas: 30, seuilHaut: 70, pas: 8, nuitsMin: 7 } });
  });
  it("relecture du stockage : un contenu absent, cassé ou invalide donne le défaut", () => {
    expect(lireReglagesStockes(null)).toEqual(REGLAGES_PRICE_LAB_DEFAUT);
    expect(lireReglagesStockes("{pas")).toEqual(REGLAGES_PRICE_LAB_DEFAUT);
    expect(lireReglagesStockes(JSON.stringify({ ...REGLAGES, pas: 0 }))).toEqual(
      REGLAGES_PRICE_LAB_DEFAUT,
    );
    expect(lireReglagesStockes(JSON.stringify(REGLAGES))).toEqual(REGLAGES);
  });
});
