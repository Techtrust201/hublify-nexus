import type { DateBloqueeMo1 } from "@/data/reservations-mo1";
import { MOTIFS_OUVERTURE } from "@/lib/blocage-motif";

/**
 * Planning P3 : poignées pour allonger ou raccourcir une période (bail, saisonnière, blocage).
 * Maquette Yannick, vidéo 1, 00:14 et 03:30 : « tu prends ta poignée et tu la bouges ».
 *
 * Logique pure, sans DOM ni base : calcul des dates, bornes de glissement, garde-fous.
 *
 * Stockage (existant, pas de migration) : `dates_bloquees`, une ligne par logement et par nuit.
 * - Période de bail : motif « Ouverture BAIL » (ou « Ouverture », historique).
 * - Période saisonnière : motif « Ouverture SAISON » (assistant P4) ; barre et poignées vertes.
 * - Blocage : tout autre motif (« Travaux », « peinture »…).
 * Une période couvre ses nuits de la première à la dernière, bornes incluses. Une réservation
 * couvre les nuits [arrivée, départ[ : le jour du départ est libre.
 */

export type GenrePeriode = "ouverture" | "blocage";
export type BordPeriode = "debut" | "fin";
export type PlagePeriode = { debut: string; fin: string };

/** Garde-fou : une période redimensionnée ne dépasse pas 1 000 nuits (bail de plus de 2 ans). */
export const NUITS_PERIODE_MAX = 1000;

const JOUR_MS = 86_400_000;

function normaliser(texte: string) {
  return texte.normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLowerCase();
}

const OUVERTURES = new Set(MOTIFS_OUVERTURE.map((m) => normaliser(m)));

/** « Ouverture », « Ouverture BAIL », « Ouverture SAISON » → ouverture ; tout autre motif → blocage. */
export function genreDuMotif(motif: string | null | undefined): GenrePeriode {
  return OUVERTURES.has(normaliser(motif ?? "")) ? "ouverture" : "blocage";
}

/** Une ouverture saisonnière (« Ouverture SAISON ») ? Sinon, une ouverture est un bail. */
export function estOuvertureSaisonniere(motif: string | null | undefined): boolean {
  return normaliser(motif ?? "") === "ouverture saison";
}

/** Clé de regroupement : deux nuits voisines de même clé forment une seule période. */
export function clePeriode(motif: string | null | undefined): string {
  return normaliser(motif ?? "");
}

