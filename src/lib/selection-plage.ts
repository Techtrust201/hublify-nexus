/**
 * Sélection d'une plage de jours sur une ligne du planning (glisser à la souris
 * ou au doigt). Logique pure, sans DOM, pour être testée à part.
 */

export type PlageJours = { debut: string; fin: string };

/** Index borné dans [0, nbJours - 1]. Un index non fini revient à 0. */
export function bornerIndex(index: number, nbJours: number): number {
  if (nbJours <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  return Math.min(nbJours - 1, Math.max(0, Math.trunc(index)));
}

/**
 * Index du jour sous le pointeur, d'après sa position horizontale dans la ligne.
 * La position verticale est ignorée : la sélection ne quitte jamais la ligne du
 * logement, et un pointeur sorti à gauche ou à droite reste sur le premier ou le
 * dernier jour affiché.
 */
export function indexDepuisPosition(
  x: number,
  gauche: number,
  largeur: number,
  nbJours: number,
): number {
  if (nbJours <= 0 || largeur <= 0) return 0;
  return bornerIndex(Math.floor(((x - gauche) / largeur) * nbJours), nbJours);
}

/** Deux dates ISO (AAAA-MM-JJ) remises dans l'ordre chronologique. */
export function ordonnerPlage(a: string, b: string): PlageJours {
  return a <= b ? { debut: a, fin: b } : { debut: b, fin: a };
}

/** Plage entre le jour d'ancrage et le jour courant, quel que soit le sens du glissement. */
export function plageDepuisIndices(jours: readonly string[], ancre: number, courant: number) {
  if (jours.length === 0) return null;
  const i = bornerIndex(ancre, jours.length);
  const j = bornerIndex(courant, jours.length);
  const premier = Math.min(i, j);
  const dernier = Math.max(i, j);
  return {
    debut: jours[premier]!,
    fin: jours[dernier]!,
    premier,
    dernier,
    nbJours: dernier - premier + 1,
  };
}

/** Nombre de jours inclus dans la plage (1 pour une plage d'un jour). */
export function nbJoursPlage(plage: PlageJours): number {
  const ms = Date.parse(`${plage.fin}T12:00:00Z`) - Date.parse(`${plage.debut}T12:00:00Z`);
  if (!Number.isFinite(ms)) return 0;
  return Math.round(Math.abs(ms) / 86_400_000) + 1;
}

/** Tous les jours ISO de la plage, bornes comprises, dans l'ordre. */
export function joursDeLaPlage(plage: PlageJours): string[] {
  const { debut, fin } = ordonnerPlage(plage.debut, plage.fin);
  const out: string[] = [];
  const d = new Date(`${debut}T12:00:00Z`);
  const limite = new Date(`${fin}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || Number.isNaN(limite.getTime())) return out;
  while (d <= limite && out.length < 400) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export function jourDansPlage(jour: string, plage: PlageJours | null): boolean {
  if (!plage) return false;
  const { debut, fin } = ordonnerPlage(plage.debut, plage.fin);
  return jour >= debut && jour <= fin;
}

/** « 15 mai » à partir de « 2027-05-15 ». */
export function jourCourt(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
}
