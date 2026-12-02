import { describe, expect, it } from "vitest";
import { documentsObligatoiresManquants } from "@/lib/documents-obligatoires";

describe("documentsObligatoiresManquants", () => {
  it("ne signale que les pièces absentes du logement", () => {
    const manques = documentsObligatoiresManquants(
      [{ nom: "Villa Lavandrix" }],
      [
        { logement: "Villa Lavandrix", titre: "DPE 2026", type: "Diagnostic" },
        { logement: "Autre", titre: "CREP", type: "Diagnostic" },
      ],
    );
    expect(manques.map((m) => m.libelle)).toEqual([
      "CREP",
      "Électricité",
      "Gaz",
      "Risques",
      "Bruit",
    ]);
    expect(manques.every((m) => m.logement === "Villa Lavandrix")).toBe(true);
  });

  it("reste vide sans logement", () => {
    expect(documentsObligatoiresManquants([], [])).toEqual([]);
  });
});
