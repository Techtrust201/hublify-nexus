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

/** Libellé des nuits hors de toute période (maquette vidéo 1, 02:20 : « Bloqué · aucune période »). */
export const LIBELLE_SANS_PERIODE = "Bloqué · aucune période";

export type BarreSansPeriode = Pick<BarreBlocage, "debut" | "fin" | "premier" | "nbJours">;

/**
 * Écarts lot 3 : nuits affichées « Bloqué · aucune période » (maquette : Forville, « Période 0 »,
 * barré tout le mois). Seulement si l'organisation utilise les périodes (au moins une définie sur
 * un logement) : sans aucune période, le planning reste celui d'avant. Une nuit est « sans période » si elle n'a aucune date
 * bloquée (ni période, ni préparation, ni blocage) et n'est pas couverte par une réservation.
 * Affichage seulement : rien n'est écrit, la réservation directe reste possible.
 */
export function barresSansPeriode(
  jours: readonly string[],
  datesBloquees: readonly Pick<DateBloqueeMo1, "date" | "motif">[],
  reservations: readonly { arrivee: string; depart: string }[],
  /** L'organisation a au moins une période définie (sur n'importe quel logement). */
  organisationAvecPeriodes: boolean,
): BarreSansPeriode[] {
  if (!organisationAvecPeriodes) return [];
  const occupees = new Set(datesBloquees.map((d) => d.date));
  const reservee = (jour: string) => reservations.some((r) => r.arrivee <= jour && jour < r.depart);
  const barres: BarreSansPeriode[] = [];
  let courante: BarreSansPeriode | null = null;
  jours.forEach((jour, i) => {
    if (occupees.has(jour) || reservee(jour)) {
      courante = null;
      return;
    }
    if (courante) {
      courante.fin = jour;
      courante.nbJours += 1;
      return;
    }
    courante = { debut: jour, fin: jour, premier: i, nbJours: 1 };
    barres.push(courante);
  });
  return barres;
}

/** Mise en forme du libellé d'une barre de blocage, du plus complet au plus serré. */
export type LibelleAjuste =
  | { mode: "complet" | "motif"; lignes: [string] }
  | { mode: "deux-lignes" | "coupure"; lignes: [string, string] }
  | { mode: "tronque"; lignes: [string] };

const VOYELLES = /[aeiouyàâäéèêëîïôöùûü]/i;

/**
 * Coupures possibles d'un mot (« Préparation » → « Prépa- » / « ration »), de la plus
 * équilibrée à la moins équilibrée. Règle simple du français : on coupe entre une voyelle et
 * la consonne qui suit, en gardant au moins 3 lettres de chaque côté.
 */
export function coupuresMot(mot: string): [string, string][] {
  const out: { a: string; b: string; ecart: number }[] = [];
  for (let k = 3; k <= mot.length - 3; k++) {
    const avant = mot[k - 1] ?? "";
    const apres = mot[k] ?? "";
    if (!VOYELLES.test(avant) || VOYELLES.test(apres) || !/\p{L}/u.test(apres)) continue;
    out.push({ a: `${mot.slice(0, k)}-`, b: mot.slice(k), ecart: Math.abs(mot.length - 2 * k) });
  }
  return out.sort((x, y) => x.ecart - y.ecart).map((c) => [c.a, c.b]);
}

/**
 * Écarts lot 3 : choisit le libellé d'une barre de blocage selon la place (`largeur`, px) et
 * deux mesures de texte (`grand` à 11 px, `petit` à 9,5 px). Ordre : « Bloqué · Travaux »,
 * deux lignes « Bloqué · » / « Travaux », « Travaux » seul, mot coupé « Prépa- » / « ration »,
 * puis troncature (points de suspension). L'infobulle garde toujours le libellé complet.
 */
export function ajusterLibelleBlocage(
  motif: string,
  largeur: number,
  grand: (texte: string) => number,
  petit: (texte: string) => number,
): LibelleAjuste {
  const complet = libelleBarreBlocage(motif);
  const seul = motifSeulBarreBlocage(motif);
  if (grand(complet) <= largeur) return { mode: "complet", lignes: [complet] };
  if (complet !== seul && petit("Bloqué ·") <= largeur && petit(seul) <= largeur) {
    return { mode: "deux-lignes", lignes: ["Bloqué ·", seul] };
  }
  if (grand(seul) <= largeur) return { mode: "motif", lignes: [seul] };
  if (!/\s/.test(seul)) {
    for (const [a, b] of coupuresMot(seul)) {
      if (petit(a) <= largeur && petit(b) <= largeur) return { mode: "coupure", lignes: [a, b] };
    }
  }
  return { mode: "tronque", lignes: [seul] };
}

/** L'organisation a défini au moins une période (bail ou saisonnier). */
export function avecPeriodes(datesBloquees: readonly Pick<DateBloqueeMo1, "motif">[]): boolean {
  return datesBloquees.some((d) => OUVERTURES.has(normaliser(d.motif ?? "")));
}
