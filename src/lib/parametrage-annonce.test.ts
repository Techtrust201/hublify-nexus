import { describe, expect, it } from "vitest";
import { calculerNuits } from "@/lib/moteur-tarifs";
import {
  appliquerSaisie,
  etatsJours,
  formaterMajoration,
  messageEnregistrement,
  normaliserMajorations,
  parametrageDuBien,
  pourcentageCommun,
  prixAvecMajoration,
  resumeParametrage,
  validerSaisieParametrage,
  valeurCommune,
} from "@/lib/parametrage-annonce";

describe("parametrageDuBien", () => {
  it("prend base_nuit comme tarif standard et 1 nuit par défaut", () => {
    expect(parametrageDuBien(150)).toEqual({
      tarifStandard: 150,
      sejourMinimum: 1,
      majorationsJour: {},
    });
  });

  it("base_nuit à 0 : logement non tarifé (prix null dans le moteur)", () => {
    const p = parametrageDuBien(0, { sejourMinimum: 2, majorationsJour: { samedi: 20 } });
    expect(p.tarifStandard).toBeNull();
    const [nuit] = calculerNuits(
      { bienId: "b", parametrage: p, aujourdhui: "2027-05-01" },
      "2027-05-01",
      "2027-05-01",
    );
    expect(nuit?.prix).toBeNull();
    expect(nuit?.sejourMinimum).toBe(2);
  });

  it("donne au moteur ce qu'il faut : 150 €, +20 % samedi et dimanche, 2 nuits", () => {
    const p = parametrageDuBien(150, {
      sejourMinimum: 2,
      majorationsJour: { samedi: 20, dimanche: 20 },
    });
    // 7 mai 2027 = vendredi, 8 = samedi, 9 = dimanche, 10 = lundi.
    const nuits = calculerNuits(
      { bienId: "b", parametrage: p, aujourdhui: "2027-05-01" },
      "2027-05-07",
      "2027-05-10",
    );
    expect(nuits.map((n) => n.prix)).toEqual([150, 180, 180, 150]);
    expect(nuits.every((n) => n.sejourMinimum === 2)).toBe(true);
  });
});

describe("normaliserMajorations", () => {
  it("garde les jours valides et ignore le reste", () => {
    expect(
      normaliserMajorations({ samedi: 20, dimanche: "15", lundi: 0, funday: 5, mardi: "x" }),
    ).toEqual({ samedi: 20, dimanche: 15 });
    expect(normaliserMajorations(null)).toEqual({});
    expect(normaliserMajorations([1, 2])).toEqual({});
  });
});

describe("validerSaisieParametrage", () => {
  it("accepte les trois champs de la maquette", () => {
    expect(validerSaisieParametrage({ bienIds: ["a", "a", "b"], tarifStandard: 150 })).toEqual({
      ok: true,
      valeur: { bienIds: ["a", "b"], tarifStandard: 150 },
    });
    expect(validerSaisieParametrage({ bienIds: ["a"], sejourMinimum: 2 }).ok).toBe(true);
    expect(
      validerSaisieParametrage({ bienIds: ["a"], majorations: { samedi: 20, dimanche: null } }),
    ).toEqual({
      ok: true,
      valeur: { bienIds: ["a"], majorations: { samedi: 20, dimanche: null } },
    });
  });

  it("0 % retire la majoration du jour", () => {
    const r = validerSaisieParametrage({ bienIds: ["a"], majorations: { lundi: 0 } });
    expect(r).toEqual({ ok: true, valeur: { bienIds: ["a"], majorations: { lundi: null } } });
  });

  it("refuse sans logement, sans champ ou hors bornes", () => {
    expect(validerSaisieParametrage({ bienIds: [], tarifStandard: 150 }).ok).toBe(false);
    expect(validerSaisieParametrage({ bienIds: ["a"] }).ok).toBe(false);
    expect(validerSaisieParametrage(null).ok).toBe(false);
    const cas: unknown[] = [
      { bienIds: ["a"], tarifStandard: 0 },
      { bienIds: ["a"], tarifStandard: 12.5 },
      { bienIds: ["a"], tarifStandard: 100_001 },
      { bienIds: ["a"], tarifStandard: "150" },
      { bienIds: ["a"], sejourMinimum: 0 },
      { bienIds: ["a"], sejourMinimum: 366 },
      { bienIds: ["a"], sejourMinimum: 1.5 },
      { bienIds: ["a"], majorations: { samedi: -100 } },
      { bienIds: ["a"], majorations: { samedi: 1001 } },
      { bienIds: ["a"], majorations: { samedi: "20" } },
      { bienIds: ["a"], majorations: { funday: 20 } },
      { bienIds: ["a"], majorations: {} },
      { bienIds: ["a"], majorations: [20] },
      { bienIds: [""], tarifStandard: 150 },
    ];
    for (const c of cas) expect(validerSaisieParametrage(c).ok, JSON.stringify(c)).toBe(false);
  });

  it("donne un message lisible", () => {
    expect(validerSaisieParametrage({ bienIds: ["a"], sejourMinimum: 0 })).toEqual({
      ok: false,
      message: "Séjour minimum : de 1 à 365 nuits.",
    });
    expect(validerSaisieParametrage({ bienIds: ["a"], tarifStandard: -3 })).toEqual({
      ok: false,
      message: "Tarif standard : entier de 1 à 100000 €.",
    });
  });
});

