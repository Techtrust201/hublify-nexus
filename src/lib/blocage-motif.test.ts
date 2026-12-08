import { describe, expect, it } from "vitest";
import {
  MOTIFS_BLOCAGE,
  MOTIF_BLOCAGE_MAX,
  NOTE_BLOCAGE_MAX,
  NUITS_BLOCAGE_MAX,
  blocageChevaucheReservation,
  estJourIso,
  estMotifBlocage,
  messageChevauchementBlocage,
  nombreDeNuits,
  nuitsBloquees,
  validerBlocage,
} from "./blocage-motif";

const BASE = {
  bienId: "bien-1",
  debut: "2027-05-10",
  fin: "2027-05-12",
  motif: "Travaux",
};

function erreur(saisie: Parameters<typeof validerBlocage>[0], options = {}) {
  const r = validerBlocage(saisie, options);
  expect(r.ok).toBe(false);
  return r.ok ? "" : r.message;
}

describe("validerBlocage — saisie valide", () => {
  it("accepte une saisie complète et nettoie les espaces", () => {
    const r = validerBlocage({
      bienId: " bien-1 ",
      debut: " 2027-05-10 ",
      fin: "2027-05-12",
      motif: "Travaux",
      note: "  Peinture du salon  ",
    });
    expect(r).toEqual({
      ok: true,
      valeur: {
        bienId: "bien-1",
        debut: "2027-05-10",
        fin: "2027-05-12",
        motif: "Travaux",
        note: "Peinture du salon",
        precedent: null,
      },
    });
  });

  it("accepte les quatre motifs de la maquette", () => {
    expect(MOTIFS_BLOCAGE).toEqual([
      "Usage du propriétaire",
      "Travaux",
      "Fermeture temporaire",
      "Logement indisponible",
    ]);
    for (const motif of MOTIFS_BLOCAGE) {
      expect(validerBlocage({ ...BASE, motif }).ok).toBe(true);
    }
  });

  it("accepte un blocage d'une seule nuit (début = fin)", () => {
    const r = validerBlocage({ ...BASE, fin: BASE.debut });
    expect(r.ok).toBe(true);
    if (r.ok) expect(nombreDeNuits(r.valeur.debut, r.valeur.fin)).toBe(1);
  });

  it("distingue note non transmise, note effacée et note vide", () => {
    const nonTransmise = validerBlocage({ ...BASE });
    const effacee = validerBlocage({ ...BASE, note: null });
    const vide = validerBlocage({ ...BASE, note: "   " });
    expect(nonTransmise.ok && nonTransmise.valeur.note).toBeUndefined();
    expect(effacee.ok && effacee.valeur.note).toBeNull();
    expect(vide.ok && vide.valeur.note).toBeNull();
  });
});

describe("validerBlocage — motif", () => {
  it("accepte un motif libre, comme « peinture » dans la maquette", () => {
    for (const motif of ["peinture", "Bloqué", "Maintenance", "travaux"]) {
      const r = validerBlocage({ ...BASE, motif });
      expect(r.ok && r.valeur.motif).toBe(motif);
    }
  });

  it("nettoie les espaces autour du motif", () => {
    const r = validerBlocage({ ...BASE, motif: "  peinture  " });
    expect(r.ok && r.valeur.motif).toBe("peinture");
  });

  it("accepte 60 caractères et refuse 61", () => {
    expect(validerBlocage({ ...BASE, motif: "a".repeat(MOTIF_BLOCAGE_MAX) }).ok).toBe(true);
    expect(erreur({ ...BASE, motif: "a".repeat(MOTIF_BLOCAGE_MAX + 1) })).toBe(
      `Le motif ne peut pas dépasser ${MOTIF_BLOCAGE_MAX} caractères.`,
    );
  });

  it("refuse un motif vide", () => {
    expect(erreur({ ...BASE, motif: "" })).toBe("Indiquez un motif.");
    expect(erreur({ ...BASE, motif: "   " })).toBe("Indiquez un motif.");
  });

  it("refuse les motifs réservés aux périodes de bail, quelle que soit la casse", () => {
    for (const motif of [
      "Ouverture",
      "ouverture",
      " OUVERTURE ",
      "Ouverture BAIL",
      "ouverture  bail",
      "Ouverture SAISON",
      "ouverture saison",
    ]) {
      expect(erreur({ ...BASE, motif })).toMatch(/réservé aux périodes de bail et saisonnières/);
    }
  });

  it("refuse « Préparation », réservé à l'assistant de période", () => {
    for (const motif of ["Préparation", "preparation", " PRÉPARATION "]) {
      expect(erreur({ ...BASE, motif })).toMatch(/réservé au temps de préparation/);
    }
  });

  it("refuse un motif absent ou non textuel", () => {
    expect(validerBlocage({ ...BASE, motif: undefined }).ok).toBe(false);
    expect(validerBlocage({ ...BASE, motif: 3 }).ok).toBe(false);
    expect(estMotifBlocage(null)).toBe(false);
  });
});

