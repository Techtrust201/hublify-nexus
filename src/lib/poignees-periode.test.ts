import { describe, expect, it } from "vitest";
import {
  barresDuGenre,
  barresOuverture,
  clePeriode,
  decalerJour,
  differencePlages,
  ecartJours,
  estJourValide,
  etenduePeriode,
  genreDuMotif,
  jourMaquette,
  libelleBarreOuverture,
  limitesPoignee,
  messageObstacle,
  messageRedimension,
  nomPeriode,
  nuitsDeLaPeriode,
  plageApresGlisse,
  plageVisible,
  plagesContigues,
  reservationOccupeNuit,
  validerRedimension,
  NUITS_PERIODE_MAX,
} from "@/lib/poignees-periode";

const jour = (n: number) => `2026-12-${String(n).padStart(2, "0")}`;
const jours = Array.from({ length: 31 }, (_, i) => jour(i + 1));
const nuits = (de: number, a: number, motif: string) =>
  Array.from({ length: a - de + 1 }, (_, i) => ({ date: jour(de + i), motif }));

describe("dates", () => {
  it("décale et mesure les jours, y compris à cheval sur un mois ou une année", () => {
    expect(decalerJour("2026-12-31", 1)).toBe("2027-01-01");
    expect(decalerJour("2027-03-01", -1)).toBe("2027-02-28");
    expect(ecartJours("2026-12-01", "2027-01-01")).toBe(31);
    expect(ecartJours("2026-12-05", "2026-12-05")).toBe(0);
  });

  it("refuse les dates qui n'existent pas", () => {
    expect(estJourValide("2027-02-30")).toBe(false);
    expect(estJourValide("2027-2-3")).toBe(false);
    expect(estJourValide(20270203)).toBe(false);
    expect(estJourValide("2028-02-29")).toBe(true);
  });

  it("liste les nuits, bornes incluses, et rien si l'ordre est inversé", () => {
    expect(nuitsDeLaPeriode("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(nuitsDeLaPeriode("2026-12-05", "2026-12-04")).toEqual([]);
    expect(nuitsDeLaPeriode("2026-01-01", "2030-01-01")).toEqual([]);
  });
});

describe("genre et clé d'une période", () => {
  it("« Ouverture » et « Ouverture BAIL » sont des périodes de bail, le reste un blocage", () => {
    expect(genreDuMotif("Ouverture BAIL")).toBe("ouverture");
    expect(genreDuMotif("  ouverture  bail ")).toBe("ouverture");
    expect(genreDuMotif("Ouverture")).toBe("ouverture");
    expect(genreDuMotif("Travaux")).toBe("blocage");
    expect(genreDuMotif("")).toBe("blocage");
    expect(genreDuMotif(null)).toBe("blocage");
  });

  it("ignore la casse, les accents et les espaces pour regrouper les nuits", () => {
    expect(clePeriode("  Rénovation  du  salon ")).toBe(clePeriode("renovation du salon"));
    expect(clePeriode("Travaux")).not.toBe(clePeriode("Peinture"));
  });
});

describe("étendue réelle et barres", () => {
  const dates = [...nuits(10, 14, "Ouverture BAIL"), ...nuits(20, 22, "Travaux")];

  it("trouve l'étendue réelle autour d'une nuit, même hors des jours affichés", () => {
    expect(etenduePeriode(dates, jour(12))).toMatchObject({
      debut: jour(10),
      fin: jour(14),
      genre: "ouverture",
    });
    expect(etenduePeriode(dates, jour(15))).toBeNull();
    const longue = [
      { date: "2026-11-28", motif: "Ouverture BAIL" },
      { date: "2026-11-29", motif: "Ouverture BAIL" },
      { date: "2026-11-30", motif: "Ouverture BAIL" },
      ...nuits(1, 3, "Ouverture BAIL"),
    ];
    expect(etenduePeriode(longue, jour(2))).toMatchObject({ debut: "2026-11-28", fin: jour(3) });
  });

  it("dessine une barre par suite de nuits du genre, avec une poignée à chaque bout visible", () => {
    const [bail] = barresOuverture(jours, dates);
    expect(bail).toMatchObject({
      debut: jour(10),
      fin: jour(14),
      premier: 9,
      nbJours: 5,
      poigneeDebut: true,
      poigneeFin: true,
    });
    const [travaux] = barresDuGenre(jours, dates, "blocage");
    expect(travaux).toMatchObject({ debut: jour(20), fin: jour(22), motif: "Travaux" });
  });

  it("n'affiche pas la poignée d'un bout dont la vraie fin est hors du mois", () => {
    const debordante = [
      ...nuits(28, 31, "Ouverture BAIL"),
      { date: "2027-01-01", motif: "Ouverture BAIL" },
      { date: "2027-01-02", motif: "Ouverture BAIL" },
    ];
    const [barre] = barresOuverture(jours, debordante);
    expect(barre).toMatchObject({ debut: jour(28), fin: jour(31), reelle: { fin: "2027-01-02" } });
    expect(barre?.poigneeDebut).toBe(true);
    expect(barre?.poigneeFin).toBe(false);
  });

  it("sépare deux motifs voisins en deux barres", () => {
    const barres = barresDuGenre(
      jours,
      [...nuits(3, 4, "Travaux"), ...nuits(5, 6, "Peinture")],
      "blocage",
    );
    expect(barres.map((b) => [b.debut, b.fin, b.motif])).toEqual([
      [jour(3), jour(4), "Travaux"],
      [jour(5), jour(6), "Peinture"],
    ]);
  });
});

describe("réservations : arrivée comptée, départ libre", () => {
  const r = { arrivee: jour(10), depart: jour(13), voyageur: "Jean Martin" };
  it("occupe les nuits de l'arrivée à la veille du départ", () => {
    expect(reservationOccupeNuit(r, jour(9))).toBe(false);
    expect(reservationOccupeNuit(r, jour(10))).toBe(true);
    expect(reservationOccupeNuit(r, jour(12))).toBe(true);
    expect(reservationOccupeNuit(r, jour(13))).toBe(false);
  });
  it("ignore une réservation annulée", () => {
    expect(reservationOccupeNuit({ ...r, statut: "Annulé" }, jour(11))).toBe(false);
  });
});

describe("limites des poignées", () => {
  const periode = { debut: jour(10), fin: jour(12) };

  it("s'arrête avant une réservation (départ libre) et avant une autre période", () => {
    const l = limitesPoignee(periode, nuits(6, 7, "Travaux"), [
      { arrivee: jour(16), depart: jour(18), voyageur: "Sophie" },
    ]);
    expect(l.finMax).toBe(jour(15));
    expect(l.apres).toMatchObject({ type: "reservation", voyageur: "Sophie" });
    expect(l.debutMin).toBe(jour(8));
    expect(l.avant).toMatchObject({ type: "periode", jour: jour(7), motif: "Travaux" });
  });

  it("le jour du départ d'une réservation est libre", () => {
    const l = limitesPoignee(periode, [], [{ arrivee: jour(5), depart: jour(8) }]);
    expect(l.debutMin).toBe(jour(8));
    expect(l.avant).toMatchObject({ type: "reservation", jour: jour(7) });
  });

  it("ignore une réservation annulée et les nuits de la période elle-même", () => {
    const l = limitesPoignee(
      periode,
      nuits(10, 12, "Ouverture BAIL"),
      [{ arrivee: jour(14), depart: jour(16), statut: "Annulé" }],
      40,
    );
    expect(l.apres).toBeNull();
    expect(l.finMax).toBe(decalerJour(jour(12), 40 - 3));
  });
});

describe("plage après glisser", () => {
  const periode = { debut: jour(10), fin: jour(12) };
  const limites = limitesPoignee(
    periode,
    [],
    [{ arrivee: jour(16), depart: jour(18), voyageur: "Sophie" }],
    60,
  );

  it("allonge ou raccourcit la fin", () => {
    expect(plageApresGlisse(periode, "fin", jour(14), limites)).toEqual({
      plage: { debut: jour(10), fin: jour(14) },
      bloque: null,
      modifiee: true,
    });
    expect(plageApresGlisse(periode, "fin", jour(11), limites).plage.fin).toBe(jour(11));
  });

  it("garde toujours au moins une nuit", () => {
    expect(plageApresGlisse(periode, "fin", jour(2), limites).plage).toEqual({
      debut: jour(10),
      fin: jour(10),
    });
    expect(plageApresGlisse(periode, "debut", jour(20), limites).plage).toEqual({
      debut: jour(12),
      fin: jour(12),
    });
  });

  it("au-delà d'une réservation : l'aperçu s'arrête à la limite et signale l'obstacle", () => {
    const res = plageApresGlisse(periode, "fin", jour(17), limites);
    expect(res.plage.fin).toBe(jour(15));
    expect(res.bloque).toMatchObject({ type: "reservation", voyageur: "Sophie" });
  });

  it("ne signale rien tant qu'on reste dans les limites, et pas de modification sans mouvement", () => {
    expect(plageApresGlisse(periode, "fin", jour(15), limites).bloque).toBeNull();
    expect(plageApresGlisse(periode, "debut", jour(10), limites).modifiee).toBe(false);
  });
});

describe("différence entre deux plages", () => {
  it("donne les nuits gagnées et perdues", () => {
    expect(
      differencePlages({ debut: jour(10), fin: jour(12) }, { debut: jour(8), fin: jour(11) }),
    ).toEqual({ ajoutees: [jour(8), jour(9)], retirees: [jour(12)] });
  });
  it("regroupe les nuits en plages contiguës", () => {
    expect(plagesContigues([jour(5), jour(3), jour(4), jour(9)])).toEqual([
      { debut: jour(3), fin: jour(5) },
      { debut: jour(9), fin: jour(9) },
    ]);
  });
});

describe("validation de la saisie envoyée au serveur", () => {
  const base = {
    bienId: "bien-1",
    genre: "blocage",
    motif: "Travaux",
    debutPrecedent: jour(10),
    finPrecedent: jour(12),
    debut: jour(10),
    fin: jour(14),
  };

  it("accepte une saisie cohérente", () => {
    const r = validerRedimension(base);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.valeur.nouveau).toEqual({ debut: jour(10), fin: jour(14) });
  });

  it.each([
    [{ bienId: " " }, "Logement manquant."],
    [{ genre: "autre" }, "Type de période inconnu."],
    [{ motif: "" }, "Motif de la période manquant."],
    [{ genre: "ouverture" }, "Le motif ne correspond pas au type de période."],
    [{ fin: "2026-12-32" }, "Dates invalides."],
    [{ fin: jour(9) }, "La fin doit être après le début."],
    [{ fin: jour(12) }, "Les dates n'ont pas changé."],
    [{ fin: "2030-12-31" }, `Une période ne peut pas dépasser ${NUITS_PERIODE_MAX} nuits.`],
  ])("refuse %j", (modif, message) => {
    const r = validerRedimension({ ...base, ...modif });
    expect(r).toEqual({ ok: false, message });
  });
});

describe("messages en français", () => {
  it("formate les jours et les noms de période", () => {
    expect(jourMaquette("2027-05-06")).toBe("6 mai");
    expect(jourMaquette("2026-12-05")).toBe("5 déc.");
    expect(nomPeriode("ouverture", "Ouverture BAIL")).toBe("Période de bail");
    expect(nomPeriode("blocage", "Travaux")).toBe("Bloqué · Travaux");
    expect(libelleBarreOuverture("Ouverture BAIL")).toBe("Période bail");
    expect(libelleBarreOuverture("Ouverture")).toBe("Période d'ouverture");
  });

  it("confirmation après le relâcher", () => {
    expect(
      messageRedimension(
        "ouverture",
        "Ouverture BAIL",
        { debut: "2026-12-05", fin: "2027-05-06" },
        "Californie",
      ),
    ).toBe("Période de bail : 5 déc. → 6 mai (153 nuits) · Californie");
    expect(messageRedimension("blocage", "Travaux", { debut: jour(5), fin: jour(5) })).toBe(
      "Bloqué · Travaux : 5 déc. (1 nuit)",
    );
  });

  it("refus au relâcher", () => {
    expect(
      messageObstacle({
        type: "reservation",
        jour: jour(16),
        voyageur: "Sophie",
        arrivee: jour(16),
        depart: jour(18),
      }),
    ).toBe("Impossible : la période chevaucherait la réservation de Sophie (16 déc. → 18 déc.).");
    expect(messageObstacle({ type: "periode", jour: jour(7), motif: "Travaux" })).toBe(
      "Impossible : le 7 déc. fait déjà partie d'une autre période (Bloqué · Travaux).",
    );
  });

  it("position d'une plage dans les jours affichés", () => {
    expect(plageVisible({ debut: jour(5), fin: jour(7) }, jours)).toEqual({
      premier: 4,
      nbJours: 3,
    });
    expect(plageVisible({ debut: "2026-11-20", fin: jour(2) }, jours)).toEqual({
      premier: 0,
      nbJours: 2,
    });
    expect(plageVisible({ debut: "2027-01-05", fin: "2027-01-06" }, jours)).toBeNull();
  });
});
