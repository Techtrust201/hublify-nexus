import { describe, expect, it } from "vitest";
import {
  comptesReservations,
  filtrerReservations,
  paginerReservations,
  sejourAvecCle,
  trierReservations,
  vuesTableau,
  type ReservationTableau,
} from "./tableau-vue";

const AUJ = "2026-03-06";

function resa(
  partiel: Partial<ReservationTableau> & Pick<ReservationTableau, "id">,
): ReservationTableau {
  return {
    bienId: "b1",
    occupant: "Sophie Martin",
    arrivee: "2026-03-03",
    depart: "2026-03-08",
    heureArrivee: "16:00",
    statut: "Confirmé",
    plateforme: "Airbnb",
    voyageurs: 2,
    montant: 400,
    paye: 400,
    ...partiel,
  };
}

const LISTE: ReservationTableau[] = [
  resa({ id: "a", occupant: "Sophie Martin", bienId: "suzette", arrivee: "2026-03-03" }),
  resa({
    id: "b",
    occupant: "Jean Dupont",
    bienId: "villa",
    arrivee: "2026-04-04",
    depart: "2026-04-09",
    plateforme: "Booking.com",
    paye: 100,
    montant: 340,
  }),
  resa({
    id: "c",
    occupant: "Anna Schmidt",
    bienId: "colette",
    statut: "En attente",
    arrivee: "2026-03-06",
    depart: "2026-03-06",
    paye: 0,
    type: "Bail meublé",
  }),
  resa({
    id: "d",
    occupant: "Paul Annule",
    bienId: "suzette",
    statut: "Annulé",
    arrivee: "2026-02-01",
    depart: "2026-02-04",
  }),
];

const NOMS: Record<string, string> = {
  suzette: "Suzette",
  villa: "Villa Lavandrix",
  colette: "Appartement Colette",
  b1: "Bien",
};

const nomBien = (id: string) => NOMS[id] ?? id;

