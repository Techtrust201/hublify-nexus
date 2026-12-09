import type { RegleTarif, TypeModifTarif, TypeRegle } from "@/data/planning-mo1";
import { decalerJour, ecartJours, estJourValide } from "@/lib/poignees-periode";

/**
 * Tarifs T4 : règle tarifaire de période (maquette Yannick, vidéo 2, 04:45 à 05:23).
 *
 * Panneau « Règle tarifaire » : logements, première nuit et départ (non inclus), prix fixe par
 * nuit OU ajustement en % du tarif standard, séjour minimum propre à la période, couleur et nom.
 * Le calcul du prix reste celui du moteur T1 (`regleDepuisRegleTarif`) : ce module ne fait que
 * valider la saisie et la traduire en lignes de `public.regles`.
 *
 * Choix par défaut (à confirmer par Yannick) :
 * - la colonne `biens` ne connaît que « tous » ou UN logement : plusieurs logements cochés
 *   donnent une règle par logement (même nom, mêmes valeurs) ; tous les logements cochés
 *   donnent une seule règle « tous » ;
 * - « Reporter en 2027 » décale les dates du panneau d'un an (le 29 février devient le 28) ;
 * - depuis un événement spécial (bornes incluses), la période couvre chaque jour de
 *   l'événement : première nuit = premier jour, départ = lendemain du dernier jour ;
 * - « Sauvegarder la modification de la règle » coché : la règle choisie dans « Partir d'une
 *   règle enregistrée » est modifiée ; décoché : une nouvelle règle est créée à partir d'elle.
 */

export type ModeRegle = "fixe" | "ajustement";
/** Écarts lot 2 : unité de l'ajustement (« cliquez sur l'unité pour passer de € à % »). */
export type UniteAjustement = "%" | "€";
export const MONTANT_REGLE_MAX = 100_000;

export const COULEURS_REGLE = [
  "#ef8f8f",
  "#f3b38f",
  "#ecd26b",
  "#addf98",
  "#94dccb",
  "#a6c8f2",
  "#b9aef0",
  "#dca3e8",
  "#e88fb6",
  "#c8b39c",
  "#a9adb9",
  "#7f8ad9",
] as const;

export const COULEUR_REGLE_DEFAUT = "#e88fb6";
export const PRIX_FIXE_MAX = 100_000;
export const SEJOUR_MINIMUM_REGLE_MAX = 365;
export const NUITS_REGLE_MAX = 1000;
export const NOM_REGLE_MAX = 80;
export const POURCENTAGE_REGLE_DEFAUT = 20;
export const NOM_REGLE_DEFAUT = "Règle tarifaire";

export type SaisieRegle = {
  nom: string;
  bienIds: string[];
  /** Première nuit (incluse). */
  debut: string;
  /** Jour de départ (non inclus) : la dernière nuit est la veille. */
  depart: string;
  mode: ModeRegle;
  prixFixe: number | null;
  pourcentage: number | null;
  /** Écarts lot 2 : « € » = `montant` euros ajoutés (signé) ; absent ou « % » = `pourcentage`. */
  unite?: UniteAjustement;
  montant?: number | null;
  /** `null` : le séjour minimum du logement s'applique. */
  sejourMinimum: number | null;
  couleur: string | null;
  type: TypeRegle;
};

export type RegleValide = SaisieRegle & { nuits: number };

export type ValidationRegle = { ok: true; valeur: RegleValide } | { ok: false; message: string };

