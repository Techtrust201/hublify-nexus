import type { DocMo1, OngletResident, VueDocuments } from "@/data/documents-mo1";
import type { DossierEdl } from "@/data/edl-mo1";

export type IconeCategorieGestion =
  "occupants" | "etats" | "logements" | "prestataires" | "proprietaires" | "acces";

export type CategorieGestion = {
  id: IconeCategorieGestion;
  titre: string;
  description: string;
  vue: VueDocuments;
};

/** Les six cartes de /gestion, dans l'ordre de la maquette. */
export const CATEGORIES_GESTION: readonly CategorieGestion[] = [
  {
    id: "occupants",
    titre: "Occupants logements",
    description: "Baux, dossiers locataires, documents voyageurs",
    vue: "residents",
  },
  {
    id: "etats",
    titre: "États des lieux, Inventaire",
    description: "Inventaire logement, états des lieux entrée et sortie",
    vue: "etats",
  },
  {
    id: "logements",
    titre: "Documents logements",
    description: "Factures, diagnostics et divers documents",
    vue: "logements",
  },
  {
    id: "prestataires",
    titre: "Prestataires",
    description: "Rapports de prestation, factures, contrats",
    vue: "inventaire-presta",
  },
  {
    id: "proprietaires",
    titre: "Propriétaires",
    description: "Justificatifs, attestations de propriété, contrats de gestion",
    vue: "proprio",
  },
  {
    id: "acces",
    titre: "Gestion des accès",
    description: "Fiche d’accès logement, gestion clés et badges",
    vue: "fiches",
  },
];

export type PieceCategorie = { id: string; titre: string };

/** Pièces réellement enregistrées qui alimentent une catégorie. */
export function piecesCategorie(
  vue: VueDocuments,
  documents: readonly DocMo1[],
  edl: readonly DossierEdl[],
): PieceCategorie[] {
  if (vue === "etats") {
    return edl.map((dossier) => ({
      id: dossier.id,
      titre: `${dossier.type} — ${dossier.occupant || dossier.logement}`,
    }));
  }
  if (vue === "inventaire-presta") {
    return documents
      .filter((doc) => doc.occupant === "prestataires")
      .map((doc) => ({ id: doc.id, titre: doc.titre }));
  }
  if (vue === "fiches") {
    return documents
      .filter((doc) => /accès|acces|livret/i.test(doc.titre))
      .map((doc) => ({ id: doc.id, titre: doc.titre }));
  }
  return documents
    .filter((doc) => doc.vue === vue && !(vue === "residents" && doc.occupant === "prestataires"))
    .map((doc) => ({ id: doc.id, titre: doc.titre }));
}

/** Filtre insensible à la casse et aux accents, comme la recherche de l'en-tête. */
export function filtrerPieces(
  pieces: readonly PieceCategorie[],
  recherche: string,
): PieceCategorie[] {
  const terme = normaliser(recherche.trim());
  if (!terme) return [...pieces];
  return pieces.filter((piece) => normaliser(piece.titre).includes(terme));
}

function normaliser(texte: string) {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function libelleNombreDocuments(n: number) {
  return `${n} document${n > 1 ? "s" : ""}`;
}

/** Destination du bouton « Accéder aux documents », identique à l'ancien lien. */
export function rechercheDestination(categorie: Pick<CategorieGestion, "id" | "vue">): {
  vue?: VueDocuments;
  onglet?: OngletResident;
} {
  if (categorie.id === "prestataires") return { vue: "residents", onglet: "prestataires" };
  if (categorie.id === "occupants") return { vue: "residents", onglet: "locataires" };
  if (
    categorie.vue === "logements" ||
    categorie.vue === "proprio" ||
    categorie.vue === "fiches" ||
    categorie.vue === "etats"
  ) {
    return { vue: categorie.vue };
  }
  return {};
}
