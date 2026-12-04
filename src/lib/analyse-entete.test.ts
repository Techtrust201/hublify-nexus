import { describe, expect, it } from "vitest";
import {
  anneeDePlage,
  anneesProposees,
  dureeEnJours,
  enteteAnalyse,
  etiquetteMois,
  libelleEvolution,
  memeDateAnneePrecedente,
  plageAnnee,
  portefeuilleTotal,
  repartitionOccupation,
  resumeProgression,
} from "@/lib/analyse-entete";

describe("enteteAnalyse", () => {
  it("reprend les titres de la maquette pour les trois onglets", () => {
    expect(enteteAnalyse("synthese", "occupation")).toEqual({
      titre: "Analyse - Occupation",
      sousTitre: "Suivez les logements occupés et préparez les prochaines locations.",
    });
    expect(enteteAnalyse("synthese", "revenus").titre).toBe("Analyse - Revenus & paiements");
    expect(enteteAnalyse("synthese", "gestionnaires").titre).toBe("Analyse - Gestionnaires");
  });

  it("garde le gabarit « Analyse - … » pour les écrans hors maquette", () => {
    expect(enteteAnalyse("encaissements", "revenus").titre).toBe("Analyse - Encaissements");
    expect(enteteAnalyse("cautions", "occupation").titre).toBe("Analyse - Cautions");
    expect(enteteAnalyse("facture", "occupation").titre).toBe("Analyse - Facture propriétaire");
    expect(enteteAnalyse("analyse-2", "revenus").titre).toBe("Analyse - Revenus détaillés");
    expect(enteteAnalyse("analyse-3", "occupation").titre).toBe("Analyse - Historique");
  });
});

describe("sélecteur d'année", () => {
  it("construit la plage d'une année civile", () => {
    expect(plageAnnee(2026)).toEqual({ debut: "2026-01-01", fin: "2026-12-31" });
  });

  it("reconnaît une année civile complète et rien d'autre", () => {
    expect(anneeDePlage("2026-01-01", "2026-12-31")).toBe(2026);
    expect(anneeDePlage("2026-06-01", "2026-06-30")).toBeNull();
    expect(anneeDePlage("2026-01-01", "2027-12-31")).toBeNull();
    expect(anneeDePlage("n'importe quoi", "2026-12-31")).toBeNull();
  });

  it("propose les années autour d'aujourd'hui et celles de la plage", () => {
    expect(anneesProposees("2026-12-02", "2026-01-01", "2026-12-31")).toEqual([
      2023, 2024, 2025, 2026, 2027,
    ]);
    expect(anneesProposees("2026-12-02", "2019-03-01", "2029-02-01")).toEqual([
      2019, 2023, 2024, 2025, 2026, 2027, 2029,
    ]);
  });
});

describe("portefeuilleTotal", () => {
  it("compte les logements et exclut les logements en travaux des actifs", () => {
    expect(
      portefeuilleTotal([{ statut: "loué" }, { statut: "libre" }, {}, { statut: "en travaux" }]),
    ).toEqual({ total: 4, actifs: 3, libelle: "Portefeuille total : 4 logements (3 actifs)" });
  });

  it("accorde au singulier", () => {
    expect(portefeuilleTotal([{ statut: "libre" }]).libelle).toBe(
      "Portefeuille total : 1 logement (1 actif)",
    );
    expect(portefeuilleTotal([]).libelle).toBe("Portefeuille total : 0 logement (0 actif)");
  });
});

