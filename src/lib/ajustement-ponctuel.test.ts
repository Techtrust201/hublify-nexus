import { describe, expect, it } from "vitest";
import {
  ajustementsMoteur,
  appliquerSaisieAjustement,
  caseSelectionnee,
  cliquerCase,
  formaterAjustement,
  libelleSelection,
  messageAjustement,
  nuitsDeLaPlage,
  plageSelection,
  validerSaisieAjustement,
} from "@/lib/ajustement-ponctuel";
import { calculerNuits } from "@/lib/moteur-tarifs";

describe("nuits et format du moteur", () => {
  it("liste les nuits incluses, même au changement d'heure", () => {
    expect(nuitsDeLaPlage("2027-03-27", "2027-03-29")).toEqual([
      "2027-03-27",
      "2027-03-28",
      "2027-03-29",
    ]);
    expect(nuitsDeLaPlage("2027-05-15", "2027-05-13")).toEqual([]);
  });

  it("une entrée d'une nuit par jour ajusté ; 198 € à −10 % donne 178 € (exemple de la vidéo)", () => {
    const ajustements = ajustementsMoteur("californie", { "2027-05-13": -10, "2027-05-14": 0 });
    expect(ajustements).toEqual([
      {
        id: "californie-2027-05-13",
        bienId: "californie",
        debut: "2027-05-13",
        fin: "2027-05-13",
        pourcentage: -10,
      },
    ]);
    const nuits = calculerNuits(
      {
        bienId: "californie",
        parametrage: { tarifStandard: 198, sejourMinimum: 1, majorationsJour: {} },
        ajustements,
        aujourdhui: "2027-01-01",
      },
      "2027-05-12",
      "2027-05-13",
    );
    expect(nuits.map((n) => n.prix)).toEqual([198, 178]);
  });
});

describe("validerSaisieAjustement", () => {
  it("accepte −10 %, +15 % et le retrait", () => {
    expect(
      validerSaisieAjustement({
        bienIds: ["a", "a"],
        debut: "2027-05-13",
        fin: "2027-05-14",
        pourcentage: -10,
      }),
    ).toEqual({
      ok: true,
      valeur: { bienIds: ["a"], debut: "2027-05-13", fin: "2027-05-14", pourcentage: -10 },
    });
    expect(
      validerSaisieAjustement({
        bienIds: ["a"],
        debut: "2027-05-13",
        fin: "2027-05-13",
        pourcentage: 15,
      }).ok,
    ).toBe(true);
    expect(
      validerSaisieAjustement({
        bienIds: ["a"],
        debut: "2027-05-13",
        fin: "2027-05-13",
        pourcentage: null,
      }).ok,
    ).toBe(true);
  });

  it("refuse ce qui sort des bornes", () => {
    const base = { bienIds: ["a"], debut: "2027-05-13", fin: "2027-05-14", pourcentage: -10 };
    for (const c of [
      { ...base, bienIds: [] },
      { ...base, bienIds: [""] },
      { ...base, debut: "2027-13-01" },
      { ...base, debut: "2027-05-15" },
      { ...base, fin: "2028-05-14" },
      { ...base, pourcentage: 0 },
      { ...base, pourcentage: -100 },
      { ...base, pourcentage: 1001 },
      { ...base, pourcentage: "10" },
      null,
    ]) {
      expect(validerSaisieAjustement(c).ok, JSON.stringify(c)).toBe(false);
    }
  });
});

describe("appliquerSaisieAjustement", () => {
  it("remplace l'ajustement des nuits choisies et retire sur demande", () => {
    const etat = { a: { "2027-05-13": 5, "2027-05-20": 5 } };
    const apres = appliquerSaisieAjustement(etat, {
      bienIds: ["a", "b"],
      debut: "2027-05-13",
      fin: "2027-05-14",
      pourcentage: -10,
    });
    expect(apres).toEqual({
      a: { "2027-05-13": -10, "2027-05-14": -10, "2027-05-20": 5 },
      b: { "2027-05-13": -10, "2027-05-14": -10 },
    });
    expect(
      appliquerSaisieAjustement(apres, {
        bienIds: ["a"],
        debut: "2027-05-14",
        fin: "2027-05-20",
        pourcentage: null,
      })["a"],
    ).toEqual({ "2027-05-13": -10 });
    expect(etat.a).toEqual({ "2027-05-13": 5, "2027-05-20": 5 });
  });
});

describe("sélection dans la grille", () => {
  const ordre = ["croisette", "forville", "californie"];
  it("clic, extension (Maj), même case pour effacer", () => {
    const s1 = cliquerCase(null, { bienId: "californie", jour: "2027-05-13" }, false);
    const s2 = cliquerCase(s1, { bienId: "californie", jour: "2027-05-14" }, true);
    expect(plageSelection(s2, ordre)).toEqual({
      bienIds: ["californie"],
      debut: "2027-05-13",
      fin: "2027-05-14",
      nuits: 2,
    });
    expect(cliquerCase(s1, { bienId: "californie", jour: "2027-05-13" }, false)).toBeNull();
    // Sans Maj : nouvelle sélection.
    expect(cliquerCase(s2, { bienId: "forville", jour: "2027-05-01" }, false)).toEqual({
      ancre: { bienId: "forville", jour: "2027-05-01" },
      courant: { bienId: "forville", jour: "2027-05-01" },
    });
  });

  it("rectangle sur plusieurs logements, dans n'importe quel sens", () => {
    const s = {
      ancre: { bienId: "californie", jour: "2027-05-15" },
      courant: { bienId: "croisette", jour: "2027-05-13" },
    };
    const plage = plageSelection(s, ordre);
    expect(plage).toEqual({
      bienIds: ["croisette", "forville", "californie"],
      debut: "2027-05-13",
      fin: "2027-05-15",
      nuits: 3,
    });
    expect(caseSelectionnee(plage, { bienId: "forville", jour: "2027-05-14" })).toBe(true);
    expect(caseSelectionnee(plage, { bienId: "forville", jour: "2027-05-16" })).toBe(false);
    expect(plageSelection(s, ["autre"])).toBeNull();
    expect(plageSelection(null, ordre)).toBeNull();
  });
});

describe("textes de la maquette", () => {
  it("bandeau et confirmation", () => {
    const plage = { bienIds: ["californie"], debut: "2027-05-13", fin: "2027-05-14", nuits: 2 };
    expect(libelleSelection(plage, { californie: "Californie" })).toBe(
      "Californie 13 mai → 15 mai · 2 nuits",
    );
    expect(
      libelleSelection({ ...plage, bienIds: ["a", "b"], nuits: 1, fin: "2027-05-13" }, {}),
    ).toBe("2 logements 13 mai → 14 mai · 1 nuit");
    expect(messageAjustement({ ...plage, pourcentage: -10 })).toBe(
      "Promotion −10 % appliquée du 13 mai au 15 mai sur 1 logement.",
    );
    expect(messageAjustement({ ...plage, bienIds: ["a", "b"], pourcentage: 10 })).toBe(
      "Hausse +10 % appliquée du 13 mai au 15 mai sur 2 logements.",
    );
    expect(messageAjustement({ ...plage, pourcentage: null })).toBe(
      "Ajustement retiré du 13 mai au 15 mai sur 1 logement.",
    );
    expect(formaterAjustement(-12.5)).toBe("−12,5 %");
  });
});
