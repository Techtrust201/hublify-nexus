import { describe, expect, it } from "vitest";
import {
  calculerNuits,
  calculerSejour,
  conditionDePromotion,
  delaiAvantArriveeHeures,
  erreursCondition,
  resoudrePromotions,
  verifierConfiguration,
  type ConditionPromotion,
  type ConfigurationTarifaire,
  type PromotionAuto,
} from "@/lib/moteur-tarifs";
import { maintenantParisIso } from "@/lib/jour-local";
import {
  PREREGLAGES_PROMOTION,
  conditionEffective,
  resumeCondition,
  validerPromotion,
  validerReglagesPromotions,
  versMoteur,
  type PromotionStockee,
} from "@/lib/promotions-auto";

/** Écarts lot 4 : conditions génériques, résolution, délais en heures, rétrocompatibilité. */

function cfg(extra: Partial<ConfigurationTarifaire> = {}): ConfigurationTarifaire {
  return {
    bienId: "b1",
    parametrage: { tarifStandard: 100, sejourMinimum: 1, majorationsJour: {} },
    aujourdhui: "2027-03-01",
    ...extra,
  };
}

const libre = (
  id: string,
  pourcentage: number,
  condition: ConditionPromotion,
  type: PromotionAuto["type"] = "anticipee",
): PromotionAuto => ({ id, type, pourcentage, biens: "tous", condition }) as PromotionAuto;

const prixArrivee = (c: ConfigurationTarifaire, arrivee: string, nuits = 1) =>
  calculerSejour(c, arrivee, nuits).nuits[0]?.prix;

describe("délai avant l'arrivée : seuil libre, deux sens, heures ou jours", () => {
  it("jours, « au moins » : 45 jours (seuil que la maquette ne propose pas)", () => {
    const c = cfg({
      promotions: [
        libre("a", -10, { genre: "delai", sens: "au_moins", valeur: 45, unite: "jours" }),
      ],
    });
    expect(prixArrivee(c, "2027-04-14")).toBe(100); // dans 44 jours
    expect(prixArrivee(c, "2027-04-15")).toBe(90); // dans 45 jours : seuil inclus
    expect(prixArrivee(c, "2027-12-01")).toBe(90);
  });
  it("jours, « au plus » : jamais pour une arrivée passée", () => {
    const c = cfg({
      promotions: [
        libre("a", -10, { genre: "delai", sens: "au_plus", valeur: 10, unite: "jours" }),
      ],
    });
    expect(prixArrivee(c, "2027-03-01")).toBe(90);
    expect(prixArrivee(c, "2027-03-11")).toBe(90);
    expect(prixArrivee(c, "2027-03-12")).toBe(100);
    expect(prixArrivee(c, "2027-02-28")).toBe(100);
  });
  it("heures : le seuil se mesure de l'instant courant à l'heure d'arrivée du logement", () => {
    const c = (maintenant: string, heureArrivee?: string) =>
      cfg({
        maintenant,
        ...(heureArrivee ? { heureArrivee } : {}),
        promotions: [
          libre("h", -15, { genre: "delai", sens: "au_plus", valeur: 72, unite: "heures" }),
        ],
      });
    // Arrivée le 4 à 15:00 (défaut) ; maintenant le 1er à 15:00 : 72 h pile, inclus.
    expect(prixArrivee(c("2027-03-01T15:00"), "2027-03-04")).toBe(85);
    // Une minute plus tard : 71 h 59.
    expect(prixArrivee(c("2027-03-01T15:01"), "2027-03-04")).toBe(85);
    // Une minute plus tôt : 72 h 01, hors seuil.
    expect(prixArrivee(c("2027-03-01T14:59"), "2027-03-04")).toBe(100);
    // Heure d'arrivée propre au logement : 18:00 → 75 h depuis le 1er à 15:00.
    expect(prixArrivee(c("2027-03-01T15:00", "18:00"), "2027-03-04")).toBe(100);
    // Sans heure courante : minuit du jour `aujourdhui` (1er à 00:00 → 87 h).
    expect(prixArrivee(cfg({ promotions: c("x").promotions! }), "2027-03-04")).toBe(100);
  });
  it("heures « au moins » et arrivée déjà passée dans la journée", () => {
    const c = cfg({
      maintenant: "2027-03-01T16:00",
      promotions: [
        libre("m", -5, { genre: "delai", sens: "au_moins", valeur: 24, unite: "heures" }),
        libre("p", -20, { genre: "delai", sens: "au_plus", valeur: 48, unite: "heures" }),
      ],
    });
    // Arrivée aujourd'hui à 15:00 alors qu'il est 16:00 : délai négatif, aucune promotion.
    expect(prixArrivee(c, "2027-03-01")).toBe(100);
    // Demain 15:00 : 23 h, ni ≥ 24 h ni… ≤ 48 h oui.
    expect(prixArrivee(c, "2027-03-02")).toBe(80);
    expect(prixArrivee(c, "2027-03-10")).toBe(95);
  });
  it("delaiAvantArriveeHeures : changement d'heure de Paris sans effet (horloge locale)", () => {
    // Nuit du passage à l'heure d'été 2027 (28 mars) : l'horloge murale compte 24 h par jour.
    expect(delaiAvantArriveeHeures("2027-03-29", "2027-03-28", "2027-03-28T12:00", "12:00")).toBe(
      24,
    );
    expect(delaiAvantArriveeHeures("2027-03-02", "2027-03-01", undefined, undefined)).toBe(39);
  });
  it("maintenantParisIso donne l'heure de Paris, pas celle de l'appareil", () => {
    expect(maintenantParisIso(new Date("2027-01-15T23:30:00Z"))).toBe("2027-01-16T00:30");
    expect(maintenantParisIso(new Date("2027-07-15T22:30:00Z"))).toBe("2027-07-16T00:30");
    expect(maintenantParisIso(new Date("2027-07-15T10:05:00Z"))).toBe("2027-07-15T12:05");
  });
});

