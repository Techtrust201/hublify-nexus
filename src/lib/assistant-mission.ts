import type { MissionMo1 } from "@/data/planning-mo1";
import { emojiMission } from "@/data/v1-metier";
import {
  JOURS_MAX_PRESTATION,
  ecrireDescription,
  heureAffichee,
  joursPrestation,
  lireMetaPrestation,
  plageValide,
  type AttributionPrestation,
  type MetaPrestation,
} from "@/lib/gestionnaire-planning";
import { decoderChoixAssigne, fusionnerMetaFenetre } from "@/lib/fenetre-mission";
import { decalerJour, ecartJours, estJourValide } from "@/lib/poignees-periode";

/**
 * Planning P6 : assistant « Configurer la mission ».
 * Maquette Yannick (Ménage, 6 étapes) : Logement → Période d'intervention → Literie →
 * Linge et consommables → Prestataire et paiement → Consignes (photo visible par le
 * prestataire). Les autres types restent en 4 étapes (Logement, Période, Prestataire,
 * Consignes). Une mission récurrente produit une série (un passage = une mission,
 * liées par `meta.serie`) ; on n'écrit pas une ligne par jour de la fenêtre d'intervention.
 */

export type TypeAssistantMission = MissionMo1["type"];

export const TYPES_ASSISTANT_MISSION: Array<{ id: TypeAssistantMission; label: string }> = [
  { id: "Maintenance", label: "Maintenance" },
  { id: "Menage", label: "Ménage" },
  { id: "Check-in", label: "Check-in" },
  { id: "Check-out", label: "Check-out" },
  { id: "Inventaire", label: "État des lieux" },
];

export const SOUS_TYPES_MAINTENANCE = [
  "Buanderie",
  "Plomberie",
  "Électricité",
  "Jardinage",
  "Entretien piscine",
  "Travaux",
] as const;

export const SOUS_TYPE_AUTRE = "__autre__";
export const HEURE_DEBUT_DEFAUT = "11:00";
export const HEURE_FIN_DEFAUT = "15:00";
export const DESCRIPTION_MAX = 200;
export const CONSIGNES_MAX = 2000;
export const SOUS_TYPE_MAX = 60;
export const TARIF_MAX = 100_000;
export const PHOTOS_MAX = 8;

export const JOURS_SEMAINE_COURTS = ["L", "M", "M", "J", "V", "S", "D"] as const;
export const JOURS_SEMAINE_LONGS = [
  "Lundi",
  "Mardi",
  "Mercredi",
  "Jeudi",
  "Vendredi",
  "Samedi",
  "Dimanche",
] as const;

export type FrequenceRecurrence = "7" | "14" | "M" | "P";
export const FREQUENCES_RECURRENCE: Array<{ id: FrequenceRecurrence; label: string }> = [
  { id: "7", label: "Chaque semaine" },
  { id: "14", label: "Toutes les 2 semaines" },
  { id: "M", label: "Chaque mois" },
  { id: "P", label: "Personnalisée…" },
];

export function aDesSousTypes(type: TypeAssistantMission) {
  return type === "Maintenance";
}

export function estMenage(type: TypeAssistantMission) {
  return type === "Menage";
}

export function nombreEtapes(type: TypeAssistantMission): 4 | 6 {
  return estMenage(type) ? 6 : 4;
}

export function libelleTypeMission(type: TypeAssistantMission) {
  return TYPES_ASSISTANT_MISSION.find((t) => t.id === type)?.label ?? type;
}

/** Titre de la fenêtre : « Configurer la mission · Ménage ». */
export function titreAssistant(type: TypeAssistantMission, sousType: string) {
  const propre = sousType.trim();
  return `Configurer la mission · ${aDesSousTypes(type) && propre ? propre : libelleTypeMission(type)}`;
}

export type SejourMission = {
  id: string;
  bienId: string;
  occupant: string;
  arrivee: string;
  depart: string;
  heureArrivee?: string | undefined;
  heureDepart?: string | undefined;
  statut?: string | undefined;
};

function actifs(sejours: readonly SejourMission[], bienId: string) {
  return sejours.filter((s) => s.bienId === bienId && s.statut !== "Annulé");
}

export function sejoursEnConflit(
  sejours: readonly SejourMission[],
  bienId: string,
  debut: string,
  fin: string,
): SejourMission[] {
  if (!estJourValide(debut) || !estJourValide(fin) || fin < debut) return [];
  return actifs(sejours, bienId).filter((s) => debut < s.depart && fin > s.arrivee);
}

export function sejoursEnLimite(
  sejours: readonly SejourMission[],
  bienId: string,
  debut: string,
  fin: string,
): Array<{ sejour: SejourMission; cote: "depart" | "arrivee" }> {
  if (!estJourValide(debut) || !estJourValide(fin) || fin < debut) return [];
  const sortie: Array<{ sejour: SejourMission; cote: "depart" | "arrivee" }> = [];
  for (const s of actifs(sejours, bienId)) {
    if (debut === s.depart) sortie.push({ sejour: s, cote: "depart" });
    else if (fin === s.arrivee) sortie.push({ sejour: s, cote: "arrivee" });
  }
  return sortie;
}

