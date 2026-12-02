/**
 * La Timeline et les états des lieux de la fenêtre seed (mi-février → fin mars 2026)
 * sont encore rapprochés de la période en cours. Les événements du calendrier,
 * eux, gardent le libellé et les dates enregistrés.
 */
import { ANCRE_SEED_MO1 } from "@/data/planning-mo1";

const MOIS = [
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

/** Fenêtre du corpus de démo « en cours » au moment du seed (mi-février → fin mars 2026). */
const FENETRE_DEBUT = new Date(2026, 1, 15).getTime();
const FENETRE_FIN = new Date(2026, 2, 31).getTime();

function debutLocal(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function estDansFenetreDemo(date: Date) {
  const t = debutLocal(date).getTime();
  return t >= FENETRE_DEBUT && t <= FENETRE_FIN;
}

export function decalageDemoJours(maintenant: Date) {
  return Math.round(
    (debutLocal(maintenant).getTime() - debutLocal(ANCRE_SEED_MO1).getTime()) / 86_400_000,
  );
}

/** Décale une date de la fenêtre seed vers la période courante. Les autres dates ne bougent pas. */
export function projeterDateDemo(date: Date, maintenant: Date) {
  const ancre = debutLocal(date);
  if (!estDansFenetreDemo(ancre)) return ancre;
  const copie = new Date(ancre);
  copie.setDate(copie.getDate() + decalageDemoJours(maintenant));
  return copie;
}

const INDEX_MOIS = new Map(MOIS.map((nom, index) => [nom, index]));

function isoLocal(date: Date) {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const j = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${j}`;
}

/** Champ `<input type="date">` : `2026-04-27`, sans décalage UTC. */
function lireDateIso(texte: string) {
  const lu = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texte.trim());
  if (!lu) return null;
  const an = Number(lu[1]);
  const mois = Number(lu[2]) - 1;
  const jour = Number(lu[3]);
  const date = new Date(an, mois, jour);
  if (date.getFullYear() !== an || date.getMonth() !== mois || date.getDate() !== jour) return null;
  return date;
}

/** « 27 avril 2026 » ou « 3 mai », l'année pouvant venir de l'autre borne. */
function lireDateFr(texte: string, annee?: number) {
  const morceau = texte
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  const lu = /^(\d{1,2})\s+([a-z]+)(?:\s+(\d{4}))?$/.exec(morceau);
  if (!lu) return null;
  const nomMois = MOIS.find((nom) => nom.normalize("NFD").replace(/\p{Diacritic}/gu, "") === lu[2]);
  const mois = nomMois === undefined ? undefined : INDEX_MOIS.get(nomMois);
  const an = Number(lu[3] ?? annee);
  if (mois === undefined || !Number.isInteger(an)) return null;
  return new Date(an, mois, Number(lu[1]));
}

function lireBorne(texte: string, annee?: number) {
  return lireDateIso(texte) ?? lireDateFr(texte, annee);
}

/** Plage écrite dans `evenements.dates`. Aucun décalage vers aujourd'hui. */
export function intervalleDepuisLibelle(dates: string) {
  const texte = dates.trim();
  const borne = texte.split(/\s+[–—-]\s+|\s+au\s+/i);
  if (borne.length === 2 && borne[0] && borne[1]) {
    const fin = lireBorne(borne[1]);
    const debut = lireBorne(borne[0], fin?.getFullYear());
    if (debut && fin) return { debut: isoLocal(debut), fin: isoLocal(fin) };
  }
  const joursMemeMois = /^(\d{1,2})\s*-\s*(\d{1,2})\s+([a-zàâéèêëîïôùûüç]+)\s+(\d{4})$/i.exec(
    texte,
  );
  if (joursMemeMois) {
    const debut = lireDateFr(`${joursMemeMois[1]} ${joursMemeMois[3]} ${joursMemeMois[4]}`);
    const fin = lireDateFr(`${joursMemeMois[2]} ${joursMemeMois[3]} ${joursMemeMois[4]}`);
    if (debut && fin) return { debut: isoLocal(debut), fin: isoLocal(fin) };
  }
  const unique = lireBorne(texte);
  if (!unique) return null;
  const iso = isoLocal(unique);
  return { debut: iso, fin: iso };
}

export function evenementCouvreJour(dates: string, jour: string) {
  const plage = intervalleDepuisLibelle(dates);
  if (!plage) return false;
  return jour >= plage.debut && jour <= plage.fin;
}

/** Le libellé affiché est celui enregistré, pas une date recollée sur aujourd'hui. */
export function datesEvenementPourAffichage(_id: string, dates: string, _maintenant?: Date) {
  return dates;
}
