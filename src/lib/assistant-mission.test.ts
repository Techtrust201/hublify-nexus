import { describe, expect, it } from "vitest";
import {
  dateDuMois,
  estDernierDuMois,
  jourParfoisAbsent,
  libelleJourDuMois,
  rangDuJour,
  HEURE_DEBUT_DEFAUT,
  HEURE_FIN_DEFAUT,
  SOUS_TYPES_MAINTENANCE,
  creneauEntreReservations,
  datesRecurrence,
  etapeMetier,
  nombreEtapes,
  datesSelonRegle,
  passagesAVenir,
  regleDeSaisie,
  regleDepuisFrequence,
  serieDe,
  resumeRecurrence,
  saisieVierge,
  titresEtapes,
  construireMissions,
  erreurEtape,
  fenetreEntreReservations,
  nbJoursPeriode,
  premiereErreur,
  resumePeriode,
  sejoursEnConflit,
  sejoursEnLimite,
  sejoursLiables,
  tarifSaisi,
  titreAssistant,
  type SaisieAssistantMission,
  type SejourMission,
} from "@/lib/assistant-mission";
import { lireMetaPrestation } from "@/lib/gestionnaire-planning";

const sejour = (
  id: string,
  arrivee: string,
  depart: string,
  extra: Partial<SejourMission> = {},
) => ({
  id,
  bienId: "b1",
  occupant: `Voyageur ${id}`,
  arrivee,
  depart,
  ...extra,
});

// Mai 2027 : séjour A du 2 au 6, séjour B du 7 au 10 — fenêtre libre du 6 au 7.
const SEJOURS: SejourMission[] = [
  sejour("A", "2027-05-02", "2027-05-06"),
  sejour("B", "2027-05-07", "2027-05-10"),
  sejour("X", "2027-05-12", "2027-05-14", { statut: "Annulé" }),
  { ...sejour("Z", "2027-05-06", "2027-05-12"), bienId: "b2" },
];
const CTX = { sejours: SEJOURS, logementsValides: ["b1", "b2"] };

const base: SaisieAssistantMission = {
  bienId: "b1",
  type: "Maintenance",
  sousType: "Plomberie",
  description: "fuite sous l'évier",
  debut: "2027-05-06",
  fin: "2027-05-07",
  heureDebut: "10:00",
  heureFin: "14:00",
  assigne: "",
  attribution: "",
  tarif: "",
  reservationId: "",
  consignes: "",
  marketplace: false,
  pasDeTarif: false,
  literie: { note: "", litsAPreparer: null },
  linge: { source: "logement", emplacement: "", sale: "laisser", note: "" },
  photos: [],
  recurrente: false,
  frequence: "7",
  intervalle: 1,
  unite: "semaine",
  joursSemaine: [],
  modeMois: "jour",
  jourDuMois: null,
  rangDansMois: null,
  jourSemaineMois: null,
  siJourAbsent: "dernier",
  finRecurrence: "2027-08-06",
};

