/**
 * Écarts lot 7 : champ « mois » toujours en français. `<input type="month">` affiche le mois dans
 * la langue du navigateur (« December 2026 ») ; ce champ à deux listes est identique partout.
 * La valeur reste au format `AAAA-MM`.
 */

export const MOIS_FR = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
] as const;

const FORMAT = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Découpe `AAAA-MM` ; null si la valeur n'est pas un mois valide. */
export function decouperMois(valeur: string): { annee: number; mois: number } | null {
  const m = FORMAT.exec(valeur);
  if (!m) return null;
  return { annee: Number(m[1]), mois: Number(m[2]) };
}

/** `AAAA-MM` depuis une année et un mois (1 à 12). */
export function composerMois(annee: number, mois: number): string {
  return `${String(annee).padStart(4, "0")}-${String(mois).padStart(2, "0")}`;
}

/** « décembre 2026 » ; la valeur brute si elle n'est pas un mois valide. */
export function libelleMois(valeur: string): string {
  const d = decouperMois(valeur);
  return d ? `${MOIS_FR[d.mois - 1]} ${d.annee}` : valeur;
}

/** Années proposées autour de l'année courante du champ (par défaut 3 avant, 3 après). */
export function anneesProposees(annee: number, avant = 3, apres = 3): number[] {
  return Array.from({ length: avant + apres + 1 }, (_, i) => annee - avant + i);
}