describe("créneau vacant de N à M nuits et durée du séjour", () => {
  const reservations = [
    { bienId: "b1", arrivee: "2027-06-01", depart: "2027-06-05" },
    { bienId: "b1", arrivee: "2027-06-07", depart: "2027-06-10" }, // trou : 5, 6 (2 nuits)
    { bienId: "b1", arrivee: "2027-06-11", depart: "2027-06-15" }, // trou : 10 (1 nuit)
    { bienId: "b1", arrivee: "2027-06-19", depart: "2027-06-25" }, // trou : 15 à 18 (4 nuits)
  ];
  it("minimum et maximum libres : un trou de 2 nuits seulement", () => {
    const c = cfg({
      reservations,
      promotions: [libre("c", -10, { genre: "creneau", min: 2, max: 2 }, "creneau_vacant")],
    });
    const prix = (j: string) => calculerNuits(c, j, j)[0]?.prix;
    expect(prix("2027-06-05")).toBe(90);
    expect(prix("2027-06-06")).toBe(90);
    expect(prix("2027-06-10")).toBe(100); // trou d'une nuit
    expect(prix("2027-06-16")).toBe(100); // trou de 4 nuits
  });
  it("maximum au-delà de 3 nuits (seuil libre)", () => {
    const c = cfg({
      reservations,
      promotions: [libre("c", -10, { genre: "creneau", min: 1, max: 4 }, "creneau_vacant")],
    });
    expect(calculerNuits(c, "2027-06-16", "2027-06-16")[0]?.prix).toBe(90);
  });
  it("un blocage ne ferme pas un créneau ; un trou non encadré n'est pas un créneau", () => {
    const c = cfg({
      reservations: [{ bienId: "b1", arrivee: "2027-06-01", depart: "2027-06-05" }],
      promotions: [libre("c", -10, { genre: "creneau", min: 1, max: 3 }, "creneau_vacant")],
    });
    expect(calculerNuits(c, "2027-06-05", "2027-06-05")[0]?.prix).toBe(100);
  });
  it("durée : de N nuits, avec un maximum facultatif", () => {
    const c = cfg({
      promotions: [libre("d", -10, { genre: "duree", min: 3, max: 5 }, "duree_sejour")],
    });
    expect(calculerSejour(c, "2027-09-01", 2).total).toBe(200);
    expect(calculerSejour(c, "2027-09-01", 3).total).toBe(270);
    expect(calculerSejour(c, "2027-09-01", 5).total).toBe(450);
    expect(calculerSejour(c, "2027-09-01", 6).total).toBe(600);
    const sansMax = cfg({
      promotions: [libre("d", -10, { genre: "duree", min: 1 }, "duree_sejour")],
    });
    expect(calculerSejour(sansMax, "2027-09-01", 1).total).toBe(90);
  });
});

