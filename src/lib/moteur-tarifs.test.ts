import { describe, expect, it } from "vitest";
import { ENSEMBLES_MO1, REGLES_MO1, prixDuJour, type RegleTarif } from "@/data/planning-mo1";
import {
  ErreurTarifs,
  NUITS_CALCUL_MAX,
  ORDRE_PROMOTIONS,
  PRIX_PLANCHER,
  ajustementRetenu,
  appliquerPourcentage,
  calculerNuits,
  calculerSejour,
  creneauVacant,
  jourSemaineDe,
  promotionDeclenchee,
  regleDepuisRegleTarif,
  reglePeriodeRetenue,
  verifierConfiguration,
  type AjustementPonctuel,
  type ConfigurationTarifaire,
  type PromotionAuto,
  type RegleTarifPeriode,
  type SejourOccupe,
} from "@/lib/moteur-tarifs";

/** Standard 150 €, 2 nuits minimum, +20 % samedi et dimanche : l'exemple de Yannick. */
function config(sur: Partial<ConfigurationTarifaire> = {}): ConfigurationTarifaire {
  return {
    bienId: "b1",
    parametrage: {
      tarifStandard: 150,
      sejourMinimum: 2,
      majorationsJour: { samedi: 20, dimanche: 20 },
    },
    aujourdhui: "2026-12-08",
    ...sur,
  };
}

const prix = (c: ConfigurationTarifaire, jour: string) => calculerNuits(c, jour, jour)[0]!;

const cannesFixe: RegleTarifPeriode = {
  id: "cannes",
  nom: "Festival de Cannes",
  debut: "2027-05-11",
  fin: "2027-05-22",
  biens: "tous",
  ajustement: { mode: "prix_fixe", prix: 280 },
  sejourMinimum: 5,
};

/** La règle de Cannes sans séjour minimum propre. */
const cannesSansMinimum: RegleTarifPeriode = (() => {
  const copie = { ...cannesFixe };
  delete copie.sejourMinimum;
  return copie;
})();

function promo<T extends PromotionAuto["type"]>(
  type: T,
  pourcentage: number,
  extra: Record<string, unknown> = {},
  id = `p-${type}`,
): PromotionAuto {
  return { id, type, pourcentage, biens: "tous", ...extra } as PromotionAuto;
}

describe("jour de la semaine et arrondi", () => {
  it("donne le jour de la nuit, sans dépendre du fuseau", () => {
    expect(jourSemaineDe("2026-12-12")).toBe("samedi");
    expect(jourSemaineDe("2026-12-13")).toBe("dimanche");
    expect(jourSemaineDe("2026-12-14")).toBe("lundi");
  });

  it("arrondit à l'euro, la demi-unité vers le haut", () => {
    expect(appliquerPourcentage(198, -10)).toBe(178); // 178,2
    expect(appliquerPourcentage(175, 10)).toBe(193); // 192,5
    expect(appliquerPourcentage(125, 10)).toBe(138); // 137,5 : pas de bruit de flottant
    expect(appliquerPourcentage(100, 12.5)).toBe(113); // 112,5
    expect(appliquerPourcentage(99, 0)).toBe(99);
  });

  it("ne descend jamais sous 1 €", () => {
    expect(appliquerPourcentage(1, -50)).toBe(PRIX_PLANCHER);
    expect(appliquerPourcentage(5, -99)).toBe(PRIX_PLANCHER);
  });
});

describe("tarif standard et majoration par jour de la semaine", () => {
  it("150 € en semaine, +20 % le samedi et le dimanche (vendredi 11 → lundi 14 décembre 2026)", () => {
    const nuits = calculerNuits(config(), "2026-12-11", "2026-12-14");
    expect(nuits.map((n) => [n.jour, n.prix])).toEqual([
      ["2026-12-11", 150],
      ["2026-12-12", 180],
      ["2026-12-13", 180],
      ["2026-12-14", 150],
    ]);
    expect(nuits.every((n) => n.prixStandard === 150 && n.sejourMinimum === 2)).toBe(true);
  });

  it("détaille les étapes appliquées", () => {
    const samedi = prix(config(), "2026-12-12");
    expect(samedi.etapes).toEqual([
      { etape: "standard", libelle: "Tarif standard", avant: null, apres: 150 },
      {
        etape: "majoration_jour",
        libelle: "Majoration du samedi (+20 %)",
        avant: 150,
        apres: 180,
        pourcentage: 20,
      },
    ]);
    expect(prix(config(), "2026-12-14").etapes).toHaveLength(1);
  });

  it("accepte une minoration et ignore un pourcentage nul", () => {
    const c = config({
      parametrage: {
        tarifStandard: 150,
        sejourMinimum: 1,
        majorationsJour: { lundi: -10, mardi: 0 },
      },
    });
    expect(prix(c, "2026-12-14").prix).toBe(135);
    expect(prix(c, "2026-12-15").prix).toBe(150);
    expect(prix(c, "2026-12-15").etapes).toHaveLength(1);
  });

  it("une nuit réservée garde son prix", () => {
    const c = config({
      reservations: [{ bienId: "b1", arrivee: "2026-12-11", depart: "2026-12-14" }],
    });
    expect(prix(c, "2026-12-12").prix).toBe(180);
  });
});

