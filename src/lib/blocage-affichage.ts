import { MOTIFS_BLOCAGE, nombreDeNuits, type MotifBlocage } from "@/lib/blocage-motif";

/**
 * Blocage de dates avec motif (P2b) : textes de la fenêtre « Bloquer des dates »
 * et de la confirmation, d'après la maquette Yannick (vidéo 1, 04:20–04:50).
 * Confirmation de la maquette : « Dates bloquées : 6 mai → 7 mai (2 nuits) · Californie. »
 */

const MOIS_FR = [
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
];

/** « 2027-05-06 » → « 6 mai » (sans année, comme la confirmation de la maquette). */
export function jourMoisFr(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const mois = MOIS_FR[Number(m[2]) - 1];
  if (!mois) return iso;
  return `${Number(m[3])} ${mois}`;
}

export function messageConfirmationBlocage(p: {
  debut: string;
  fin: string;
  nuits?: number;
  logement: string;
}): string {
  const nuits = p.nuits ?? nombreDeNuits(p.debut, p.fin);
  const mot = nuits > 1 ? "nuits" : "nuit";
  const logement = p.logement.trim();
  return `Dates bloquées : ${jourMoisFr(p.debut)} → ${jourMoisFr(p.fin)} (${nuits} ${mot})${
    logement ? ` · ${logement}` : ""
  }.`;
}

/** Normalise pour comparer une saisie au clavier avec la liste des motifs (casse, accents). */
function normaliser(texte: string) {
  return texte.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
}

/**
 * Motif de la liste qui correspond exactement à la saisie (casse et accents ignorés),
 * sinon `null`. La liste est fermée : le serveur refuse tout autre motif.
 */
export function motifDepuisSaisie(saisie: string): MotifBlocage | null {
  const n = normaliser(saisie);
  return MOTIFS_BLOCAGE.find((m) => normaliser(m) === n) ?? null;
}

/** Suggestions de la liste déroulante : celles qui contiennent la saisie (toutes si vide ou exacte). */
export function suggestionsMotif(saisie: string): MotifBlocage[] {
  const n = normaliser(saisie);
  if (!n || motifDepuisSaisie(saisie)) return [...MOTIFS_BLOCAGE];
  const filtrees = MOTIFS_BLOCAGE.filter((m) => normaliser(m).includes(n));
  return filtrees.length > 0 ? filtrees : [...MOTIFS_BLOCAGE];
}