describe("résolution quand plusieurs promotions se déclenchent", () => {
  const r = (id: string, p: number): PromotionAuto =>
    libre(id, p, { genre: "duree", min: 1 }, "duree_sejour");
  it("par défaut : la réduction la plus avantageuse pour le voyageur", () => {
    const res = resoudrePromotions([r("a", -10), r("b", -15), r("c", -5)]);
    expect(res.pourcentage).toBe(-15);
    expect(res.appliquees.map((p) => p.id)).toEqual(["b"]);
    expect(res.ecartees.map((p) => p.id)).toEqual(["a", "c"]);
  });
  it("par défaut : une majoration ne s'applique que sans réduction", () => {
    expect(resoudrePromotions([r("a", 10), r("b", 20)]).pourcentage).toBe(20);
    const melange = resoudrePromotions([r("a", 30), r("b", -5)]);
    expect(melange.pourcentage).toBe(-5);
    expect(melange.appliquees.map((p) => p.id)).toEqual(["b"]);
    expect(melange.ecartees.map((p) => p.id)).toEqual(["a"]);
  });
  it("compensation : la plus forte réduction et la plus forte majoration se compensent", () => {
    const res = resoudrePromotions(
      [r("a", -15), r("b", 10), r("c", -5), r("d", 4)],
      "compensation",
    );
    expect(res.pourcentage).toBe(-5);
    expect(res.appliquees.map((p) => p.id)).toEqual(["a", "b"]);
    expect(resoudrePromotions([r("a", -10), r("b", 25)], "compensation").pourcentage).toBe(15);
    expect(resoudrePromotions([r("a", -10), r("b", 10)], "compensation").pourcentage).toBe(0);
    // Sans mélange, la compensation ne change rien.
    expect(resoudrePromotions([r("a", -10), r("b", -15)], "compensation").pourcentage).toBe(-15);
  });
  it("aucune promotion : rien d'appliqué", () => {
    expect(resoudrePromotions([])).toEqual({ appliquees: [], ecartees: [], pourcentage: 0 });
  });
  it("de bout en bout : prix, étapes et promotionIds", () => {
    const promotions = [r("a", -15), r("b", 10)];
    const defaut = calculerSejour(cfg({ promotions }), "2027-09-01", 1).nuits[0];
    expect(defaut?.prix).toBe(85);
    expect(defaut?.promotionIds).toEqual(["a"]);
    expect(defaut?.promotionsEcartees.map((p) => p.id)).toEqual(["b"]);
    const comp = calculerSejour(cfg({ promotions, resolution: "compensation" }), "2027-09-01", 1)
      .nuits[0];
    expect(comp?.prix).toBe(95);
    expect(comp?.promotionIds).toEqual(["a", "b"]);
    expect(comp?.etapes.find((e) => e.etape === "promotion")?.pourcentage).toBe(-5);
    // Compensation exacte à zéro : pas d'étape, pas de promotion retenue.
    const zero = calculerSejour(
      cfg({ promotions: [r("a", -10), r("b", 10)], resolution: "compensation" }),
      "2027-09-01",
      1,
    ).nuits[0];
    expect(zero?.prix).toBe(100);
    expect(zero?.promotionId).toBeUndefined();
  });
});

