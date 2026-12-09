/**
 * Planning P5 : « Événements spéciaux » activables dans Outils.
 *
 * Maquette Yannick (vidéo 1, 02:37 → 03:10) : « tu vas dans outils, tu vas dans événements
 * spéciaux, tu réactives […] moi j'ai désactivé des trucs qui me plaisaient pas ».
 * Chaque événement a un interrupteur ; les actifs s'affichent sur le planning avec le filtre
 * « Événements locaux », sous les logements de la ville de l'événement.
 *
 * Deux sources :
 * - le catalogue Hublify ci-dessous : les 19 événements de la maquette, une ligne par édition
 *   annuelle, dates vérifiées sur la source officielle (docs/EVENEMENTS-SOURCES.md) et
 *   projection « même semaine » marquée « date estimée » pour les années non publiées ;
 * - les événements déjà enregistrés par le compte (`public.evenements`, bouton « Ajouter »).
 * Le choix actif / inactif est enregistré par compte (migration 030). Sans choix enregistré,
 * ou tant que la migration n'est pas appliquée, tout est actif.
 */
import type { EvenementMo1, ImpactEvenement } from "@/data/planning-mo1";
import { jourLocalIso } from "@/lib/jour-local";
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
  /**
   * Catalogue : `true` quand les dates de cette occurrence ne sont pas publiées par
   * l'organisateur (projection d'une année précédente, ou source non officielle).
   */
  estimee?: boolean;
  /** Catalogue : précision affichée au survol (ex. « Projection : même semaine qu'en 2027 »). */
  remarque?: string;
  /** Catalogue : page de l'organisateur (ou de la source utilisée). */
  sourceUrl?: string;
};

/** Événement prêt pour le planning : seulement les actifs, avec les logements concernés. */
export type EvenementPlanning = {
  id: string;
  titre: string;
  impact: ImpactEvenement;
  debut: string;
  fin: string;
  bienIds: string[];
  estimee?: boolean;
};

/** Choix enregistrés : identifiant → actif. Un identifiant absent vaut « actif ». */
export type ChoixEvenements = Record<string, boolean>;

/** Une édition annuelle d'un événement du catalogue. */
export type OccurrenceEvenement = {
  /** Année de l'édition (année du premier jour). */
  annee: number;
  /** Premier et dernier jour inclus, AAAA-MM-JJ. */
  debut: string;
  fin: string;
  /** `false` : dates publiées par l'organisateur. `true` : estimation. */
  estimee: boolean;
  remarque?: string;
};

/** Un événement récurrent du catalogue, avec ses éditions connues. */
export type DefinitionEvenement = {
  slug: string;
  titre: string;
  categorie: Exclude<CategorieEvenement, "Ajouté">;
  ville: string;
  impact: ImpactEvenement;
  /** Page officielle de l'événement (tableau docs/EVENEMENTS-SOURCES.md). */
  sourceUrl: string;
  occurrences: readonly OccurrenceEvenement[];
};

/**
 * Nombre d'années projetées au-delà de l'année en cours (réglable). L'horizon n'est pas une
 * année figée : il suit le calendrier, donc la projection marche pour n'importe quelle année.
 */
export const ANNEES_PROJECTION_AVANCE = 2;

/** Dernière année couverte par le catalogue (projections comprises) pour une date donnée. */
export function horizonCatalogue(aujourdhui: string = jourLocalIso()): number {
  return Number(aujourdhui.slice(0, 4)) + ANNEES_PROJECTION_AVANCE;
}

/** 52 semaines : la projection garde le même jour de la semaine. */
const JOURS_PROJECTION = 364;

function decalerIso(jour: string, jours: number) {
  const [a, m, j] = jour.split("-").map(Number) as [number, number, number];
  const d = new Date(Date.UTC(a, m - 1, j + jours));
  return d.toISOString().slice(0, 10);
}

/**
 * Éditions d'un événement jusqu'à `horizon` : les éditions connues, plus une projection pour
 * chaque année sans date publiée. La projection reprend la dernière édition connue décalée de
 * 52 semaines par année (même semaine, même jour — règle de la maquette, `syncEv`), et elle est
 * toujours marquée « date estimée ». Dès qu'une date officielle est ajoutée au catalogue pour
 * une année, elle remplace la projection de cette année.
 */
