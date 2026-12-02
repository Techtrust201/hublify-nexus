import type { DocMo1 } from "@/data/documents-mo1";

/** Catégories du dialogue « Ajouter un document ». Prestataires suit le dossier
 *  Documents (vue residents + occupant), pas la galerie inventaire-presta. */
export const CATEGORIES_AJOUT_GESTION = [
  { id: "logements", libelle: "Documents logements", vue: "logements" },
  { id: "occupants", libelle: "Occupants logements", vue: "residents", occupant: "locataires" },
  { id: "prestataires", libelle: "Prestataires", vue: "residents", occupant: "prestataires" },
  { id: "proprietaires", libelle: "Propriétaires", vue: "proprio" },
] as const;

export function documentAjoute(input: {
  id: string;
  titre: string;
  categorieId: string;
  logement: string;
  date: string;
  modifiePar: string;
}): DocMo1 {
  const categorie =
    CATEGORIES_AJOUT_GESTION.find((c) => c.id === input.categorieId) ?? CATEGORIES_AJOUT_GESTION[0];
  return {
    id: input.id,
    titre: input.titre,
    type: categorie.libelle,
    filtre: "Tous",
    logement: input.logement,
    date: input.date,
    taille: "—",
    modifiePar: input.modifiePar,
    photos: 0,
    vue: categorie.vue,
    ...("occupant" in categorie ? { occupant: categorie.occupant } : {}),
  };
}
