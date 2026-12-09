import {
  JOURS_SEMAINE,
  SEJOUR_MINIMUM_MAX,
  appliquerPourcentage,
  jourSemaineDe,
  verifierConfiguration,
  type JourSemaine,
  type ParametrageAnnonce,
} from "@/lib/moteur-tarifs";

/**
 * Tarifs T2 : paramétrage de l'annonce (maquette Yannick, vidéo 2, 01:41 à 02:57).
 *
 * Pour un ou plusieurs logements cochés dans l'onglet Tarifs : tarif standard, séjour minimum
 * et majoration par jour de la semaine (« tarifs spéciaux », ex. +20 % samedi et dimanche).
 * Chaque changement s'enregistre seul, sans bouton « Appliquer ».
 *
 * Fonctions pures. Le format des valeurs est celui du moteur T1 (`ParametrageAnnonce` de
 * `moteur-tarifs.ts`), et la validation passe par `verifierConfiguration` : aucune règle n'est
 * réécrite ici. Stockage : `biens.base_nuit` (tarif standard), `biens.sejour_minimum` et
 * `biens.majorations_jour` (migration 031).
 *
 * Choix par défaut (à confirmer par Yannick) :
 * - plusieurs jours cochés partagent un seul pourcentage, comme dans la maquette (un champ
 *   « + 20 % » pour tous les jours allumés) ; changer le pourcentage le change pour ces jours ;
 * - pourcentage proposé quand rien n'est encore réglé : +20 % (valeur de l'écran ; Yannick
 *   dit « 10 % » à l'oral) ;
 * - logements cochés aux valeurs différentes : le champ reste vide (« Mixte ») et un jour
 *   n'est allumé que s'il l'est pour tous ; une saisie s'applique alors à tous ;
 * - une majoration de 0 % retire la majoration de ce jour ;
 * - tarif standard plafonné à 100 000 € la nuit (garde-fou de saisie).
 */

/** Jours dans l'ordre de la barre (lundi d'abord), avec l'abréviation de la maquette. */
export const JOURS_BARRE: readonly { jour: JourSemaine; court: string }[] = [
  { jour: "lundi", court: "Lun" },
  { jour: "mardi", court: "Mar" },
  { jour: "mercredi", court: "Mer" },
  { jour: "jeudi", court: "Jeu" },
  { jour: "vendredi", court: "Ven" },
  { jour: "samedi", court: "Sam" },
  { jour: "dimanche", court: "Dim" },
];

export const POURCENTAGE_PAR_DEFAUT = 20;
export const TARIF_STANDARD_MAX = 100_000;
export const LOGEMENTS_PAR_ENVOI_MAX = 500;

export type MajorationsJour = Partial<Record<JourSemaine, number>>;

/** Ce que la base garde par logement en plus de `base_nuit` (migration 031). */
export type ParametrageStocke = {
  sejourMinimum: number | null;
  majorationsJour: MajorationsJour;
};

function estJour(v: string): v is JourSemaine {
  return (JOURS_SEMAINE as readonly string[]).includes(v);
}

/** Lecture tolérante de `biens.majorations_jour` : ignore les clés et valeurs inattendues. */
export function normaliserMajorations(brut: unknown): MajorationsJour {
  if (!brut || typeof brut !== "object" || Array.isArray(brut)) return {};
  const sortie: MajorationsJour = {};
  for (const [jour, valeur] of Object.entries(brut as Record<string, unknown>)) {
    const n = typeof valeur === "string" ? Number(valeur) : valeur;
    if (estJour(jour) && typeof n === "number" && Number.isFinite(n) && n !== 0) {
      sortie[jour] = n;
    }
  }
  return sortie;
}

/** Paramétrage complet d'un logement, au format du moteur T1. */
export function parametrageDuBien(
  baseNuit: number,
  stocke?: ParametrageStocke,
): ParametrageAnnonce {
  return {
    tarifStandard: Number.isInteger(baseNuit) && baseNuit > 0 ? baseNuit : null,
    sejourMinimum: stocke?.sejourMinimum ?? 1,
    majorationsJour: { ...(stocke?.majorationsJour ?? {}) },
  };
}

// ---------------------------------------------------------------------------------------------
// Saisie (navigateur et serveur)

/** Un changement, pour un ou plusieurs logements. `null` dans `majorations` : retirer ce jour. */
export type SaisieParametrage = {
  bienIds: string[];
  tarifStandard?: number;
  sejourMinimum?: number;
  majorations?: Partial<Record<JourSemaine, number | null>>;
};

export type Validation = { ok: true; valeur: SaisieParametrage } | { ok: false; message: string };