describe("conflits avec les réservations", () => {
  it("accepte la fenêtre entre deux séjours (départ A, arrivée B)", () => {
    expect(sejoursEnConflit(SEJOURS, "b1", "2027-05-06", "2027-05-07")).toEqual([]);
  });
  it("refuse une période qui recouvre un séjour", () => {
    expect(sejoursEnConflit(SEJOURS, "b1", "2027-05-05", "2027-05-06").map((s) => s.id)).toEqual([
      "A",
    ]);
    expect(sejoursEnConflit(SEJOURS, "b1", "2027-05-06", "2027-05-08").map((s) => s.id)).toEqual([
      "B",
    ]);
    expect(sejoursEnConflit(SEJOURS, "b1", "2027-05-03", "2027-05-03").map((s) => s.id)).toEqual([
      "A",
    ]);
  });
  it("ignore les séjours annulés et les autres logements", () => {
    expect(sejoursEnConflit(SEJOURS, "b1", "2027-05-12", "2027-05-13")).toEqual([]);
    expect(sejoursEnConflit(SEJOURS, "b1", "2027-05-08", "2027-05-08").map((s) => s.id)).toEqual([
      "B",
    ]);
    expect(sejoursEnConflit(SEJOURS, "b2", "2027-05-08", "2027-05-08").map((s) => s.id)).toEqual([
      "Z",
    ]);
  });
  it("un seul jour : le jour de départ ou d'arrivée ne recouvre pas, un jour au milieu si", () => {
    expect(sejoursEnConflit(SEJOURS, "b1", "2027-05-06", "2027-05-06")).toEqual([]);
    expect(sejoursEnConflit(SEJOURS, "b1", "2027-05-07", "2027-05-07")).toEqual([]);
    expect(sejoursEnConflit(SEJOURS, "b1", "2027-05-04", "2027-05-04")).toHaveLength(1);
  });
  it("signale en avertissement le jour de départ et le jour d'arrivée", () => {
    const l = sejoursEnLimite(SEJOURS, "b1", "2027-05-06", "2027-05-07");
    expect(l.map((x) => [x.sejour.id, x.cote])).toEqual([
      ["A", "depart"],
      ["B", "arrivee"],
    ]);
    expect(sejoursEnLimite(SEJOURS, "b1", "2027-05-20", "2027-05-21")).toEqual([]);
  });
  it("dates invalides ou inversées : aucun conflit calculé", () => {
    expect(sejoursEnConflit(SEJOURS, "b1", "2027-05-07", "2027-05-06")).toEqual([]);
    expect(sejoursEnConflit(SEJOURS, "b1", "n'importe quoi", "2027-05-06")).toEqual([]);
  });
});

describe("« Entre les deux réservations »", () => {
  it("prend du départ du séjour précédent à l'arrivée du suivant", () => {
    const f = fenetreEntreReservations(SEJOURS, "b1", "2027-05-06", "2027-05-06");
    expect(f).toMatchObject({ debut: "2027-05-06", fin: "2027-05-07" });
    expect(f?.precedent?.id).toBe("A");
    expect(f?.suivant?.id).toBe("B");
  });
  it("élargit une sélection posée au milieu d'un grand vide", () => {
    const f = fenetreEntreReservations(SEJOURS, "b1", "2027-05-20", "2027-05-21");
    expect(f).toMatchObject({ debut: "2027-05-10", fin: "2027-05-21" });
    expect(f?.suivant).toBeNull();
  });
  it("plafonne à 31 jours à partir de la sélection quand le vide est immense", () => {
    const f = fenetreEntreReservations(SEJOURS, "b1", "2027-08-01", "2027-08-02");
    expect(f).toMatchObject({ debut: "2027-08-01", fin: "2027-08-02" });
    const g = fenetreEntreReservations(SEJOURS, "b1", "2027-05-10", "2027-05-10");
    expect(g?.debut).toBe("2027-05-10");
    expect(nbJoursPeriode(g!.debut, g!.fin)).toBeLessThanOrEqual(31);
  });
  it("renvoie null quand la sélection recouvre déjà un séjour", () => {
    expect(fenetreEntreReservations(SEJOURS, "b1", "2027-05-03", "2027-05-04")).toBeNull();
  });
});