export type FenetreLibre = {
  debut: string;
  fin: string;
  heureDebut: string;
  heureFin: string;
  precedent: SejourMission;
  suivant: SejourMission | null;
};

/**
 * « Entre les deux réservations » (maquette) : cale le créneau après le départ précédent et
 * avant l'arrivée suivante. `null` s'il n'y a aucune réservation autour de la date → toast
 * « Aucune réservation autour de cette date. »
 */
export function creneauEntreReservations(
  sejours: readonly SejourMission[],
  bienId: string,
  autourDe: string,
): FenetreLibre | null {
  if (!estJourValide(autourDe)) return null;
  const liste = actifs(sejours, bienId).sort((a, b) => a.arrivee.localeCompare(b.arrivee));
  if (liste.length === 0) return null;
  // Date tombée pendant un séjour : on se cale après son départ.
  const precedent =
    liste.find((s) => s.arrivee < autourDe && autourDe < s.depart) ??
    [...liste].reverse().find((s) => s.depart <= autourDe) ??
    liste.find((s) => s.depart >= autourDe);
  if (!precedent) return null;
  const suivant = liste.find((s) => s !== precedent && s.arrivee >= precedent.depart) ?? null;
  const heureDebut =
    precedent.heureDepart && /^\d{2}:\d{2}$/.test(precedent.heureDepart)
      ? precedent.heureDepart
      : HEURE_DEBUT_DEFAUT;
  let heureFin = HEURE_FIN_DEFAUT;
  let fin = suivant ? suivant.arrivee : precedent.depart;
  const debut = precedent.depart;
  if (suivant) {
    const inn =
      suivant.heureArrivee && /^\d{2}:\d{2}$/.test(suivant.heureArrivee)
        ? suivant.heureArrivee
        : "16:00";
    if (suivant.arrivee === precedent.depart) {
      fin = debut;
      heureFin = avancerHeure(heureDebut, 60, inn, -30);
    } else {
      heureFin = reculerHeure(inn, 30);
    }
  } else {
    heureFin = "18:00";
  }
  if (nbJoursPeriode(debut, fin) > JOURS_MAX_PRESTATION) {
    fin = decalerJour(debut, JOURS_MAX_PRESTATION - 1);
  }
  return { debut, fin, heureDebut, heureFin, precedent, suivant };
}

/** Fenêtre libre large (sélection) : conserve le comportement historique pour les tests. */
export function fenetreEntreReservations(
  sejours: readonly SejourMission[],
  bienId: string,
  debut: string,
  fin: string,
): {
  debut: string;
  fin: string;
  precedent: SejourMission | null;
  suivant: SejourMission | null;
} | null {
  if (!estJourValide(debut) || !estJourValide(fin) || fin < debut) return null;
  if (sejoursEnConflit(sejours, bienId, debut, fin).length > 0) return null;
  let precedent: SejourMission | null = null;
  let suivant: SejourMission | null = null;
  for (const s of actifs(sejours, bienId)) {
    if (s.depart <= debut && (!precedent || s.depart > precedent.depart)) precedent = s;
    if (s.arrivee >= fin && (!suivant || s.arrivee < suivant.arrivee)) suivant = s;
  }
  let debutLibre = precedent ? precedent.depart : debut;
  let finLibre = suivant ? suivant.arrivee : fin;
  if (nbJoursPeriode(debutLibre, finLibre) > JOURS_MAX_PRESTATION) {
    debutLibre = debut;
    const plafond = decalerJour(debut, JOURS_MAX_PRESTATION - 1);
    finLibre = finLibre < plafond ? finLibre : plafond;
    if (finLibre < fin) finLibre = fin;
  }
  return { debut: debutLibre, fin: finLibre, precedent, suivant };
}

function minutes(h: string) {
  const [a, b] = h.split(":").map(Number) as [number, number];
  return a * 60 + b;
}
function formatMinutes(m: number) {
  const x = Math.max(0, Math.min(23 * 60 + 59, m));
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
}
function avancerHeure(base: string, plus: number, plafond: string, moinsPlafond: number) {
  return formatMinutes(Math.max(minutes(base) + plus, minutes(plafond) + moinsPlafond));
}
function reculerHeure(base: string, moins: number) {
  return formatMinutes(minutes(base) - moins);
}

export function sejoursLiables(
  sejours: readonly SejourMission[],
  bienId: string,
  debut: string,
  fin: string,
): SejourMission[] {
  return actifs(sejours, bienId).filter((s) => s.arrivee <= fin && s.depart >= debut);
}

export type PaiementAssistant = "" | AttributionPrestation;

