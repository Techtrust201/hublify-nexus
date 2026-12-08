import { describe, expect, it } from "vitest";
import {
  jourMoisFr,
  messageConfirmationBlocage,
  motifDepuisSaisie,
  suggestionsMotif,
} from "@/lib/blocage-affichage";

describe("confirmation du blocage (maquette vidéo 1, 04:44)", () => {
  it("reprend le texte de la maquette", () => {
    expect(
      messageConfirmationBlocage({
        debut: "2027-05-06",
        fin: "2027-05-07",
        logement: "Californie",
      }),
    ).toBe("Dates bloquées : 6 mai → 7 mai (2 nuits) · Californie.");
  });

  it("écrit « 1 nuit » au singulier", () => {
    expect(
      messageConfirmationBlocage({ debut: "2027-05-06", fin: "2027-05-06", logement: "Suzette" }),
    ).toBe("Dates bloquées : 6 mai → 6 mai (1 nuit) · Suzette.");
  });

  it("utilise le nombre de nuits renvoyé par le serveur s'il est fourni", () => {
    expect(
      messageConfirmationBlocage({
        debut: "2027-05-01",
        fin: "2027-05-03",
        nuits: 3,
        logement: "Studio Raclette",
      }),
    ).toBe("Dates bloquées : 1 mai → 3 mai (3 nuits) · Studio Raclette.");
  });

  it("jourMoisFr", () => {
    expect(jourMoisFr("2026-12-01")).toBe("1 décembre");
    expect(jourMoisFr("2026-08-15")).toBe("15 août");
    expect(jourMoisFr("abc")).toBe("abc");
  });
});

describe("motif : liste déroulante et saisie", () => {
  it("reconnaît un motif malgré la casse et les accents", () => {
    expect(motifDepuisSaisie("travaux")).toBe("Travaux");
    expect(motifDepuisSaisie("  FERMETURE TEMPORAIRE ")).toBe("Fermeture temporaire");
  });

  it("refuse un motif hors liste", () => {
    expect(motifDepuisSaisie("peinture")).toBeNull();
  });

  it("filtre les suggestions", () => {
    expect(suggestionsMotif("trav")).toEqual(["Travaux"]);
    expect(suggestionsMotif("")).toHaveLength(4);
    expect(suggestionsMotif("Travaux")).toHaveLength(4);
    expect(suggestionsMotif("zzz")).toHaveLength(4);
  });
});
