import { describe, expect, it } from "vitest";
import {
  devisReservation,
  messageSejourMinimum,
  sejourMinimumConcerne,
  sejourMinimumImpose,
} from "@/lib/devis-reservation";
import type { EntreesOnglet } from "@/lib/tarifs-affichage";

const base: EntreesOnglet = {
  bien: { id: "b1", nom: "Suzette", baseNuit: 100 },
  parametrage: { sejourMinimum: 3, majorationsJour: {} },
  regles: [],
  ensembles: [],
  promotions: [
    { id: "d", type: "duree_sejour", pourcentage: -10, biens: null, parametre: 7, actif: true },
  ],
  reservations: [],
  aujourdhui: "2027-01-01",
};

describe("devisReservation", () => {
  it("applique la promotion « durée du séjour » sur le séjour entier", () => {
    const d = devisReservation(base, "2027-03-01", 7);
    expect(d).toMatchObject({
      total: 630,
      prixMoyen: 90,
      totalSansPromotion: 700,
      sejourMinimum: 3,
      respecteSejourMinimum: true,
    });
    expect(d?.promotions).toEqual([
      { type: "duree_sejour", pourcentage: -10, libelle: "Durée du séjour −10 %" },
    ]);
  });
  it("sous le seuil : pas de promotion ; sous le séjour minimum : signalé", () => {
    const d = devisReservation(base, "2027-03-01", 2);
    expect(d).toMatchObject({ total: 200, promotions: [], respecteSejourMinimum: false });
  });
  it("une règle en pause ne s'applique pas", () => {
    const enPause = { ...base, promotions: base.promotions!.map((p) => ({ ...p, actif: false })) };
    expect(devisReservation(enPause, "2027-03-01", 7)?.total).toBe(700);
  });
  it("le séjour minimum d'une règle de période prime à l'arrivée", () => {
    const d = devisReservation(
      {
        ...base,
        ensembles: [{ id: "e", nom: "E", description: "", actif: true }],
        regles: [
          {
            id: "r",
            ensembleId: "e",
            nom: "Festival",
            type: "Événement",
            debut: "2027-05-10",
            fin: "2027-05-20",
            nuits: 10,
            biens: "tous",
            variation: 50,
            sejourMinimum: 5,
          } as never,
        ],
      },
      "2027-05-12",
      4,
    );
    expect(d).toMatchObject({ sejourMinimum: 5, respecteSejourMinimum: false, total: 600 });
  });
  it("refuse un nombre de nuits invalide", () => {
    expect(devisReservation(base, "2027-03-01", 0)).toBeNull();
    expect(devisReservation(base, "pas-une-date", 2)).toBeNull();
  });
});

describe("séjour minimum : qui est bloqué", () => {
  it("bloque une location saisonnière directe, pas Airbnb/Booking ni un bail", () => {
    expect(sejourMinimumImpose("Location saisonnière", "Canal Direct")).toBe(true);
    expect(sejourMinimumImpose("Location saisonnière", "Airbnb")).toBe(false);
    expect(sejourMinimumImpose("Location saisonnière", "Booking.com")).toBe(false);
    expect(sejourMinimumImpose("Bail meublé", "Canal Direct")).toBe(false);
    expect(sejourMinimumConcerne("Bail nu")).toBe(false);
    expect(messageSejourMinimum(3, 2, "2027-03-01")).toBe(
      "Ce logement demande un séjour minimum de 3 nuits pour une arrivée le 01/03/2027 : ce séjour en compte 2.",
    );
  });
});
