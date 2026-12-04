import { describe, expect, it } from "vitest";
import { jourLocalIso, jourParisIso } from "@/lib/jour-local";

describe("jourLocalIso", () => {
  it("renvoie le jour local, pas le jour UTC (00h30 locale)", () => {
    // Construit en heure locale : valable quel que soit le fuseau de la machine de test.
    const ref = new Date(2026, 10, 14, 0, 30, 0);
    expect(jourLocalIso(ref)).toBe("2026-11-14");
  });

  it("renvoie le jour local à 23h59", () => {
    expect(jourLocalIso(new Date(2026, 0, 5, 23, 59, 59))).toBe("2026-01-05");
  });

  it("complète le mois et le jour sur deux chiffres", () => {
    expect(jourLocalIso(new Date(2026, 2, 4, 12))).toBe("2026-03-04");
  });
});

describe("jourParisIso", () => {
  it("renvoie le jour de Paris même quand UTC est encore la veille (hiver, UTC+1)", () => {
    // 31/12/2026 23h30 UTC = 01/01/2027 00h30 à Paris.
    expect(jourParisIso(new Date(Date.UTC(2026, 11, 31, 23, 30)))).toBe("2027-01-01");
  });

  it("renvoie le jour de Paris l'été (UTC+2)", () => {
    // 30/06/2026 22h30 UTC = 01/07/2026 00h30 à Paris.
    expect(jourParisIso(new Date(Date.UTC(2026, 5, 30, 22, 30)))).toBe("2026-07-01");
    // 30/06/2026 21h59 UTC = 30/06 23h59 à Paris.
    expect(jourParisIso(new Date(Date.UTC(2026, 5, 30, 21, 59)))).toBe("2026-06-30");
  });

  it("suit les deux changements d'heure de 2026", () => {
    // 29/03/2026 : passage à l'heure d'été à 01h00 UTC.
    expect(jourParisIso(new Date(Date.UTC(2026, 2, 28, 22, 59)))).toBe("2026-03-28");
    expect(jourParisIso(new Date(Date.UTC(2026, 2, 28, 23, 0)))).toBe("2026-03-29");
    // 25/10/2026 : retour à l'heure d'hiver ; minuit Paris = 22h00 UTC la veille.
    expect(jourParisIso(new Date(Date.UTC(2026, 9, 24, 21, 59)))).toBe("2026-10-24");
    expect(jourParisIso(new Date(Date.UTC(2026, 9, 24, 22, 0)))).toBe("2026-10-25");
  });

  it("ne dépend pas du fuseau de la machine, et complète mois et jour sur deux chiffres", () => {
    const instant = new Date(Date.UTC(2026, 2, 4, 11, 0));
    expect(jourParisIso(instant)).toBe("2026-03-04");
    // `jourLocalIso`, lui, suit la machine : les deux peuvent diverger, pas `jourParisIso`.
    expect(jourParisIso(instant)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