function estEntier(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

export function nuitsRegle(debut: string, depart: string): number {
  if (!estJourValide(debut) || !estJourValide(depart)) return 0;
  return Math.max(0, ecartJours(debut, depart));
}

export function libelleAppliquer(nuits: number): string {
  return `Appliquer · ${nuits} nuitée${nuits > 1 ? "s" : ""}`;
}

export function validerSaisieRegle(s: SaisieRegle): ValidationRegle {
  const bienIds = [...new Set(s.bienIds.filter((id) => typeof id === "string" && id))];
  if (bienIds.length === 0) return { ok: false, message: "Choisissez au moins un logement." };
  if (!estJourValide(s.debut) || !estJourValide(s.depart)) {
    return { ok: false, message: "Indiquez la première nuit et le jour de départ." };
  }
  const nuits = nuitsRegle(s.debut, s.depart);
  if (nuits < 1) {
    return { ok: false, message: "Le départ doit être au moins le lendemain de la première nuit." };
  }
  if (nuits > NUITS_REGLE_MAX) {
    return { ok: false, message: `Une règle couvre au plus ${NUITS_REGLE_MAX} nuits.` };
  }
  if (s.mode === "fixe") {
    if (!estEntier(s.prixFixe, 1, PRIX_FIXE_MAX)) {
      return {
        ok: false,
        message: `Le tarif par nuit doit être un entier de 1 à ${PRIX_FIXE_MAX} €.`,
      };
    }
  } else if (s.unite === "€") {
    if (!estEntier(s.montant, -MONTANT_REGLE_MAX, MONTANT_REGLE_MAX) || s.montant === 0) {
      return {
        ok: false,
        message: "L'ajustement en euros doit être un entier non nul (ex. +30 € ou −20 € la nuit).",
      };
    }
  } else if (!estEntier(s.pourcentage, -99, 1000)) {
    return { ok: false, message: "L'ajustement doit être un entier entre −99 % et +1 000 %." };
  }
  if (s.sejourMinimum !== null && !estEntier(s.sejourMinimum, 1, SEJOUR_MINIMUM_REGLE_MAX)) {
    return {
      ok: false,
      message: `Le séjour minimum doit être de 1 à ${SEJOUR_MINIMUM_REGLE_MAX} nuits.`,
    };
  }
  if (s.couleur !== null && !/^#[0-9a-f]{6}$/.test(s.couleur)) {
    return { ok: false, message: "Couleur invalide." };
  }
  const nom = s.nom.trim().slice(0, NOM_REGLE_MAX) || NOM_REGLE_DEFAUT;
  return { ok: true, valeur: { ...s, nom, bienIds, nuits } };
}

/** Mode enregistré : « fixe », ou majoration / réduction selon le signe du pourcentage. */
export function modifDe(v: Pick<SaisieRegle, "mode" | "pourcentage" | "unite">): TypeModifTarif {
  if (v.mode === "fixe") return "fixe";
  if (v.unite === "€") return "montant";
  return (v.pourcentage ?? 0) < 0 ? "reduction" : "majoration";
}

/** Valeurs communes de la règle (sans id, ensemble ni logement). */
function champsRegle(v: RegleValide) {
  const fixe = v.mode === "fixe";
  const enMontant = !fixe && v.unite === "€";
  return {
    nom: v.nom,
    type: v.type,
    debut: v.debut,
    fin: v.depart,
    nuits: v.nuits,
    variation: fixe || enMontant ? 0 : (v.pourcentage as number),
    modif: modifDe(v),
    ...(fixe ? { prixFixe: v.prixFixe as number } : {}),
    ...(enMontant ? { montant: v.montant as number } : {}),
    ...(v.sejourMinimum !== null ? { sejourMinimum: v.sejourMinimum } : {}),
    ...(v.couleur !== null ? { couleur: v.couleur } : {}),
  };
}

/** « tous » si chaque logement du compte est coché (et qu'il y en a plus d'un), sinon la liste. */
export function ciblesRegle(bienIds: readonly string[], tousLesBiens: readonly string[]): string[] {
  const coches = new Set(bienIds);
  const tous =
    tousLesBiens.length > 1 &&
    tousLesBiens.every((id) => coches.has(id)) &&
    coches.size === tousLesBiens.length;
  return tous ? ["tous"] : [...bienIds];
}

export type ResultatRegles = {
  ajouts: RegleTarif[];
  /** Règle existante modifiée (« Sauvegarder la modification de la règle »). */
  modification: RegleTarif | null;
};

export function construireRegles(
  v: RegleValide,
  options: {
    tousLesBiens: readonly string[];
    ensembleId: string;
    maintenant: number;
    existante?: RegleTarif | null;
    /** Migration 036 en base : la colonne `montant` peut être effacée. */
    montantDisponible?: boolean;
  },
): ResultatRegles {
  const cibles = ciblesRegle(v.bienIds, options.tousLesBiens);
  const champs = champsRegle(v);
  const nouvelle = (biens: string, i: number): RegleTarif => ({
    id: `rg-${options.maintenant}-${i}`,
    ensembleId: options.ensembleId,
    biens,
    ...champs,
  });
  if (options.existante) {
    const [premiere, ...autres] = cibles;
    // `null` explicite : la base efface l'ancienne valeur (un champ absent n'est pas écrit).
    return {
      modification: {
        ...options.existante,
        prixFixe: null,
        ...(options.montantDisponible ? { montant: null } : {}),
        sejourMinimum: null,
        couleur: null,
        ...champs,
        biens: premiere as string,
      },
      ajouts: autres.map((b, i) => nouvelle(b, i)),
    };
  }
  return { modification: null, ajouts: cibles.map((b, i) => nouvelle(b, i)) };
}

/** Applique le résultat à la liste des règles du compte. */
export function appliquerRegles(regles: readonly RegleTarif[], r: ResultatRegles): RegleTarif[] {
  const modifiees = r.modification
    ? regles.map((x) => (x.id === r.modification?.id ? (r.modification as RegleTarif) : x))
    : [...regles];
  return [...modifiees, ...r.ajouts];
}

/** Décale une date d'un an (le 29 février devient le 28). */
export function anneeSuivante(iso: string): string {
  const [a, m, j] = iso.split("-") as [string, string, string];
  const annee = Number(a) + 1;
  const bissextile = (annee % 4 === 0 && annee % 100 !== 0) || annee % 400 === 0;
  const jour = m === "02" && j === "29" && !bissextile ? "28" : j;
  return `${annee}-${m}-${jour}`;
}

/** « Reporter en 2027 » : les mêmes dates l'année suivante. */
export function reporterAnneeSuivante<T extends { debut: string; depart: string }>(s: T): T {
  if (!estJourValide(s.debut) || !estJourValide(s.depart)) return s;
  return { ...s, debut: anneeSuivante(s.debut), depart: anneeSuivante(s.depart) };
}

export function anneeDuReport(debut: string): number {
  const a = Number(debut.slice(0, 4));
  return (Number.isFinite(a) && a > 0 ? a : new Date().getFullYear()) + 1;
}

/** Préremplit le panneau depuis une règle enregistrée (« Partir d'une règle enregistrée »). */
export function saisieDepuisRegle(r: RegleTarif, tousLesBiens: readonly string[]): SaisieRegle {
  const fixe = r.modif === "fixe" && typeof r.prixFixe === "number" && r.prixFixe > 0;
  const enMontant = r.modif === "montant" && typeof r.montant === "number" && r.montant !== 0;
  return {
    nom: r.nom,
    bienIds: r.biens === "tous" ? [...tousLesBiens] : [r.biens],
    debut: r.debut,
    depart: r.fin > r.debut ? r.fin : decalerJour(r.debut, 1),
    mode: fixe ? "fixe" : "ajustement",
    prixFixe: fixe ? (r.prixFixe as number) : null,
    pourcentage: fixe || enMontant ? POURCENTAGE_REGLE_DEFAUT : r.variation,
    unite: enMontant ? "€" : "%",
    montant: enMontant ? (r.montant as number) : null,
    sejourMinimum: r.sejourMinimum ?? null,
    couleur: r.couleur ?? null,
    type: r.type,
  };
}

/** Préremplissage depuis un événement spécial (bornes incluses) : chaque jour de l'événement. */
export function periodeDepuisEvenement(e: { debut: string; fin: string }) {
  return { debut: e.debut, depart: decalerJour(e.fin, 1) };
}

/** Préremplissage depuis la sélection T3 (nuits incluses). */
export function periodeDepuisSelection(p: { debut: string; fin: string }) {
  return { debut: p.debut, depart: decalerJour(p.fin, 1) };
}

/** Message de confirmation après « Appliquer ». */
export function messageRegle(v: RegleValide, r: ResultatRegles): string {
  const n = r.ajouts.length + (r.modification ? 1 : 0);
  const quoi =
    v.mode === "fixe"
      ? `${v.prixFixe} € la nuit`
      : v.unite === "€"
        ? `${(v.montant as number) > 0 ? "+" : "−"}${Math.abs(v.montant as number)} € la nuit`
        : `${(v.pourcentage as number) > 0 ? "+" : ""}${v.pourcentage} %`;
  const verbe = r.modification ? "modifiée" : n > 1 ? `créée pour ${n} logements` : "créée";
  return `Règle « ${v.nom} » ${verbe} : ${quoi}, ${v.nuits} nuitée${v.nuits > 1 ? "s" : ""}.`;
}