describe("validation par étape", () => {
  it("étape 1 : logement connu et longueurs", () => {
    expect(erreurEtape(1, base, CTX)).toBeNull();
    expect(erreurEtape(1, { ...base, bienId: "zzz" }, CTX)).toMatch(/logement/i);
    expect(erreurEtape(1, { ...base, description: "x".repeat(201) }, CTX)).toMatch(/description/i);
  });
  it("étape 2 : dates, heures, 31 jours, chevauchement", () => {
    expect(erreurEtape(2, base, CTX)).toBeNull();
    expect(erreurEtape(2, { ...base, fin: "2027-05-05" }, CTX)).toMatch(/finir après/);
    expect(erreurEtape(2, { ...base, heureFin: "09:00" }, CTX)).toMatch(/heure de fin/);
    expect(erreurEtape(2, { ...base, debut: "2027-06-01", fin: "2027-07-05" }, CTX)).toMatch(
      /31 jours/,
    );
    expect(erreurEtape(2, { ...base, debut: "2027-05-04", fin: "2027-05-05" }, CTX)).toMatch(
      /recouvre le séjour de Voyageur A/,
    );
  });
  it("étape 3 : tarif positif, résident seulement avec une réservation", () => {
    expect(erreurEtape(3, { ...base, tarif: "80,5" }, CTX)).toBeNull();
    expect(erreurEtape(3, { ...base, tarif: "-3" }, CTX)).toMatch(/tarif/i);
    expect(erreurEtape(3, { ...base, tarif: "abc" }, CTX)).toMatch(/tarif/i);
    expect(erreurEtape(3, { ...base, attribution: "locataire" }, CTX)).toMatch(/réservation/);
    expect(
      erreurEtape(3, { ...base, attribution: "locataire", reservationId: "A" }, CTX),
    ).toBeNull();
  });
  it("garde finale : première étape en erreur", () => {
    expect(premiereErreur(base, CTX)).toBeNull();
    expect(premiereErreur({ ...base, tarif: "x", bienId: "zzz" }, CTX)?.etape).toBe(1);
    expect(premiereErreur({ ...base, tarif: "x" }, CTX)?.etape).toBe(3);
  });
  it("tarif : vide = aucun tarif imposé", () => {
    expect(tarifSaisi("")).toBeNull();
    expect(tarifSaisi(" 80 ")).toBe(80);
    expect(tarifSaisi("12,345")).toBe(12.35);
    expect(tarifSaisi("1e9")).toBe("invalide");
  });
});

describe("construction des missions", () => {
  it("une mission par jour, sous-type en type libre, méta d'intervention", () => {
    const ms = construireMissions({ ...base, consignes: "clé chez la gardienne" }, "ms-1", CTX);
    expect(ms.map((m) => [m.id, m.date])).toEqual([
      ["ms-1", "2027-05-06"],
      ["ms-1-1", "2027-05-07"],
    ]);
    const m = ms[0]!;
    expect(m).toMatchObject({
      bienId: "b1",
      type: "Maintenance",
      titre: "Plomberie",
      statut: "a_faire",
      assigne: "Non assigné",
      heure: "10:00–14:00",
    });
    expect(m.description.startsWith("fuite sous l'évier\n\nclé chez la gardienne")).toBe(true);
    expect(lireMetaPrestation(m.description)).toEqual({
      plageDebut: "10:00",
      plageFin: "14:00",
      typeLibre: "Plomberie",
      porteur: "prestataire",
    });
  });
  it("tarif et paiement facultatifs, propriétaire non facturé", () => {
    const m = construireMissions(
      { ...base, tarif: "80", attribution: "proprietaire" },
      "ms-2",
      CTX,
    )[0]!;
    expect(lireMetaPrestation(m.description)).toMatchObject({
      tarif: 80,
      attribution: "proprietaire",
    });
    const moi = construireMissions(
      { ...base, assigne: "proprio", attribution: "mandataire" },
      "ms-3",
      CTX,
    )[0]!;
    const meta = lireMetaPrestation(moi.description);
    expect(meta.porteur).toBe("proprietaire");
    expect(meta.attribution).toBeUndefined();
    expect(moi.assigne).toBe("Propriétaire");
  });
  it("« Proposer sur le marketplace » : méta marketplace, personne d'assigné", () => {
    const m = construireMissions(
      { ...base, marketplace: true, assigne: "presta:Dupont" },
      "ms-4",
      CTX,
    )[0]!;
    expect(lireMetaPrestation(m.description).marketplace).toBe(true);
    expect(m.assigne).toBe("Non assigné");
  });
  it("sans sous-type ni description : titre du type, texte par défaut", () => {
    const m = construireMissions({ ...base, sousType: "", description: "" }, "ms-5", CTX)[0]!;
    expect(m.titre).toBe("Maintenance");
    expect(m.description.startsWith("Maintenance planifié.")).toBe(true);
    expect(lireMetaPrestation(m.description).typeLibre).toBeUndefined();
  });
  it("le sous-type ne s'applique qu'à une maintenance", () => {
    const m = construireMissions(
      { ...base, type: "Menage", sousType: "Plomberie" },
      "ms-6",
      CTX,
    )[0]!;
    expect(m.titre).toBe("Ménage");
    expect(m.type).toBe("Menage");
    expect(lireMetaPrestation(m.description).typeLibre).toBeUndefined();
  });
  it("refuse une saisie invalide", () => {
    expect(() =>
      construireMissions({ ...base, debut: "2027-05-04", fin: "2027-05-05" }, "x", CTX),
    ).toThrow(/recouvre/);
  });
  it("libellés", () => {
    expect(titreAssistant("Maintenance", "Plomberie")).toBe("Configurer la mission · Plomberie");
    expect(titreAssistant("Maintenance", "")).toBe("Configurer la mission · Maintenance");
    expect(titreAssistant("Menage", "Plomberie")).toBe("Configurer la mission · Ménage");
    expect(SOUS_TYPES_MAINTENANCE).toContain("Plomberie");
    expect(resumePeriode(base)).toBe("Période de 2 jours : du 6 mai à 10:00 au 7 mai à 14:00.");
    expect(resumePeriode({ ...base, fin: base.debut })).toBe(
      "Le 6 mai de 10:00 à 14:00. Pour une période sur plusieurs jours, changez la date de fin.",
    );
    expect(sejoursLiables(SEJOURS, "b1", "2027-05-06", "2027-05-07").map((s) => s.id)).toEqual([
      "A",
      "B",
    ]);
  });
});

