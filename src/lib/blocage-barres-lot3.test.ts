import { describe, expect, it } from "vitest";
import { ajusterLibelleBlocage, barresSansPeriode, coupuresMot } from "@/lib/blocage-barres";
import { nombrePeriodes } from "@/lib/assistant-periode";

// Mesure fictive : 6 px par caractère à 11 px, 5 px à 9,5 px.
const grand = (t: string) => t.length * 6;
const petit = (t: string) => t.length * 5;

describe("ajusterLibelleBlocage (barres de 2 nuits à 1 440 px)", () => {
  it("libellé complet s'il tient", () => {
    expect(ajusterLibelleBlocage("Travaux", 120, grand, petit)).toEqual({
      mode: "complet",
      lignes: ["Bloqué · Travaux"],
    });
  });
  it("deux lignes « Bloqué · » / « Travaux » avant le motif seul", () => {
    expect(ajusterLibelleBlocage("Travaux", 40, grand, petit)).toEqual({
      mode: "deux-lignes",
      lignes: ["Bloqué ·", "Travaux"],
    });
    // « Bloqué · » ne tient pas en petit (40 px) mais « Travaux » tient en grand (42 px).
    expect(ajusterLibelleBlocage("Travaux", 42, grand, (t) => t.length * 6).mode).toBe("motif");
  });
  it("Préparation dans 44 px : coupée « Prépa- » / « ration », jamais tronquée", () => {
    expect(ajusterLibelleBlocage("Préparation", 44, grand, petit)).toEqual({
      mode: "coupure",
      lignes: ["Prépa-", "ration"],
    });
  });
  it("trop étroit : troncature", () => {
    expect(ajusterLibelleBlocage("Préparation", 12, grand, petit).mode).toBe("tronque");
  });
  it("coupuresMot : voyelle puis consonne, la plus équilibrée d'abord", () => {
    expect(coupuresMot("Préparation")[0]).toEqual(["Prépa-", "ration"]);
    expect(coupuresMot("Usage")).toEqual([]);
  });
});

describe("barresSansPeriode", () => {
  const jours = ["2027-05-01", "2027-05-02", "2027-05-03", "2027-05-04", "2027-05-05"];
  it("rien tant que l'organisation n'utilise pas les périodes", () => {
    expect(barresSansPeriode(jours, [], [], false)).toEqual([]);
  });
  it("nuits sans date bloquée ni réservation, en suites", () => {
    const dates = [{ date: "2027-05-02", motif: "Ouverture BAIL" }];
    const resas = [{ arrivee: "2027-05-04", depart: "2027-05-05" }];
    expect(barresSansPeriode(jours, dates, resas, true)).toEqual([
      { debut: "2027-05-01", fin: "2027-05-01", premier: 0, nbJours: 1 },
      { debut: "2027-05-03", fin: "2027-05-03", premier: 2, nbJours: 1 },
      { debut: "2027-05-05", fin: "2027-05-05", premier: 4, nbJours: 1 },
    ]);
  });
  it("logement sans aucune période, organisation avec périodes : tout le mois", () => {
    expect(barresSansPeriode(jours, [], [], true)).toEqual([
      { debut: "2027-05-01", fin: "2027-05-05", premier: 0, nbJours: 5 },
    ]);
  });
});

describe("nombrePeriodes", () => {
  it("bail, préparation puis saisonnier : 2 périodes", () => {
    const n = [
      { date: "2027-05-01", motif: "Ouverture BAIL" },
      { date: "2027-05-02", motif: "Préparation" },
      { date: "2027-05-03", motif: "Ouverture SAISON" },
      { date: "2027-05-08", motif: "Travaux" },
    ];
    expect(nombrePeriodes(n)).toBe(2);
    expect(nombrePeriodes([])).toBe(0);
  });
});
