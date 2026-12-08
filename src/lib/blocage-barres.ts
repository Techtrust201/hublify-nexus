import type { DateBloqueeMo1 } from "@/data/reservations-mo1";
import { MOTIFS_OUVERTURE } from "@/lib/blocage-motif";

/**
 * Planning P2c : barres « Bloqué · <motif> » de la vue Mois.
 * Maquette Yannick, vidéo 1, 04:48 : barre hachurée grise « Bloqué · peinture », du début de
 * la première nuit bloquée à la fin de la dernière.
 *
 * Les nuits bloquées consécutives d'un même logement qui portent le même motif forment une
 * seule barre. Les motifs « Ouverture » et « Ouverture BAIL » (périodes de bail) ne forment
 * pas de barre : leur affichage par case est conservé.
 */

export type BarreBlocage = {
  /** Première nuit bloquée visible (AAAA-MM-JJ). */
  debut: string;
  /** Dernière nuit bloquée visible (AAAA-MM-JJ), incluse. */
  fin: string;
  /** Indice de la première nuit dans la liste des jours affichés. */
  premier: number;
  /** Nombre de nuits de la barre, dans les jours affichés. */
  nbJours: number;
  motif: string;
  /** Notes distinctes des nuits de la barre (vide si aucune). */
  notes: string[];
};

function normaliser(texte: string) {
  return texte.normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLowerCase();
}

const OUVERTURES = new Set(MOTIFS_OUVERTURE.map((m) => normaliser(m)));

/** Une date bloquée qui est un vrai blocage (pas une période de bail). */
export function estBlocageAffiche(d: Pick<DateBloqueeMo1, "motif">): boolean {
  return !OUVERTURES.has(normaliser(d.motif ?? ""));
}

/** « Bloqué · Travaux » ; « Bloqué » seul si le motif est vide ou vaut déjà « Bloqué ». */
export function libelleBarreBlocage(motif: string): string {
  const m = (motif ?? "").trim().replace(/\s+/g, " ");
  if (!m || normaliser(m) === "bloque") return "Bloqué";
  return `Bloqué · ${m}`;
}

/**
 * Motif seul, affiché quand « Bloqué · <motif> » ne tient pas dans la barre (P2c, 3 jours
 * ≈ 90 px à 1 440 px). Même repli que `libelleBarreBlocage` si le motif est vide ou « Bloqué ».
 */
export function motifSeulBarreBlocage(motif: string): string {
  const m = (motif ?? "").trim().replace(/\s+/g, " ");
  if (!m || normaliser(m) === "bloque") return "Bloqué";
  return m;
}

/** Texte du survol : le libellé, puis la ou les notes. */
export function titreBarreBlocage(barre: Pick<BarreBlocage, "motif" | "notes">): string {
  const libelle = libelleBarreBlocage(barre.motif);
  return barre.notes.length > 0 ? `${libelle} — ${barre.notes.join(" · ")}` : libelle;
}

/**
 * Regroupe les dates bloquées d'un logement en barres, sur les jours affichés (`jours`,
 * AAAA-MM-JJ, dans l'ordre). Deux nuits voisines sont dans la même barre si elles sont
 * consécutives dans les jours affichés et ont le même motif (casse et espaces ignorés).
 */
export function barresBlocage(
  jours: readonly string[],
  datesBloquees: readonly DateBloqueeMo1[],
): BarreBlocage[] {
  const parJour = new Map<string, DateBloqueeMo1>();
  for (const d of datesBloquees) {
    if (!estBlocageAffiche(d)) continue;
    if (!parJour.has(d.date)) parJour.set(d.date, d);
  }
  const barres: BarreBlocage[] = [];
  let courante: BarreBlocage | null = null;
  let cleCourante = "";
  jours.forEach((jour, i) => {
    const d = parJour.get(jour);
    if (!d) {
      courante = null;
      return;
    }
    const cle = normaliser(d.motif ?? "");
    const note = d.note?.trim() ?? "";
    if (courante && cle === cleCourante) {
      courante.fin = jour;
      courante.nbJours += 1;
      if (note && !courante.notes.includes(note)) courante.notes.push(note);
      return;
    }
    courante = {
      debut: jour,
      fin: jour,
      premier: i,
      nbJours: 1,
      motif: (d.motif ?? "").trim(),
      notes: note ? [note] : [],
    };
    cleCourante = cle;
    barres.push(courante);
  });
  return barres;
}