describe("assistant Ménage (maquette, 6 étapes)", () => {
  it("6 étapes pour le Ménage, 4 pour les autres", () => {
    expect(nombreEtapes("Menage")).toBe(6);
    expect(Object.values(titresEtapes("Menage"))).toEqual([
      "Logement",
      "Période d'intervention",
      "Literie",
      "Linge et consommables",
      "Prestataire et paiement",
      "Consignes pour le prestataire",
    ]);
    expect(nombreEtapes("Maintenance")).toBe(4);
    expect(etapeMetier("Maintenance", 3)).toBe(5);
    expect(etapeMetier("Maintenance", 4)).toBe(6);
    expect(etapeMetier("Menage", 3)).toBe(3);
  });

  it("créneau par défaut 11:00–15:00", () => {
    expect([HEURE_DEBUT_DEFAUT, HEURE_FIN_DEFAUT]).toEqual(["11:00", "15:00"]);
    const s = saisieVierge({
      bienId: "b1",
      type: "Menage",
      debut: "2026-12-01",
      fin: "2026-12-01",
    });
    expect([s.heureDebut, s.heureFin]).toEqual(["11:00", "15:00"]);
    expect(s.finRecurrence).toBe("2027-03-01");
    expect(s.attribution).toBe("proprietaire");
  });

  it("« Entre les deux réservations » cale le créneau entre départ et arrivée suivante", () => {
    const c = creneauEntreReservations(
      [
        sejour("A", "2027-05-02", "2027-05-06", { heureDepart: "10:00" }),
        sejour("B", "2027-05-08", "2027-05-10", { heureArrivee: "17:00" }),
      ],
      "b1",
      "2027-05-06",
    )!;
    expect(c).toMatchObject({
      debut: "2027-05-06",
      heureDebut: "10:00",
      fin: "2027-05-08",
      heureFin: "16:30",
    });
    const memeJour = creneauEntreReservations(
      [sejour("A", "2027-05-02", "2027-05-06"), sejour("B", "2027-05-06", "2027-05-09")],
      "b1",
      "2027-05-06",
    )!;
    expect(memeJour).toMatchObject({
      debut: "2027-05-06",
      fin: "2027-05-06",
      heureDebut: "11:00",
      heureFin: "15:30",
    });
    // Date en plein séjour : on se cale après son départ.
    const pendant = creneauEntreReservations(
      [sejour("A", "2027-05-02", "2027-05-06"), sejour("B", "2027-05-08", "2027-05-10")],
      "b1",
      "2027-05-09",
    )!;
    expect(pendant).toMatchObject({ debut: "2027-05-10", fin: "2027-05-10", heureFin: "18:00" });
    expect(creneauEntreReservations([], "b1", "2027-05-06")).toBeNull();
  });

  it("récurrence : dates par fréquence et résumé de la maquette", () => {
    expect(datesRecurrence("2026-12-01", "2027-03-01", "7")).toHaveLength(13);
    expect(datesRecurrence("2026-12-01", "2027-03-01", "14")).toHaveLength(7);
    expect(datesRecurrence("2027-01-31", "2027-04-30", "M")).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
    const s = saisieVierge({
      bienId: "b1",
      type: "Menage",
      debut: "2026-12-01",
      fin: "2026-12-01",
      recurrente: true,
    });
    expect(resumeRecurrence(s)).toMatch(
      /^13 passages : chaque mardi, de 11:00 à 15:00, du 1 déc\.? au 1 mars/,
    );
  });

  it("une mission récurrente = une série, une mission par passage (pas une par jour)", () => {
    const s = saisieVierge({
      bienId: "b1",
      type: "Menage",
      debut: "2027-06-01",
      fin: "2027-06-02",
      recurrente: true,
      finRecurrence: "2027-06-29",
    });
    const ms = construireMissions(s, "ms-x", CTX);
    expect(ms.map((m) => m.date)).toEqual([
      "2027-06-01",
      "2027-06-08",
      "2027-06-15",
      "2027-06-22",
      "2027-06-29",
    ]);
    const metas = ms.map(
      (m) => lireMetaPrestation(m.description) as { serie?: string; menage?: boolean },
    );
    expect(new Set(metas.map((m) => m.serie))).toEqual(new Set(["serie-ms-x"]));
    expect(metas[0]?.menage).toBe(true);
  });

  it("« Pas de tarif proposé » ignore le tarif saisi", () => {
    const s = saisieVierge({
      bienId: "b1",
      type: "Menage",
      debut: "2027-06-01",
      fin: "2027-06-01",
      tarif: "abc",
      pasDeTarif: true,
    });
    const [m] = construireMissions(s, "ms-y", CTX);
    expect(lireMetaPrestation(m!.description).tarif).toBeUndefined();
    const avec = construireMissions({ ...s, pasDeTarif: false, tarif: "65" }, "ms-z", CTX);
    expect(lireMetaPrestation(avec[0]!.description).tarif).toBe(65);
  });
});