export function projeterOccurrences(
  def: Pick<DefinitionEvenement, "occurrences">,
  horizon: number = horizonCatalogue(),
): OccurrenceEvenement[] {
  const connues = [...def.occurrences].sort((a, b) => a.annee - b.annee);
  const premiere = connues[0];
  if (!premiere) return [];
  const sortie: OccurrenceEvenement[] = [];
  for (let annee = premiere.annee; annee <= horizon; annee += 1) {
    const exacte = connues.find((o) => o.annee === annee);
    if (exacte) {
      sortie.push(exacte);
      continue;
    }
    const base = [...connues].reverse().find((o) => o.annee < annee);
    if (!base) continue;
    const ecart = annee - base.annee;
    sortie.push({
      annee,
      debut: decalerIso(base.debut, JOURS_PROJECTION * ecart),
      fin: decalerIso(base.fin, JOURS_PROJECTION * ecart),
      estimee: true,
      remarque: `Date estimée : même semaine qu'en ${base.annee}, en attendant les dates officielles.`,
    });
  }
  return sortie;
}

/**
 * Catalogue de la maquette Yannick (19 événements, onglet « Événements spéciaux » et légende du
 * planning, relevé du 9 décembre 2026). Les dates de la maquette ont été vérifiées une à une sur
 * la source officielle de chaque événement le 9 décembre 2026 : voir docs/EVENEMENTS-SOURCES.md.
 * Quand l'organisateur n'a pas encore publié une édition, elle est marquée `estimee`.
 */