describe("règle de période : Festival de Cannes", () => {
  it("prix fixe par annonce, majoration de jour comprise, avec son séjour minimum", () => {
    const c = config({ reglesPeriode: [cannesFixe] });
    const nuits = calculerNuits(c, "2027-05-10", "2027-05-23");
    expect(nuits[0]).toMatchObject({ jour: "2027-05-10", prix: 150, sejourMinimum: 2 });
    for (const n of nuits.slice(1, 13)) {
      expect(n).toMatchObject({ prix: 280, sejourMinimum: 5, regleId: "cannes" });
    }
    expect(nuits[5]!.jour).toBe("2027-05-15"); // un samedi : toujours 280
    expect(nuits[13]).toMatchObject({ jour: "2027-05-23", prix: 180, sejourMinimum: 2 }); // dimanche
    expect(nuits[1]!.etapes.at(-1)).toMatchObject({
      etape: "periode",
      libelle: "Festival de Cannes (prix fixe)",
      avant: 150,
      apres: 280,
      origineId: "cannes",
    });
  });

  it("ajustement en % du tarif standard : la majoration de jour ne s'ajoute pas", () => {
    const regle: RegleTarifPeriode = {
      ...cannesFixe,
      ajustement: { mode: "pourcentage", pourcentage: 50 },
    };
    const c = config({ reglesPeriode: [regle] });
    expect(prix(c, "2027-05-12").prix).toBe(225); // mercredi
    expect(prix(c, "2027-05-15").prix).toBe(225); // samedi : 150 × 1,5, pas 180 × 1,5
    expect(prix(c, "2027-05-15").etapes.map((e) => e.etape)).toEqual([
      "standard",
      "majoration_jour",
      "periode",
    ]);
  });

  it("ajustement en % après la majoration de jour quand la règle le demande", () => {
    const regle: RegleTarifPeriode = {
      ...cannesFixe,
      ajustement: { mode: "pourcentage", pourcentage: 50, base: "apres_majoration" },
    };
    const c = config({ reglesPeriode: [regle] });
    expect(prix(c, "2027-05-12").prix).toBe(225);
    expect(prix(c, "2027-05-15").prix).toBe(270); // 180 × 1,5
    expect(prix(c, "2027-05-15").etapes.at(-1)).toMatchObject({ avant: 180, apres: 270 });
  });

  it("un pourcentage négatif baisse le prix (basse saison −20 %)", () => {
    const regle: RegleTarifPeriode = {
      ...cannesSansMinimum,
      nom: "Basse saison",
      ajustement: { mode: "pourcentage", pourcentage: -20 },
    };
    const n = prix(config({ reglesPeriode: [regle] }), "2027-05-12");
    expect(n).toMatchObject({ prix: 120, sejourMinimum: 2 });
  });

  it("le séjour minimum de la période remplace le standard, plus haut ou plus bas", () => {
    const haut = config({ reglesPeriode: [cannesFixe] });
    expect(prix(haut, "2027-05-12").sejourMinimum).toBe(5); // 5 > 2
    const bas = config({
      parametrage: { tarifStandard: 150, sejourMinimum: 3, majorationsJour: {} },
      reglesPeriode: [{ ...cannesFixe, sejourMinimum: 1 }],
    });
    expect(prix(bas, "2027-05-12").sejourMinimum).toBe(1);
    expect(prix(bas, "2027-05-30").sejourMinimum).toBe(3);
  });

  it("une règle désactivée ou visant un autre logement est ignorée", () => {
    expect(
      prix(config({ reglesPeriode: [{ ...cannesFixe, actif: false }] }), "2027-05-12").prix,
    ).toBe(150);
    expect(
      prix(config({ reglesPeriode: [{ ...cannesFixe, biens: "b2" }] }), "2027-05-12").prix,
    ).toBe(150);
    expect(
      prix(config({ reglesPeriode: [{ ...cannesFixe, biens: ["b2", "b3"] }] }), "2027-05-12").prix,
    ).toBe(150);
    expect(
      prix(config({ reglesPeriode: [{ ...cannesFixe, biens: ["b1", "b3"] }] }), "2027-05-12").prix,
    ).toBe(280);
  });
});

describe("chevauchement de règles de période : priorité", () => {
  const saison: RegleTarifPeriode = {
    id: "saison",
    nom: "Haute saison",
    debut: "2027-05-01",
    fin: "2027-08-31",
    biens: "tous",
    ajustement: { mode: "pourcentage", pourcentage: 40 },
    sejourMinimum: 3,
  };
  const choisie = (regles: RegleTarifPeriode[], bienId = "b1", jour = "2027-05-12") =>
    reglePeriodeRetenue(regles, bienId, jour)?.id;

  it("la période la plus courte l'emporte (festival sur saison)", () => {
    const c = config({ reglesPeriode: [saison, cannesFixe] });
    expect(prix(c, "2027-05-12")).toMatchObject({ prix: 280, sejourMinimum: 5, regleId: "cannes" });
    expect(prix(c, "2027-06-10")).toMatchObject({ prix: 210, sejourMinimum: 3, regleId: "saison" });
    // L'ordre de saisie ne change rien.
    expect(
      calculerNuits(config({ reglesPeriode: [cannesFixe, saison] }), "2027-05-12", "2027-05-12")[0]!
        .prix,
    ).toBe(280);
  });

  it("une seule règle s'applique : les pourcentages ne se cumulent pas", () => {
    const autre: RegleTarifPeriode = {
      ...saison,
      id: "autre",
      ajustement: { mode: "pourcentage", pourcentage: 10 },
    };
    expect(prix(config({ reglesPeriode: [saison, autre] }), "2027-06-10").prix).toBe(
      appliquerPourcentage(150, 40),
    );
  });

  it("une règle ciblée sur le logement l'emporte sur « tous », même plus longue", () => {
    const ciblee: RegleTarifPeriode = { ...saison, id: "ciblee", biens: "b1" };
    expect(choisie([cannesFixe, ciblee])).toBe("ciblee");
    expect(choisie([ciblee, cannesFixe])).toBe("ciblee");
    expect(choisie([cannesFixe, { ...ciblee, biens: ["b1"] }])).toBe("ciblee");
    expect(choisie([cannesFixe, ciblee], "b2")).toBe("cannes");
    expect(choisie([cannesFixe, ciblee], "b2", "2027-07-01")).toBeUndefined();
  });

  it("à durée égale, la période qui commence le plus tard l'emporte, puis l'identifiant le plus grand", () => {
    const a: RegleTarifPeriode = { ...cannesFixe, id: "a", debut: "2027-05-10", fin: "2027-05-14" };
    const b: RegleTarifPeriode = { ...cannesFixe, id: "b", debut: "2027-05-11", fin: "2027-05-15" };
    expect(choisie([a, b])).toBe("b");
    expect(choisie([b, a])).toBe("b");
    const c: RegleTarifPeriode = { ...a, id: "c" };
    expect(choisie([a, c])).toBe("c");
    expect(choisie([c, a])).toBe("c");
    expect(choisie([a, { ...a }])).toBe("a"); // deux règles identiques : sans ambiguïté
  });

  it("une règle du lendemain de la fin ne s'applique pas (fin incluse)", () => {
    expect(choisie([cannesFixe], "b1", "2027-05-22")).toBe("cannes");
    expect(choisie([cannesFixe], "b1", "2027-05-23")).toBeUndefined();
    expect(choisie([cannesFixe], "b1", "2027-05-10")).toBeUndefined();
  });
});