describe("série", () => {
  it("« Supprimer la série » ne retire que les passages à venir non terminés", () => {
    const s = saisieVierge({
      bienId: "b1",
      type: "Menage",
      debut: "2027-06-01",
      fin: "2027-06-01",
      recurrente: true,
      finRecurrence: "2027-06-22",
    });
    const ms = construireMissions(s, "ms-s", CTX).map((m, i) => ({
      ...m,
      statut: i === 2 ? ("terminee" as const) : m.statut,
    }));
    const serie = serieDe(ms[0]!.description);
    expect(serie).toBe("serie-ms-s");
    expect(passagesAVenir(ms, serie, "2027-06-08").map((m) => m.date)).toEqual([
      "2027-06-08",
      "2027-06-22",
    ]);
    expect(passagesAVenir(ms, "", "2027-06-01")).toEqual([]);
  });
});

describe("récurrence générique", () => {
  it("les raccourcis de la maquette donnent la même chose que la règle générique", () => {
    for (const f of ["7", "14", "M"] as const) {
      expect(datesRecurrence("2027-01-05", "2027-04-30", f)).toEqual(
        datesSelonRegle("2027-01-05", "2027-04-30", regleDepuisFrequence(f)),
      );
    }
  });

  it("n'importe quel intervalle et n'importe quels jours de la semaine", () => {
    // Mardi 5 janvier 2027 ; lundi et jeudi, une semaine sur trois.
    expect(
      datesSelonRegle("2027-01-05", "2027-02-15", {
        unite: "semaine",
        intervalle: 3,
        joursSemaine: [1, 4],
      }),
    ).toEqual(["2027-01-07", "2027-01-25", "2027-01-28", "2027-02-15"]);
    expect(datesSelonRegle("2027-03-01", "2027-03-10", { unite: "jour", intervalle: 3 })).toEqual([
      "2027-03-01",
      "2027-03-04",
      "2027-03-07",
      "2027-03-10",
    ]);
    // Tous les 2 mois, le 31 : borné au dernier jour du mois.
    expect(
      datesSelonRegle("2027-01-31", "2027-06-30", { unite: "mois", intervalle: 2, jourDuMois: 31 }),
    ).toEqual(["2027-01-31", "2027-03-31", "2027-05-31"]);
  });
});