describe("vue tableau des réservations", () => {
  it("affiche les colonnes utiles : statut, propriété, occupant, dates, montant", () => {
    const actifs = filtrerReservations(LISTE, {
      recherche: "",
      statut: "tout",
      periode: "tous",
      mois: "tous",
      aujourdHui: AUJ,
      nomBien,
    });
    expect(actifs.map((r) => r.statut)).toEqual(["Confirmé", "Confirmé", "En attente"]);
    expect(actifs.map((r) => nomBien(r.bienId))).toEqual([
      "Suzette",
      "Villa Lavandrix",
      "Appartement Colette",
    ]);
    expect(actifs.map((r) => r.occupant)).toContain("Sophie Martin");
    expect(actifs.every((r) => r.arrivee && r.depart && r.montant >= 0)).toBe(true);
  });

  it("filtre par occupant, logement, statut, période et mois", () => {
    const base = {
      recherche: "",
      statut: "tout" as const,
      periode: "tous" as const,
      mois: "tous",
      aujourdHui: AUJ,
      nomBien,
    };
    expect(
      filtrerReservations(LISTE, { ...base, recherche: "lavandrix" }).map((r) => r.id),
    ).toEqual(["b"]);
    expect(filtrerReservations(LISTE, { ...base, recherche: "anna" }).map((r) => r.id)).toEqual([
      "c",
    ]);
    expect(filtrerReservations(LISTE, { ...base, statut: "En attente" }).map((r) => r.id)).toEqual([
      "c",
    ]);
    expect(filtrerReservations(LISTE, { ...base, statut: "Annulé" }).map((r) => r.id)).toEqual([
      "d",
    ]);
    expect(filtrerReservations(LISTE, { ...base, periode: "a_venir" }).map((r) => r.id)).toEqual([
      "b",
    ]);
    expect(filtrerReservations(LISTE, { ...base, periode: "en_cours" }).map((r) => r.id)).toEqual([
      "a",
    ]);
    expect(filtrerReservations(LISTE, { ...base, periode: "departs" }).map((r) => r.id)).toEqual([
      "c",
    ]);
    expect(filtrerReservations(LISTE, { ...base, mois: "2026-04" }).map((r) => r.id)).toEqual([
      "b",
    ]);
    expect(
      filtrerReservations(LISTE, { ...base, annee: "2026" })
        .map((r) => r.id)
        .sort(),
    ).toEqual(["a", "b", "c"]);
    expect(
      filtrerReservations(LISTE, { ...base, statuts: ["Annulé", "En attente"] }).map((r) => r.id),
    ).toEqual(["c", "d"]);
    expect(comptesReservations(LISTE, AUJ)).toMatchObject({
      en_cours: 1,
      a_venir: 1,
      departs: 1,
      annule: 1,
      confirme: 2,
      attente: 1,
    });
  });

  it("les compteurs suivent la période et la recherche, pas les puces de statut", () => {
    const base = {
      recherche: "",
      statut: "tout" as const,
      statuts: ["Confirmé", "En attente", "Annulé"] as const,
      periode: "tous" as const,
      mois: "2026-12",
      aujourdHui: AUJ,
      nomBien,
    };
    const decembre = filtrerReservations(LISTE, base);
    expect(decembre).toEqual([]);
    expect(comptesReservations(decembre, AUJ)).toMatchObject({
      en_cours: 0,
      a_venir: 0,
      departs: 0,
      passes: 0,
      confirme: 0,
      attente: 0,
      annule: 0,
    });

    const horsMois = resa({
      id: "e",
      occupant: "Voyageur Parcours",
      arrivee: "2028-06-01",
      depart: "2028-06-05",
    });
    expect(
      filtrerReservations([...LISTE, horsMois], {
        ...base,
        recherche: "parcours",
        calendrier: false,
      }).map((r) => r.id),
    ).toEqual(["e"]);

    const enMars = filtrerReservations(LISTE, {
      ...base,
      mois: "2026-03",
      recherche: "sophie",
    });
    expect(enMars.map((r) => r.id)).toEqual(["a"]);
    expect(comptesReservations(enMars, AUJ)).toMatchObject({
      en_cours: 1,
      a_venir: 0,
      departs: 0,
      passes: 0,
      confirme: 1,
      attente: 0,
      annule: 0,
    });

    const annee2026 = filtrerReservations(LISTE, { ...base, mois: "tous", annee: "2026" });
    expect(annee2026.map((r) => r.id).sort()).toEqual(["a", "b", "c", "d"]);
    expect(comptesReservations(annee2026, AUJ).annule).toBe(1);

    const marsTousStatuts = filtrerReservations(LISTE, { ...base, mois: "2026-03" });
    const marsPuceConfirme = filtrerReservations(LISTE, {
      ...base,
      mois: "2026-03",
      statuts: ["Confirmé"],
    });
    expect(marsPuceConfirme.map((r) => r.id)).toEqual(["a"]);
    expect(comptesReservations(marsTousStatuts, AUJ)).toMatchObject({
      confirme: 1,
      attente: 1,
      annule: 0,
    });
  });

  it("Toutes égale le nombre de lignes, avec et sans recherche", () => {
    const horsAnnee = resa({
      id: "f",
      occupant: "Hors année",
      bienId: "colette",
      arrivee: "2025-11-01",
      depart: "2025-11-05",
    });
    const liste = [...LISTE, horsAnnee];
    const statuts = ["Confirmé", "En attente", "Annulé"] as const;
    const commun = {
      statut: "tout" as const,
      statuts,
      periode: "tous" as const,
      mois: "tous",
      annee: "2026",
      aujourdHui: AUJ,
      nomBien,
    };

    const sansRecherche = vuesTableau(liste, { ...commun, recherche: "" });
    expect(sansRecherche.pourCompteurs.map((r) => r.id).sort()).toEqual(["a", "b", "c", "d"]);
    expect(sansRecherche.pourCompteurs.length).toBe(sansRecherche.lignes.length);

    const avecRecherche = vuesTableau(liste, { ...commun, recherche: "Colette" });
    expect(avecRecherche.lignes.map((r) => r.id).sort()).toEqual(["c", "f"]);
    expect(avecRecherche.pourCompteurs.length).toBe(avecRecherche.lignes.length);

    const moisEtRecherche = vuesTableau(liste, {
      ...commun,
      mois: "2026-03",
      recherche: "Colette",
    });
    expect(moisEtRecherche.lignes.map((r) => r.id).sort()).toEqual(["c", "f"]);
    expect(moisEtRecherche.pourCompteurs.length).toBe(moisEtRecherche.lignes.length);

    const comptes = comptesReservations(avecRecherche.pourCompteurs, AUJ);
    expect(comptes.confirme + comptes.attente + comptes.annule).toBe(
      avecRecherche.pourCompteurs.length,
    );
  });

  it("trie par date d'arrivée et pagine par 8", () => {
    const tries = trierReservations(LISTE, { colonne: "arrivee", sens: "asc" }, nomBien);
    expect(tries.map((r) => r.id)).toEqual(["d", "a", "c", "b"]);
    const page = paginerReservations(
      Array.from({ length: 14 }, (_, i) => i),
      2,
    );
    expect(page.pages).toBe(2);
    expect(page.visibles).toEqual([8, 9, 10, 11, 12, 13]);
    expect(sejourAvecCle("Bail meublé")).toBe(false);
    expect(sejourAvecCle("Location saisonnière")).toBe(true);
  });
});