describe("ajustement ponctuel", () => {
  const dixPourCent: AjustementPonctuel = {
    id: "aj1",
    bienId: "b1",
    debut: "2026-12-16",
    fin: "2026-12-17",
    pourcentage: -10,
  };
  const c198 = (extra: Partial<ConfigurationTarifaire> = {}) =>
    config({
      parametrage: { tarifStandard: 198, sejourMinimum: 1, majorationsJour: {} },
      ...extra,
    });

  it("198 € devient 178 € à −10 % (arrondi à l'euro)", () => {
    const n = prix(c198({ ajustements: [dixPourCent] }), "2026-12-16");
    expect(n.prix).toBe(178);
    expect(n.etapes.at(-1)).toEqual({
      etape: "ajustement_ponctuel",
      libelle: "Ajustement ponctuel (-10 %)",
      avant: 198,
      apres: 178,
      pourcentage: -10,
      origineId: "aj1",
    });
  });

  it("+10 % : 198 € devient 218 € (217,8)", () => {
    expect(
      prix(c198({ ajustements: [{ ...dixPourCent, pourcentage: 10 }] }), "2026-12-16").prix,
    ).toBe(218);
  });

  it("ne touche que les nuits choisies de ce logement", () => {
    const c = c198({
      ajustements: [
        dixPourCent,
        { ...dixPourCent, id: "ailleurs", bienId: "b2", pourcentage: -50 },
      ],
    });
    expect(prix(c, "2026-12-15").prix).toBe(198);
    expect(prix(c, "2026-12-17").prix).toBe(178);
    expect(prix(c, "2026-12-18").prix).toBe(198);
  });

  it("part du prix après majoration de jour et règle de période", () => {
    const samedi = config({
      ajustements: [{ ...dixPourCent, debut: "2026-12-12", fin: "2026-12-12" }],
    });
    expect(prix(samedi, "2026-12-12").prix).toBe(162); // 180 − 10 %
    const cannes = config({
      reglesPeriode: [cannesFixe],
      ajustements: [{ ...dixPourCent, debut: "2027-05-12", fin: "2027-05-12" }],
    });
    expect(prix(cannes, "2027-05-12").prix).toBe(252); // 280 − 10 %
  });

  it("un seul ajustement par nuit : le plus court, puis le plus tardif, puis l'identifiant le plus grand", () => {
    const large: AjustementPonctuel = {
      ...dixPourCent,
      id: "large",
      debut: "2026-12-10",
      fin: "2026-12-20",
      pourcentage: -30,
    };
    const court: AjustementPonctuel = {
      ...dixPourCent,
      id: "court",
      debut: "2026-12-16",
      fin: "2026-12-16",
      pourcentage: -5,
    };
    expect(ajustementRetenu([large, court], "b1", "2026-12-16")?.id).toBe("court");
    expect(ajustementRetenu([court, large], "b1", "2026-12-16")?.id).toBe("court");
    expect(prix(c198({ ajustements: [large, court] }), "2026-12-16").prix).toBe(188); // 198 − 5 %, pas −35 %
    const tard: AjustementPonctuel = {
      ...court,
      id: "tard",
      debut: "2026-12-16",
      fin: "2026-12-17",
    };
    const tot: AjustementPonctuel = { ...court, id: "tot", debut: "2026-12-15", fin: "2026-12-16" };
    expect(ajustementRetenu([tot, tard], "b1", "2026-12-16")?.id).toBe("tard");
    expect(ajustementRetenu([{ ...court, id: "z" }, court], "b1", "2026-12-16")?.id).toBe("z");
    expect(ajustementRetenu([], "b1", "2026-12-16")).toBeUndefined();
  });
});