describe("validerBlocage — dates", () => {
  it("refuse une fin avant le début", () => {
    expect(erreur({ ...BASE, debut: "2027-05-12", fin: "2027-05-10" })).toBe(
      "La dernière nuit bloquée doit être égale ou postérieure à la première nuit bloquée.",
    );
  });

  it("refuse une date invalide (jour inexistant, mauvais format, type)", () => {
    expect(erreur({ ...BASE, debut: "2027-02-30" })).toBe("La date de début n'est pas valide.");
    expect(erreur({ ...BASE, fin: "2027-13-01" })).toBe("La date de fin n'est pas valide.");
    expect(erreur({ ...BASE, debut: "10/05/2027" })).toBe("La date de début n'est pas valide.");
    expect(erreur({ ...BASE, fin: "2027-5-12" })).toBe("La date de fin n'est pas valide.");
    expect(erreur({ ...BASE, debut: 20270510 })).toBe("La date de début n'est pas valide.");
    expect(erreur({ ...BASE, fin: "" })).toBe("La date de fin n'est pas valide.");
  });

  it("reconnaît les dates réelles et refuse les autres", () => {
    expect(estJourIso("2028-02-29")).toBe(true);
    expect(estJourIso("2027-02-29")).toBe(false);
    expect(estJourIso("2027-04-31")).toBe(false);
  });

  it("refuse un logement manquant", () => {
    expect(erreur({ ...BASE, bienId: "  " })).toBe("Choisissez un logement.");
  });

  it(`refuse une plage de plus de ${NUITS_BLOCAGE_MAX} nuits`, () => {
    expect(validerBlocage({ ...BASE, debut: "2027-01-01", fin: "2028-02-04" }).ok).toBe(true);
    expect(nombreDeNuits("2027-01-01", "2028-02-04")).toBe(NUITS_BLOCAGE_MAX);
    expect(erreur({ ...BASE, debut: "2027-01-01", fin: "2028-02-05" })).toBe(
      `Un blocage ne peut pas dépasser ${NUITS_BLOCAGE_MAX} nuits.`,
    );
  });
});

describe("validerBlocage — note", () => {
  it(`accepte une note de ${NOTE_BLOCAGE_MAX} caractères`, () => {
    expect(validerBlocage({ ...BASE, note: "a".repeat(NOTE_BLOCAGE_MAX) }).ok).toBe(true);
  });

  it(`refuse une note de plus de ${NOTE_BLOCAGE_MAX} caractères`, () => {
    expect(erreur({ ...BASE, note: "a".repeat(NOTE_BLOCAGE_MAX + 1) })).toBe(
      `La note ne peut pas dépasser ${NOTE_BLOCAGE_MAX} caractères.`,
    );
  });

  it("refuse une note qui n'est pas du texte", () => {
    expect(erreur({ ...BASE, note: 42 })).toBe("La note n'est pas valide.");
  });
});

describe("validerBlocage — modification", () => {
  it("retient la plage précédente en modification", () => {
    const r = validerBlocage(
      { ...BASE, debutPrecedent: "2027-05-09", finPrecedent: "2027-05-11" },
      { modification: true },
    );
    expect(r.ok && r.valeur.precedent).toEqual({ debut: "2027-05-09", fin: "2027-05-11" });
  });

  it("ignore la plage précédente hors modification", () => {
    const r = validerBlocage({ ...BASE, debutPrecedent: "2027-05-09", finPrecedent: "2027-05-11" });
    expect(r.ok && r.valeur.precedent).toBeNull();
  });

  it("refuse une plage précédente invalide en modification", () => {
    expect(
      erreur(
        { ...BASE, debutPrecedent: "2027-05-11", finPrecedent: "2027-05-09" },
        { modification: true },
      ),
    ).toBe("La période actuelle du blocage n'est pas valide.");
  });
});

