import { describe, expect, it } from "vitest";
import {
  compterMaintenanceOuverts,
  formaterDateCourteMaintenance,
  trierMaintenance,
  validerSaisieSignalement,
  type ElementMaintenance,
} from "@/lib/maintenance";

describe("maintenance (domaine pur)", () => {
  it("formate les dates ISO au format court de la maquette", () => {
    expect(formaterDateCourteMaintenance("2026-11-30")).toBe("30 nov.");
    expect(formaterDateCourteMaintenance("2026-12-01")).toBe("1 déc.");
    expect(formaterDateCourteMaintenance("invalide")).toBe("invalide");
  });

  it("trie du plus récent au plus ancien et compte les ouverts par source", () => {
    const items: ElementMaintenance[] = [
      {
        id: "a",
        source: "edl",
        libelleSource: "État des lieux",
        bienId: "b1",
        bienNom: "Croisette",
        auteur: "Jean",
        texte: "Poignée desserrée",
        nbPhotos: 0,
        date: "2026-11-28",
        heure: "09:00",
        resolution: null,
      },
      {
        id: "b",
        source: "app",
        libelleSource: "Application résident · J’ai un problème",
        bienId: "b1",
        bienNom: "Croisette",
        auteur: "Résident",
        texte: "Salle de bain : Le mitigeur goutte",
        nbPhotos: 1,
        date: "2026-11-30",
        heure: "19:42",
        resolution: null,
      },
      {
        id: "c",
        source: "presta",
        libelleSource: "Rapport prestataire",
        bienId: "b1",
        bienNom: "Croisette",
        auteur: "Lucas",
        texte: "Ampoule grillée",
        nbPhotos: 0,
        date: "2026-11-29",
        heure: "14:00",
        resolution: { date: "2026-11-30", par: "par vous" },
      },
    ];
    expect(trierMaintenance(items).map((x) => x.id)).toEqual(["b", "c", "a"]);
    expect(compterMaintenanceOuverts(items)).toBe(2);
    expect(compterMaintenanceOuverts(items, "app")).toBe(1);
    expect(compterMaintenanceOuverts(items, "presta")).toBe(0);
  });

  it("valide une saisie de signalement et refuse une description vide", () => {
    expect(validerSaisieSignalement({ bienNom: "Croisette", description: "   " }).ok).toBe(false);
    const ok = validerSaisieSignalement(
      {
        bienNom: "Appartement Colette",
        piece: "Salle de bain",
        categorie: "Plomberie",
        urgence: "Urgente",
        description: "Fuite sous le lavabo",
        nbPhotos: 2,
      },
      new Date("2026-12-18T12:00:00Z"),
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.valeur.source).toBe("app");
      expect(ok.valeur.urgence).toBe("Urgente");
      expect(ok.valeur.dateSignalement).toBe("2026-12-18");
      expect(ok.valeur.nbPhotos).toBe(2);
    }
  });
});
