import { describe, expect, it } from "vitest";
import {
  modeleDepuisSaisie,
  resumeModele,
  saisieDepuisModele,
  validerModele,
} from "@/lib/modeles-regles";
import { validerSaisieRegle, type SaisieRegle } from "@/lib/regle-periode";

const saisie: SaisieRegle = {
  nom: "Salon Paris Photo",
  bienIds: ["b1", "b2"],
  debut: "2026-11-05",
  depart: "2026-11-09",
  mode: "fixe",
  prixFixe: 80,
  pourcentage: 20,
  unite: "%",
  montant: null,
  sejourMinimum: 4,
  couleur: "#e88fb6",
  type: "evenement",
};

describe("modèles de règles", () => {
  it("un modèle ne garde ni dates ni logements, seulement la règle", () => {
    const m = modeleDepuisSaisie(saisie, saisie.nom, "mr-1");
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    expect(m.valeur.contenu).toEqual({
      mode: "fixe",
      prixFixe: 80,
      pourcentage: null,
      unite: "%",
      montant: null,
      sejourMinimum: 4,
      couleur: "#e88fb6",
      type: "evenement",
      nuits: 4,
    });
    expect(JSON.stringify(m.valeur)).not.toContain("2026-11");
    expect(JSON.stringify(m.valeur)).not.toContain("b1");
  });
  it("s'applique à n'importe quelle période et n'importe quels logements", () => {
    const m = modeleDepuisSaisie(saisie, "Mon modèle", "mr-1");
    if (!m.ok) throw new Error("modèle");
    const ailleurs: SaisieRegle = {
      ...saisie,
      nom: "",
      bienIds: ["b9"],
      debut: "2031-02-27",
      depart: "2031-03-20",
      mode: "ajustement",
      prixFixe: null,
      sejourMinimum: null,
    };
    const r = saisieDepuisModele(m.valeur, ailleurs);
    expect(r).toMatchObject({
      nom: "Mon modèle",
      bienIds: ["b9"],
      debut: "2031-02-27",
      depart: "2031-03-20",
      mode: "fixe",
      prixFixe: 80,
      sejourMinimum: 4,
    });
    expect(validerSaisieRegle(r).ok).toBe(true);
  });
  it("ajustement en € ou en % : valeurs préservées", () => {
    const euro = modeleDepuisSaisie(
      { ...saisie, mode: "ajustement", unite: "€", montant: -15, prixFixe: null },
      "Moins 15",
      "mr-2",
    );
    expect(euro.ok && euro.valeur.contenu).toMatchObject({
      unite: "€",
      montant: -15,
      pourcentage: null,
    });
    const pc = modeleDepuisSaisie(
      { ...saisie, mode: "ajustement", unite: "%", pourcentage: 35, prixFixe: null },
      "Plus 35",
      "mr-3",
    );
    expect(pc.ok && resumeModele(pc.valeur.contenu)).toBe("+35 % · séjour min. 4 nuits");
    expect(euro.ok && resumeModele(euro.valeur.contenu)).toBe(
      "−15 € la nuit · séjour min. 4 nuits",
    );
  });
  it("refuse un nom vide, un identifiant ou un contenu invalide", () => {
    expect(modeleDepuisSaisie(saisie, "  ", "mr-1").ok).toBe(false);
    expect(modeleDepuisSaisie(saisie, "x".repeat(81), "mr-1").ok).toBe(false);
    expect(modeleDepuisSaisie(saisie, "ok", "a b").ok).toBe(false);
    expect(modeleDepuisSaisie({ ...saisie, prixFixe: 0 }, "ok", "mr-1").ok).toBe(false);
    expect(
      modeleDepuisSaisie({ ...saisie, mode: "ajustement", pourcentage: -100 }, "ok", "mr-1").ok,
    ).toBe(false);
    expect(
      modeleDepuisSaisie({ ...saisie, mode: "ajustement", unite: "€", montant: 0 }, "ok", "mr-1")
        .ok,
    ).toBe(false);
    expect(modeleDepuisSaisie({ ...saisie, couleur: "rouge" }, "ok", "mr-1").ok).toBe(false);
    expect(modeleDepuisSaisie({ ...saisie, sejourMinimum: 400 }, "ok", "mr-1").ok).toBe(false);
    expect(validerModele(null).ok).toBe(false);
    expect(validerModele({ id: "a", nom: "b", contenu: null }).ok).toBe(false);
  });
  it("ignore les champs inconnus venant de la base", () => {
    const v = validerModele({
      id: "mr-9",
      nom: "  Test ",
      contenu: { mode: "fixe", prixFixe: 90, truc: 1, dates: ["2026-01-01"], type: "inconnu" },
    });
    expect(v.ok && v.valeur).toEqual({
      id: "mr-9",
      nom: "Test",
      contenu: {
        mode: "fixe",
        prixFixe: 90,
        pourcentage: null,
        unite: "%",
        montant: null,
        sejourMinimum: null,
        couleur: null,
        type: "perso",
        nuits: null,
      },
    });
  });
});
