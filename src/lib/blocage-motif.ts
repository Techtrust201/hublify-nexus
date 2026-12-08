import { joursDeLaPlage } from "@/lib/selection-plage";

/**
 * Blocage de dates avec motif (P2a) — règles pures, sans accès à la base.
 * Maquette Yannick, vidéo 1, 04:20–04:50 : « Bloquer des dates ».
 *
 * Les deux bornes sont des nuits : « Du (première nuit bloquée) » et « Au (dernière nuit
 * bloquée) », bornes incluses. Une réservation, elle, occupe les nuits [arrivée, départ[ :
 * le jour du départ, le logement est libre pour une nouvelle nuit.
 */

export const MOTIFS_BLOCAGE = [
  "Usage du propriétaire",
  "Travaux",
  "Fermeture temporaire",
  "Logement indisponible",
] as const;

export type MotifBlocage = (typeof MOTIFS_BLOCAGE)[number];

/**
 * Motifs qui marquent une ouverture à la location, pas un blocage :
 * « Ouverture » (historique) et « Ouverture BAIL » = bail ; « Ouverture SAISON » = saisonnier
 * (assistant « Définir période de location », P4).
 */
export const MOTIFS_OUVERTURE = ["Ouverture", "Ouverture BAIL", "Ouverture SAISON"] as const;

/** Nuits de préparation posées par l'assistant après une période (blocage réservé, P4). */
export const MOTIF_PREPARATION = "Préparation";

/** Motif libre (maquette : Yannick tape « peinture »), 60 caractères maximum après trim. */
export const MOTIF_BLOCAGE_MAX = 60;
export const NOTE_BLOCAGE_MAX = 500;
/** Garde-fou : une plage ne peut pas dépasser 400 nuits (même limite que `joursDeLaPlage`). */
export const NUITS_BLOCAGE_MAX = 400;

export type SaisieBlocage = {
  bienId?: unknown;
  debut?: unknown;
  fin?: unknown;
  motif?: unknown;
  note?: unknown;
  /** Modification seulement : plage actuelle du blocage, si elle change. */
  debutPrecedent?: unknown;
  finPrecedent?: unknown;
};

export type BlocageValide = {
  bienId: string;
  debut: string;
  fin: string;
  /** Texte libre, nettoyé (trim), 1 à 60 caractères, jamais un motif d'ouverture. */
  motif: string;
  /** `undefined` = note non transmise (on garde celle en base) ; `null` = note effacée. */
  note: string | null | undefined;
  precedent: { debut: string; fin: string } | null;
};

export type ValidationBlocage =
  { ok: true; valeur: BlocageValide } | { ok: false; message: string };

export function estMotifBlocage(valeur: unknown): valeur is MotifBlocage {
  return typeof valeur === "string" && (MOTIFS_BLOCAGE as readonly string[]).includes(valeur);
}

function normaliserMotif(valeur: string) {
  return valeur.normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLowerCase();
}

/** « Préparation » (accents, casse et espaces ignorés) : réservé à l'assistant de période. */
export function estMotifPreparationReserve(valeur: string): boolean {
  return normaliserMotif(valeur) === normaliserMotif(MOTIF_PREPARATION);
}

/** « Ouverture », « Ouverture BAIL » ou « Ouverture SAISON », casse et espaces multiples ignorés. */
export function estMotifOuverture(valeur: string): boolean {
  const n = normaliserMotif(valeur);
  return MOTIFS_OUVERTURE.some((m) => normaliserMotif(m) === n);
}

