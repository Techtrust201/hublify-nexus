import { nuitsChevauchement } from "@/lib/analyse-vue";

/** Sous-ensemble d'une réservation utile aux cartes du patrimoine. */
export type SejourCarte = {
  bienId: string;
  arrivee: string;
  depart: string;
  plateforme: string;
  statut: string;
};

/** Sous-ensemble d'un logement utile au filtre de l'en-tête. */
export type LogementFiltrable = {
  nom: string;
  adresse: string;
  proprietaire: string;
};

export const TOUS_PROPRIETAIRES = "tous";
/** Valeur du filtre « Mes biens en propre » (maquette : option `__own`). */
export const BIENS_EN_PROPRE = "__own";

/** Logement sans propriétaire mandant = bien en propre (même règle que la carte : « Bien en propre »). */
export function estBienEnPropre(l: { proprietaire: string }) {
  const nom = l.proprietaire.trim();
  return !nom || nom === "—";
}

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

function normaliser(texte: string) {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function finDeMois(annee: number, mois: number) {
  const jours = new Date(Date.UTC(annee, mois, 0)).getUTCDate();
  return `${annee}-${String(mois).padStart(2, "0")}-${String(jours).padStart(2, "0")}`;
}

/**
 * Occupation du mois contenant `jourIso` : nuits réservées (hors annulations)
 * rapportées aux nuits du mois, plafonnée à 100 %.
 */
export function occupationDuMois(
  sejours: readonly SejourCarte[],
  bienId: string,
  jourIso: string,
): { mois: string; pourcent: number } {
  const annee = Number(jourIso.slice(0, 4));
  const mois = Number(jourIso.slice(5, 7));
  if (!annee || !mois) return { mois: "", pourcent: 0 };
  const debut = `${annee}-${String(mois).padStart(2, "0")}-01`;
  const fin = finDeMois(annee, mois);
  const nuitsMois = Number(fin.slice(8, 10));
  const nuits = sejours
    .filter((s) => s.bienId === bienId && s.statut !== "Annulé")
    .reduce((n, s) => n + nuitsChevauchement(s.arrivee, s.depart, debut, fin), 0);
  return {
    mois: MOIS[mois - 1] ?? "",
    pourcent: Math.min(100, Math.round((nuits / nuitsMois) * 100)),
  };
}

/** Canaux réellement observés dans les réservations du logement (hors annulations). */
export function canauxDuLogement(sejours: readonly SejourCarte[], bienId: string): string[] {
  const vus = new Set<string>();
  for (const s of sejours) {
    if (s.bienId === bienId && s.statut !== "Annulé" && s.plateforme) vus.add(s.plateforme);
  }
  return [...vus].sort((a, b) => a.localeCompare(b, "fr"));
}

/** Propriétaires distincts, triés, sans la valeur vide « — ». */
export function proprietairesDistincts(logements: readonly LogementFiltrable[]): string[] {
  const noms = new Set<string>();
  for (const l of logements) {
    const nom = l.proprietaire.trim();
    if (nom && nom !== "—") noms.add(nom);
  }
  return [...noms].sort((a, b) => a.localeCompare(b, "fr"));
}

/**
 * Filtre de l'en-tête : propriétaire exact, puis recherche insensible à la casse
 * et aux accents sur le nom et l'adresse (la ville fait partie de l'adresse).
 */
export function filtrerLogements<T extends LogementFiltrable>(
  logements: readonly T[],
  { recherche, proprietaire }: { recherche: string; proprietaire: string },
): T[] {
  const terme = normaliser(recherche.trim());
  return logements.filter((l) => {
    if (proprietaire === BIENS_EN_PROPRE) {
      if (!estBienEnPropre(l)) return false;
    } else if (proprietaire !== TOUS_PROPRIETAIRES && l.proprietaire !== proprietaire) return false;
    if (!terme) return true;
    return normaliser(`${l.nom} ${l.adresse}`).includes(terme);
  });
}

/** « 15 logements · 62 couchages », accordé au singulier. */
export function resumeParc(logements: number, couchages: number) {
  const l = `${logements} logement${logements > 1 ? "s" : ""}`;
  const c = `${couchages} couchage${couchages > 1 ? "s" : ""}`;
  return `${l} · ${c}`;
}

/** « T2 · 48 m² · 4 voyageurs » : seuls les éléments renseignés apparaissent. */
export function caracteristiquesLogement({
  typologie,
  surface,
  voyageurs,
}: {
  typologie: string;
  surface: string;
  voyageurs: number;
}) {
  const parties: string[] = [];
  if (typologie.trim()) parties.push(typologie.trim());
  const s = surface.trim();
  if (s && s !== "—") parties.push(/m²|m2/i.test(s) ? s : `${s} m²`);
  if (voyageurs > 0) parties.push(`${voyageurs} voyageur${voyageurs > 1 ? "s" : ""}`);
  return parties.join(" · ");
}

export type DecorCarte = "mer" | "salon" | "chambre";

/** Illustration stable d'un logement tant qu'il n'a pas de photo affichable. */
export function decorDuLogement(nom: string): DecorCarte {
  let h = 0;
  for (const c of nom) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (["mer", "salon", "chambre"] as const)[h % 3] ?? "mer";
}