describe("récurrence personnalisée de l'assistant", () => {
  const perso = (partiel: Partial<SaisieAssistantMission>) =>
    saisieVierge({
      bienId: "b1",
      type: "Menage",
      debut: "2027-01-05",
      fin: "2027-01-05",
      recurrente: true,
      frequence: "P",
      finRecurrence: "2027-02-15",
      ...partiel,
    });

  it("toutes les 3 semaines, lundi et jeudi : une mission par passage", () => {
    const s = perso({ intervalle: 3, unite: "semaine", joursSemaine: [1, 4] });
    expect(regleDeSaisie(s)).toEqual({ unite: "semaine", intervalle: 3, joursSemaine: [1, 4] });
    const ms = construireMissions(s, "ms-p", CTX);
    expect(ms.map((m) => m.date)).toEqual(["2027-01-07", "2027-01-25", "2027-01-28", "2027-02-15"]);
    expect(resumeRecurrence(s)).toContain("4 passages : toutes les 3 semaines, le lundi, jeudi");
  });

  it("refuse un intervalle invalide", () => {
    const e = erreurEtape(5, perso({ intervalle: 0 }), { sejours: [], logementsValides: ["b1"] });
    expect(e).toContain("intervalle");
  });

  it("les raccourcis de la maquette ignorent la règle personnalisée", () => {
    const s = perso({ frequence: "14", intervalle: 5, unite: "jour" });
    expect(regleDeSaisie(s)).toEqual({ unite: "semaine", intervalle: 2 });
  });
});