describe("rétrocompatibilité : une règle sans condition garde son comportement", () => {
  const anciennes: [PromotionAuto, ConditionPromotion][] = [
    [
      { id: "1", type: "nuit_isolee", pourcentage: -10, biens: "tous" },
      { genre: "creneau", min: 1, max: 1 },
    ],
    [
      { id: "2", type: "creneau_vacant", pourcentage: -10, biens: "tous", nuitsMax: 2 },
      { genre: "creneau", min: 1, max: 2 },
    ],
    [
      { id: "3", type: "creneau_vacant", pourcentage: -10, biens: "tous" },
      { genre: "creneau", min: 1, max: 3 },
    ],
    [
      { id: "4", type: "moins_48h", pourcentage: -10, biens: "tous" },
      { genre: "delai", sens: "au_plus", valeur: 1, unite: "jours" },
    ],
    [
      { id: "5", type: "derniere_minute", pourcentage: -10, biens: "tous", delaiMaxJours: 7 },
      { genre: "delai", sens: "au_plus", valeur: 7, unite: "jours" },
    ],
    [
      { id: "6", type: "anticipee", pourcentage: -10, biens: "tous", delaiMinJours: 30 },
      { genre: "delai", sens: "au_moins", valeur: 30, unite: "jours" },
    ],
    [
      { id: "7", type: "tres_anticipee", pourcentage: -10, biens: "tous", delaiMinJours: 90 },
      { genre: "delai", sens: "au_moins", valeur: 90, unite: "jours" },
    ],
    [
      { id: "8", type: "duree_sejour", pourcentage: -10, biens: "tous", nuitsMin: 7 },
      { genre: "duree", min: 7 },
    ],
  ];
  it.each(anciennes)("%j se lit comme sa condition générique", (ancienne, attendue) => {
    expect(conditionDePromotion(ancienne)).toEqual(attendue);
  });
  it("une règle stockée sans condition : mêmes prix qu'avant, jour pour jour", () => {
    const stockee: PromotionStockee = {
      id: "s",
      type: "derniere_minute",
      pourcentage: -20,
      biens: null,
      parametre: 7,
      actif: true,
    };
    const ancienne = cfg({ promotions: [versMoteur(stockee)], aujourdhui: "2027-03-01" });
    const prix = (j: string) => calculerNuits(ancienne, j, j)[0]?.prix;
    expect(prix("2027-03-01")).toBe(80);
    expect(prix("2027-03-08")).toBe(80);
    expect(prix("2027-03-09")).toBe(100);
    expect(conditionEffective(stockee)).toEqual({
      genre: "delai",
      sens: "au_plus",
      valeur: 7,
      unite: "jours",
    });
  });
  it("une règle stockée sans paramètre prend la valeur par défaut du type", () => {
    const s: PromotionStockee = {
      id: "s",
      type: "duree_sejour",
      pourcentage: -10,
      biens: null,
      parametre: null,
      actif: true,
    };
    expect(conditionEffective(s)).toEqual({ genre: "duree", min: 7 });
  });
  it("la condition générique l'emporte sur les anciens champs", () => {
    const p = {
      id: "x",
      type: "anticipee",
      pourcentage: -10,
      biens: "tous",
      delaiMinJours: 30,
      condition: { genre: "delai", sens: "au_moins", valeur: 60, unite: "jours" },
    } as PromotionAuto;
    expect(conditionDePromotion(p)).toMatchObject({ valeur: 60 });
  });
});

