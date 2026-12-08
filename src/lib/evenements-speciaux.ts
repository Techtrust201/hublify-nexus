/**
 * Planning P5 : « Événements spéciaux » activables dans Outils.
 *
 * Maquette Yannick (vidéo 1, 02:37 → 03:10) : « tu vas dans outils, tu vas dans événements
 * spéciaux, tu réactives […] moi j'ai désactivé des trucs qui me plaisaient pas ».
 * Chaque événement a un interrupteur ; les actifs s'affichent sur le planning avec le filtre
 * « Événements locaux », sous les logements de la ville de l'événement.
 *
 * Deux sources :
 * - le catalogue Hublify ci-dessous (dates relevées sur l'écran de la maquette) ;
 * - les événements déjà enregistrés par le compte (`public.evenements`, bouton « Ajouter »).
 * Le choix actif / inactif est enregistré par compte (migration 030). Sans choix enregistré,
 * ou tant que la migration n'est pas appliquée, tout est actif.
 */
import type { EvenementMo1, ImpactEvenement } from "@/data/planning-mo1";
import { intervalleDepuisLibelle } from "@/lib/periode-demo";

export type CategorieEvenement = "Culture" | "Salon / congrès" | "Festival" | "Sport" | "Ajouté";

export type EvenementSpecial = {
  id: string;
  titre: string;
  categorie: CategorieEvenement;
  ville: string;
  /** Premier et dernier jour (inclus), au format AAAA-MM-JJ. */
  debut: string;
  fin: string;
  impact: ImpactEvenement;
  source: "catalogue" | "compte";
  /** Événement du compte : localisation saisie (sert à trouver les logements concernés). */
  lieu?: string;
};

/** Événement prêt pour le planning : seulement les actifs, avec les logements concernés. */
export type EvenementPlanning = {
  id: string;
  titre: string;
  impact: ImpactEvenement;
  debut: string;
  fin: string;
  bienIds: string[];
};

/** Choix enregistrés : identifiant → actif. Un identifiant absent vaut « actif ». */
export type ChoixEvenements = Record<string, boolean>;

/**
 * Catalogue de la maquette (écran « Outils - Événements spéciaux », vidéo 1, 02:46 → 03:02).
 * Les dates sont celles affichées dans la maquette : à confirmer avec les organisateurs.
 */
export const CATALOGUE_EVENEMENTS_SPECIAUX: readonly EvenementSpecial[] = [
  {
    id: "spe-marche-noel-suquet-2026",
    titre: "Marché de Noël du Suquet",
    categorie: "Culture",
    ville: "Cannes",
    debut: "2026-12-05",
    fin: "2026-12-06",
    impact: "Impact modéré",
    source: "catalogue",
  },
  {
    id: "spe-midem-2027",
    titre: "MIDEM",
    categorie: "Salon / congrès",
    ville: "Cannes",
    debut: "2027-01-24",
    fin: "2027-01-27",
    impact: "Impact modéré",
    source: "catalogue",
  },
  {
    id: "spe-festival-jeux-2027",
    titre: "Festival international des jeux",
    categorie: "Festival",
    ville: "Cannes",
    debut: "2027-02-26",
    fin: "2027-02-28",
    impact: "Impact modéré",
    source: "catalogue",
  },
  {
    id: "spe-mipim-2027",
    titre: "MIPIM",
    categorie: "Salon / congrès",
    ville: "Cannes",
    debut: "2027-03-09",
    fin: "2027-03-12",
    impact: "Impact modéré",
    source: "catalogue",
  },
  {
    id: "spe-miptv-2027",
    titre: "MIPTV",
    categorie: "Salon / congrès",
    ville: "Cannes",
    debut: "2027-03-27",
    fin: "2027-03-31",
    impact: "Impact modéré",
    source: "catalogue",
  },
  {
    id: "spe-antibes-art-fair-2027",
    titre: "Antibes Art Fair",
    categorie: "Culture",
    ville: "Antibes",
    debut: "2027-04-16",
    fin: "2027-04-25",
    impact: "Impact modéré",
    source: "catalogue",
  },
  {
    id: "spe-saint-pierre-2027",
    titre: "Fête de la Saint-Pierre",
    categorie: "Culture",
    ville: "Antibes",
    debut: "2027-04-30",
    fin: "2027-05-02",
    impact: "Impact modéré",
    source: "catalogue",
  },
  {
    id: "spe-festival-cannes-2027",
    titre: "Festival de Cannes",
    categorie: "Festival",
    ville: "Cannes",
    debut: "2027-05-11",
    fin: "2027-05-22",
    impact: "Fort impact",
    source: "catalogue",
  },
  {
    id: "spe-voiles-antibes-2027",
    titre: "Voiles d'Antibes",
    categorie: "Sport",
    ville: "Antibes",
    debut: "2027-05-26",
    fin: "2027-05-30",
    impact: "Impact modéré",
    source: "catalogue",
  },
  {
    id: "spe-cannes-lions-2027",
    titre: "Cannes Lions",
    categorie: "Salon / congrès",
    ville: "Cannes",
    debut: "2027-06-21",
    fin: "2027-06-25",
    impact: "Impact modéré",
    source: "catalogue",
  },
];