describe("nuits bloquées", () => {
  it("liste les nuits de la première à la dernière, bornes incluses", () => {
    expect(nuitsBloquees("2027-05-10", "2027-05-12")).toEqual([
      "2027-05-10",
      "2027-05-11",
      "2027-05-12",
    ]);
    expect(nombreDeNuits("2027-05-10", "2027-05-12")).toBe(3);
  });
});

describe("blocageChevaucheReservation — règle des nuits", () => {
  // Blocage : nuits du 10 au 12 mai 2027 incluses.
  const blocage = { debut: "2027-05-10", fin: "2027-05-12" };

  it("détecte une réservation qui recouvre entièrement le blocage", () => {
    expect(
      blocageChevaucheReservation(blocage, { arrivee: "2027-05-08", depart: "2027-05-15" }),
    ).toBe(true);
  });

  it("détecte une réservation qui touche la première nuit bloquée (borne incluse)", () => {
    // Réservation du 8 au 11 : nuits 8, 9, 10 → la nuit du 10 est bloquée.
    expect(
      blocageChevaucheReservation(blocage, { arrivee: "2027-05-08", depart: "2027-05-11" }),
    ).toBe(true);
  });

  it("détecte une réservation qui arrive la dernière nuit bloquée (borne incluse)", () => {
    // Réservation du 12 au 14 : nuit 12, 13 → la nuit du 12 est bloquée.
    expect(
      blocageChevaucheReservation(blocage, { arrivee: "2027-05-12", depart: "2027-05-14" }),
    ).toBe(true);
  });

  it("ne compte pas un départ le jour de la première nuit bloquée", () => {
    // Réservation du 8 au 10 : nuits 8 et 9 → le 10, le logement est libre.
    expect(
      blocageChevaucheReservation(blocage, { arrivee: "2027-05-08", depart: "2027-05-10" }),
    ).toBe(false);
  });

  it("ne compte pas une arrivée le lendemain de la dernière nuit bloquée", () => {
    // Réservation du 13 au 15 : nuits 13, 14 → aucune nuit bloquée.
    expect(
      blocageChevaucheReservation(blocage, { arrivee: "2027-05-13", depart: "2027-05-15" }),
    ).toBe(false);
  });

  it("ignore une réservation annulée, même si les dates se chevauchent", () => {
    expect(
      blocageChevaucheReservation(blocage, {
        arrivee: "2027-05-10",
        depart: "2027-05-12",
        statut: "Annulé",
      }),
    ).toBe(false);
  });

  it("compte une réservation confirmée sur les mêmes dates", () => {
    expect(
      blocageChevaucheReservation(blocage, {
        arrivee: "2027-05-10",
        depart: "2027-05-12",
        statut: "Confirmé",
      }),
    ).toBe(true);
  });

  it("gère un blocage d'une seule nuit", () => {
    const uneNuit = { debut: "2027-05-10", fin: "2027-05-10" };
    expect(
      blocageChevaucheReservation(uneNuit, { arrivee: "2027-05-10", depart: "2027-05-11" }),
    ).toBe(true);
    expect(
      blocageChevaucheReservation(uneNuit, { arrivee: "2027-05-09", depart: "2027-05-10" }),
    ).toBe(false);
    expect(
      blocageChevaucheReservation(uneNuit, { arrivee: "2027-05-11", depart: "2027-05-12" }),
    ).toBe(false);
  });

  it("ignore une réservation sans dates", () => {
    expect(blocageChevaucheReservation(blocage, { arrivee: "", depart: "" })).toBe(false);
  });
});

describe("messageChevauchementBlocage", () => {
  it("nomme l'occupant et les dates de la réservation", () => {
    expect(
      messageChevauchementBlocage({
        occupant: "Camille",
        arrivee: "2027-05-08",
        depart: "2027-05-11",
      }),
    ).toBe(
      "Impossible de bloquer : ces dates chevauchent une réservation existante (Camille), du 8 mai 2027 au 11 mai 2027.",
    );
  });

  it("se passe du nom si l'occupant est inconnu", () => {
    expect(
      messageChevauchementBlocage({ occupant: null, arrivee: "2027-05-08", depart: "2027-05-11" }),
    ).toBe(
      "Impossible de bloquer : ces dates chevauchent une réservation existante, du 8 mai 2027 au 11 mai 2027.",
    );
  });
});