/** « 2027-05-06 » est une date réelle (refuse « 2027-02-30 »). */
export function estJourIso(valeur: unknown): valeur is string {
  if (typeof valeur !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return false;
  const d = new Date(`${valeur}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valeur;
}

/** Nombre de nuits de `debut` à `fin` incluses, sans plafond. */
export function nombreDeNuits(debut: string, fin: string): number {
  const a = Date.parse(`${debut}T12:00:00Z`);
  const b = Date.parse(`${fin}T12:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
  return Math.round((b - a) / 86_400_000) + 1;
}

/** Nuits bloquées, bornes incluses. */
export function nuitsBloquees(debut: string, fin: string): string[] {
  return joursDeLaPlage({ debut, fin });
}

export type ReservationPourBlocage = {
  arrivee: string;
  depart: string;
  statut?: string | null | undefined;
};

/**
 * Le blocage (nuits de `debut` à `fin` incluses) chevauche-t-il la réservation
 * (nuits de `arrivee` à `depart` exclue) ? Une réservation annulée ne compte pas.
 */
export function blocageChevaucheReservation(
  blocage: { debut: string; fin: string },
  reservation: ReservationPourBlocage,
): boolean {
  if (reservation.statut === "Annulé") return false;
  if (!reservation.arrivee || !reservation.depart) return false;
  return reservation.arrivee <= blocage.fin && reservation.depart > blocage.debut;
}

function jourFr(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  return d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function messageChevauchementBlocage(r: {
  occupant?: string | null;
  arrivee: string;
  depart: string;
}) {
  const qui = r.occupant?.trim() ? ` (${r.occupant.trim()})` : "";
  return `Impossible de bloquer : ces dates chevauchent une réservation existante${qui}, du ${jourFr(r.arrivee)} au ${jourFr(r.depart)}.`;
}

function texte(valeur: unknown) {
  return typeof valeur === "string" ? valeur.trim() : "";
}

export function validerBlocage(
  saisie: SaisieBlocage,
  options: { modification?: boolean } = {},
): ValidationBlocage {
  const bienId = texte(saisie.bienId);
  if (!bienId) return { ok: false, message: "Choisissez un logement." };

  const debut = texte(saisie.debut);
  const fin = texte(saisie.fin);
  if (!estJourIso(debut)) return { ok: false, message: "La date de début n'est pas valide." };
  if (!estJourIso(fin)) return { ok: false, message: "La date de fin n'est pas valide." };
  if (fin < debut) {
    return {
      ok: false,
      message:
        "La dernière nuit bloquée doit être égale ou postérieure à la première nuit bloquée.",
    };
  }
  if (nombreDeNuits(debut, fin) > NUITS_BLOCAGE_MAX) {
    return { ok: false, message: `Un blocage ne peut pas dépasser ${NUITS_BLOCAGE_MAX} nuits.` };
  }

  const motif = typeof saisie.motif === "string" ? saisie.motif.trim() : "";
  if (!motif) {
    return { ok: false, message: "Indiquez un motif." };
  }
  if (motif.length > MOTIF_BLOCAGE_MAX) {
    return {
      ok: false,
      message: `Le motif ne peut pas dépasser ${MOTIF_BLOCAGE_MAX} caractères.`,
    };
  }
  if (estMotifOuverture(motif)) {
    return {
      ok: false,
      message: `« ${motif} » est réservé aux périodes de bail et saisonnières : choisissez un autre motif.`,
    };
  }
  if (estMotifPreparationReserve(motif)) {
    return {
      ok: false,
      message: `« ${motif} » est réservé au temps de préparation de l'assistant de période : choisissez un autre motif.`,
    };
  }

  let note: string | null | undefined;
  if (saisie.note === undefined) {
    note = undefined;
  } else if (saisie.note === null) {
    note = null;
  } else if (typeof saisie.note === "string") {
    const propre = saisie.note.trim();
    if (propre.length > NOTE_BLOCAGE_MAX) {
      return {
        ok: false,
        message: `La note ne peut pas dépasser ${NOTE_BLOCAGE_MAX} caractères.`,
      };
    }
    note = propre === "" ? null : propre;
  } else {
    return { ok: false, message: "La note n'est pas valide." };
  }

  let precedent: BlocageValide["precedent"] = null;
  const dp = texte(saisie.debutPrecedent);
  const fp = texte(saisie.finPrecedent);
  if (options.modification && (dp || fp)) {
    if (!estJourIso(dp) || !estJourIso(fp) || fp < dp) {
      return { ok: false, message: "La période actuelle du blocage n'est pas valide." };
    }
    precedent = { debut: dp, fin: fp };
  }

  return { ok: true, valeur: { bienId, debut, fin, motif, note, precedent } };
}
