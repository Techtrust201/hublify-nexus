import { describe, expect, it } from "vitest";
import { droitRequisPourChemin, droitsEffectifs } from "@/auth/permissions";
import {
  ajouterTermine,
  CLE_PROGRESSION,
  GUIDES,
  guideParId,
  guidesAccessibles,
  libelleCarte,
  lireProgression,
  routeEtape,
} from "./guides-prise-en-main";

describe("guides Prise en main", () => {
  it("reprend les 12 guides de la maquette, dans l'ordre, avec des id uniques", () => {
    expect(GUIDES.map((g) => g.id)).toEqual([
      "ui",
      "logement",
      "resa",
      "bloquer",
      "tarifs",
      "mission",
      "msg",
      "docs",
      "relances",
      "equipe",
      "analyse",
      "compte",
    ]);
    expect(new Set(GUIDES.map((g) => g.id)).size).toBe(12);
  });

  it("chaque guide a au moins 2 étapes, une page de départ et des textes non vides", () => {
    for (const g of GUIDES) {
      expect(g.etapes.length).toBeGreaterThanOrEqual(2);
      expect(g.etapes[0]?.route).toMatch(/^\//);
      for (const e of g.etapes) {
        expect(e.titre.trim()).not.toBe("");
        expect(e.texte.trim()).not.toBe("");
      }
    }
  });

  it("ne pointe que vers des pages internes, sans démo figée", () => {
    const tout = JSON.stringify(GUIDES);
    expect(tout).not.toMatch(/REDRIS|THIERRY|https?:\/\//i);
  });

  it("routeEtape hérite de la dernière page fixée", () => {
    const g = {
      ...GUIDES[0]!,
      etapes: [
        { route: "/a", titre: "1", texte: "x" },
        { titre: "2", texte: "x" },
        { route: "/b", titre: "3", texte: "x" },
      ],
    };
    expect(routeEtape(g, 1)).toBe("/a");
    expect(routeEtape(g, 2)).toBe("/b");
    expect(routeEtape(g, 99)).toBe("/b");
  });

  it("libellé de carte : durée ou terminé", () => {
    const g = guideParId("resa")!;
    expect(libelleCarte(g, false)).toBe(`${g.etapes.length} étapes · ${g.minutes} min`);
    expect(libelleCarte(g, true)).toBe("✓ Terminé · revoir");
    expect(guideParId("inconnu")).toBeUndefined();
  });

  it("progression : clé par compte, lecture robuste, sans doublon", () => {
    expect(CLE_PROGRESSION("u1")).not.toBe(CLE_PROGRESSION("u2"));
    expect(lireProgression(null)).toEqual([]);
    expect(lireProgression("{pas du json")).toEqual([]);
    expect(lireProgression('{"a":1}')).toEqual([]);
    expect(lireProgression('["ui", 3, "fantome", "msg"]')).toEqual(["ui", "msg"]);
    expect(ajouterTermine(["ui"], "ui")).toEqual(["ui"]);
    expect(ajouterTermine(["ui"], "msg")).toEqual(["ui", "msg"]);
  });

  it("un administrateur voit les 12 guides ; un rôle restreint ne voit pas ceux qui mènent à un refus", () => {
    expect(
      guidesAccessibles(droitRequisPourChemin, droitsEffectifs("administrateur")),
    ).toHaveLength(12);
    const sansDroit = guidesAccessibles(droitRequisPourChemin, []);
    const ids = sansDroit.map((g) => g.id);
    expect(ids).toContain("ui");
    expect(ids).toContain("compte");
    expect(ids).not.toContain("tarifs");
    expect(ids).not.toContain("equipe");
  });
});