/** « 2027-05-06 » est une date réelle (refuse « 2027-02-30 »). */
export function estJourValide(valeur: unknown): valeur is string {
  if (typeof valeur !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return false;
  const d = new Date(`${valeur}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === valeur;
}

/** Ajoute `n` jours (négatif possible) à une date ISO. */
export function decalerJour(iso: string, n: number): string {
  const d = Date.parse(`${iso}T12:00:00Z`);
  return new Date(d + n * JOUR_MS).toISOString().slice(0, 10);
}

/** Écart en jours de `a` à `b` (b − a). */
export function ecartJours(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / JOUR_MS);
}

/** Nuits de `debut` à `fin` incluses (vide si l'ordre est inversé ou au-delà du plafond). */
export function nuitsDeLaPeriode(debut: string, fin: string, max = NUITS_PERIODE_MAX): string[] {
  if (!estJourValide(debut) || !estJourValide(fin) || fin < debut) return [];
  const n = ecartJours(debut, fin) + 1;
  if (n > max) return [];
  return Array.from({ length: n }, (_, i) => decalerJour(debut, i));
}

/**
 * Étendue réelle de la période qui contient `jour` (toutes les nuits voisines de même motif),
 * même si elle déborde des jours affichés. `null` si la nuit n'est pas dans une période.
 */
export function etenduePeriode(
  dates: readonly Pick<DateBloqueeMo1, "date" | "motif">[],
  jour: string,
): (PlagePeriode & { motif: string; genre: GenrePeriode }) | null {
  const parJour = new Map<string, string>();
  for (const d of dates) if (!parJour.has(d.date)) parJour.set(d.date, d.motif ?? "");
  const motif = parJour.get(jour);
  if (motif === undefined) return null;
  const cle = clePeriode(motif);
  let debut = jour;
  let fin = jour;
  for (let i = 0; i < NUITS_PERIODE_MAX; i += 1) {
    const avant = decalerJour(debut, -1);
    const m = parJour.get(avant);
    if (m === undefined || clePeriode(m) !== cle) break;
    debut = avant;
  }
  for (let i = 0; i < NUITS_PERIODE_MAX; i += 1) {
    const apres = decalerJour(fin, 1);
    const m = parJour.get(apres);
    if (m === undefined || clePeriode(m) !== cle) break;
    fin = apres;
  }
  return { debut, fin, motif: motif.trim(), genre: genreDuMotif(motif) };
}

export type BarrePeriode = {
  /** Première nuit visible. */
  debut: string;
  /** Dernière nuit visible (incluse). */
  fin: string;
  premier: number;
  nbJours: number;
  motif: string;
  genre: GenrePeriode;
  /** Étendue réelle (peut déborder des jours affichés). */
  reelle: PlagePeriode;
  /** La poignée de gauche est affichée seulement si le vrai début est visible. */
  poigneeDebut: boolean;
  poigneeFin: boolean;
};

/**
 * Barres de périodes d'ouverture (bail / saisonnière) sur les jours affichés : une barre par
 * suite de nuits d'ouverture consécutives de même motif (bail et saisonnier séparés).
 */
export function barresOuverture(
  jours: readonly string[],
  dates: readonly Pick<DateBloqueeMo1, "date" | "motif">[],
): BarrePeriode[] {
  return barresDuGenre(jours, dates, "ouverture");
}

/** Étend les barres d'un genre avec leur étendue réelle et la présence des poignées. */
export function barresDuGenre(
  jours: readonly string[],
  dates: readonly Pick<DateBloqueeMo1, "date" | "motif">[],
  genre: GenrePeriode,
): BarrePeriode[] {
  const parJour = new Map<string, string>();
  for (const d of dates) if (!parJour.has(d.date)) parJour.set(d.date, d.motif ?? "");
  const barres: BarrePeriode[] = [];
  let courante: BarrePeriode | null = null;
  let cle = "";
  jours.forEach((jour, i) => {
    const motif = parJour.get(jour);
    if (motif === undefined || genreDuMotif(motif) !== genre) {
      courante = null;
      return;
    }
    const k = clePeriode(motif);
    if (courante && k === cle) {
      courante.fin = jour;
      courante.nbJours += 1;
      return;
    }
    const reelle = etenduePeriode(dates, jour) ?? { debut: jour, fin: jour };
    courante = {
      debut: jour,
      fin: jour,
      premier: i,
      nbJours: 1,
      motif: motif.trim(),
      genre,
      reelle: { debut: reelle.debut, fin: reelle.fin },
      poigneeDebut: false,
      poigneeFin: false,
    };
    cle = k;
    barres.push(courante);
  });
  for (const b of barres) {
    b.poigneeDebut = b.reelle.debut === b.debut;
    b.poigneeFin = b.reelle.fin === b.fin;
  }
  return barres;
}

export type ReservationPourPoignee = {
  arrivee: string;
  depart: string;
  voyageur?: string | null | undefined;
  statut?: string | null | undefined;
};

/** La réservation occupe-t-elle la nuit `jour` ? (arrivée incluse, départ exclu ; annulée : non). */
export function reservationOccupeNuit(r: ReservationPourPoignee, jour: string): boolean {
  if (r.statut === "Annulé" || !r.arrivee || !r.depart) return false;
  return r.arrivee <= jour && jour < r.depart;
}

export type ObstaclePoignee =
  | { type: "reservation"; jour: string; voyageur: string; arrivee: string; depart: string }
  | { type: "periode"; jour: string; motif: string };

export type LimitesPoignee = {
  /** Début le plus tôt autorisé (poignée de gauche). */
  debutMin: string;
  /** Fin la plus tardive autorisée (poignée de droite). */
  finMax: string;
  /** Ce qui arrête la poignée de gauche (null : plafond de nuits). */
  avant: ObstaclePoignee | null;
  /** Ce qui arrête la poignée de droite. */
  apres: ObstaclePoignee | null;
};

/**
 * Jusqu'où chaque poignée peut aller : la période ne peut jamais recouvrir une réservation non
 * annulée, ni une nuit qui appartient déjà à une autre période (autre motif ou autre genre).
 */
export function limitesPoignee(
  periode: PlagePeriode,
  autresNuits: readonly Pick<DateBloqueeMo1, "date" | "motif">[],
  reservations: readonly ReservationPourPoignee[],
  max = NUITS_PERIODE_MAX,
): LimitesPoignee {
  const occupees = new Map<string, string>();
  for (const d of autresNuits) {
    if (d.date >= periode.debut && d.date <= periode.fin) continue;
    if (!occupees.has(d.date)) occupees.set(d.date, d.motif ?? "");
  }
  const obstacle = (jour: string): ObstaclePoignee | null => {
    const r = reservations.find((x) => reservationOccupeNuit(x, jour));
    if (r) {
      return {
        type: "reservation",
        jour,
        voyageur: (r.voyageur ?? "").trim(),
        arrivee: r.arrivee,
        depart: r.depart,
      };
    }
    const motif = occupees.get(jour);
    if (motif !== undefined) return { type: "periode", jour, motif };
    return null;
  };
  const longueur = ecartJours(periode.debut, periode.fin) + 1;
  const marge = Math.max(0, max - longueur);
  let debutMin = periode.debut;
  let avant: ObstaclePoignee | null = null;
  for (let i = 0; i < marge; i += 1) {
    const j = decalerJour(debutMin, -1);
    const o = obstacle(j);
    if (o) {
      avant = o;
      break;
    }
    debutMin = j;
  }
  let finMax = periode.fin;
  let apres: ObstaclePoignee | null = null;
  for (let i = 0; i < marge; i += 1) {
    const j = decalerJour(finMax, 1);
    const o = obstacle(j);
    if (o) {
      apres = o;
      break;
    }
    finMax = j;
  }
  return { debutMin, finMax, avant, apres };
}

export type ResultatGlisse = {
  plage: PlagePeriode;
  /** Le pointeur est allé au-delà d'une réservation ou d'une autre période. */
  bloque: ObstaclePoignee | null;
  /** La plage a changé par rapport à la période d'origine. */
  modifiee: boolean;
};

/**
 * Plage proposée quand la poignée `bord` est amenée sur la nuit `jourVise`.
 * - Une période garde toujours au moins une nuit (la poignée s'arrête sur l'autre bord).
 * - Au-delà d'un obstacle, l'aperçu s'arrête à la limite et `bloque` décrit l'obstacle :
 *   au relâcher, la modification est refusée.
 */
export function plageApresGlisse(
  periode: PlagePeriode,
  bord: BordPeriode,
  jourVise: string,
  limites: LimitesPoignee,
): ResultatGlisse {
  let { debut, fin } = periode;
  let bloque: ObstaclePoignee | null = null;
  if (bord === "fin") {
    let cible = jourVise < debut ? debut : jourVise;
    if (cible > limites.finMax) {
      bloque = limites.apres;
      cible = limites.finMax;
    }
    fin = cible;
  } else {
    let cible = jourVise > fin ? fin : jourVise;
    if (cible < limites.debutMin) {
      bloque = limites.avant;
      cible = limites.debutMin;
    }
    debut = cible;
  }
  return {
    plage: { debut, fin },
    bloque,
    modifiee: debut !== periode.debut || fin !== periode.fin,
  };
}

/** Nuits gagnées et perdues entre l'ancienne et la nouvelle plage. */
export function differencePlages(precedent: PlagePeriode, nouveau: PlagePeriode) {
  const avant = new Set(nuitsDeLaPeriode(precedent.debut, precedent.fin));
  const apres = new Set(nuitsDeLaPeriode(nouveau.debut, nouveau.fin));
  return {
    ajoutees: [...apres].filter((j) => !avant.has(j)),
    retirees: [...avant].filter((j) => !apres.has(j)),
  };
}

/** Regroupe des nuits triées en plages contiguës. */
export function plagesContigues(nuits: readonly string[]): PlagePeriode[] {
  const triees = [...nuits].sort();
  const out: PlagePeriode[] = [];
  for (const j of triees) {
    const der = out[out.length - 1];
    if (der && decalerJour(der.fin, 1) === j) der.fin = j;
    else out.push({ debut: j, fin: j });
  }
  return out;
}

export type SaisieRedimension = {
  bienId?: unknown;
  genre?: unknown;
  motif?: unknown;
  debutPrecedent?: unknown;
  finPrecedent?: unknown;
  debut?: unknown;
  fin?: unknown;
};

export type RedimensionValide = {
  bienId: string;
  genre: GenrePeriode;
  /** Motif de la période, tel qu'affiché (vérifié contre la base côté serveur). */
  motif: string;
  precedent: PlagePeriode;
  nouveau: PlagePeriode;
};

/** Validation de la saisie envoyée au serveur (dates réelles, ordre, plafond, genre cohérent). */
export function validerRedimension(
  saisie: SaisieRedimension,
): { ok: true; valeur: RedimensionValide } | { ok: false; message: string } {
  const bienId = typeof saisie.bienId === "string" ? saisie.bienId.trim() : "";
  if (!bienId || bienId.length > 200) return { ok: false, message: "Logement manquant." };
  const genre = saisie.genre;
  if (genre !== "ouverture" && genre !== "blocage") {
    return { ok: false, message: "Type de période inconnu." };
  }
  const motif = typeof saisie.motif === "string" ? saisie.motif.trim() : "";
  if (!motif || motif.length > 60) return { ok: false, message: "Motif de la période manquant." };
  if (genreDuMotif(motif) !== genre) {
    return { ok: false, message: "Le motif ne correspond pas au type de période." };
  }
  const { debutPrecedent, finPrecedent, debut, fin } = saisie;
  if (
    !estJourValide(debutPrecedent) ||
    !estJourValide(finPrecedent) ||
    !estJourValide(debut) ||
    !estJourValide(fin)
  ) {
    return { ok: false, message: "Dates invalides." };
  }
  if (finPrecedent < debutPrecedent || fin < debut) {
    return { ok: false, message: "La fin doit être après le début." };
  }
  if (
    ecartJours(debutPrecedent, finPrecedent) + 1 > NUITS_PERIODE_MAX ||
    ecartJours(debut, fin) + 1 > NUITS_PERIODE_MAX
  ) {
    return { ok: false, message: `Une période ne peut pas dépasser ${NUITS_PERIODE_MAX} nuits.` };
  }
  if (debut === debutPrecedent && fin === finPrecedent) {
    return { ok: false, message: "Les dates n'ont pas changé." };
  }
  return {
    ok: true,
    valeur: {
      bienId,
      genre,
      motif,
      precedent: { debut: debutPrecedent, fin: finPrecedent },
      nouveau: { debut, fin },
    },
  };
}

const MOIS_COURTS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

/** « 5 déc. », « 6 mai » — format court de la maquette. */
export function jourMaquette(iso: string): string {
  const [, m, j] = iso.split("-");
  return `${Number(j)} ${MOIS_COURTS[Number(m) - 1] ?? ""}`.trim();
}

/** Nom de la période dans les messages : « Période de bail », « Bloqué · Travaux ». */
export function nomPeriode(genre: GenrePeriode, motif: string): string {
  if (genre === "ouverture") {
    if (estOuvertureSaisonniere(motif)) return "Période saisonnière";
    return clePeriode(motif) === "ouverture bail" ? "Période de bail" : "Période d'ouverture";
  }
  const m = motif.trim();
  return !m || clePeriode(m) === "bloque" ? "Bloqué" : `Bloqué · ${m}`;
}

/** Libellé court de la barre d'ouverture (maquette : « Période bail ✎ »). */
export function libelleBarreOuverture(motif: string): string {
  if (estOuvertureSaisonniere(motif)) return "Période saisonnière";
  return clePeriode(motif) === "ouverture bail" ? "Période bail" : "Période d'ouverture";
}

/**
 * Confirmation après le relâcher, sur le modèle de la maquette (03:38) :
 * « Période de bail : 5 déc. → 5 mai (152 nuits) · Californie ».
 */
export function messageRedimension(
  genre: GenrePeriode,
  motif: string,
  plage: PlagePeriode,
  bienNom?: string,
): string {
  const n = ecartJours(plage.debut, plage.fin) + 1;
  const dates =
    plage.debut === plage.fin
      ? jourMaquette(plage.debut)
      : `${jourMaquette(plage.debut)} → ${jourMaquette(plage.fin)}`;
  const lieu = bienNom ? ` · ${bienNom}` : "";
  return `${nomPeriode(genre, motif)} : ${dates} (${n} nuit${n > 1 ? "s" : ""})${lieu}`;
}

/** Refus au relâcher, en français. */
export function messageObstacle(o: ObstaclePoignee): string {
  if (o.type === "reservation") {
    const qui = o.voyageur ? ` de ${o.voyageur}` : "";
    return `Impossible : la période chevaucherait la réservation${qui} (${jourMaquette(o.arrivee)} → ${jourMaquette(o.depart)}).`;
  }
  return `Impossible : le ${jourMaquette(o.jour)} fait déjà partie d'une autre période (${nomPeriode(genreDuMotif(o.motif), o.motif)}).`;
}

/** Position d'une plage dans les jours affichés (null si elle n'y est pas du tout). */
export function plageVisible(
  plage: PlagePeriode,
  jours: readonly string[],
): { premier: number; nbJours: number } | null {
  const premierJour = jours[0];
  const dernierJour = jours[jours.length - 1];
  if (!premierJour || !dernierJour) return null;
  if (plage.fin < premierJour || plage.debut > dernierJour) return null;
  const debut = plage.debut < premierJour ? premierJour : plage.debut;
  const fin = plage.fin > dernierJour ? dernierJour : plage.fin;
  const premier = jours.indexOf(debut);
  const dernier = jours.indexOf(fin);
  if (premier < 0 || dernier < premier) return null;
  return { premier, nbJours: dernier - premier + 1 };
}