/** Longueur maximale d'un identifiant d'événement (contrainte de la migration 030). */
export const ID_EVENEMENT_MAX = 120;

export function normaliserTexte(texte: string) {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Ville d'un événement du compte : début de la localisation (« Lyon Centre · à 500m… »). */
export function villeDepuisLieu(lieu: string): string {
  const premier = lieu.split(/[·,]/)[0]?.trim() ?? "";
  return premier || "—";
}

/** Événement du compte → ligne de la liste. `null` si ses dates sont illisibles. */
export function depuisEvenementCompte(e: EvenementMo1): EvenementSpecial | null {
  const plage = intervalleDepuisLibelle(e.dates);
  if (!plage) return null;
  return {
    id: e.id,
    titre: e.titre,
    categorie: "Ajouté",
    ville: villeDepuisLieu(e.lieu),
    debut: plage.debut,
    fin: plage.fin,
    impact: e.impact,
    source: "compte",
    lieu: e.lieu,
  };
}

/** Catalogue + événements du compte, par date de début puis titre. */
export function listeEvenementsSpeciaux(
  evenementsCompte: readonly EvenementMo1[],
  catalogue: readonly EvenementSpecial[] = CATALOGUE_EVENEMENTS_SPECIAUX,
): EvenementSpecial[] {
  const ids = new Set(catalogue.map((e) => e.id));
  const compte = evenementsCompte
    .filter((e) => !ids.has(e.id))
    .map(depuisEvenementCompte)
    .filter((e): e is EvenementSpecial => e !== null);
  return [...catalogue, ...compte].sort(
    (a, b) => a.debut.localeCompare(b.debut) || a.titre.localeCompare(b.titre, "fr"),
  );
}

export function estActif(choix: ChoixEvenements, id: string): boolean {
  return choix[id] !== false;
}

export type BienLocalisable = {
  id: string;
  nom: string;
  adresse?: string | undefined;
  immeubleId?: string | null | undefined;
};
export type ImmeubleLocalisable = { id: string; adresse: string };

function contientMot(texte: string, mot: string) {
  if (!mot) return false;
  const echappe = mot.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${echappe}($|[^a-z0-9])`).test(texte);
}

/**
 * Logements concernés.
 * - Catalogue : la ville de l'événement figure dans l'adresse du logement (ou de son immeuble).
 * - Événement du compte : règle historique du planning, le nom du logement (ou son dernier mot)
 *   figure dans la localisation saisie.
 */
export function logementsConcernes<B extends BienLocalisable>(
  evenement: EvenementSpecial,
  biens: readonly B[],
  immeubles: readonly ImmeubleLocalisable[] = [],
): B[] {
  if (evenement.source === "compte") {
    const lieu = (evenement.lieu ?? "").toLowerCase();
    return biens.filter((b) => {
      const cible = b.nom.toLowerCase();
      const court = cible.split(" ").pop() ?? cible;
      return lieu.includes(court) || lieu.includes(cible);
    });
  }
  const ville = normaliserTexte(evenement.ville);
  const adresseImmeuble = new Map(immeubles.map((i) => [i.id, normaliserTexte(i.adresse)]));
  return biens.filter((b) => {
    const textes = [
      normaliserTexte(b.adresse ?? ""),
      b.immeubleId ? (adresseImmeuble.get(b.immeubleId) ?? "") : "",
    ];
    return textes.some((t) => contientMot(t, ville));
  });
}

/** Événements actifs à dessiner sur le planning (filtre « Événements locaux » allumé). */
export function evenementsPourPlanning(
  liste: readonly EvenementSpecial[],
  choix: ChoixEvenements,
  biens: readonly BienLocalisable[],
  immeubles: readonly ImmeubleLocalisable[] = [],
): EvenementPlanning[] {
  return liste
    .filter((e) => estActif(choix, e.id))
    .map((e) => ({
      id: e.id,
      titre: e.titre,
      impact: e.impact,
      debut: e.debut,
      fin: e.fin,
      bienIds: logementsConcernes(e, biens, immeubles).map((b) => b.id),
    }));
}

/** Événements du planning qui concernent ce logement ce jour-là. */
export function evenementsDuJour(
  evenements: readonly EvenementPlanning[],
  bienId: string,
  jour: string,
): EvenementPlanning[] {
  return evenements.filter((e) => e.debut <= jour && jour <= e.fin && e.bienIds.includes(bienId));
}

/** Traits continus d'une ligne (vue Mois) : une suite de jours visibles par événement. */
export function traitsEvenements(
  evenements: readonly EvenementPlanning[],
  bienId: string,
  cles: readonly string[],
): { id: string; titre: string; debut: number; fin: number }[] {
  const traits: { id: string; titre: string; debut: number; fin: number }[] = [];
  for (const e of evenements) {
    if (!e.bienIds.includes(bienId)) continue;
    let debut = -1;
    cles.forEach((jour, i) => {
      const dedans = e.debut <= jour && jour <= e.fin;
      if (dedans && debut < 0) debut = i;
      if (!dedans && debut >= 0) {
        traits.push({ id: e.id, titre: e.titre, debut, fin: i - 1 });
        debut = -1;
      }
    });
    if (debut >= 0) traits.push({ id: e.id, titre: e.titre, debut, fin: cles.length - 1 });
  }
  return traits;
}

/** Jours de l'en-tête marqués d'un événement actif qui concerne au moins un logement. */
export function joursAvecEvenement(
  evenements: readonly EvenementPlanning[],
  cles: readonly string[],
): Set<string> {
  const jours = new Set<string>();
  for (const e of evenements) {
    if (e.bienIds.length === 0) continue;
    for (const jour of cles) if (e.debut <= jour && jour <= e.fin) jours.add(jour);
  }
  return jours;
}

// ------------------------------------------------------------------ Liste de l'onglet Outils

export type Horizon = "12-mois" | "tout";

export type FiltresEvenements = {
  recherche: string;
  ville: string;
  categorie: string;
  horizon: Horizon;
  /** AAAA-MM-JJ */
  aujourdhui: string;
};

function plusDouzeMois(jour: string) {
  const [a, m, j] = jour.split("-").map(Number) as [number, number, number];
  const d = new Date(a + 1, m - 1, j);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const jj = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${jj}`;
}

export function filtrerEvenements(
  liste: readonly EvenementSpecial[],
  f: FiltresEvenements,
): EvenementSpecial[] {
  const q = normaliserTexte(f.recherche);
  const limite = plusDouzeMois(f.aujourdhui);
  return liste.filter((e) => {
    if (f.ville && e.ville !== f.ville) return false;
    if (f.categorie && e.categorie !== f.categorie) return false;
    if (f.horizon === "12-mois" && (e.fin < f.aujourdhui || e.debut > limite)) return false;
    if (!q) return true;
    return [e.titre, e.ville, e.categorie].some((t) => normaliserTexte(t).includes(q));
  });
}

export function villesDe(liste: readonly EvenementSpecial[]): string[] {
  return [...new Set(liste.map((e) => e.ville))].sort((a, b) => a.localeCompare(b, "fr"));
}

export function categoriesDe(liste: readonly EvenementSpecial[]): string[] {
  return [...new Set(liste.map((e) => e.categorie))].sort((a, b) => a.localeCompare(b, "fr"));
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
] as const;

function morceaux(jour: string) {
  const [a, m, j] = jour.split("-").map(Number) as [number, number, number];
  return { a, m, j };
}

/** « 5 déc. → 6 déc. 2026 », « 3 mai 2026 » pour un seul jour. */
export function libellePeriode(debut: string, fin: string): string {
  const d = morceaux(debut);
  const f = morceaux(fin);
  const jourMois = (x: { j: number; m: number }) => `${x.j} ${MOIS_COURTS[x.m - 1]}`;
  if (debut === fin) return `${jourMois(d)} ${d.a}`;
  const anneeDebut = d.a !== f.a ? ` ${d.a}` : "";
  return `${jourMois(d)}${anneeDebut} → ${jourMois(f)} ${f.a}`;
}

/** Nombre de jours, bornes incluses. */
export function nombreDeJours(debut: string, fin: string): number {
  const d = morceaux(debut);
  const f = morceaux(fin);
  const ms = Date.UTC(f.a, f.m - 1, f.j) - Date.UTC(d.a, d.m - 1, d.j);
  return Math.round(ms / 86_400_000) + 1;
}

export type SejourSimple = { bienId: string; arrivee: string; depart: string };

/** Réservations (non annulées) qui chevauchent l'événement sur ses logements concernés. */
export function reservationsSurPeriode(
  evenement: Pick<EvenementSpecial, "debut" | "fin">,
  bienIds: readonly string[],
  sejours: readonly SejourSimple[],
): number {
  const ids = new Set(bienIds);
  return sejours.filter(
    (s) => ids.has(s.bienId) && s.arrivee <= evenement.fin && s.depart > evenement.debut,
  ).length;
}

/** Séjours non annulés : dossiers + lignes du calendrier sans dossier annulé correspondant. */
export function sejoursNonAnnules(
  dossiers: readonly (SejourSimple & { statut: string })[],
  calendrier: readonly SejourSimple[],
): SejourSimple[] {
  const cle = (s: SejourSimple) => `${s.bienId}|${s.arrivee}|${s.depart}`;
  const annules = new Set(dossiers.filter((d) => d.statut === "Annulé").map(cle));
  const vus = new Set<string>();
  const sortie: SejourSimple[] = [];
  for (const s of [...dossiers.filter((d) => d.statut !== "Annulé"), ...calendrier]) {
    const k = cle(s);
    if (annules.has(k) || vus.has(k)) continue;
    vus.add(k);
    sortie.push({ bienId: s.bienId, arrivee: s.arrivee, depart: s.depart });
  }
  return sortie;
}

/** Validation d'un lot de choix envoyé au serveur. `null` si invalide. */
export function validerChoix(input: unknown): { id: string; actif: boolean }[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > 500) return null;
  const sortie: { id: string; actif: boolean }[] = [];
  for (const c of input) {
    if (!c || typeof c !== "object") return null;
    const { id, actif } = c as { id?: unknown; actif?: unknown };
    if (typeof id !== "string" || typeof actif !== "boolean") return null;
    const propre = id.trim();
    if (!propre || propre.length > ID_EVENEMENT_MAX) return null;
    sortie.push({ id: propre, actif });
  }
  return sortie;
}
