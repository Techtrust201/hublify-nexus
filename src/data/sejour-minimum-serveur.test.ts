import { describe, expect, it } from "vitest";
import {
  controlerSejourMinimum,
  sejourMinimumRespecteLigne,
  type DonneesSejourMinimum,
} from "@/data/sejour-minimum-serveur";
import { oublierSchemaParametrage } from "@/data/parametrage-annonce-serveur";
import { oublierSchemaReglesPeriode } from "@/data/regles-periode-serveur";
import type { Sql } from "@/lib/sql";

const ligne = {
  id: "r1",
  bienId: "b1",
  arrivee: "2027-03-01",
  depart: "2027-03-03",
  type: "Location saisonnière",
  plateforme: "Direct",
};
const sans: DonneesSejourMinimum = { sejourMinimumBien: 3, regles: [], ensembles: [] };

describe("sejourMinimumRespecteLigne", () => {
  it("refuse 2 nuits pour un minimum de 3, accepte 3", () => {
    expect(sejourMinimumRespecteLigne(ligne, sans)).toBe(false);
    expect(sejourMinimumRespecteLigne({ ...ligne, depart: "2027-03-04" }, sans)).toBe(true);
  });
  it("ne bloque ni Airbnb, ni Booking.com, ni un bail, ni un logement sans minimum", () => {
    expect(sejourMinimumRespecteLigne({ ...ligne, plateforme: "Airbnb" }, sans)).toBe(true);
    expect(sejourMinimumRespecteLigne({ ...ligne, plateforme: "Booking.com" }, sans)).toBe(true);
    expect(sejourMinimumRespecteLigne({ ...ligne, type: "Bail meublé" }, sans)).toBe(true);
    expect(sejourMinimumRespecteLigne(ligne, { ...sans, sejourMinimumBien: null })).toBe(true);
  });
  it("le minimum d'une règle de période active à l'arrivée prime", () => {
    const donnees: DonneesSejourMinimum = {
      sejourMinimumBien: 1,
      ensembles: [{ id: "e", nom: "E", description: "", actif: true }],
      regles: [
        {
          id: "r",
          ensembleId: "e",
          nom: "Festival",
          type: "Événement",
          debut: "2027-03-01",
          fin: "2027-03-10",
          nuits: 9,
          biens: "tous",
          variation: 0,
          sejourMinimum: 4,
        } as never,
      ],
    };
    expect(sejourMinimumRespecteLigne(ligne, donnees)).toBe(false);
    expect(
      sejourMinimumRespecteLigne(ligne, {
        ...donnees,
        ensembles: [{ id: "e", nom: "E", description: "", actif: false }],
      }),
    ).toBe(true);
  });
});

describe("controlerSejourMinimum", () => {
  function fausseBase(existe: boolean, minimum: number | null) {
    const query = (texte: string) => {
      if (texte.includes("information_schema.columns") && texte.includes("'biens'")) {
        return Promise.resolve([{ n: 2 }]);
      }
      if (texte.includes("information_schema.columns")) return Promise.resolve([{ n: 0 }]);
      if (texte.includes("select sejour_minimum from public.biens")) {
        return Promise.resolve([{ sejour_minimum: minimum }]);
      }
      if (texte.includes("public.reservations") && texte.includes("limit 1")) {
        return Promise.resolve(existe ? [{ id: "r1" }] : []);
      }
      return Promise.resolve([]);
    };
    return Object.assign(async () => [], { query }) as unknown as Sql;
  }
  it("refuse une nouvelle réservation trop courte, jamais une réservation déjà enregistrée", async () => {
    oublierSchemaParametrage();
    oublierSchemaReglesPeriode();
    expect(await controlerSejourMinimum(fausseBase(false, 3), "org", ligne)).toBe(false);
    expect(await controlerSejourMinimum(fausseBase(true, 3), "org", ligne)).toBe(true);
    expect(await controlerSejourMinimum(fausseBase(false, 2), "org", ligne)).toBe(true);
  });
});
