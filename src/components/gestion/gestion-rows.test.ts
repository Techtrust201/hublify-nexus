import { describe, expect, it } from "vitest";
import { etatVide } from "@/data/etat-session";
import {
  CONFIG_CATEGORIES_GESTION,
  construireLignesGestion,
  decalerMoisGestion,
  filtrerEtTrierLignesGestion,
  vueVersCategorieGestion,
} from "./gestion-rows";

describe("vueVersCategorieGestion", () => {
  it("mappe les 6 sous-pages de Gestion", () => {
    expect(vueVersCategorieGestion("residents", "locataires")).toBe("occupants");
    expect(vueVersCategorieGestion("residents", "voyageurs")).toBe("occupants");
    expect(vueVersCategorieGestion("residents", "prestataires")).toBe("prestataires");
    expect(vueVersCategorieGestion("etats")).toBe("edl");
    expect(vueVersCategorieGestion("logements")).toBe("logements");
    expect(vueVersCategorieGestion("proprio")).toBe("proprietaires");
    expect(vueVersCategorieGestion("fiches")).toBe("acces");
    expect(vueVersCategorieGestion("hub")).toBeNull();
  });
});

describe("CONFIG_CATEGORIES_GESTION", () => {
  it("respecte exactement les 6 titres de la maquette", () => {
    expect(CONFIG_CATEGORIES_GESTION.occupants.titre).toBe("Gestion - Occupants logements");
    expect(CONFIG_CATEGORIES_GESTION.edl.titre).toBe("Gestion - États des lieux, Inventaire");
    expect(CONFIG_CATEGORIES_GESTION.logements.titre).toBe("Gestion - Documents logements");
    expect(CONFIG_CATEGORIES_GESTION.prestataires.titre).toBe("Gestion - Prestataires");
    expect(CONFIG_CATEGORIES_GESTION.proprietaires.titre).toBe("Gestion - Propriétaire");
    expect(CONFIG_CATEGORIES_GESTION.acces.titre).toBe("Gestion - Accès");
  });
});

describe("construireLignesGestion", () => {
  it("retourne 0 ligne sur une base vide (zéro fausse donnée de démo)", () => {
    const vide = etatVide();
    for (const cat of [
      "occupants",
      "edl",
      "logements",
      "prestataires",
      "proprietaires",
      "acces",
    ] as const) {
      expect(construireLignesGestion(cat, vide, "2026-12-24", "Hugo")).toEqual([]);
    }
  });

  it("construit et filtre les lignes réelles par catégorie, mois et recherche", () => {
    const s = etatVide();
    s.biens = [{ id: "b1", nom: "Croisette", baseNuit: 150, proprietaire: "Claire Morel" }];
    s.occupants = [
      {
        id: "o1",
        nom: "Thomas Bernard",
        initiales: "TB",
        type: "Locataire",
        logement: "Croisette",
        telephone: "",
        email: "tb@test.fr",
        arrivee: "2026-12-01",
        statut: "Actif",
      },
    ];
    s.edl = [
      {
        id: "ed1",
        logement: "Croisette",
        type: "Entrée",
        occupant: "Thomas Bernard",
        date: "2026-12-01",
        pieces: [],
      },
    ];
    s.prestataires = [
      {
        id: "p1",
        nom: "Clean Riviera",
        categorie: "Ménage",
        telephone: "",
        email: "",
        ville: "Cannes",
        actif: true,
        note: 5,
      },
    ];
    s.documents = [
      {
        id: "d1",
        titre: "Instructions d’accès — Croisette",
        type: "Instructions d’accès",
        filtre: "Instructions d’accès",
        logement: "Croisette",
        date: "2026-12-05",
        taille: "—",
        modifiePar: "Hugo",
        photos: 2,
        vue: "logements",
      },
    ];

    const occ = construireLignesGestion("occupants", s, "2026-12-24", "Hugo");
    expect(occ).toHaveLength(1);
    expect(occ[0]?.filtre).toBe("loc");

    const edl = construireLignesGestion("edl", s, "2026-12-24", "Hugo");
    expect(edl).toHaveLength(1);
    expect(edl[0]?.filtre).toBe("ee");

    const presta = construireLignesGestion("prestataires", s, "2026-12-24", "Hugo");
    expect(presta).toHaveLength(1);
    expect(presta[0]?.who).toBe("Clean Riviera");

    const proprio = construireLignesGestion("proprietaires", s, "2026-12-24", "Hugo");
    expect(proprio).toHaveLength(1);
    expect(proprio[0]?.who).toBe("Claire Morel");

    const acces = construireLignesGestion("acces", s, "2026-12-24", "Hugo");
    expect(acces).toHaveLength(1);
    expect(acces[0]?.photos).toBe(2);

    const filtreeMois = filtrerEtTrierLignesGestion(
      "acces",
      acces,
      { recherche: "croisette", filtresActifs: ["fa"], mois: "12", annee: "2026", triDate: 1 },
      "2026-12-24",
    );
    expect(filtreeMois).toHaveLength(1);

    const horsMois = filtrerEtTrierLignesGestion(
      "acces",
      acces,
      { recherche: "", filtresActifs: [], mois: "11", annee: "2026", triDate: 1 },
      "2026-12-24",
    );
    expect(horsMois).toHaveLength(0);
  });
});

describe("decalerMoisGestion", () => {
  it("passe correctement d'une année à l'autre", () => {
    expect(decalerMoisGestion("2026", "12", 1, "2026-12-24")).toEqual({
      annee: "2027",
      mois: "01",
    });
    expect(decalerMoisGestion("2026", "01", -1, "2026-12-24")).toEqual({
      annee: "2025",
      mois: "12",
    });
  });
});