describe("promotions automatiques", () => {
  // Réservations du logement : nuits 20 → 23, puis 26 → 29, puis 31 → 3 janvier (décembre 2026).
  const reservations: SejourOccupe[] = [
    { bienId: "b1", arrivee: "2026-12-20", depart: "2026-12-24" },
    { bienId: "b1", arrivee: "2026-12-26", depart: "2026-12-30" },
    { bienId: "b1", arrivee: "2026-12-31", depart: "2027-01-04" },
  ];
  const avecPromos = (promotions: PromotionAuto[], extra: Partial<ConfigurationTarifaire> = {}) =>
    config({
      parametrage: { tarifStandard: 100, sejourMinimum: 1, majorationsJour: {} },
      reservations,
      promotions,
      ...extra,
    });

  it("créneau vacant : 1 à 3 nuits libres entre deux réservations", () => {
    const c = avecPromos([promo("creneau_vacant", -15)]);
    // 24 et 25 : deux nuits libres entre les réservations du 20 et du 26.
    expect(prix(c, "2026-12-24")).toMatchObject({ prix: 85, promotionId: "p-creneau_vacant" });
    expect(prix(c, "2026-12-25").prix).toBe(85);
    expect(prix(c, "2026-12-25").etapes.at(-1)).toMatchObject({
      etape: "promotion",
      libelle: "Créneau vacant (-15 %)",
      avant: 100,
      apres: 85,
    });
    expect(prix(c, "2026-12-22").prix).toBe(100); // nuit réservée
    expect(prix(c, "2026-12-19").prix).toBe(100); // libre, mais pas encadrée à gauche
  });

  it("créneau de 3 nuits accepté, de 4 refusé, `nuitsMax` respecté", () => {
    const trois: SejourOccupe[] = [
      { arrivee: "2027-02-01", depart: "2027-02-05" },
      { arrivee: "2027-02-08", depart: "2027-02-10" },
    ]; // libres : 5, 6, 7
    const quatre: SejourOccupe[] = [
      { arrivee: "2027-02-01", depart: "2027-02-05" },
      { arrivee: "2027-02-09", depart: "2027-02-10" },
    ]; // libres : 5, 6, 7, 8
    expect(
      prix(avecPromos([promo("creneau_vacant", -10)], { reservations: trois }), "2027-02-06").prix,
    ).toBe(90);
    expect(
      prix(avecPromos([promo("creneau_vacant", -10)], { reservations: quatre }), "2027-02-06").prix,
    ).toBe(100);
    expect(
      prix(
        avecPromos([promo("creneau_vacant", -10, { nuitsMax: 2 })], { reservations: trois }),
        "2027-02-06",
      ).prix,
    ).toBe(100);
    expect(
      prix(
        avecPromos([promo("creneau_vacant", -10, { nuitsMax: 3 })], { reservations: trois }),
        "2027-02-07",
      ).prix,
    ).toBe(90);
  });

  it("deux réservations dos à dos (départ = arrivée) ne laissent aucun créneau", () => {
    const dosADos: SejourOccupe[] = [
      { arrivee: "2027-02-01", depart: "2027-02-05" },
      { arrivee: "2027-02-05", depart: "2027-02-08" },
    ];
    const c = avecPromos([promo("creneau_vacant", -10)], { reservations: dosADos });
    expect(prix(c, "2027-02-05").prix).toBe(100); // réservée
  });

  it("une réservation d'un autre logement ne ferme pas le créneau", () => {
    const autre: SejourOccupe[] = [
      { bienId: "b1", arrivee: "2027-02-01", depart: "2027-02-05" },
      { bienId: "b2", arrivee: "2027-02-06", depart: "2027-02-09" },
    ];
    expect(
      prix(avecPromos([promo("creneau_vacant", -10)], { reservations: autre }), "2027-02-05").prix,
    ).toBe(100);
  });

  it("nuit isolée : une seule nuit libre entre deux réservations", () => {
    const c = avecPromos([promo("nuit_isolee", -20)]);
    expect(prix(c, "2026-12-30")).toMatchObject({ prix: 80, promotionId: "p-nuit_isolee" });
    expect(prix(c, "2026-12-25").prix).toBe(100); // deux nuits libres : pas isolée
    expect(prix(c, "2026-12-22").prix).toBe(100); // réservée
  });

  it("sans promo de créneau configurée, rien ne se déclenche ; sans réservation, aucun créneau", () => {
    expect(prix(avecPromos([]), "2026-12-30").prix).toBe(100);
    const c = avecPromos([promo("creneau_vacant", -10), promo("nuit_isolee", -10)], {
      reservations: [],
    });
    expect(prix(c, "2026-12-30").prix).toBe(100);
    expect(
      prix(
        {
          bienId: c.bienId,
          parametrage: c.parametrage,
          aujourdhui: c.aujourdhui,
          promotions: c.promotions ?? [],
        },
        "2026-12-30",
      ).prix,
    ).toBe(100);
  });

  it("réservation anticipée et très anticipée (arrivée dans 64 jours, aujourd'hui = 8 décembre)", () => {
    const promos = [
      promo("anticipee", -5, { delaiMinJours: 30 }),
      promo("tres_anticipee", -10, { delaiMinJours: 60 }),
    ];
    const c = avecPromos(promos, { reservations: [] });
    const tresAnticipe = calculerSejour(c, "2027-02-10", 3); // délai 64 jours
    expect(
      tresAnticipe.nuits.every((n) => n.prix === 90 && n.promotionId === "p-tres_anticipee"),
    ).toBe(true);
    expect(tresAnticipe.nuits[0]!.promotionsEcartees).toEqual([
      { id: "p-anticipee", type: "anticipee", pourcentage: -5 },
    ]);
    const anticipe = calculerSejour(c, "2027-01-17", 2); // délai 40 jours
    expect(anticipe.nuits.map((n) => n.prix)).toEqual([95, 95]);
    expect(calculerSejour(c, "2026-12-30", 2).nuits.map((n) => n.prix)).toEqual([100, 100]); // 22 jours
  });

  it("écarts lot 1 : une majoration automatique s'applique quand aucune remise ne se déclenche", () => {
    const c = avecPromos([promo("derniere_minute", 20, { delaiMaxJours: 30 })], {
      reservations: [],
    });
    expect(calculerSejour(c, "2026-12-20", 2).nuits.map((n) => n.prix)).toEqual([120, 120]);
  });

  it("écarts lot 1 : une remise déclenchée passe avant une majoration, sans cumul", () => {
    const c = avecPromos(
      [
        promo("derniere_minute", 30, { delaiMaxJours: 30 }),
        promo("derniere_minute", 10, { delaiMaxJours: 30 }, "p-faible"),
        promo("duree_sejour", -10, { nuitsMin: 7 }),
      ],
      { reservations: [] },
    );
    const long = calculerSejour(c, "2026-12-20", 7);
    expect(long.nuits.every((n) => n.prix === 90 && n.promotionId === "p-duree_sejour")).toBe(true);
    const court = calculerSejour(c, "2026-12-20", 3);
    expect(court.nuits.every((n) => n.prix === 130)).toBe(true);
    expect(court.nuits[0]!.promotionsEcartees.map((p) => p.id)).toEqual(["p-faible"]);
  });

  it("une nuit du séjour hérite du délai de l'ARRIVÉE", () => {
    const c = avecPromos([promo("anticipee", -5, { delaiMinJours: 30 })], { reservations: [] });
    const s = calculerSejour(c, "2027-01-05", 3); // arrivée à 28 jours : non
    expect(s.nuits.map((n) => n.prix)).toEqual([100, 100, 100]);
    const t = calculerSejour(c, "2027-01-08", 30); // arrivée à 31 jours : toutes les nuits
    expect(t.nuits.every((n) => n.prix === 95)).toBe(true);
  });

  it("dernière minute et moins de 48 h", () => {
    const promos = [promo("derniere_minute", -15, { delaiMaxJours: 7 }), promo("moins_48h", -25)];
    const c = avecPromos(promos, { reservations: [] });
    expect(prix(c, "2026-12-08")).toMatchObject({ prix: 75, promotionId: "p-moins_48h" }); // aujourd'hui
    expect(prix(c, "2026-12-09").prix).toBe(75); // demain : moins de 48 h
    expect(prix(c, "2026-12-10")).toMatchObject({ prix: 85, promotionId: "p-derniere_minute" }); // dans 2 jours
    expect(prix(c, "2026-12-15").prix).toBe(85); // dans 7 jours
    expect(prix(c, "2026-12-16").prix).toBe(100); // dans 8 jours
    expect(prix(c, "2026-12-07").prix).toBe(100); // nuit passée : aucune promo de délai
  });

  it("durée du séjour : à partir de `nuitsMin` nuits, jamais sur un calendrier", () => {
    const c = avecPromos([promo("duree_sejour", -10, { nuitsMin: 7 })], { reservations: [] });
    expect(calculerSejour(c, "2027-03-01", 7).total).toBe(630);
    expect(calculerSejour(c, "2027-03-01", 6).total).toBe(600);
    expect(prix(c, "2027-03-01").prix).toBe(100);
  });

  it("non-cumul : seule la plus forte remise s'applique, les autres sont écartées", () => {
    const c = avecPromos([
      promo("creneau_vacant", -10),
      promo("nuit_isolee", -20),
      promo("duree_sejour", -30, { nuitsMin: 2 }),
    ]);
    const n = prix(c, "2026-12-30"); // nuit isolée ET créneau vacant, séjour d'une nuit
    expect(n.prix).toBe(80);
    expect(n.promotionId).toBe("p-nuit_isolee");
    expect(n.promotionsEcartees).toEqual([
      { id: "p-creneau_vacant", type: "creneau_vacant", pourcentage: -10 },
    ]);
    const s = calculerSejour(c, "2026-12-30", 2); // 30 et 31 : durée −30 % l'emporte sur la nuit isolée
    expect(s.nuits[0]!.promotionId).toBe("p-duree_sejour");
    expect(s.nuits[0]!.prix).toBe(70);
  });

  it("à remise égale : l'ordre des types, puis l'identifiant", () => {
    const egal = avecPromos([promo("creneau_vacant", -10), promo("nuit_isolee", -10)]);
    expect(prix(egal, "2026-12-30").promotionId).toBe("p-nuit_isolee");
    const memeType = avecPromos([
      promo("nuit_isolee", -10, {}, "b"),
      promo("nuit_isolee", -10, {}, "a"),
    ]);
    expect(prix(memeType, "2026-12-30").promotionId).toBe("a");
    expect(
      prix(
        avecPromos([promo("nuit_isolee", -10, {}, "a"), promo("nuit_isolee", -10, {}, "b")]),
        "2026-12-30",
      ).promotionId,
    ).toBe("a");
    expect(
      prix(
        avecPromos([promo("nuit_isolee", -10, {}, "a"), promo("nuit_isolee", -10, {}, "a")]),
        "2026-12-30",
      ).promotionId,
    ).toBe("a");
    expect(ORDRE_PROMOTIONS).toHaveLength(7);
  });

  it("une promo inactive ou visant d'autres logements est ignorée", () => {
    expect(prix(avecPromos([promo("nuit_isolee", -20, { actif: false })]), "2026-12-30").prix).toBe(
      100,
    );
    expect(
      prix(avecPromos([promo("nuit_isolee", -20, { biens: ["b2"] })]), "2026-12-30").prix,
    ).toBe(100);
    expect(
      prix(avecPromos([promo("nuit_isolee", -20, { biens: ["b1", "b2"] })]), "2026-12-30").prix,
    ).toBe(80);
  });

  it("s'applique après l'ajustement ponctuel (chaîne complète des cinq étapes)", () => {
    const c = config({
      reglesPeriode: [
        {
          ...cannesSansMinimum,
          ajustement: { mode: "pourcentage", pourcentage: 50, base: "apres_majoration" },
        },
      ],
      ajustements: [
        { id: "aj", bienId: "b1", debut: "2027-05-15", fin: "2027-05-15", pourcentage: -10 },
      ],
      promotions: [promo("derniere_minute", -10, { delaiMaxJours: 365 })],
    });
    const n = prix(c, "2027-05-15"); // samedi : 150 → 180 → 270 → 243 → 219
    expect(n.etapes.map((e) => [e.etape, e.apres])).toEqual([
      ["standard", 150],
      ["majoration_jour", 180],
      ["periode", 270],
      ["ajustement_ponctuel", 243],
      ["promotion", 219],
    ]);
    expect(n.prix).toBe(219);
  });

  it("promotionDeclenchee et creneauVacant : cas limites", () => {
    const occupee = (jour: string) => jour < "2027-01-05" || jour > "2027-01-06";
    expect(creneauVacant(occupee, "2027-01-01", 3)).toBeNull(); // nuit occupée
    expect(creneauVacant(occupee, "2027-01-05", 3)).toBe(2);
    const ctx = {
      jour: "2027-01-05",
      occupee,
      aujourdhui: "2026-12-08",
      sejour: { arrivee: "2027-01-05", nuits: 1 },
    };
    expect(promotionDeclenchee(promo("creneau_vacant", -10), ctx)).toBe(true);
    expect(promotionDeclenchee(promo("nuit_isolee", -10), ctx)).toBe(false);
  });
});

