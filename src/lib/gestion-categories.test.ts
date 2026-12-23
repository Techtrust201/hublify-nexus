import { describe, expect, it } from "vitest";
import type { DocMo1 } from "@/data/documents-mo1";
import type { DossierEdl } from "@/data/edl-mo1";
import {
  CATEGORIES_GESTION,
  filtrerPieces,
  libelleNombreDocuments,
  piecesCategorie,
  rechercheDestination,
} from "@/lib/gestion-categories";

function doc(partiel: Partial<DocMo1> & Pick<DocMo1, "id" | "titre" | "vue">): DocMo1 {
  return {
    type: "",
    filtre: "Tous",
    logement: "Villa Lavandrix",
    date: "",
    taille: "—",
    modifiePar: "",
    photos: 0,
    ...partiel,
  };
}

const DOCUMENTS: DocMo1[] = [
  doc({ id: "a", titre: "Bail meublé — Jean Martin", vue: "residents", occupant: "locataires" }),
  doc({ id: "b", titre: "Contrat — Ménage Pro", vue: "residents", occupant: "prestataires" }),
  doc({ id: "c", titre: "Fiche d'accès — Villa Lavandrix", vue: "logements" }),
  doc({ id: "d", titre: "DPE 2026", vue: "logements" }),
  doc({ id: "e", titre: "Attestation de propriété", vue: "proprio" }),
];

const EDL: DossierEdl[] = [
  { id: "x", logement: "Villa Lavandrix", type: "Entrée", occupant: "", date: "", pieces: [] },
];

describe("CATEGORIES_GESTION", () => {
  it("suit l'ordre et les libellés de la maquette", () => {
    expect(CATEGORIES_GESTION.map((c) => c.titre)).toEqual([
      "Occupants logements",
      "États des lieux, Inventaire",
      "Documents logements",
      "Prestataires",
      "Propriétaires",
      "Gestion des accès",
    ]);
    expect(CATEGORIES_GESTION.every((c) => c.description.length > 0)).toBe(true);
  });
});

describe("piecesCategorie", () => {
  it("compte les vraies pièces de chaque catégorie", () => {
    const nombres = CATEGORIES_GESTION.map((c) => piecesCategorie(c.vue, DOCUMENTS, EDL).length);
    // occupants (sans prestataires), EDL, logements, prestataires, propriétaires, accès
    expect(nombres).toEqual([1, 1, 2, 1, 1, 1]);
  });

  it("titre un état des lieux par le logement quand l'occupant manque", () => {
    expect(piecesCategorie("etats", [], EDL)).toEqual([
      { id: "x", titre: "Entrée — Villa Lavandrix" },
    ]);
  });
});

describe("filtrerPieces", () => {
  const pieces = [
    { id: "1", titre: "État des lieux entrée" },
    { id: "2", titre: "DPE 2026" },
  ];

  it("renvoie tout sans recherche", () => {
    expect(filtrerPieces(pieces, "  ")).toHaveLength(2);
  });

  it("ignore la casse et les accents", () => {
    expect(filtrerPieces(pieces, "etat").map((p) => p.id)).toEqual(["1"]);
    expect(filtrerPieces(pieces, "dpe").map((p) => p.id)).toEqual(["2"]);
  });
});

describe("rechercheDestination", () => {
  it("garde les destinations des anciens liens", () => {
    const parId = Object.fromEntries(
      CATEGORIES_GESTION.map((c) => [c.id, rechercheDestination(c)]),
    );
    expect(parId).toEqual({
      occupants: { vue: "residents", onglet: "locataires" },
      etats: { vue: "etats" },
      logements: { vue: "logements" },
      prestataires: { vue: "residents", onglet: "prestataires" },
      proprietaires: { vue: "proprio" },
      acces: { vue: "fiches" },
    });
  });
});

describe("libelleNombreDocuments", () => {
  it("affiche le compteur de la maquette", () => {
    expect(libelleNombreDocuments(0)).toBe("0 document");
    expect(libelleNombreDocuments(1)).toBe("1 document");
    expect(libelleNombreDocuments(12)).toBe("12 documents");
  });
});
