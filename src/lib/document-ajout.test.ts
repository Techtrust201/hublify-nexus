import { describe, expect, it } from "vitest";
import { documentAjoute } from "@/lib/document-ajout";

describe("documentAjoute", () => {
  it("range un document prestataire dans le dossier occupants, pas la galerie", () => {
    const doc = documentAjoute({
      id: "d1",
      titre: "Facture ménage.pdf",
      categorieId: "prestataires",
      logement: "Appartement Colette",
      date: "02/12/2026",
      modifiePar: "Hugo Portier",
    });
    expect(doc.vue).toBe("residents");
    expect(doc.occupant).toBe("prestataires");
    expect(doc.vue).not.toBe("inventaire-presta");
  });
});