describe("séjour : total et séjour minimum d'arrivée", () => {
  it("additionne les nuits et vérifie le séjour minimum de la nuit d'arrivée", () => {
    const c = config({ reglesPeriode: [cannesFixe] });
    const s = calculerSejour(c, "2027-05-12", 5);
    expect(s).toMatchObject({ total: 1400, sejourMinimum: 5, respecteSejourMinimum: true });
    const trop = calculerSejour(c, "2027-05-12", 3);
    expect(trop).toMatchObject({ total: 840, respecteSejourMinimum: false });
    // Arrivée le 9 mai (standard : 2 nuits) pour 4 nuits qui entrent dans le festival : minimum de l'arrivée.
    const veille = calculerSejour(c, "2027-05-09", 4);
    expect(veille).toMatchObject({ sejourMinimum: 2, respecteSejourMinimum: true });
    expect(veille.nuits.map((n) => n.prix)).toEqual([180, 150, 280, 280]);
  });
});

describe("changement d'heure : aucune nuit perdue ni doublée", () => {
  const jours = (nuits: { jour: string }[]) => nuits.map((n) => n.jour);

  it("fin mars 2027 (dimanche 28) et 2026 (dimanche 29)", () => {
    const n27 = calculerNuits(config(), "2027-03-26", "2027-03-30");
    expect(jours(n27)).toEqual([
      "2027-03-26",
      "2027-03-27",
      "2027-03-28",
      "2027-03-29",
      "2027-03-30",
    ]);
    expect(n27.map((n) => n.prix)).toEqual([150, 180, 180, 150, 150]); // samedi 27, dimanche 28 majorés
    const n26 = calculerNuits(config(), "2026-03-27", "2026-03-30");
    expect(jours(n26)).toEqual(["2026-03-27", "2026-03-28", "2026-03-29", "2026-03-30"]);
    expect(n26.map((n) => n.prix)).toEqual([150, 180, 180, 150]);
  });

  it("fin octobre 2027 (dimanche 31) et 2026 (dimanche 25)", () => {
    const n27 = calculerNuits(config(), "2027-10-29", "2027-11-02");
    expect(jours(n27)).toEqual([
      "2027-10-29",
      "2027-10-30",
      "2027-10-31",
      "2027-11-01",
      "2027-11-02",
    ]);
    expect(n27.map((n) => n.prix)).toEqual([150, 180, 180, 150, 150]);
    const n26 = calculerNuits(config(), "2026-10-23", "2026-10-27");
    expect(n26.map((n) => n.prix)).toEqual([150, 180, 180, 150, 150]);
  });

  it("une règle de période qui enjambe le changement d'heure garde toutes ses nuits", () => {
    const regle: RegleTarifPeriode = {
      ...cannesSansMinimum,
      debut: "2027-03-27",
      fin: "2027-03-29",
    };
    const n = calculerNuits(config({ reglesPeriode: [regle] }), "2027-03-26", "2027-03-30");
    expect(n.map((x) => x.prix)).toEqual([150, 280, 280, 280, 150]);
  });

  it("une réservation à cheval sur le changement d'heure occupe bien ses nuits", () => {
    const c = config({
      parametrage: { tarifStandard: 100, sejourMinimum: 1, majorationsJour: {} },
      reservations: [
        { arrivee: "2027-03-26", depart: "2027-03-28" },
        { arrivee: "2027-03-30", depart: "2027-04-01" },
      ],
      promotions: [promo("nuit_isolee", -20)],
    });
    expect(prix(c, "2027-03-28").prix).toBe(100); // deux nuits libres (28, 29) : pas isolée
    const c2 = {
      ...c,
      reservations: [
        { arrivee: "2027-03-26", depart: "2027-03-29" },
        { arrivee: "2027-03-30", depart: "2027-04-01" },
      ],
    };
    expect(prix(c2, "2027-03-29").prix).toBe(80); // la nuit du 29 est isolée
  });
});