export const DEFINITIONS_EVENEMENTS: readonly DefinitionEvenement[] = [
  {
    slug: "paris-photo",
    titre: "Salon Paris Photo",
    categorie: "Salon / congrès",
    ville: "Paris",
    impact: "Impact modéré",
    sourceUrl: "https://www.parisphoto.com/fr-fr/info.html",
    occurrences: [
      { annee: 2026, debut: "2026-11-12", fin: "2026-11-15", estimee: false },
      { annee: 2027, debut: "2027-11-11", fin: "2027-11-14", estimee: false },
    ],
  },
  {
    slug: "salon-chocolat",
    titre: "Salon du Chocolat",
    categorie: "Salon / congrès",
    ville: "Paris",
    impact: "Impact modéré",
    sourceUrl: "https://www.salon-du-chocolat.com/en/paris/practical-info/buy-my-ticket",
    occurrences: [
      { annee: 2026, debut: "2026-10-28", fin: "2026-11-01", estimee: false },
      { annee: 2027, debut: "2027-10-28", fin: "2027-11-01", estimee: false },
    ],
  },
  {
    slug: "salon-nautique",
    titre: "Salon nautique",
    categorie: "Salon / congrès",
    ville: "Paris",
    impact: "Impact modéré",
    sourceUrl: "https://www.parisnauticshow.com/en/visit/",
    occurrences: [
      {
        annee: 2026,
        debut: "2026-11-25",
        fin: "2026-11-29",
        estimee: false,
        remarque: "Paris Nautic Show, parc des expositions Paris-Le Bourget.",
      },
      {
        annee: 2027,
        debut: "2027-11-24",
        fin: "2027-11-28",
        estimee: false,
        remarque: "Paris Nautic Show, parc des expositions Paris-Le Bourget.",
      },
    ],
  },
  {
    slug: "marche-noel-suquet",
    titre: "Marché de Noël du Suquet",
    categorie: "Culture",
    ville: "Cannes",
    impact: "Impact modéré",
    sourceUrl: "https://cotedazurfrance.fr/offres/noel-a-cannes-cannes-fr-5260369/",
    occurrences: [
      {
        annee: 2026,
        debut: "2026-11-28",
        fin: "2027-01-03",
        estimee: false,
        remarque:
          "Dates du marché de Noël de la Ville de Cannes (allées de la Liberté) : aucun marché propre au Suquet n'est publié.",
      },
    ],
  },
  {
    slug: "midem",
    titre: "MIDEM",
    categorie: "Salon / congrès",
    ville: "Cannes",
    impact: "Impact modéré",
    sourceUrl: "https://www.midem.com/informations-pratiques",
    occurrences: [{ annee: 2027, debut: "2027-01-19", fin: "2027-01-21", estimee: false }],
  },
  {
    slug: "festival-jeux",
    titre: "Festival international des jeux",
    categorie: "Festival",
    ville: "Cannes",
    impact: "Impact modéré",
    sourceUrl:
      "https://cannes.com/fr/agenda/evenements/saison-des-spectacles-du-palais-des-festivals-2026-2027/festival-international-des-jeux-2027.html",
    occurrences: [{ annee: 2027, debut: "2027-02-26", fin: "2027-02-28", estimee: false }],
  },
  {
    slug: "mipim",
    titre: "MIPIM",
    categorie: "Salon / congrès",
    ville: "Cannes",
    impact: "Impact modéré",
    sourceUrl: "https://www.mipim.com/en-gb/practical-information/hotels-and-travels.html",
    occurrences: [{ annee: 2027, debut: "2027-03-16", fin: "2027-03-19", estimee: false }],
  },
  {
    slug: "miptv",
    titre: "MIPTV",
    categorie: "Salon / congrès",
    ville: "Cannes",
    impact: "Impact modéré",
    sourceUrl: "https://www.miptv.com/",
    occurrences: [
      {
        annee: 2027,
        debut: "2027-03-27",
        fin: "2027-03-31",
        estimee: true,
        remarque:
          "Aucune édition cannoise annoncée pour 2027 : l'organisateur annonce MIP TALKS à Londres les 16 et 17 mars 2027. Dates de la maquette.",
      },
    ],
  },
  {
    slug: "antibes-art-fair",
    titre: "Antibes Art Fair",
    categorie: "Culture",
    ville: "Antibes",
    impact: "Impact modéré",
    sourceUrl: "https://www.fleamapket.com/event/antibes-art-fair/2027-04-10/",
    occurrences: [
      {
        annee: 2027,
        debut: "2027-04-10",
        fin: "2027-04-19",
        estimee: true,
        remarque:
          "Dates relevées sur un agenda : le site de l'organisateur ne les publie pas encore.",
      },
    ],
  },
  {
    slug: "saint-pierre",
    titre: "Fête de la Saint-Pierre",
    categorie: "Culture",
    ville: "Antibes",
    impact: "Impact modéré",
    sourceUrl:
      "https://provence-alpes-cotedazur.com/que-faire/sortir/toutes-les-sorties/fete-de-la-saint-pierre-antibes-fr-3099151/",
    occurrences: [{ annee: 2026, debut: "2026-06-27", fin: "2026-06-28", estimee: false }],
  },
  {
    slug: "festival-cannes",
    titre: "Festival de Cannes",
    categorie: "Festival",
    ville: "Cannes",
    impact: "Impact modéré",
    sourceUrl: "https://www.festival-cannes.com/",
    occurrences: [{ annee: 2027, debut: "2027-05-11", fin: "2027-05-22", estimee: false }],
  },
  {
    slug: "voiles-antibes",
    titre: "Voiles d'Antibes",
    categorie: "Sport",
    ville: "Antibes",
    impact: "Impact modéré",
    sourceUrl: "https://www.voilesdantibes.com/",
    occurrences: [{ annee: 2027, debut: "2027-06-02", fin: "2027-06-06", estimee: false }],
  },
  {
    slug: "cannes-lions",
    titre: "Cannes Lions",
    categorie: "Salon / congrès",
    ville: "Cannes",
    impact: "Impact modéré",
    sourceUrl: "https://www.canneslions.com/",
    occurrences: [{ annee: 2027, debut: "2027-06-21", fin: "2027-06-25", estimee: false }],
  },
  {
    slug: "jazz-juan",
    titre: "Jazz à Juan",
    categorie: "Festival",
    ville: "Antibes",
    impact: "Impact modéré",
    sourceUrl: "https://www.routedesfestivals.com/fr/festival/jazz-a-juan-1897",
    occurrences: [
      {
        annee: 2027,
        debut: "2027-07-08",
        fin: "2027-07-18",
        estimee: true,
        remarque: "Dates annoncées par les agendas : programme officiel pas encore publié.",
      },
    ],
  },
  {
    slug: "art-pyrotechnique",
    titre: "Festival d'art pyrotechnique",
    categorie: "Festival",
    ville: "Cannes",
    impact: "Impact modéré",
    sourceUrl:
      "https://www.palaisdesfestivals.com/actualite/le-festival-dart-pyrotechnique-de-cannes-devoile-son-palmares-et-annonce-le-lancement-du-cannes-sky-show-summit/",
    occurrences: [
      {
        annee: 2026,
        debut: "2026-07-04",
        fin: "2026-08-24",
        estimee: false,
        remarque: "Six soirées de feux d'artifice entre ces deux dates.",
      },
    ],
  },
  {
    slug: "yachting-festival",
    titre: "Cannes Yachting Festival",
    categorie: "Salon / congrès",
    ville: "Cannes",
    impact: "Impact modéré",
    sourceUrl:
      "https://www.cannesyachtingfestival.com/fr-fr/infos-pratiques/preparer-votre-visit.html",
    occurrences: [{ annee: 2027, debut: "2027-09-07", fin: "2027-09-12", estimee: false }],
  },
  {
    slug: "regates-royales",
    titre: "Régates Royales",
    categorie: "Sport",
    ville: "Cannes",
    impact: "Impact modéré",
    sourceUrl: "https://www.regatesroyales.com/",
    occurrences: [
      { annee: 2026, debut: "2026-09-19", fin: "2026-09-26", estimee: false },
      {
        annee: 2027,
        debut: "2027-09-18",
        fin: "2027-09-25",
        estimee: true,
        remarque: "Dates annoncées par la presse nautique : avis de course 2027 pas encore publié.",
      },
    ],
  },
  {
    slug: "mipcom",
    titre: "MIPCOM",
    categorie: "Salon / congrès",
    ville: "Cannes",
    impact: "Impact modéré",
    sourceUrl: "https://www.mipcom.com/en-gb/practical-info.html",
    occurrences: [{ annee: 2027, debut: "2027-10-18", fin: "2027-10-21", estimee: false }],
  },
  {
    slug: "ironman-nice",
    titre: "Ironman Nice-Côte d'Azur",
    categorie: "Sport",
    ville: "Nice",
    impact: "Impact modéré",
    sourceUrl: "https://www.ironman.com/races/im-france",
    occurrences: [
      {
        annee: 2027,
        debut: "2027-09-12",
        fin: "2027-09-12",
        estimee: false,
        remarque: "Course déplacée de juin à septembre à partir de 2027.",
      },
    ],
  },
];