describe("récurrence mensuelle : le N du mois ou le Ne jour de semaine", () => {
  it("le 2e mardi de chaque mois, quel que soit le jour de début", () => {
    // Début un vendredi : la règle explicite l'emporte sur le jour de début.
    expect(
      datesSelonRegle("2027-01-01", "2027-04-30", {
        unite: "mois",
        intervalle: 1,
        modeMois: "rang",
        rang: 2,
        jourSemaine: 2,
      }),
    ).toEqual(["2027-01-12", "2027-02-09", "2027-03-09", "2027-04-13"]);
  });

  it("le dernier vendredi, tous les 2 mois", () => {
    expect(
      datesSelonRegle("2027-01-01", "2027-07-31", {
        unite: "mois",
        intervalle: 2,
        modeMois: "rang",
        rang: -1,
        jourSemaine: 5,
      }),
    ).toEqual(["2027-01-29", "2027-03-26", "2027-05-28", "2027-07-30"]);
  });

  it("5e mardi : dernier mardi par défaut, ou mois sauté", () => {
    const regle = {
      unite: "mois",
      intervalle: 1,
      modeMois: "rang",
      rang: 5,
      jourSemaine: 2,
    } as const;
    // Mars 2027 a 5 mardis (le 30) ; avril et mai n'en ont que 4 ; juin en a 5 (le 29).
    expect(datesSelonRegle("2027-03-01", "2027-06-30", regle)).toEqual([
      "2027-03-30",
      "2027-04-27",
      "2027-05-25",
      "2027-06-29",
    ]);
    expect(
      datesSelonRegle("2027-03-01", "2027-06-30", { ...regle, siJourAbsent: "sauter" }),
    ).toEqual(["2027-03-30", "2027-06-29"]);
  });

  it("le 31 : dernier jour du mois par défaut, ou mois sauté", () => {
    const regle = { unite: "mois", intervalle: 1, jourDuMois: 31 } as const;
    expect(datesSelonRegle("2027-01-01", "2027-05-31", regle)).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
      "2027-05-31",
    ]);
    expect(
      datesSelonRegle("2027-01-01", "2027-05-31", { ...regle, siJourAbsent: "sauter" }),
    ).toEqual(["2027-01-31", "2027-03-31", "2027-05-31"]);
    // Le 29 février n'existe qu'une année bissextile.
    expect(
      datesSelonRegle("2028-01-29", "2028-03-01", { unite: "mois", intervalle: 1, jourDuMois: 29 }),
    ).toEqual(["2028-01-29", "2028-02-29"]);
  });

  it("aucun passage avant le début, même si le jour du mois est déjà passé", () => {
    expect(
      datesSelonRegle("2027-01-20", "2027-03-31", {
        unite: "mois",
        intervalle: 1,
        modeMois: "rang",
        rang: 1,
        jourSemaine: 1,
      }),
    ).toEqual(["2027-02-01", "2027-03-01"]);
  });

  it("rang et dernier : outils de calcul", () => {
    expect(rangDuJour("2027-01-12")).toBe(2);
    expect(rangDuJour("2027-03-30")).toBe(5);
    expect(estDernierDuMois("2027-01-29")).toBe(true);
    expect(estDernierDuMois("2027-01-22")).toBe(false);
    expect(
      dateDuMois(
        2027,
        3,
        { modeMois: "rang", rang: 5, jourSemaine: 2, siJourAbsent: "sauter" },
        "2027-01-01",
      ),
    ).toBeNull();
  });

  const mensuel = (partiel: Partial<SaisieAssistantMission>) =>
    saisieVierge({
      bienId: "b1",
      type: "Menage",
      debut: "2027-01-12",
      fin: "2027-01-12",
      recurrente: true,
      frequence: "P",
      unite: "mois",
      finRecurrence: "2027-06-30",
      ...partiel,
    });

  it("saisie de l'assistant : règle, résumé et missions", () => {
    const s = mensuel({ modeMois: "rang", rangDansMois: -1, jourSemaineMois: 5 });
    expect(regleDeSaisie(s)).toEqual({
      unite: "mois",
      intervalle: 1,
      modeMois: "rang",
      rang: -1,
      jourSemaine: 5,
      siJourAbsent: "dernier",
    });
    expect(resumeRecurrence(s)).toContain("6 passages : le dernier vendredi de chaque mois");
    expect(construireMissions(s, "ms-m", CTX).map((m) => m.date)).toEqual([
      "2027-01-29",
      "2027-02-26",
      "2027-03-26",
      "2027-04-30",
      "2027-05-28",
      "2027-06-25",
    ]);
  });

  it("rang et jour par défaut : ceux de la date de début", () => {
    // Mardi 12 janvier 2027 = 2e mardi.
    const s = mensuel({ modeMois: "rang" });
    expect(libelleJourDuMois(s)).toBe("le 2e mardi");
    expect(datesSelonRegle(s.debut, s.finRecurrence, regleDeSaisie(s))[1]).toBe("2027-02-09");
  });

  it("le résumé dit ce qui se passe les mois sans ce jour", () => {
    const s = mensuel({ jourDuMois: 31 });
    expect(jourParfoisAbsent(s)).toBe(true);
    expect(resumeRecurrence(s)).toContain(
      "le 31 de chaque mois (à défaut, le dernier jour du mois)",
    );
    expect(resumeRecurrence({ ...s, siJourAbsent: "sauter" })).toContain(
      "pas de passage les mois où ce jour n'existe pas",
    );
    expect(jourParfoisAbsent(mensuel({ jourDuMois: 28 }))).toBe(false);
    expect(jourParfoisAbsent(mensuel({ modeMois: "rang", rangDansMois: 5 }))).toBe(true);
    expect(jourParfoisAbsent(mensuel({ modeMois: "rang", rangDansMois: -1 }))).toBe(false);
  });

  it("refuse un jour du mois hors de 1 à 31", () => {
    const e = erreurEtape(5, mensuel({ jourDuMois: 32 }), {
      sejours: [],
      logementsValides: ["b1"],
    });
    expect(e).toContain("jour du mois");
  });
});