describe("logement sans tarif standard", () => {
  const sans = (extra: Partial<ConfigurationTarifaire> = {}) =>
    config({
      parametrage: { tarifStandard: null, sejourMinimum: 3, majorationsJour: { samedi: 20 } },
      ...extra,
    });

  it("prix absent (null), séjour minimum toujours calculé", () => {
    const n = prix(sans(), "2026-12-12");
    expect(n).toMatchObject({ prix: null, prixStandard: null, sejourMinimum: 3 });
    expect(n.etapes).toEqual([
      { etape: "standard", libelle: "Pas de tarif standard", avant: null, apres: null },
    ]);
  });

  it("seul un prix fixe de période donne un prix ; un % ou un ajustement n'ont rien à modifier", () => {
    expect(prix(sans({ reglesPeriode: [cannesFixe] }), "2027-05-12")).toMatchObject({
      prix: 280,
      sejourMinimum: 5,
    });
    const pourcent: RegleTarifPeriode = {
      ...cannesFixe,
      ajustement: { mode: "pourcentage", pourcentage: 50 },
    };
    const apres: RegleTarifPeriode = {
      ...cannesFixe,
      ajustement: { mode: "pourcentage", pourcentage: 50, base: "apres_majoration" },
    };
    expect(prix(sans({ reglesPeriode: [pourcent] }), "2027-05-12")).toMatchObject({
      prix: null,
      sejourMinimum: 5,
    });
    expect(prix(sans({ reglesPeriode: [apres] }), "2027-05-12").prix).toBeNull();
    const aj: AjustementPonctuel = {
      id: "aj",
      bienId: "b1",
      debut: "2026-12-16",
      fin: "2026-12-16",
      pourcentage: -10,
    };
    expect(prix(sans({ ajustements: [aj] }), "2026-12-16").prix).toBeNull();
  });

  it("aucune promotion sans prix, et le total d'un séjour est nul si une nuit n'a pas de prix", () => {
    const c = sans({
      reglesPeriode: [{ ...cannesFixe, debut: "2027-05-12", fin: "2027-05-12" }],
      promotions: [promo("derniere_minute", -10, { delaiMaxJours: 365 })],
    });
    const n = prix(c, "2027-05-12");
    expect(n).toMatchObject({ prix: 252, promotionId: "p-derniere_minute" }); // 280 − 10 %
    const nu = prix(sans({ promotions: c.promotions ?? [] }), "2027-05-13");
    expect(nu).toMatchObject({ prix: null, promotionsEcartees: [] });
    expect(nu.promotionId).toBeUndefined();
    expect(calculerSejour(c, "2027-05-12", 2).total).toBeNull();
    expect(calculerSejour(c, "2027-05-12", 1).total).toBe(252);
  });
});