describe("validation des conditions", () => {
  const ok: ConditionPromotion[] = [
    { genre: "delai", sens: "au_plus", valeur: 0, unite: "heures" },
    { genre: "delai", sens: "au_moins", valeur: 730, unite: "jours" },
    { genre: "delai", sens: "au_moins", valeur: 17520, unite: "heures" },
    { genre: "creneau", min: 1, max: 60 },
    { genre: "creneau", min: 2, max: 2 },
    { genre: "duree", min: 1 },
    { genre: "duree", min: 3, max: 3 },
    { genre: "duree", min: 3, max: null },
  ];
  const ko: unknown[] = [
    null,
    "x",
    { genre: "inconnu" },
    { genre: "delai", sens: "avant", valeur: 3, unite: "jours" },
    { genre: "delai", sens: "au_plus", valeur: 3, unite: "semaines" },
    { genre: "delai", sens: "au_plus", valeur: -1, unite: "jours" },
    { genre: "delai", sens: "au_plus", valeur: 731, unite: "jours" },
    { genre: "delai", sens: "au_plus", valeur: 17521, unite: "heures" },
    { genre: "delai", sens: "au_plus", valeur: 1.5, unite: "jours" },
    { genre: "creneau", min: 0, max: 3 },
    { genre: "creneau", min: 3, max: 2 },
    { genre: "creneau", min: 1, max: 61 },
    { genre: "duree", min: 0 },
    { genre: "duree", min: 5, max: 4 },
    { genre: "duree", min: 1, max: 366 },
  ];
  it.each(ok)("accepte %j", (c) => expect(erreursCondition(c)).toEqual([]));
  it.each(ko)("refuse %j", (c) => expect(erreursCondition(c).length).toBeGreaterThan(0));
  it("verifierConfiguration signale une condition invalide et une résolution inconnue", () => {
    const e = verifierConfiguration(
      cfg({
        promotions: [libre("p", -10, { genre: "creneau", min: 3, max: 2 })],
        resolution: "x" as never,
        heureArrivee: "25:00",
      }),
    );
    expect(e).toHaveLength(3);
  });
});

describe("règles stockées avec condition", () => {
  it("validerPromotion garde la condition normalisée et ignore l'ancien paramètre", () => {
    const v = validerPromotion({
      id: "p1",
      type: "derniere_minute",
      pourcentage: -12,
      biens: null,
      parametre: 99,
      actif: true,
      condition: { genre: "delai", sens: "au_plus", valeur: 72, unite: "heures", extra: 1 },
    });
    expect(v).toEqual({
      ok: true,
      valeur: {
        id: "p1",
        type: "derniere_minute",
        pourcentage: -12,
        biens: null,
        parametre: null,
        actif: true,
        condition: { genre: "delai", sens: "au_plus", valeur: 72, unite: "heures" },
      },
    });
  });
  it("refuse une condition invalide avec un message en français", () => {
    const v = validerPromotion({
      id: "p1",
      type: "creneau_vacant",
      pourcentage: -12,
      biens: null,
      condition: { genre: "creneau", min: 4, max: 2 },
    });
    expect(v.ok).toBe(false);
    expect(!v.ok && v.message).toContain("minimum dépasse le maximum");
  });
  it("chaque préréglage est valide et se résume en français", () => {
    for (const [type, c] of Object.entries(PREREGLAGES_PROMOTION)) {
      expect(erreursCondition(c), type).toEqual([]);
    }
    expect(resumeCondition(PREREGLAGES_PROMOTION.derniere_minute)).toBe(
      "arrivée dans 72 h ou moins",
    );
    expect(resumeCondition(PREREGLAGES_PROMOTION.anticipee)).toBe("arrivée dans 30 jours ou plus");
    expect(resumeCondition({ genre: "creneau", min: 2, max: 5 })).toBe("2 à 5 nuits vacantes");
    expect(resumeCondition({ genre: "duree", min: 3, max: 6 })).toBe("séjour de 3 à 6 nuits");
  });
  it("validerReglagesPromotions", () => {
    expect(
      validerReglagesPromotions({ resolution: "compensation", pourcentageDefaut: -8 }),
    ).toEqual({
      ok: true,
      valeur: { resolution: "compensation", pourcentageDefaut: -8 },
    });
    expect(validerReglagesPromotions({ resolution: "reduction_prioritaire" })).toMatchObject({
      ok: true,
      valeur: { pourcentageDefaut: null },
    });
    expect(validerReglagesPromotions({ resolution: "autre" }).ok).toBe(false);
    expect(validerReglagesPromotions({ resolution: "compensation", pourcentageDefaut: 0 }).ok).toBe(
      false,
    );
    expect(
      validerReglagesPromotions({ resolution: "compensation", pourcentageDefaut: 150 }).ok,
    ).toBe(false);
    expect(validerReglagesPromotions(null).ok).toBe(false);
  });
});