describe("appliquerSaisie", () => {
  it("ajoute, change et retire des jours sans toucher aux autres champs", () => {
    const avant = { sejourMinimum: 3, majorationsJour: { samedi: 20, vendredi: 10 } };
    expect(
      appliquerSaisie(avant, { bienIds: ["a"], majorations: { dimanche: 20, vendredi: null } }),
    ).toEqual({ sejourMinimum: 3, majorationsJour: { samedi: 20, dimanche: 20 } });
    expect(appliquerSaisie(undefined, { bienIds: ["a"], sejourMinimum: 2 })).toEqual({
      sejourMinimum: 2,
      majorationsJour: {},
    });
  });
});

describe("plusieurs logements cochés", () => {
  const a = parametrageDuBien(150, {
    sejourMinimum: 2,
    majorationsJour: { samedi: 20, dimanche: 20 },
  });
  const b = parametrageDuBien(120, { sejourMinimum: 2, majorationsJour: { samedi: 20 } });

  it("valeur commune ou « Mixte »", () => {
    expect(valeurCommune([2, 2])).toBe(2);
    expect(valeurCommune([150, 120])).toBeNull();
    expect(valeurCommune([])).toBeNull();
  });

  it("jours actifs, inactifs ou mixtes", () => {
    const etats = etatsJours([a, b]);
    expect(etats.samedi).toBe("actif");
    expect(etats.dimanche).toBe("mixte");
    expect(etats.lundi).toBe("inactif");
    expect(etatsJours([]).samedi).toBe("inactif");
  });

  it("pourcentage commun", () => {
    expect(pourcentageCommun([a, b])).toBe(20);
    expect(
      pourcentageCommun([
        a,
        parametrageDuBien(1, { sejourMinimum: 1, majorationsJour: { lundi: 5 } }),
      ]),
    ).toBeNull();
    expect(pourcentageCommun([parametrageDuBien(100)])).toBeNull();
  });
});

describe("affichage", () => {
  it("formate les pourcentages", () => {
    expect(formaterMajoration(20)).toBe("+20 %");
    expect(formaterMajoration(-10)).toBe("−10 %");
    expect(formaterMajoration(12.5)).toBe("+12,5 %");
  });

  it("résume le paramétrage sous le nom du logement", () => {
    expect(
      resumeParametrage(
        parametrageDuBien(150, {
          sejourMinimum: 2,
          majorationsJour: { dimanche: 20, samedi: 20, lundi: -10 },
        }),
      ),
    ).toBe("Min. 2 nuits · Lun −10 % · Sam, Dim +20 %");
    expect(resumeParametrage(parametrageDuBien(150))).toBe("");
  });

  it("message de la maquette", () => {
    expect(messageEnregistrement({ bienIds: ["a"], sejourMinimum: 4 })).toBe(
      "Séjour minimum enregistré : 4 nuits · 1 logement.",
    );
    expect(messageEnregistrement({ bienIds: ["a", "b"], sejourMinimum: 1 })).toBe(
      "Séjour minimum enregistré : 1 nuit · 2 logements.",
    );
    expect(messageEnregistrement({ bienIds: ["a"], tarifStandard: 150 })).toBe(
      "Tarif standard enregistré : 150 € · 1 logement.",
    );
    expect(
      messageEnregistrement({ bienIds: ["a"], majorations: { dimanche: 20, samedi: 20 } }),
    ).toBe("Tarifs spéciaux enregistrés : Sam, Dim +20 % · 1 logement.");
    expect(messageEnregistrement({ bienIds: ["a"], majorations: { lundi: null } })).toBe(
      "Tarif spécial retiré : Lun · 1 logement.",
    );
  });
});

describe("prixAvecMajoration (onglet Tarifs)", () => {
  const maj = { samedi: 20, dimanche: 20 };
  it("ajoute la majoration du jour quand aucune règle ne s'applique", () => {
    expect(prixAvecMajoration({ prix: 150, base: 150, variation: 0 }, maj, "2027-05-08")).toEqual({
      prix: 180,
      majoration: 20,
    });
    expect(prixAvecMajoration({ prix: 150, base: 150, variation: 0 }, maj, "2027-05-10")).toEqual({
      prix: 150,
      majoration: null,
    });
  });

  it("une règle de période garde son prix (le % part du standard, comme le moteur)", () => {
    expect(
      prixAvecMajoration({ prix: 210, base: 150, variation: 40, regle: {} }, maj, "2027-05-08"),
    ).toEqual({ prix: 210, majoration: null });
  });

  it("arrondi du moteur et logement non tarifé", () => {
    expect(
      prixAvecMajoration({ prix: 125, base: 125, variation: 0 }, { samedi: 10 }, "2027-05-08"),
    ).toEqual({ prix: 138, majoration: 10 });
    expect(prixAvecMajoration({ prix: 0, base: 0, variation: 0 }, maj, "2027-05-08")).toEqual({
      prix: 0,
      majoration: null,
    });
  });
});
