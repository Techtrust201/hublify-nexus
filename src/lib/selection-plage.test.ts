import { describe, expect, it } from "vitest";
import {
  bornerIndex,
  indexDepuisPosition,
  jourCourt,
  jourDansPlage,
  joursDeLaPlage,
  nbJoursPlage,
  ordonnerPlage,
  plageDepuisIndices,
} from "./selection-plage";

const JOURS = Array.from({ length: 14 }, (_, i) => `2026-12-${String(7 + i).padStart(2, "0")}`);

describe("ordre des dates", () => {
  it("garde l'ordre quand on glisse vers la droite", () => {
    expect(ordonnerPlage("2026-12-07", "2026-12-16")).toEqual({
      debut: "2026-12-07",
      fin: "2026-12-16",
    });
  });
  it("remet les dates dans l'ordre quand on glisse vers la gauche", () => {
    expect(ordonnerPlage("2026-12-16", "2026-12-07")).toEqual({
      debut: "2026-12-07",
      fin: "2026-12-16",
    });
    const p = plageDepuisIndices(JOURS, 9, 0);
    expect(p).toMatchObject({ debut: "2026-12-07", fin: "2026-12-16", nbJours: 10 });
  });
  it("passe correctement d'un mois à l'autre", () => {
    expect(ordonnerPlage("2027-01-02", "2026-12-28")).toEqual({
      debut: "2026-12-28",
      fin: "2027-01-02",
    });
    expect(nbJoursPlage({ debut: "2026-12-28", fin: "2027-01-02" })).toBe(6);
  });
});

describe("bornes", () => {
  it("borne l'index aux jours affichés", () => {
    expect(bornerIndex(-3, 14)).toBe(0);
    expect(bornerIndex(20, 14)).toBe(13);
    expect(bornerIndex(Number.NaN, 14)).toBe(0);
    expect(bornerIndex(4, 0)).toBe(0);
  });
  it("un pointeur sorti de la ligne reste sur le premier ou le dernier jour", () => {
    // Ligne de 1400 px, 14 jours de 100 px, commençant à x = 200.
    expect(indexDepuisPosition(150, 200, 1400, 14)).toBe(0);
    expect(indexDepuisPosition(205, 200, 1400, 14)).toBe(0);
    expect(indexDepuisPosition(1150, 200, 1400, 14)).toBe(9);
    expect(indexDepuisPosition(1599, 200, 1400, 14)).toBe(13);
    expect(indexDepuisPosition(5000, 200, 1400, 14)).toBe(13);
  });
  it("une plage dont les index débordent est ramenée dans la ligne", () => {
    expect(plageDepuisIndices(JOURS, -5, 99)).toMatchObject({
      debut: "2026-12-07",
      fin: "2026-12-20",
      nbJours: 14,
    });
    expect(plageDepuisIndices([], 0, 3)).toBeNull();
  });
  it("teste l'appartenance d'un jour à la plage, bornes comprises", () => {
    const plage = { debut: "2026-12-16", fin: "2026-12-07" };
    expect(jourDansPlage("2026-12-07", plage)).toBe(true);
    expect(jourDansPlage("2026-12-16", plage)).toBe(true);
    expect(jourDansPlage("2026-12-17", plage)).toBe(false);
    expect(jourDansPlage("2026-12-10", null)).toBe(false);
  });
});

describe("plage d'un jour", () => {
  it("un clic simple donne une plage d'un seul jour", () => {
    expect(plageDepuisIndices(JOURS, 3, 3)).toMatchObject({
      debut: "2026-12-10",
      fin: "2026-12-10",
      nbJours: 1,
    });
    expect(nbJoursPlage({ debut: "2026-12-10", fin: "2026-12-10" })).toBe(1);
    expect(joursDeLaPlage({ debut: "2026-12-10", fin: "2026-12-10" })).toEqual(["2026-12-10"]);
  });
  it("liste les jours d'une plage de 10 jours", () => {
    const jours = joursDeLaPlage({ debut: "2026-12-16", fin: "2026-12-07" });
    expect(jours).toHaveLength(10);
    expect(jours[0]).toBe("2026-12-07");
    expect(jours[9]).toBe("2026-12-16");
  });
  it("formate un jour court en français", () => {
    expect(jourCourt("2027-05-15")).toBe("15 mai");
  });
});
