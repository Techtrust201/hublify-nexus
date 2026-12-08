import { describe, expect, it } from "vitest";
import {
  SOUS_TYPES_MAINTENANCE,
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
    expect(resumePeriode(base)).toBe(
      "Période de 2 jours : du 6 mai au 7 mai, de 10:00 à 14:00 chaque jour.",
    );
    expect(resumePeriode({ ...base, fin: base.debut })).toBe(
      "Période de 1 jour : le 6 mai, de 10:00 à 14:00.",
    );
    expect(sejoursLiables(SEJOURS, "b1", "2027-05-06", "2027-05-07").map((s) => s.id)).toEqual([
      "A",
      "B",
    ]);
  });
});