describe("repartitionOccupation", () => {
  it("affiche toujours les six lignes, même sans nuit", () => {
    const lignes = repartitionOccupation([], 0);
    expect(lignes.map((l) => l.libelle)).toEqual([
      "Airbnb",
      "Booking.com",
      "Direct",
      "Bail",
      "Autre OTA (Expedia, VRBO…)",
      "Fermé",
    ]);
    expect(lignes.every((l) => l.nuits === 0 && l.part === 0)).toBe(true);
  });

  it("met les nuits bloquées dans « Fermé » (100 % quand rien n'est réservé)", () => {
    const ferme = repartitionOccupation([], 6).find((l) => l.id === "ferme");
    expect(ferme).toMatchObject({ nuits: 6, part: 100 });
  });

  it("regroupe Expedia, VRBO et Autre et somme les parts à 100 %", () => {
    const lignes = repartitionOccupation(
      [
        { canal: "Airbnb", nuits: 10 },
        { canal: "Booking.com", nuits: 5 },
        { canal: "Expedia", nuits: 2 },
        { canal: "VRBO", nuits: 1 },
        { canal: "Autre", nuits: 1 },
        { canal: "Bail", nuits: 0 },
      ],
      1,
    );
    const par = Object.fromEntries(lignes.map((l) => [l.id, l]));
    expect(par["airbnb"]?.nuits).toBe(10);
    expect(par["autre-ota"]?.nuits).toBe(4);
    expect(par["ferme"]?.nuits).toBe(1);
    expect(par["airbnb"]?.part).toBe(50);
    expect(lignes.reduce((n, l) => n + l.part, 0)).toBe(100);
  });

  it("ignore les nuits négatives", () => {
    const lignes = repartitionOccupation([{ canal: "Direct", nuits: -3 }], -2);
    expect(lignes.every((l) => l.nuits === 0)).toBe(true);
  });
});

describe("textes", () => {
  it("résume la progression avec les accords", () => {
    expect(resumeProgression(0, 0)).toBe(
      "0 logement occupé sur cette période, 0 logement occupé sur la période précédente.",
    );
    expect(resumeProgression(3, 1)).toBe(
      "3 logements occupés sur cette période, 1 logement occupé sur la période précédente.",
    );
  });

  it("formate la durée moyenne avec une décimale", () => {
    expect(dureeEnJours(0)).toBe("0,0 jour");
    expect(dureeEnJours(4.5)).toBe("4,5 jours");
    expect(dureeEnJours(Number.NaN)).toBe("0,0 jour");
  });
});

describe("etiquetteMois", () => {
  it("abrège le mois en français avec l'année sur deux chiffres", () => {
    expect(etiquetteMois("2026-01")).toBe("janv 26");
    expect(etiquetteMois("2026-08")).toBe("août 26");
    expect(etiquetteMois("2027-12")).toBe("déc 27");
  });

  it("laisse une clé inattendue telle quelle", () => {
    expect(etiquetteMois("2026-13")).toBe("2026-13");
    expect(etiquetteMois("Jan")).toBe("Jan");
  });
});

describe("memeDateAnneePrecedente", () => {
  it("recule d'une année civile, pas de 365 jours", () => {
    expect(memeDateAnneePrecedente("2025-01-01")).toBe("2024-01-01");
    expect(memeDateAnneePrecedente("2025-12-31")).toBe("2024-12-31");
    expect(memeDateAnneePrecedente("2024-01-01")).toBe("2023-01-01");
    expect(memeDateAnneePrecedente("2024-12-31")).toBe("2023-12-31");
  });

  it("ramène le 29 février au 28 d'une année non bissextile", () => {
    expect(memeDateAnneePrecedente("2024-02-29")).toBe("2023-02-28");
    expect(memeDateAnneePrecedente("2028-02-29")).toBe("2027-02-28");
    expect(memeDateAnneePrecedente("2025-02-28")).toBe("2024-02-28");
  });

  it("laisse une valeur inattendue telle quelle", () => {
    expect(memeDateAnneePrecedente("n'importe quoi")).toBe("n'importe quoi");
  });
});

describe("dureeEnJours (arrondi)", () => {
  it("passe au pluriel quand l'affichage arrondi atteint 2,0", () => {
    expect(dureeEnJours(1.96)).toBe("2,0 jours");
    expect(dureeEnJours(1.5)).toBe("1,5 jour");
    expect(dureeEnJours(1.94)).toBe("1,9 jour");
  });
});

describe("libelleEvolution", () => {
  it("dit clairement quelle période sert de base", () => {
    expect(libelleEvolution(12)).toBe("+12 % par rapport à la même période de l'année précédente");
    expect(libelleEvolution(-5)).toBe("-5 % par rapport à la même période de l'année précédente");
    expect(libelleEvolution(0)).toBe("0 % par rapport à la même période de l'année précédente");
  });

  it("n'invente aucun pourcentage sans période précédente", () => {
    expect(libelleEvolution(null)).toBe("Pas de période précédente comparable");
  });
});