/** Valide une saisie venue du réseau ; les bornes sont celles du moteur (`verifierConfiguration`). */
export function validerSaisieParametrage(entree: unknown): Validation {
  const s = (entree ?? {}) as Record<string, unknown>;
  const ids = s["bienIds"];
  if (
    !Array.isArray(ids) ||
    ids.length === 0 ||
    ids.length > LOGEMENTS_PAR_ENVOI_MAX ||
    !ids.every((id) => typeof id === "string" && id.length > 0 && id.length <= 200)
  ) {
    return { ok: false, message: "Cochez au moins un logement." };
  }
  const valeur: SaisieParametrage = { bienIds: [...new Set(ids as string[])] };

  const tarif = s["tarifStandard"];
  if (tarif !== undefined) {
    if (typeof tarif !== "number" || tarif > TARIF_STANDARD_MAX) {
      return { ok: false, message: `Tarif standard : entier de 1 à ${TARIF_STANDARD_MAX} €.` };
    }
    valeur.tarifStandard = tarif;
  }
  const sejour = s["sejourMinimum"];
  if (sejour !== undefined) {
    if (typeof sejour !== "number") {
      return { ok: false, message: `Séjour minimum : de 1 à ${SEJOUR_MINIMUM_MAX} nuits.` };
    }
    valeur.sejourMinimum = sejour;
  }
  const maj = s["majorations"];
  if (maj !== undefined) {
    if (!maj || typeof maj !== "object" || Array.isArray(maj)) {
      return { ok: false, message: "Tarifs spéciaux invalides." };
    }
    const propres: Partial<Record<JourSemaine, number | null>> = {};
    for (const [jour, v] of Object.entries(maj as Record<string, unknown>)) {
      if (!estJour(jour)) return { ok: false, message: `« ${jour} » n'est pas un jour.` };
      if (v === null || v === 0) propres[jour] = null;
      else if (typeof v === "number") propres[jour] = v;
      else return { ok: false, message: "Tarifs spéciaux : pourcentage invalide." };
    }
    if (Object.keys(propres).length === 0) {
      return { ok: false, message: "Tarifs spéciaux : aucun jour choisi." };
    }
    valeur.majorations = propres;
  }
  if (
    valeur.tarifStandard === undefined &&
    valeur.sejourMinimum === undefined &&
    valeur.majorations === undefined
  ) {
    return { ok: false, message: "Rien à enregistrer." };
  }

  // Bornes et formats : ceux du moteur T1, sans les recopier.
  const ajoutes: MajorationsJour = {};
  for (const [jour, v] of Object.entries(valeur.majorations ?? {})) {
    if (v !== null && v !== undefined) ajoutes[jour as JourSemaine] = v;
  }
  const erreurs = verifierConfiguration({
    bienId: "saisie",
    aujourdhui: "2000-01-01",
    parametrage: {
      tarifStandard: valeur.tarifStandard ?? null,
      sejourMinimum: valeur.sejourMinimum ?? 1,
      majorationsJour: ajoutes,
    },
  });
  if (erreurs.length > 0) {
    const e = erreurs[0] as string;
    if (e.startsWith("tarif standard")) {
      return { ok: false, message: `Tarif standard : entier de 1 à ${TARIF_STANDARD_MAX} €.` };
    }
    if (e.startsWith("séjour minimum")) {
      return { ok: false, message: `Séjour minimum : de 1 à ${SEJOUR_MINIMUM_MAX} nuits.` };
    }
    return { ok: false, message: "Tarifs spéciaux : pourcentage entre −99 % et +1000 %." };
  }
  return { ok: true, valeur };
}

/** Applique une saisie à un paramétrage stocké (mise à jour immédiate à l'écran). */
export function appliquerSaisie(
  avant: ParametrageStocke | undefined,
  saisie: SaisieParametrage,
): ParametrageStocke {
  const majorations: MajorationsJour = { ...(avant?.majorationsJour ?? {}) };
  for (const [jour, v] of Object.entries(saisie.majorations ?? {})) {
    if (v === null || v === undefined || v === 0) delete majorations[jour as JourSemaine];
    else majorations[jour as JourSemaine] = v;
  }
  return {
    sejourMinimum: saisie.sejourMinimum ?? avant?.sejourMinimum ?? null,
    majorationsJour: majorations,
  };
}

// ---------------------------------------------------------------------------------------------
// Plusieurs logements cochés

/** La valeur si tous les logements la partagent, sinon `null` (affichée « Mixte »). */
export function valeurCommune<T>(valeurs: readonly T[]): T | null {
  if (valeurs.length === 0) return null;
  const premiere = valeurs[0] as T;
  return valeurs.every((v) => v === premiere) ? premiere : null;
}

export type EtatJour = "actif" | "inactif" | "mixte";