export type LiterieSaisie = {
  /** Texte libre : configuration ou consignes de literie. */
  note: string;
  litsAPreparer: number | null;
};

export type LingeSaisie = {
  source: "logement" | "gestionnaire" | "prestataire";
  emplacement: string;
  sale: "laisser" | "emporter" | "blanchisserie";
  note: string;
};

export type PhotoBrouillon = {
  /** Identifiant local du brouillon (avant dépôt) ou id fichier déjà déposé. */
  id: string;
  nom: string;
  mime: string;
  base64: string;
};

export type SaisieAssistantMission = {
  bienId: string;
  type: TypeAssistantMission;
  sousType: string;
  description: string;
  debut: string;
  fin: string;
  heureDebut: string;
  heureFin: string;
  assigne: string;
  attribution: PaiementAssistant;
  tarif: string;
  /** Case « Pas de tarif proposé » (maquette). */
  pasDeTarif: boolean;
  reservationId: string;
  consignes: string;
  marketplace: boolean;
  literie: LiterieSaisie;
  linge: LingeSaisie;
  photos: PhotoBrouillon[];
  recurrente: boolean;
  frequence: FrequenceRecurrence;
  /** Récurrence personnalisée (frequence "P") : toutes les N unités, sur ces jours de la semaine. */
  intervalle: number;
  unite: UniteRecurrence;
  /** 1 = lundi … 7 = dimanche ; vide = le jour de début. */
  joursSemaine: number[];
  /** Unité mois : « le N du mois » (jour) ou « le Ne <jour de semaine> du mois » (rang). */
  modeMois: ModeMois;
  /** Unité mois, mode jour : 1 à 31 ; null = jour du début. */
  jourDuMois: number | null;
  /** Unité mois, mode rang : 1 à 5, ou -1 = dernier ; null = rang du jour de début. */
  rangDansMois: RangDansMois | null;
  /** Unité mois, mode rang : 1 = lundi … 7 = dimanche ; null = jour de semaine du début. */
  jourSemaineMois: number | null;
  /** Mois où le jour demandé n'existe pas (31, 5e mardi) : voir `SiJourAbsent`. */
  siJourAbsent: SiJourAbsent;
  /** AAAA-MM-JJ, inclus. */
  finRecurrence: string;
};

export type EtapeMission = 1 | 2 | 3 | 4 | 5 | 6;

/** Titres des étapes selon le type. */
export function titresEtapes(type: TypeAssistantMission): Record<EtapeMission, string> {
  if (estMenage(type)) {
    return {
      1: "Logement",
      2: "Période d'intervention",
      3: "Literie",
      4: "Linge et consommables",
      5: "Prestataire et paiement",
      6: "Consignes pour le prestataire",
    };
  }
  return {
    1: "Logement",
    2: "Période d'intervention",
    3: "Prestataire et paiement",
    4: "Consignes pour le prestataire",
    5: "",
    6: "",
  };
}

/** Mappe une étape affichée (1…N) vers la logique métier (Literie/Linge seulement en Ménage). */
export function etapeMetier(type: TypeAssistantMission, etape: EtapeMission): EtapeMission {
  if (estMenage(type)) return etape;
  if (etape === 3) return 5;
  if (etape === 4) return 6;
  return etape;
}

export function tarifSaisi(texte: string): number | null | "invalide" {
  const t = texte.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > TARIF_MAX) return "invalide";
  return Math.round(n * 100) / 100;
}

export function nbJoursPeriode(debut: string, fin: string) {
  if (!estJourValide(debut) || !estJourValide(fin) || fin < debut) return 0;
  return ecartJours(debut, fin) + 1;
}

const JOURS_FR = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"] as const;

function jourSemaine(iso: string) {
  return JOURS_FR[new Date(`${iso}T12:00:00Z`).getUTCDay()]!;
}

