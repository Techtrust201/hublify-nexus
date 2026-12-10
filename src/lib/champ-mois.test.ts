import { describe, expect, it } from "vitest";
import {
  anneesProposees,
  composerMois,
  decouperMois,
  libelleMois,
  MOIS_FR,
} from "@/lib/champ-mois";

describe("champ mois en français", () => {
  it("12 mois en toutes lettres, minuscules et accentués", () => {
    expect(MOIS_FR).toHaveLength(12);
    expect(MOIS_FR[1]).toBe("février");
    expect(MOIS_FR[7]).toBe("août");
    expect(MOIS_FR[11]).toBe("décembre");
  });

  it("libellé « décembre 2026 », jamais « December 2026 »", () => {
    expect(libelleMois("2026-12")).toBe("décembre 2026");
    expect(libelleMois("2027-06")).toBe("juin 2027");
    expect(libelleMois("2026-12")).not.toMatch(/December/);
  });

  it("découpe et recompose AAAA-MM", () => {
    expect(decouperMois("2027-06")).toEqual({ annee: 2027, mois: 6 });
    expect(composerMois(2027, 6)).toBe("2027-06");
    expect(composerMois(decouperMois("2026-12")!.annee, decouperMois("2026-12")!.mois)).toBe(
      "2026-12",
    );
  });

  it("valeur invalide : null, et libellé = valeur brute", () => {
    expect(decouperMois("2027-13")).toBeNull();
    expect(decouperMois("juin 2027")).toBeNull();
    expect(libelleMois("n'importe quoi")).toBe("n'importe quoi");
  });

  it("années proposées autour de l'année du champ", () => {
    expect(anneesProposees(2026)).toEqual([2023, 2024, 2025, 2026, 2027, 2028, 2029]);
  });
});