describe("valeurs invalides", () => {
  const erreurs = (sur: Partial<ConfigurationTarifaire>) => verifierConfiguration(config(sur));
  const param = (p: Partial<ConfigurationTarifaire["parametrage"]>) => ({
    tarifStandard: 150,
    sejourMinimum: 2,
    majorationsJour: {},
    ...p,
  });

  it("accepte la configuration de référence", () => {
    expect(erreurs({})).toEqual([]);
    expect(
      erreurs({ reglesPeriode: [cannesFixe], promotions: [promo("nuit_isolee", -10)] }),
    ).toEqual([]);
  });

  it("rejette un logement ou un jour courant manquant", () => {
    expect(erreurs({ bienId: "" })).toEqual(["logement : identifiant manquant"]);
    expect(erreurs({ aujourdhui: "2026-02-30" })).toEqual(["aujourd'hui : date invalide"]);
  });

  it("rejette un tarif standard ou un séjour minimum invalide", () => {
    for (const tarif of [0, -5, 12.5, Number.NaN, "150" as unknown as number]) {
      expect(erreurs({ parametrage: param({ tarifStandard: tarif }) })).toHaveLength(1);
    }
    for (const min of [0, 1.5, 366, Number.NaN]) {
      expect(erreurs({ parametrage: param({ sejourMinimum: min }) })).toHaveLength(1);
    }
  });

  it("rejette une majoration invalide ou un jour inconnu", () => {
    expect(erreurs({ parametrage: param({ majorationsJour: { samedi: -100 } }) })).toEqual([
      "majoration du samedi : pourcentage invalide",
    ]);
    expect(
      erreurs({ parametrage: param({ majorationsJour: { samedi: Number.NaN } }) }),
    ).toHaveLength(1);
    expect(erreurs({ parametrage: param({ majorationsJour: { samedi: 1001 } }) })).toHaveLength(1);
    expect(erreurs({ parametrage: param({ majorationsJour: { friday: 10 } as never }) })).toEqual([
      "majoration : « friday » n'est pas un jour de la semaine",
    ]);
  });

  it("rejette une règle de période invalide", () => {
    const ko = (r: Partial<RegleTarifPeriode>) =>
      erreurs({ reglesPeriode: [{ ...cannesFixe, ...r }] });
    expect(ko({ debut: "2027-05-30" })).toEqual([
      "règle « Festival de Cannes » : la fin précède le début",
    ]);
    expect(ko({ debut: "pas une date" })).toEqual([
      "règle « Festival de Cannes » : dates invalides (AAAA-MM-JJ attendu)",
    ]);
    expect(ko({ fin: "2027-13-01" })).toHaveLength(1);
    expect(ko({ ajustement: { mode: "prix_fixe", prix: 0 } })).toHaveLength(1);
    expect(ko({ ajustement: { mode: "prix_fixe", prix: 99.5 } })).toHaveLength(1);
    expect(ko({ ajustement: { mode: "pourcentage", pourcentage: -100 } })).toHaveLength(1);
    expect(ko({ sejourMinimum: 0 })).toHaveLength(1);
    expect(ko({ nom: "", sejourMinimum: 0 })[0]).toContain("« cannes »");
  });

  it("rejette un ajustement ponctuel invalide", () => {
    const aj: AjustementPonctuel = {
      id: "aj",
      bienId: "b1",
      debut: "2026-12-16",
      fin: "2026-12-16",
      pourcentage: -10,
    };
    expect(erreurs({ ajustements: [{ ...aj, pourcentage: Number.POSITIVE_INFINITY }] })).toEqual([
      "ajustement « aj » : pourcentage invalide",
    ]);
    expect(erreurs({ ajustements: [{ ...aj, fin: "2026-12-15" }] })).toEqual([
      "ajustement « aj » : la fin précède le début",
    ]);
  });

  it("rejette une promotion invalide", () => {
    const ko = (p: PromotionAuto) => erreurs({ promotions: [p] });
    expect(ko(promo("nuit_isolee", 10))).toEqual([]); // écarts lot 1 : majoration permise
    expect(ko(promo("nuit_isolee", 101))).toHaveLength(1);
    expect(ko(promo("nuit_isolee", 0))).toHaveLength(1);
    expect(ko(promo("nuit_isolee", -100))).toHaveLength(1);
    expect(ko(promo("nuit_isolee", Number.NaN))).toHaveLength(1);
    expect(ko(promo("creneau_vacant", -10, { nuitsMax: 61 }))).toHaveLength(1);
    expect(ko(promo("creneau_vacant", -10, { nuitsMax: 4 }))).toEqual([]); // lot 4 : seuil libre
    expect(ko(promo("creneau_vacant", -10, { nuitsMax: 0 }))).toHaveLength(1);
    expect(ko(promo("derniere_minute", -10, { delaiMaxJours: -1 }))).toHaveLength(1);
    expect(ko(promo("anticipee", -10, { delaiMinJours: 0 }))).toHaveLength(1);
    expect(ko(promo("tres_anticipee", -10, { delaiMinJours: 2.5 }))).toHaveLength(1);
    expect(ko(promo("duree_sejour", -10, { nuitsMin: 1 }))).toHaveLength(1);
    expect(ko(promo("creneau_vacant", -10, { nuitsMax: 2 }))).toEqual([]);
    expect(ko(promo("moins_48h", -10))).toEqual([]);
  });

  it("calculerNuits et calculerSejour lèvent ErreurTarifs avec tous les messages", () => {
    const mauvaise = config({ parametrage: param({ tarifStandard: -1, sejourMinimum: 0 }) });
    let erreur: unknown;
    try {
      calculerNuits(mauvaise, "2026-12-01", "2026-12-02");
    } catch (e) {
      erreur = e;
    }
    expect(erreur).toBeInstanceOf(ErreurTarifs);
    expect((erreur as ErreurTarifs).messages).toHaveLength(2);
    expect((erreur as ErreurTarifs).name).toBe("ErreurTarifs");
    expect((erreur as ErreurTarifs).message).toContain("tarif standard");
    expect(() => calculerSejour(mauvaise, "2026-12-01", 2)).toThrow(ErreurTarifs);
  });

  it("rejette une période demandée invalide ou trop longue, un séjour invalide", () => {
    expect(() => calculerNuits(config(), "2026-12-05", "2026-12-01")).toThrow(
      "la fin précède le début",
    );
    expect(() => calculerNuits(config(), "n'importe quoi", "2026-12-01")).toThrow(
      "dates invalides",
    );
    expect(() => calculerNuits(config(), "2026-01-01", "2028-12-31")).toThrow(
      `au plus ${NUITS_CALCUL_MAX} nuits`,
    );
    expect(calculerNuits(config(), "2026-01-01", "2026-12-31")).toHaveLength(365);
    expect(() => calculerSejour(config(), "2026-02-30", 2)).toThrow("arrivée : date invalide");
    expect(() => calculerSejour(config(), "2026-12-01", 0)).toThrow("séjour : de 1 à");
    expect(() => calculerSejour(config(), "2026-12-01", 2.5)).toThrow(ErreurTarifs);
  });
});

