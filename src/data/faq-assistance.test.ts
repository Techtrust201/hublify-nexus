import { describe, expect, it } from "vitest";
import {
  FAQ_ASSISTANCE,
  filtrerFaqAssistance,
  validerFormulaireAssistance,
} from "./faq-assistance";

describe("FAQ_ASSISTANCE", () => {
  it("contient les 6 catégories et 15 solutions rapides de la maquette", () => {
    expect(FAQ_ASSISTANCE).toHaveLength(6);
    const total = FAQ_ASSISTANCE.reduce((acc, cat) => acc + cat.questions.length, 0);
    expect(total).toBe(15);
  });

  it("filtre par catégorie lorsqu'aucune recherche n'est saisie", () => {
    const res = filtrerFaqAssistance("", "Baux et documents");
    expect(res).toHaveLength(1);
    expect(res[0]?.titre).toBe("Baux et documents");
    expect(res[0]?.questions).toHaveLength(3);
  });

  it("filtre par texte sur les questions et les réponses (insensible à la casse)", () => {
    const res = filtrerFaqAssistance("remboursement", null);
    expect(res).toHaveLength(1);
    expect(res[0]?.titre).toBe("Paiements et virements");
    expect(res[0]?.questions[0]?.question).toBe("Comment faire un remboursement ?");
  });

  it("ignore le filtre de catégorie quand une recherche texte est active", () => {
    const res = filtrerFaqAssistance("avenant", "Compte et abonnement");
    expect(res).toHaveLength(1);
    expect(res[0]?.titre).toBe("Baux et documents");
  });

  it("retourne une liste vide si aucune question ne correspond", () => {
    expect(filtrerFaqAssistance("zzzz-introuvable", null)).toHaveLength(0);
  });
});

describe("validerFormulaireAssistance", () => {
  it("signale les champs vides avec les messages attendus", () => {
    expect(validerFormulaireAssistance("", "")).toEqual({
      sujet: "Indiquez un sujet.",
      message: "Indiquez un message.",
    });
  });

  it("vérifie les longueurs minimales", () => {
    expect(validerFormulaireAssistance("ab", "court")).toEqual({
      sujet: "Le sujet doit faire au moins 3 caractères.",
      message: "Le message doit faire au moins 8 caractères.",
    });
  });

  it("accepte un sujet et un message valides", () => {
    expect(
      validerFormulaireAssistance("Synchronisation", "Le calendrier Airbnb ne remonte pas."),
    ).toEqual({});
  });
});
