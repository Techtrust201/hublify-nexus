import { describe, expect, it } from "vitest";
import {
  AU_DELA,
  CATEGORIES_TARIF,
  INCLUS_TOUTES_OFFRES,
  OFFRES,
  categorieDuPoint,
  categoriesTarif,
} from "@/design/offres";

describe("grille tarifaire de la vitrine (6 catégories du zip)", () => {
  it("range chaque point réel d'offre dans une catégorie, sans en perdre ni en inventer", () => {
    for (const offre of [...OFFRES, AU_DELA]) {
      for (const p of [...offre.pointsLanding, ...INCLUS_TOUTES_OFFRES]) {
        expect(categorieDuPoint(p), p).not.toBeNull();
      }
      const grille = categoriesTarif(offre);
      expect(grille.map((c) => c.titre)).toEqual(CATEGORIES_TARIF.map((c) => c.titre));
      const affiches = grille.flatMap((c) => c.points.map((p) => p.libelle)).sort();
      expect(affiches).toEqual([...offre.pointsLanding, ...INCLUS_TOUTES_OFFRES].sort());
    }
  });

  it("marque seulement le nombre d'annonces incluses comme limite", () => {
    const standard = OFFRES.find((o) => o.id === "standard")!;
    const limites = categoriesTarif(standard)
      .flatMap((c) => c.points)
      .filter((p) => p.statut === "l")
      .map((p) => p.libelle);
    expect(limites).toEqual(["3 annonces incluses"]);
  });
});