describe("passerelle avec les règles existantes (prixDuJour)", () => {
  const actifs = new Set(ENSEMBLES_MO1.filter((e) => e.actif).map((e) => e.id));

  it("convertit fin exclue → fin incluse et reprend le pourcentage", () => {
    const weekendMars = REGLES_MO1.find((r) => r.id === "rg1")!;
    expect(regleDepuisRegleTarif(weekendMars, actifs)).toEqual({
      id: "rg1",
      nom: "Week-end mars",
      debut: "2026-03-06",
      fin: "2026-03-07",
      biens: "tous",
      ajustement: { mode: "pourcentage", pourcentage: 25 },
      actif: true,
    });
  });

  it("donne les mêmes prix que prixDuJour sur les données de démo (règles qui ne se chevauchent pas)", () => {
    const regles = REGLES_MO1.map((r) => regleDepuisRegleTarif(r, actifs)).filter(
      (r) => r !== null,
    );
    const bien = { id: "suzette", nom: "Suzette", baseNuit: 120 };
    const c: ConfigurationTarifaire = {
      bienId: "suzette",
      parametrage: { tarifStandard: 120, sejourMinimum: 1, majorationsJour: {} },
      reglesPeriode: regles,
      aujourdhui: "2026-01-01",
    };
    const nuits = calculerNuits(c, "2026-01-01", "2026-12-31");
    for (const n of nuits) {
      expect(n.prix, n.jour).toBe(prixDuJour(bien, n.jour, ENSEMBLES_MO1, REGLES_MO1).prix);
    }
    // Les règles de l'ensemble inactif (Festival Jazz) ne comptent pas, comme avant.
    expect(nuits.find((n) => n.jour === "2026-04-11")!.prix).toBe(120);
    expect(nuits.find((n) => n.jour === "2026-03-06")!.prix).toBe(150);
    expect(nuits.find((n) => n.jour === "2026-03-08")!.prix).toBe(120);
  });

  it("écart assumé : l'ancien calcul se trompait d'un euro sur certaines demi-unités (flottants)", () => {
    // 25 € à −34 % = 16,5 € exactement. L'ancien `Math.round(25 * (1 + -34 / 100))` donne 16 ;
    // le moteur arrondit la demi-unité vers le haut, comme documenté : 17. Voir docs/TARIFS-MOTEUR.md.
    expect(Math.round(25 * (1 + -34 / 100))).toBe(16);
    expect(appliquerPourcentage(25, -34)).toBe(17);
  });

  it("une règle d'un ensemble inactif ou inconnu est inactive", () => {
    const jazz = REGLES_MO1.find((r) => r.id === "rg5")!;
    expect(regleDepuisRegleTarif(jazz, actifs)?.actif).toBe(false);
    expect(regleDepuisRegleTarif({ ...jazz, ensembleId: "inconnu" }, actifs)?.actif).toBe(false);
  });

  it("reprend un prix fixe et un séjour minimum, s'ils sont enregistrés", () => {
    const base = REGLES_MO1[0]!;
    const fixe = regleDepuisRegleTarif(
      { ...base, modif: "fixe", prixFixe: 280, sejourMinimum: 5 },
      actifs,
    );
    expect(fixe).toMatchObject({ ajustement: { mode: "prix_fixe", prix: 280 }, sejourMinimum: 5 });
    // Prix fixe sans montant (règle actuelle : `variation: 0`) : on garde le pourcentage.
    const sansMontant = regleDepuisRegleTarif({ ...base, modif: "fixe", variation: 0 }, actifs);
    expect(sansMontant?.ajustement).toEqual({ mode: "pourcentage", pourcentage: 0 });
    const nul = regleDepuisRegleTarif({ ...base, modif: "fixe", prixFixe: 0 }, actifs);
    expect(nul?.ajustement.mode).toBe("pourcentage");
  });

  it("une règle qui ne couvre aucune nuit (début = fin, dates invalides) n'est pas convertie", () => {
    const base: RegleTarif = REGLES_MO1[0]!;
    expect(
      regleDepuisRegleTarif({ ...base, debut: "2026-03-06", fin: "2026-03-06" }, actifs),
    ).toBeNull();
    expect(
      regleDepuisRegleTarif({ ...base, debut: "2026-03-09", fin: "2026-03-06" }, actifs),
    ).toBeNull();
    expect(regleDepuisRegleTarif({ ...base, debut: "oups" }, actifs)).toBeNull();
    expect(regleDepuisRegleTarif({ ...base, fin: "2026-02-30" }, actifs)).toBeNull();
  });
});