function court(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function ajouterMois(iso: string, mois: number) {
  const [a, m, j] = iso.split("-").map(Number) as [number, number, number];
  const d = new Date(Date.UTC(a, m - 1 + mois, j));
  // Si le jour n'existe pas (31 → février), on reste sur le dernier jour du mois cible.
  if (d.getUTCDate() !== j) d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

/**
 * Dates des passages d'une série : une date par occurrence (jour de début de la période),
 * jusqu'à `finRecurrence` inclus. Pas une ligne par jour de la fenêtre d'intervention.
 */
/**
 * Règle de récurrence générique : toutes les `intervalle` unités (jour, semaine, mois), sur un
 * ou plusieurs jours de la semaine (semaine) ou un jour du mois (mois, borné au dernier jour).
 * Les trois choix de la maquette (chaque semaine, toutes les 2 semaines, chaque mois) ne sont
 * que des raccourcis vers cette règle.
 */
export type UniteRecurrence = "jour" | "semaine" | "mois";
/** « le N du mois » ou « le Ne <jour de semaine> du mois ». */
export type ModeMois = "jour" | "rang";
/** 1er à 5e, ou -1 = le dernier du mois. */
export type RangDansMois = 1 | 2 | 3 | 4 | 5 | -1;
export const RANGS_DANS_MOIS: ReadonlyArray<{ id: RangDansMois; label: string }> = [
  { id: 1, label: "1er" },
  { id: 2, label: "2e" },
  { id: 3, label: "3e" },
  { id: 4, label: "4e" },
  { id: 5, label: "5e" },
  { id: -1, label: "dernier" },
];
/**
 * Mois où le jour demandé n'existe pas (le 31 en avril, le 29 en février d'une année non
 * bissextile, un 5e mardi) :
 * - « dernier » : le passage a lieu le dernier jour qui existe (le 30, le 28, le dernier mardi) ;
 * - « sauter » : pas de passage ce mois-là.
 * « dernier » est la valeur par défaut : une série de ménage ne perd pas de passage en silence.
 */
export type SiJourAbsent = "dernier" | "sauter";
export const SI_JOUR_ABSENT_DEFAUT: SiJourAbsent = "dernier";
export type RegleRecurrence = {
  unite: UniteRecurrence;
  /** Tous les N (1 = chaque, 2 = un sur deux…). */
  intervalle: number;
  /** Jours de la semaine retenus, 1 = lundi … 7 = dimanche (unité semaine). Vide = jour du début. */
  joursSemaine?: number[];
  /** Jour du mois (unité mois, mode jour). Absent = jour du début. */
  jourDuMois?: number;
  /** Unité mois : absent ou "jour" = le N du mois ; "rang" = le Ne jour de semaine du mois. */
  modeMois?: ModeMois;
  /** Mode rang : 1 à 5, -1 = dernier. Absent = rang du jour de début. */
  rang?: RangDansMois;
  /** Mode rang : 1 = lundi … 7 = dimanche. Absent = jour de semaine du début. */
  jourSemaine?: number;
  /** Absent = SI_JOUR_ABSENT_DEFAUT. */
  siJourAbsent?: SiJourAbsent;
};

/** Rang du jour dans son mois : 1 à 5 (le 1er au 7 = 1er, … le 29 au 31 = 5e). */
export function rangDuJour(iso: string): 1 | 2 | 3 | 4 | 5 {
  return Math.ceil(Number(iso.slice(8, 10)) / 7) as 1 | 2 | 3 | 4 | 5;
}

/** Vrai si `iso` est le dernier <jour de semaine> de son mois. */
export function estDernierDuMois(iso: string) {
  return decalerJour(iso, 7).slice(0, 7) !== iso.slice(0, 7);
}

function dernierJourDuMois(annee: number, mois0: number) {
  return new Date(Date.UTC(annee, mois0 + 1, 0)).getUTCDate();
}

/**
 * Date du passage d'un mois donné, ou null si le jour n'existe pas et que la règle dit
 * « sauter ». Mode jour : le N (borné au dernier jour si « dernier »). Mode rang : le Ne
 * <jour de semaine> ; -1 = le dernier ; un 5e absent devient le dernier si « dernier ».
 */
export function dateDuMois(
  annee: number,
  mois0: number,
  regle: Pick<RegleRecurrence, "modeMois" | "jourDuMois" | "rang" | "jourSemaine" | "siJourAbsent">,
  debut: string,
): string | null {
  const absent = regle.siJourAbsent ?? SI_JOUR_ABSENT_DEFAUT;
  const dernier = dernierJourDuMois(annee, mois0);
  const iso = (j: number) => new Date(Date.UTC(annee, mois0, j)).toISOString().slice(0, 10);
  if (regle.modeMois === "rang") {
    const js = regle.jourSemaine ?? jourSemaineIso(debut);
    const rang = regle.rang ?? rangDuJour(debut);
    // Premier <js> du mois.
    const premierJs = jourSemaineIso(iso(1));
    const premier = 1 + ((js - premierJs + 7) % 7);
    const dernierJs = premier + 7 * Math.floor((dernier - premier) / 7);
    if (rang === -1) return iso(dernierJs);
    const j = premier + 7 * (rang - 1);
    if (j <= dernier) return iso(j);
    return absent === "sauter" ? null : iso(dernierJs);
  }
  const jour = Math.max(1, Math.floor(regle.jourDuMois ?? Number(debut.slice(8, 10))));
  if (jour <= dernier) return iso(jour);
  return absent === "sauter" ? null : iso(dernier);
}

export function regleDepuisFrequence(frequence: FrequenceRecurrence): RegleRecurrence {
  if (frequence === "P") return { unite: "semaine", intervalle: 1 };
  if (frequence === "M") return { unite: "mois", intervalle: 1 };
  return { unite: "semaine", intervalle: frequence === "14" ? 2 : 1 };
}

/** 1 = lundi … 7 = dimanche. */
function jourSemaineIso(iso: string) {
  const j = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return j === 0 ? 7 : j;
}

function lundiDe(iso: string) {
  return decalerJour(iso, 1 - jourSemaineIso(iso));
}

/** Garde-fou : nombre maximal de passages d'une série. */
export const PASSAGES_MAX = 400;

/** Dates des passages selon une règle générique, du début à `finRecurrence` inclus. */
export function datesSelonRegle(
  debut: string,
  finRecurrence: string,
  regle: RegleRecurrence,
): string[] {
  if (!estJourValide(debut) || !estJourValide(finRecurrence) || finRecurrence < debut) return [];
  const n = Math.max(1, Math.floor(regle.intervalle) || 1);
  const dates: string[] = [];
  if (regle.unite === "jour") {
    for (let d = debut; d <= finRecurrence && dates.length < PASSAGES_MAX; d = decalerJour(d, n))
      dates.push(d);
    return dates;
  }
  if (regle.unite === "semaine") {
    const jours = [
      ...new Set(regle.joursSemaine?.length ? regle.joursSemaine : [jourSemaineIso(debut)]),
    ]
      .filter((j) => j >= 1 && j <= 7)
      .sort((a, b) => a - b);
    for (let lundi = lundiDe(debut); lundi <= finRecurrence; lundi = decalerJour(lundi, 7 * n)) {
      for (const j of jours) {
        const d = decalerJour(lundi, j - 1);
        if (d >= debut && d <= finRecurrence && dates.length < PASSAGES_MAX) dates.push(d);
      }
    }
    return dates;
  }
  const [a0, m0] = debut.split("-").map(Number) as [number, number];
  for (let k = 0; dates.length < PASSAGES_MAX; k += n) {
    const total = m0 - 1 + k;
    const annee = a0 + Math.floor(total / 12);
    const mois0 = total % 12;
    // Premier jour du mois au-delà de la fin : plus aucun passage possible.
    if (`${annee}-${String(mois0 + 1).padStart(2, "0")}-01` > finRecurrence) break;
    const d = dateDuMois(annee, mois0, regle, debut);
    if (d !== null && d > finRecurrence) break;
    if (d !== null && d >= debut) dates.push(d);
    if (k > 12 * 200) break;
  }
  return dates;
}

/** Règle effective d'une saisie : les raccourcis de la maquette ou la règle personnalisée. */
type ChampsRecurrence =
  | "frequence"
  | "intervalle"
  | "unite"
  | "joursSemaine"
  | "modeMois"
  | "jourDuMois"
  | "rangDansMois"
  | "jourSemaineMois"
  | "siJourAbsent";

export function regleDeSaisie(
  s: Pick<SaisieAssistantMission, "frequence" | "intervalle" | "unite" | "joursSemaine"> &
    Partial<Pick<SaisieAssistantMission, ChampsRecurrence>>,
): RegleRecurrence {
  if (s.frequence !== "P") return regleDepuisFrequence(s.frequence);
  if (s.unite === "mois") {
    const regle: RegleRecurrence = {
      unite: "mois",
      intervalle: s.intervalle,
      modeMois: s.modeMois ?? "jour",
      siJourAbsent: s.siJourAbsent ?? SI_JOUR_ABSENT_DEFAUT,
    };
    if (regle.modeMois === "rang") {
      if (s.rangDansMois != null) regle.rang = s.rangDansMois;
      if (s.jourSemaineMois != null) regle.jourSemaine = s.jourSemaineMois;
    } else if (s.jourDuMois != null) {
      regle.jourDuMois = s.jourDuMois;
    }
    return regle;
  }
  return { unite: s.unite, intervalle: s.intervalle, joursSemaine: s.joursSemaine };
}

/**
 * Le jour demandé manque-t-il dans au moins un mois de la série (31, 30, 29, 5e jour de
 * semaine) ? Sert à n'afficher le choix « si le jour n'existe pas » que lorsqu'il compte.
 */
export function jourParfoisAbsent(
  s: Pick<SaisieAssistantMission, "debut"> &
    Partial<Pick<SaisieAssistantMission, "modeMois" | "jourDuMois" | "rangDansMois">>,
) {
  if (!estJourValide(s.debut)) return false;
  if (s.modeMois === "rang") return (s.rangDansMois ?? rangDuJour(s.debut)) === 5;
  return (s.jourDuMois ?? Number(s.debut.slice(8, 10))) > 28;
}

export function datesRecurrence(
  debut: string,
  finRecurrence: string,
  frequence: FrequenceRecurrence,
): string[] {
  return datesSelonRegle(debut, finRecurrence, regleDepuisFrequence(frequence));
}

/** « le 2e mardi », « le dernier vendredi », « le 15 ». */
export function libelleJourDuMois(
  s: Pick<SaisieAssistantMission, "debut"> &
    Partial<
      Pick<SaisieAssistantMission, "modeMois" | "jourDuMois" | "rangDansMois" | "jourSemaineMois">
    >,
) {
  if (s.modeMois === "rang") {
    const rang = s.rangDansMois ?? rangDuJour(s.debut);
    const js = s.jourSemaineMois ?? jourSemaineIso(s.debut);
    const r = RANGS_DANS_MOIS.find((x) => x.id === rang)?.label ?? "";
    return `le ${r} ${JOURS_FR[js % 7]}`;
  }
  const j = s.jourDuMois ?? Number(s.debut.slice(8, 10));
  return `le ${j === 1 ? "1er" : j}`;
}

function libelleFrequence(
  s: Pick<SaisieAssistantMission, "debut" | "frequence" | "intervalle" | "unite" | "joursSemaine"> &
    Partial<Pick<SaisieAssistantMission, ChampsRecurrence>>,
) {
  if (s.frequence === "M") return `le ${Number(s.debut.slice(8))} de chaque mois`;
  if (s.frequence === "14") return `chaque ${jourSemaine(s.debut)} (une semaine sur deux)`;
  if (s.frequence === "7") return `chaque ${jourSemaine(s.debut)}`;
  const n = Math.max(1, Math.floor(s.intervalle) || 1);
  if (s.unite === "jour") return n === 1 ? "chaque jour" : `tous les ${n} jours`;
  if (s.unite === "mois") {
    const base = `${libelleJourDuMois(s)} ${n === 1 ? "de chaque mois" : `du mois, tous les ${n} mois`}`;
    if (!jourParfoisAbsent(s)) return base;
    const absent = s.siJourAbsent ?? SI_JOUR_ABSENT_DEFAUT;
    if (absent === "sauter") return `${base} (pas de passage les mois où ce jour n'existe pas)`;
    return `${base} (${
      s.modeMois === "rang" ? "à défaut, le dernier du mois" : "à défaut, le dernier jour du mois"
    })`;
  }
  const jours = (s.joursSemaine.length ? [...s.joursSemaine].sort() : [isoJourSemaine(s.debut)])
    .map((j) => JOURS_FR[j % 7]!)
    .join(", ");
  return `${n === 1 ? "chaque semaine" : `toutes les ${n} semaines`}, le ${jours}`;
}

function isoJourSemaine(iso: string) {
  const j = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return j === 0 ? 7 : j;
}

export function resumeRecurrence(
  s: Pick<
    SaisieAssistantMission,
    | "debut"
    | "fin"
    | "heureDebut"
    | "heureFin"
    | "frequence"
    | "intervalle"
    | "unite"
    | "joursSemaine"
    | "finRecurrence"
    | "recurrente"
  > &
    Partial<
      Pick<
        SaisieAssistantMission,
        "modeMois" | "jourDuMois" | "rangDansMois" | "jourSemaineMois" | "siJourAbsent"
      >
    >,
) {
  if (!s.recurrente) return "";
  const dates = datesSelonRegle(s.debut, s.finRecurrence, regleDeSaisie(s));
  if (dates.length === 0) return "";
  const freq = libelleFrequence(s);
  const finLib = court(s.finRecurrence);
  return `${dates.length} passage${dates.length > 1 ? "s" : ""} : ${freq}, de ${s.heureDebut} à ${s.heureFin}, du ${court(s.debut)} au ${finLib}. Chaque passage est une mission distincte, modifiable ou supprimable ; toute la série peut être supprimée en une fois.`;
}

export function erreurEtape(
  etape: EtapeMission,
  s: SaisieAssistantMission,
  contexte: { sejours: readonly SejourMission[]; logementsValides: readonly string[] },
): string | null {
  const metier = etapeMetier(s.type, etape);
  if (metier === 1) {
    if (!s.bienId || !contexte.logementsValides.includes(s.bienId))
      return "Choisissez un logement.";
    if (!TYPES_ASSISTANT_MISSION.some((t) => t.id === s.type))
      return "Choisissez le type de prestation.";
    if (s.sousType.trim().length > SOUS_TYPE_MAX) {
      return `Le sous-type ne dépasse pas ${SOUS_TYPE_MAX} caractères.`;
    }
    if (s.description.trim().length > DESCRIPTION_MAX) {
      return `La description ne dépasse pas ${DESCRIPTION_MAX} caractères.`;
    }
    return null;
  }
  if (metier === 2) {
    if (!estJourValide(s.debut) || !estJourValide(s.fin))
      return "Indiquez le début et la fin de la période.";
    if (s.fin < s.debut) return "La période doit finir après son début.";
    if (nbJoursPeriode(s.debut, s.fin) > JOURS_MAX_PRESTATION) {
      return `Une mission couvre au plus ${JOURS_MAX_PRESTATION} jours.`;
    }
    if (!plageValide(s.heureDebut, s.heureFin)) {
      return "L'heure de fin doit suivre l'heure de début.";
    }
    const conflits = sejoursEnConflit(contexte.sejours, s.bienId, s.debut, s.fin);
    if (conflits.length > 0) {
      const c = conflits[0] as SejourMission;
      return `Cette période recouvre le séjour de ${c.occupant || "un voyageur"} (${c.arrivee} → ${c.depart}). Choisissez des jours entre deux réservations.`;
    }
    return null;
  }
  if (metier === 3) {
    if (s.literie.note.length > CONSIGNES_MAX) {
      return `La note de literie ne dépasse pas ${CONSIGNES_MAX} caractères.`;
    }
    if (
      s.literie.litsAPreparer != null &&
      (!Number.isFinite(s.literie.litsAPreparer) ||
        s.literie.litsAPreparer < 0 ||
        s.literie.litsAPreparer > 50)
    ) {
      return "Le nombre de lits à préparer est un entier entre 0 et 50.";
    }
    return null;
  }
  if (metier === 4) {
    if (s.linge.emplacement.length > 200 || s.linge.note.length > CONSIGNES_MAX) {
      return "Les consignes de linge sont trop longues.";
    }
    return null;
  }
  if (metier === 5) {
    if (!s.pasDeTarif && tarifSaisi(s.tarif) === "invalide") {
      return "Le tarif est un montant en euros, positif.";
    }
    if (s.attribution === "locataire" && !s.reservationId) {
      return "Un paiement attribué au résident doit être associé à une réservation (étape 1).";
    }
    if (s.recurrente) {
      if (s.frequence === "P" && (!Number.isInteger(s.intervalle) || s.intervalle < 1)) {
        return "L'intervalle de la récurrence est un nombre entier d'au moins 1.";
      }
      if (
        s.frequence === "P" &&
        s.unite === "mois" &&
        s.modeMois === "jour" &&
        s.jourDuMois !== null &&
        (!Number.isInteger(s.jourDuMois) || s.jourDuMois < 1 || s.jourDuMois > 31)
      ) {
        return "Le jour du mois est un nombre entier de 1 à 31.";
      }
      if (!estJourValide(s.finRecurrence)) return "Indiquez la date de fin de la récurrence.";
      if (s.finRecurrence < s.debut) {
        return "La récurrence doit finir après le premier passage.";
      }
      if (datesSelonRegle(s.debut, s.finRecurrence, regleDeSaisie(s)).length === 0) {
        return "Aucun passage dans cette récurrence.";
      }
    }
    return null;
  }
  if (s.consignes.trim().length > CONSIGNES_MAX) {
    return `Les consignes ne dépassent pas ${CONSIGNES_MAX} caractères.`;
  }
  if (s.photos.length > PHOTOS_MAX) {
    return `Au plus ${PHOTOS_MAX} photos.`;
  }
  return null;
}

export function premiereErreur(
  s: SaisieAssistantMission,
  contexte: { sejours: readonly SejourMission[]; logementsValides: readonly string[] },
): { etape: EtapeMission; message: string } | null {
  const n = nombreEtapes(s.type);
  for (let i = 1; i <= n; i += 1) {
    const etape = i as EtapeMission;
    const message = erreurEtape(etape, s, contexte);
    if (message) return { etape, message };
  }
  return null;
}

export function resumePeriode(
  s: Pick<SaisieAssistantMission, "debut" | "fin" | "heureDebut" | "heureFin">,
) {
  const n = nbJoursPeriode(s.debut, s.fin);
  if (n === 0) return "";
  const long = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
  if (n === 1) {
    return `Le ${court(s.debut)} de ${s.heureDebut} à ${s.heureFin}. Pour une période sur plusieurs jours, changez la date de fin.`;
  }
  return `Période de ${n} jours : du ${long(s.debut)} à ${s.heureDebut} au ${long(s.fin)} à ${s.heureFin}.`;
}

export type MissionAssistant = Omit<MissionMo1, "id"> & { id: string };

function metaDe(
  s: SaisieAssistantMission,
  decode: ReturnType<typeof decoderChoixAssigne>,
  serie: string | undefined,
): MetaPrestation {
  const tarif = s.pasDeTarif ? null : tarifSaisi(s.tarif);
  const meta: MetaPrestation = fusionnerMetaFenetre(
    {},
    {
      periode: true,
      plageDebut: s.heureDebut,
      plageFin: s.heureFin,
      horairePrecise: "",
      attribution: decode.porteur === "proprietaire" ? "" : s.attribution,
      tarif: typeof tarif === "number" ? tarif : null,
      reservationId: s.reservationId,
      typeLibre: aDesSousTypes(s.type) ? s.sousType.trim() : "",
      porteur: decode.porteur,
      ouvert: s.marketplace,
      choixInchange: false,
    },
  );
  if (estMenage(s.type)) {
    meta.menage = true;
    meta.linge = true;
    meta.consommable = true;
  }
  if (serie) (meta as MetaPrestation & { serie?: string }).serie = serie;
  const extras: string[] = [];
  if (s.literie.note.trim()) extras.push(`Literie : ${s.literie.note.trim()}`);
  if (s.literie.litsAPreparer != null) {
    extras.push(`${s.literie.litsAPreparer} lit(s) à préparer`);
  }
  if (s.linge.emplacement.trim() || s.linge.note.trim()) {
    const src =
      s.linge.source === "prestataire"
        ? "linge fourni par le prestataire"
        : s.linge.source === "gestionnaire"
          ? `linge chez le gestionnaire${s.linge.emplacement ? ` (${s.linge.emplacement})` : ""}`
          : `linge dans le logement${s.linge.emplacement ? ` (${s.linge.emplacement})` : ""}`;
    extras.push(src);
    if (s.linge.note.trim()) extras.push(s.linge.note.trim());
  }
  if (extras.length) meta.note = extras.join(" · ");
  return meta;
}

/**
 * Missions à écrire.
 * - Ponctuelle : une mission par jour de la période (comportement historique).
 * - Récurrente : une mission par occurrence (jour de début), liées par `meta.serie` —
 *   pas une ligne par jour de la fenêtre d'intervention.
 */
export function construireMissions(
  s: SaisieAssistantMission,
  baseId: string,
  contexte: { sejours: readonly SejourMission[]; logementsValides: readonly string[] },
): MissionAssistant[] {
  const erreur = premiereErreur(s, contexte);
  if (erreur) throw new Error(erreur.message);
  const decode = decoderChoixAssigne(s.marketplace ? "ouvert" : s.assigne);
  const sousType = aDesSousTypes(s.type) ? s.sousType.trim() : "";
  const libelle = sousType || libelleTypeMission(s.type);
  const serie = s.recurrente ? `serie-${baseId}` : undefined;
  const meta = metaDe(s, decode, serie);
  const visible = [s.description.trim(), s.consignes.trim()].filter(Boolean).join("\n\n");
  const commun = {
    type: s.type,
    titre: libelle,
    emoji: emojiMission(s.type),
    heure: heureAffichee("", meta),
    assigne: decode.assigne,
    description: ecrireDescription(visible || `${libelle} planifié.`, meta),
    bienId: s.bienId,
    statut: "a_faire" as const,
  };

  if (s.recurrente) {
    const dates = datesSelonRegle(s.debut, s.finRecurrence, regleDeSaisie(s));
    return dates.map((date, index) => ({
      id: index === 0 ? baseId : `${baseId}-${index}`,
      date,
      ...commun,
    }));
  }

  return joursPrestation(s.debut, s.fin).map((date, index) => ({
    id: index === 0 ? baseId : `${baseId}-${index}`,
    date,
    ...commun,
  }));
}

export function literieParDefaut(): LiterieSaisie {
  return { note: "", litsAPreparer: null };
}

export function lingeParDefaut(): LingeSaisie {
  return { source: "logement", emplacement: "", sale: "laisser", note: "" };
}

export function saisieVierge(
  partial: Partial<SaisieAssistantMission> &
    Pick<SaisieAssistantMission, "bienId" | "type" | "debut" | "fin">,
): SaisieAssistantMission {
  return {
    sousType: "",
    description: "",
    heureDebut: HEURE_DEBUT_DEFAUT,
    heureFin: HEURE_FIN_DEFAUT,
    assigne: "",
    attribution: estMenage(partial.type) ? "proprietaire" : "",
    tarif: "",
    pasDeTarif: false,
    reservationId: "",
    consignes: "",
    marketplace: false,
    literie: literieParDefaut(),
    linge: lingeParDefaut(),
    photos: [],
    recurrente: false,
    frequence: "7",
    intervalle: 1,
    unite: "semaine",
    joursSemaine: [],
    modeMois: "jour",
    jourDuMois: null,
    rangDansMois: null,
    jourSemaineMois: null,
    siJourAbsent: SI_JOUR_ABSENT_DEFAUT,
    finRecurrence: ajouterMois(partial.debut, 3),
    ...partial,
  };
}

/** Identifiant de série d'une mission récurrente (méta `serie`), ou "". */
export function serieDe(description: string): string {
  const meta = lireMetaPrestation(description) as { serie?: unknown };
  return typeof meta.serie === "string" ? meta.serie : "";
}

/**
 * Passages à venir d'une série (non terminés, à partir d'aujourd'hui) : ce que supprime
 * « Supprimer la série ». Les passages réalisés restent, pour l'historique et la facturation.
 */
export function passagesAVenir<
  M extends { id: string; date: string; statut: string; description: string },
>(missions: readonly M[], serie: string, aujourdhui: string): M[] {
  if (!serie) return [];
  return missions
    .filter(
      (m) => serieDe(m.description) === serie && m.date >= aujourdhui && m.statut !== "terminee",
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}