/** Toutes les éditions du catalogue (connues et projetées jusqu'à l'horizon), en lignes. */
export function catalogueDepuisDefinitions(
  definitions: readonly DefinitionEvenement[],
  horizon: number = horizonCatalogue(),
): EvenementSpecial[] {
  return definitions.flatMap((def) =>
    projeterOccurrences(def, horizon).map((o) => {
      const ligne: EvenementSpecial = {
        id: `spe-${def.slug}-${o.annee}`,
        titre: def.titre,
        categorie: def.categorie,
        ville: def.ville,
        debut: o.debut,
        fin: o.fin,
        impact: def.impact,
        source: "catalogue",
        estimee: o.estimee,
        sourceUrl: def.sourceUrl,
      };
      if (o.remarque) ligne.remarque = o.remarque;
      return ligne;
    }),
  );
}

/** Catalogue pour une date donnée (éditions connues et projetées jusqu'à l'horizon). */
export function catalogueEvenementsSpeciaux(
  aujourdhui: string = jourLocalIso(),
  definitions: readonly DefinitionEvenement[] = DEFINITIONS_EVENEMENTS,
): EvenementSpecial[] {
  return catalogueDepuisDefinitions(definitions, horizonCatalogue(aujourdhui));
}

export const CATALOGUE_EVENEMENTS_SPECIAUX: readonly EvenementSpecial[] =
  catalogueEvenementsSpeciaux();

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
      ...(e.estimee ? { estimee: true } : {}),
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

function titreTrait(e: EvenementPlanning) {
  return e.estimee ? `${e.titre} · date estimée` : e.titre;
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
        traits.push({ id: e.id, titre: titreTrait(e), debut, fin: i - 1 });
        debut = -1;
      }
    });
    if (debut >= 0) traits.push({ id: e.id, titre: titreTrait(e), debut, fin: cles.length - 1 });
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
