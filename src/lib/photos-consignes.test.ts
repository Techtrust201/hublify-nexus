import { describe, expect, it } from "vitest";
import { ecrireDescription, lireMetaPrestation } from "@/lib/gestionnaire-planning";
import { avecPhotosConsignes, photosConsignesDe } from "@/lib/photos-consignes";

describe("photos des consignes", () => {
  it("pose les photos dans la méta sans perdre le texte ni la méta existante", () => {
    const d = ecrireDescription("clé chez la gardienne", { tarif: 60, menage: true });
    const avec = avecPhotosConsignes(d, [{ id: "fic-1", nom: "boite.jpg", refId: "ms-1" }]);
    expect(avec.startsWith("clé chez la gardienne")).toBe(true);
    expect(lireMetaPrestation(avec)).toMatchObject({ tarif: 60, menage: true });
    expect(photosConsignesDe(avec)).toEqual([{ id: "fic-1", nom: "boite.jpg", refId: "ms-1" }]);
  });

  it("ignore une méta sans photos ou mal formée", () => {
    expect(photosConsignesDe("texte")).toEqual([]);
    const d = ecrireDescription("x", { note: "y" });
    expect(photosConsignesDe(d)).toEqual([]);
  });
});