/** Un jour est « actif » s'il a une majoration sur tous les logements cochés. */
export function etatsJours(
  parametrages: readonly ParametrageAnnonce[],
): Record<JourSemaine, EtatJour> {
  const etats = {} as Record<JourSemaine, EtatJour>;
  for (const jour of JOURS_SEMAINE) {
    const avec = parametrages.filter((p) => (p.majorationsJour[jour] ?? 0) !== 0).length;
    etats[jour] =
      parametrages.length > 0 && avec === parametrages.length
        ? "actif"
        : avec === 0
          ? "inactif"
          : "mixte";
  }
  return etats;
}

/** Pourcentage commun des jours majorés de tous les logements cochés, sinon `null`. */
export function pourcentageCommun(parametrages: readonly ParametrageAnnonce[]): number | null {
  const valeurs = parametrages.flatMap((p) =>
    Object.values(p.majorationsJour).filter((v): v is number => typeof v === "number" && v !== 0),
  );
  return valeurCommune(valeurs);
}

// ---------------------------------------------------------------------------------------------
// Affichage

/** « +20 % », « −10 % », « +12,5 % ». */
export function formaterMajoration(p: number): string {
  const texte = String(Math.abs(Math.round(p * 100) / 100)).replace(".", ",");
  return `${p < 0 ? "−" : "+"}${texte} %`;
}

function pluriel(n: number, mot: string) {
  return `${n} ${mot}${n > 1 ? "s" : ""}`;
}

/** Jours majorés dans l'ordre de la barre, groupés par pourcentage : « Sam, Dim +20 % ». */
export function resumeMajorations(majorations: MajorationsJour): string {
  const groupes = new Map<number, string[]>();
  for (const { jour, court } of JOURS_BARRE) {
    const v = majorations[jour];
    if (typeof v === "number" && v !== 0) groupes.set(v, [...(groupes.get(v) ?? []), court]);
  }
  return [...groupes]
    .map(([p, jours]) => `${jours.join(", ")} ${formaterMajoration(p)}`)
    .join(" · ");
}

/** Ligne sous le nom du logement : « Min. 2 nuits · Sam, Dim +20 % » (vide si rien). */
export function resumeParametrage(p: ParametrageAnnonce): string {
  const morceaux: string[] = [];
  if (p.sejourMinimum > 1) morceaux.push(`Min. ${pluriel(p.sejourMinimum, "nuit")}`);
  const maj = resumeMajorations(p.majorationsJour);
  if (maj) morceaux.push(maj);
  return morceaux.join(" · ");
}

/** Confirmation sombre après un enregistrement (maquette : « Séjour minimum enregistré : 4 nuits · 1 logement. »). */
export function messageEnregistrement(saisie: SaisieParametrage): string {
  const logements = pluriel(saisie.bienIds.length, "logement");
  if (saisie.sejourMinimum !== undefined) {
    return `Séjour minimum enregistré : ${pluriel(saisie.sejourMinimum, "nuit")} · ${logements}.`;
  }
  if (saisie.tarifStandard !== undefined) {
    return `Tarif standard enregistré : ${saisie.tarifStandard} € · ${logements}.`;
  }
  const maj = saisie.majorations ?? {};
  const ajoutes: MajorationsJour = {};
  const retires: string[] = [];
  for (const { jour, court } of JOURS_BARRE) {
    if (!(jour in maj)) continue;
    const v = maj[jour];
    if (v === null || v === undefined || v === 0) retires.push(court);
    else ajoutes[jour] = v;
  }
  const textes: string[] = [];
  const resume = resumeMajorations(ajoutes);
  if (resume) textes.push(`Tarifs spéciaux enregistrés : ${resume}`);
  if (retires.length > 0) {
    textes.push(
      `${retires.length > 1 ? "Tarifs spéciaux retirés" : "Tarif spécial retiré"} : ${retires.join(", ")}`,
    );
  }
  return `${textes.join(" · ")} · ${logements}.`;
}

/**
 * Prix affiché d'une nuit dans l'onglet Tarifs, en attendant que T3/T4 rebranchent la grille
 * sur le moteur : `prixDuJour` (règles existantes) reste la référence ; s'il n'applique aucune
 * règle à cette nuit, la majoration du jour de la semaine s'ajoute au tarif standard, avec
 * l'arrondi du moteur (`appliquerPourcentage`). Une nuit couverte par une règle de période
 * garde le prix de la règle, comme dans le moteur (le % d'une règle part du tarif standard).
 */
export function prixAvecMajoration(
  calcul: { prix: number; base: number; variation: number; regle?: unknown },
  majorations: MajorationsJour,
  jour: string,
): { prix: number; majoration: number | null } {
  if (calcul.regle || calcul.variation !== 0 || !(calcul.base > 0)) {
    return { prix: calcul.prix, majoration: null };
  }
  const m = majorations[jourSemaineDe(jour)];
  if (typeof m !== "number" || m === 0) return { prix: calcul.prix, majoration: null };
  return { prix: appliquerPourcentage(calcul.base, m), majoration: m };
}
