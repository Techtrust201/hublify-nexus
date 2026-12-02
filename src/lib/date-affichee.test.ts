import { describe, expect, it } from "vitest";
import { dateAffichee } from "@/lib/date-affichee";

describe("dateAffichee", () => {
  it("capitalise le jour et le mois, sans date figée", () => {
    const texte = dateAffichee(new Date(2026, 11, 2));
    expect(texte).toBe("Mercredi 2 Décembre 2026");
    expect(texte).not.toContain("27 Octobre");
    expect(texte).not.toContain("Yannick");
  });
});
