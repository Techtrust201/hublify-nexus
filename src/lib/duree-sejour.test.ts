import { describe, expect, it } from "vitest";
import { afficherAnneeSejour, dateSejour, dureeSejour, nombreNuits } from "./duree-sejour";

describe("dates et durée des séjours", () => {
  it("affiche les années et la durée d'une location longue", () => {
    expect(afficherAnneeSejour("2024-12-10", "2026-12-10")).toBe(true);
    expect(dateSejour("2024-12-10", true)).toBe("10 déc. 2024");
    expect(dateSejour("2026-12-10", true)).toBe("10 déc. 2026");
    expect(dureeSejour("2024-12-10", "2026-12-10")).toBe("2 ans");
    expect(dureeSejour("2026-01-10", "2026-04-10")).toBe("3 mois");
    expect(dureeSejour("2026-01-10", "2027-03-10")).toBe("1 an et 2 mois");
    expect(dureeSejour("2026-01-31", "2026-02-28")).toBe("1 mois");
  });
  it("garde les nuits pour un court séjour et ajoute l'année au changement d'année", () => {
    expect(afficherAnneeSejour("2026-12-13", "2026-12-18")).toBe(false);
    expect(dateSejour("2026-12-13")).toBe("13 déc.");
    expect(dureeSejour("2026-12-13", "2026-12-18")).toBe("5 nuits");
    expect(afficherAnneeSejour("2026-12-30", "2027-01-02")).toBe(true);
    expect(dureeSejour("2026-12-30", "2027-01-02")).toBe("3 nuits");
  });
  it("gère les dates absentes et les changements d'heure", () => {
    expect(dureeSejour(undefined, undefined)).toBe("—");
    expect(dateSejour(undefined)).toBe("—");
    expect(nombreNuits("2026-03-28", "2026-03-30")).toBe(2);
  });
});
