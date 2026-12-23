import type { ItemInventaire } from "@/data/documents-mo1";
import {
  besoinStock,
  champsDe,
  lieuxDepuisSerie,
  verdictStock,
  type ChampsConsommable,
  type VerdictStock,
} from "@/lib/inventaire-maquette";

/** Inventaires (sous-onglets), dans l'ordre de la page Inventaire. */
export const INVENTAIRES = [
  { id: "1", slug: "consommables-1", label: "Inventaire consommables 1" },
  { id: "2", slug: "consommables-2", label: "Inventaire consommables 2" },
  { id: "conso", slug: "menage", label: "Consommables ménage" },
  { id: "linge", slug: "linge", label: "Linge de maison" },
] as const;

export type IdInventaire = (typeof INVENTAIRES)[number]["id"];

export function estIdInventaire(valeur: unknown): valeur is IdInventaire {
  return INVENTAIRES.some((i) => i.id === valeur);
}

/** Nom lisible dans l'URL (`?inventaire=linge`) : les identifiants « 1 » et « 2 » y seraient encodés entre guillemets. */
export function slugInventaire(id: IdInventaire): string {
  return INVENTAIRES.find((i) => i.id === id)?.slug ?? "consommables-1";
}

export function inventaireDepuisSlug(slug: unknown): IdInventaire | undefined {
  return INVENTAIRES.find((i) => i.slug === slug)?.id;
}

/** Droits utiles à la barre d'onglets des outils. */
export type DroitsOutils = {
  voirBiens: boolean;
  parametrer: boolean;
  voirDocs: boolean;
  messagerie: boolean;
};

export type OngletOutil = {
  id: string;
  titre: string;
  vers: string;
  hash?: string;
  search?: Record<string, string>;
};

const ONGLETS: ReadonlyArray<OngletOutil & { droit: keyof DroitsOutils | "tous" }> = [
  { id: "inventaire", titre: "Inventaire", vers: "/outils", droit: "voirBiens" },
  { id: "evenements", titre: "Événements spéciaux", vers: "/outils/evenements", droit: "tous" },
  { id: "upsells", titre: "Upsells", vers: "/outils/upsells", droit: "parametrer" },
  { id: "livrets", titre: "Livrets d'accueil, Visuels", vers: "/outils/livret", droit: "voirDocs" },
  {
    id: "automatisation",
    titre: "Automatisation des messages",
    vers: "/messagerie",
    search: { vue: "automatiques" },
    droit: "messagerie",
  },
  { id: "modeles", titre: "Modèle de documents", vers: "/outils/modeles", droit: "voirDocs" },
  { id: "price-lab", titre: "Price Lab", vers: "/outils/price-lab", droit: "tous" },
  { id: "timeline", titre: "Time line", vers: "/outils/timeline", droit: "voirDocs" },
];

/** Onglets de la maquette, limités aux droits du compte. */
export function ongletsOutils(droits: DroitsOutils): OngletOutil[] {
  return ONGLETS.filter((o) => o.droit === "tous" || droits[o.droit]).map(
    ({ droit: _droit, ...o }) => o,
  );
}

export type LigneInventaire = {
  id: string;
  marque: string;
  designation: string;
  /** Champ « Fournisseur » (migration 025) ; vide = non renseigné. */
  fournisseur: string;
  type: string;
  qte: number;
  seuil: number;
  emplacement: string;
  prixCentimes: number;
  lieuStockage: string;
  consommation: string;
  besoin: number;
  verdict: VerdictStock;
};

function normaliser(texte: string) {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** « 2 / voyageur » ou « Seuil 5 » ; « — » si l'article n'est pas suivi. */
export function libelleConsommation(champs: ChampsConsommable): string {
  if (champs.qteParOccupant > 0) return `${champs.qteParOccupant} / voyageur`;
  if (champs.seuil > 0) return `Seuil ${champs.seuil}`;
  return "—";
}

/** Voyageurs attendus sur les réservations non annulées (base du besoin de stock). */
export function voyageursAttendus(
  reservations: ReadonlyArray<{ statut: string; voyageurs?: number | null }>,
): number {
  return reservations
    .filter((r) => r.statut !== "Annulé")
    .reduce((n, r) => n + Math.max(0, r.voyageurs ?? 0), 0);
}

/** Ligne technique qui porte les lieux d'utilisation (même identifiant que la page Inventaire). */
export const ID_LIEUX_INVENTAIRE = "meta-lieux-inventaire";

function estMeta(i: ItemInventaire) {
  return i.id === ID_LIEUX_INVENTAIRE || i.etat === "meta";
}

/** Articles réels d'un inventaire, sans la ligne technique des lieux. */
function articles(items: readonly ItemInventaire[]) {
  return items.filter((i) => !estMeta(i));
}

/** « Relié à : » : logements assignés aux inventaires. */
export function lieuxRelies(items: readonly ItemInventaire[]): string[] {
  return lieuxDepuisSerie(items.find((i) => i.id === ID_LIEUX_INVENTAIRE)?.serie);
}

/** Lignes du tableau de la maquette pour un inventaire, filtrées par la recherche (produit, marque…). */
export function lignesInventaire(
  items: readonly ItemInventaire[],
  inventaire: IdInventaire,
  recherche: string,
  voyageurs: number,
): LigneInventaire[] {
  const q = normaliser(recherche.trim());
  return articles(items)
    .filter((i) => i.onglet === inventaire)
    .map((i) => {
      const champs = champsDe(i.serie);
      const besoin = besoinStock(champs, voyageurs);
      return {
        id: i.id,
        marque: champs.marque,
        designation: i.designation,
        fournisseur: i.fournisseur ?? "",
        type: champs.typeArticle,
        qte: i.qte,
        seuil: champs.seuil,
        emplacement: i.emplacement,
        prixCentimes: champs.prixCentimes,
        lieuStockage: champs.lieuStockage,
        consommation: libelleConsommation(champs),
        besoin,
        verdict: verdictStock(i.qte, besoin),
      };
    })
    .filter((l) => {
      if (!q) return true;
      return [l.designation, l.marque, l.fournisseur, l.type, l.emplacement, l.lieuStockage].some(
        (champ) => normaliser(champ).includes(q),
      );
    });
}

/** Articles de tous les inventaires dont le stock est sous le besoin. */
export function alertesStock(
  items: readonly ItemInventaire[],
  voyageurs: number,
): Array<LigneInventaire & { inventaire: string }> {
  return INVENTAIRES.flatMap((inv) =>
    lignesInventaire(items, inv.id, "", voyageurs)
      .filter((l) => l.verdict === "insuffisant")
      .map((l) => ({ ...l, inventaire: inv.label })),
  );
}

/**
 * Sous-onglets d'inventaire affichés sur /outils :
 * - Sur un compte neuf (sans articles dans les autres listes), seul « Inventaire consommables » apparaît (maquette).
 * - Dès qu'une autre liste contient des articles (ex. après ajout), son onglet apparaît aussi.
 */
export function inventairesVisibles(
  items: readonly ItemInventaire[],
): ReadonlyArray<{ id: IdInventaire; slug: string; label: string }> {
  const actifs = new Set<IdInventaire>(["1"]);
  for (const item of items) {
    if (estMeta(item)) continue;
    if (estIdInventaire(item.onglet)) actifs.add(item.onglet);
  }
  const seulementPrincipal = actifs.size === 1;
  return INVENTAIRES.filter((inv) => actifs.has(inv.id)).map((inv) =>
    seulementPrincipal && inv.id === "1" ? { ...inv, label: "Inventaire consommables" } : inv,
  );
}
