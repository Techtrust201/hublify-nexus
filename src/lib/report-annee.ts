import { decalerJour, ecartJours, estJourValide } from "@/lib/poignees-periode";

/**
 * Écarts lot 4 : « Reporter sur l'année N+k » d'une période de règle (première nuit incluse,
 * départ NON inclus). Fonctions pures, sans horloge ; dates `AAAA-MM-JJ` sans fuseau.
 *
 * Deux modes, au choix de l'utilisateur :
 * - `dates` « garder les dates » : chaque borne retombe sur le même mois et le même jour,
 *   k années plus tard. La durée peut changer d'une nuit autour d'un 29 février : une borne du
 *   29 février, dans une année non bissextile, devient le 1er mars (la nuit du 29 février n'existe
 *   pas cette année-là : elle disparaît, les autres nuits gardent leur date). Une période qui ne
 *   contenait que cette nuit ne peut pas être reportée ;
 * - `semaine` « garder les jours de la semaine » : la première nuit tombe le même jour de la
 *   semaine que l'original, à la date la plus proche (de −3 à +3 jours) de sa date reportée, et
 *   le NOMBRE DE NUITS est conservé : toute la période garde ainsi la même suite de jours
 *   (un week-end reste un week-end, une semaine du samedi au samedi reste telle).
 *
 * Valable pour toute année de départ et tout k entier de 1 à `REPORT_K_MAX` ; une période à cheval
 * sur deux années (30 décembre → 3 janvier) est traitée sans cas particulier.
 */

export type ModeReport = "dates" | "semaine";
export const REPORT_K_MAX = 50;

export function estBissextile(annee: number): boolean {
  return (annee % 4 === 0 && annee % 100 !== 0) || annee % 400 === 0;
}

/** Même mois et même jour, `k` années plus tard ; le 29 février d'une année non bissextile → 1er mars. */
export function memeDateAnnee(iso: string, k: number): string {
  const [a, m, j] = iso.split("-") as [string, string, string];
  const annee = Number(a) + k;
  const absent = m === "02" && j === "29" && !estBissextile(annee);
  const pad = (n: number, l = 2) => String(n).padStart(l, "0");
  return absent ? `${pad(annee, 4)}-03-01` : `${pad(annee, 4)}-${m}-${j}`;
}

/** Jour de la semaine (0 = dimanche), à midi UTC : insensible au fuseau et à l'heure d'été. */
function jourSemaine(iso: string): number {
  return new Date(`${iso}T12:00:00Z`).getUTCDay();
}

export type ResultatReport =
  { ok: true; debut: string; depart: string; nuits: number } | { ok: false; message: string };

export function reporterSurAnnee(
  periode: { debut: string; depart: string },
  k: number,
  mode: ModeReport,
): ResultatReport {
  if (!Number.isInteger(k) || k < 1 || k > REPORT_K_MAX) {
    return { ok: false, message: `Choisissez un nombre d'années de 1 à ${REPORT_K_MAX}.` };
  }
  const { debut, depart } = periode;
  if (!estJourValide(debut) || !estJourValide(depart) || depart <= debut) {
    return { ok: false, message: "Indiquez d'abord une période valide à reporter." };
  }
  const nuits = ecartJours(debut, depart);
  const anneeCible = Number(debut.slice(0, 4)) + k;
  if (anneeCible > 9999) return { ok: false, message: "Année trop lointaine." };
  if (mode === "dates") {
    const d = memeDateAnnee(debut, k);
    const f = memeDateAnnee(depart, k);
    if (f <= d) {
      return {
        ok: false,
        message: `Cette période ne contient que le 29 février : cette nuit n'existe pas en ${anneeCible}.`,
      };
    }
    return { ok: true, debut: d, depart: f, nuits: ecartJours(d, f) };
  }
  const base = memeDateAnnee(debut, k);
  // Écart (−3 à +3) qui ramène la date reportée sur le jour de la semaine d'origine.
  let ecart = (jourSemaine(debut) - jourSemaine(base) + 7) % 7;
  if (ecart > 3) ecart -= 7;
  const d = decalerJour(base, ecart);
  return { ok: true, debut: d, depart: decalerJour(d, nuits), nuits };
}
