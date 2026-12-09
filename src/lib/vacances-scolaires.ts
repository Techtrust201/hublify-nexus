import { decalerJour, estJourValide } from "@/lib/poignees-periode";

/**
 * Écarts lot 3 : calendrier des vacances scolaires (modèle rapide « Vacances scolaires en
 * saisonnier, bail le reste » de l'assistant « Définir période de location »).
 *
 * Source officielle : jeu de données « fr-en-calendrier-scolaire » de data.education.gouv.fr
 * (voir `@/data/vacances-scolaires-serveur`). Quand l'API est injoignable, on utilise les
 * données statiques de ce fichier, recopiées des arrêtés du 22 octobre 2025 (année 2026-2027) et
 * du 21 juillet 2026 (année 2027-2028) et recoupées avec l'API le 9 décembre 2026.
 *
 * Convention (celle de l'Éducation nationale) : « du samedi 19 décembre au lundi 4 janvier » =
 * départ après la classe du vendredi/samedi, reprise le matin du lundi. Les nuits de vacances
 * sont donc du 19 décembre (incluse) au 3 janvier (incluse) : la reprise n'est pas une nuit de
 * vacances. Les ponts (Ascension) ne sont pas des vacances scolaires et sont ignorés.
 */

export type ZoneScolaire = "ABC" | "A" | "B" | "C" | "Corse";

export const ZONES_SCOLAIRES: readonly { id: ZoneScolaire; libelle: string }[] = [
  { id: "ABC", libelle: "Zones A, B, C" },
  { id: "A", libelle: "Zone A" },
  { id: "B", libelle: "Zone B" },
  { id: "C", libelle: "Zone C" },
  { id: "Corse", libelle: "Corse" },
];

/** Par défaut : zones A, B et C réunies, comme le modèle de la maquette (« vacances scolaires (A, B, C) »). */
export const ZONE_SCOLAIRE_DEFAUT: ZoneScolaire = "ABC";

export function estZoneScolaire(v: unknown): v is ZoneScolaire {
  return ZONES_SCOLAIRES.some((z) => z.id === v);
}

/** Nuits de vacances, bornes incluses : `debut` = premier soir, `fin` = veille de la reprise. */
export type VacancesPlage = { nom: string; debut: string; fin: string };

/** Durée par défaut de la fenêtre proposée par le modèle (modifiable : c'est le champ « Au »). */
export const ANNEES_FENETRE_DEFAUT = 2;

export type CalendrierScolaire = {
  zone: ZoneScolaire;
  source: "api" | "statique";
  /** Nuits couvertes par le calendrier : hors de cette fenêtre, on ne sait pas. */
  couvertureDebut: string;
  couvertureFin: string;
  vacances: VacancesPlage[];
  /** Vrai si une rentrée a dû être estimée (non publiée dans les données) pour clore un été. */
  rentreeEstimee?: boolean;
};

const DEBUT_COUVERTURE = "2026-07-04";

type LigneStatique = [zone: "A" | "B" | "C" | "Corse", nom: string, debut: string, reprise: string];

/** Données de secours (dates de reprise = lundi/mardi/jeudi indiqué par l'arrêté, non inclus). */
const STATIQUE: LigneStatique[] = [
  // 2026-2027 (arrêté du 22 octobre 2025) ; vacances d'été 2026 : samedi 4 juillet → rentrée
  // du mardi 1er septembre 2026 (Corse : jeudi 3 septembre 2026).
  ...(["A", "B", "C"] as const).flatMap((z): LigneStatique[] => [
    [z, "Vacances d'été", "2026-07-04", "2026-09-01"],
    [z, "Vacances de la Toussaint", "2026-10-17", "2026-11-02"],
    [z, "Vacances de Noël", "2026-12-19", "2027-01-04"],
    [z, "Vacances d'été", "2027-07-03", "2027-09-02"],
    [z, "Vacances de la Toussaint", "2027-10-23", "2027-11-08"],
    [z, "Vacances de Noël", "2027-12-18", "2028-01-03"],
  ]),
  ["A", "Vacances d'hiver", "2027-02-13", "2027-03-01"],
  ["B", "Vacances d'hiver", "2027-02-20", "2027-03-08"],
  ["C", "Vacances d'hiver", "2027-02-06", "2027-02-22"],
  ["A", "Vacances de printemps", "2027-04-10", "2027-04-26"],
  ["B", "Vacances de printemps", "2027-04-17", "2027-05-03"],
  ["C", "Vacances de printemps", "2027-04-03", "2027-04-19"],
  // 2027-2028 (arrêté du 21 juillet 2026) ; vacances d'été 2028 à partir du mardi 4 juillet 2028.
  ["A", "Vacances d'hiver", "2028-02-19", "2028-03-06"],
  ["B", "Vacances d'hiver", "2028-02-05", "2028-02-21"],
  ["C", "Vacances d'hiver", "2028-02-12", "2028-02-28"],
  ["A", "Vacances de printemps", "2028-04-22", "2028-05-09"],
  ["B", "Vacances de printemps", "2028-04-08", "2028-04-24"],
  ["C", "Vacances de printemps", "2028-04-15", "2028-05-02"],
  // Corse : calendrier fixé par le recteur, seule l'année 2026-2027 est publiée.
  ["Corse", "Vacances d'été", "2026-07-04", "2026-09-03"],
  ["Corse", "Vacances de la Toussaint", "2026-10-17", "2026-11-02"],
  ["Corse", "Vacances de Noël", "2026-12-19", "2027-01-04"],
  ["Corse", "Vacances d'hiver", "2027-02-13", "2027-03-01"],
  ["Corse", "Vacances de printemps", "2027-04-10", "2027-04-26"],
];

/** Fin de la couverture : veille du début des vacances d'été 2028 (rentrée 2028 non fixée). */
const FIN_STATIQUE: Record<"A" | "B" | "C" | "Corse", string> = {
  A: "2028-07-03",
  B: "2028-07-03",
  C: "2028-07-03",
  Corse: "2027-07-02",
};

/**
 * Secours : rentrées publiées par arrêté, utiles pour clore les vacances d'été quand l'API ne
 * donne que leur début. Pour toute autre année, la rentrée est estimée (voir `rentreeDeLAnnee`).
 */
const RENTREES_CONNUES: Record<string, string> = {
  "2026": "2026-09-01",
  "2027": "2027-09-02",
};

/** Rentrée de l'année `annee` : date connue, sinon premier jour de semaine à partir du 1er septembre. */
export function rentreeDeLAnnee(annee: string): { jour: string; estimee: boolean } {
  const connue = RENTREES_CONNUES[annee];
  if (connue) return { jour: connue, estimee: false };
  let jour = `${annee}-09-01`;
  for (let i = 0; i < 7; i += 1) {
    const dow = new Date(`${jour}T12:00:00Z`).getUTCDay();
    if (dow !== 0 && dow !== 6) break;
    jour = decalerJour(jour, 1);
  }
  return { jour, estimee: true };
}

function plageDepuisLigne([, nom, debut, reprise]: LigneStatique): VacancesPlage {
  return { nom, debut, fin: decalerJour(reprise, -1) };
}

function fusionner(plages: VacancesPlage[]): VacancesPlage[] {
  const tri = [...plages].sort((a, b) => (a.debut < b.debut ? -1 : a.debut > b.debut ? 1 : 0));
  const out: VacancesPlage[] = [];
  for (const p of tri) {
    const d = out[out.length - 1];
    if (d && p.debut <= decalerJour(d.fin, 1)) {
      if (p.fin > d.fin) d.fin = p.fin;
    } else {
      out.push({ ...p });
    }
  }
  return out;
}

function zonesDe(zone: ZoneScolaire): ("A" | "B" | "C" | "Corse")[] {
  return zone === "ABC" ? ["A", "B", "C"] : [zone];
}

/** Calendrier de secours pour une zone (« ABC » : réunion des trois zones). */
export function calendrierStatique(zone: ZoneScolaire): CalendrierScolaire {
  const zs = zonesDe(zone);
  const vacances = fusionner(
    STATIQUE.filter((l) => zs.includes(l[0])).map((l) => plageDepuisLigne(l)),
  );
  const fin = zs.map((z) => FIN_STATIQUE[z]).reduce((a, b) => (a < b ? a : b));
  return {
    zone,
    source: "statique",
    couvertureDebut: DEBUT_COUVERTURE,
    couvertureFin: fin,
    vacances,
  };
}

/** Ligne du jeu de données officiel (champs utiles). */
export type LigneApiScolaire = {
  description?: unknown;
  start_date?: unknown;
  end_date?: unknown;
  zones?: unknown;
  population?: unknown;
  annee_scolaire?: unknown;
};

const FUSEAU = "Europe/Paris";

/** Jour calendaire en heure de Paris d'un horodatage ISO de l'API (minuit local = 22 h/23 h UTC). */
export function jourParis(horodatage: unknown): string | null {
  if (typeof horodatage !== "string") return null;
  const t = Date.parse(horodatage);
  if (Number.isNaN(t)) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSEAU,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(t));
  return estJourValide(parts) ? parts : null;
}

function zoneApi(zones: unknown): "A" | "B" | "C" | "Corse" | null {
  if (zones === "Zone A") return "A";
  if (zones === "Zone B") return "B";
  if (zones === "Zone C") return "C";
  if (zones === "Corse") return "Corse";
  return null;
}

/**
 * Convertit les lignes de l'API en calendrier. Seules les vacances (Toussaint, Noël, hiver,
 * printemps, début des vacances d'été) de la population générale sont retenues. Les vacances
 * d'été sont closes par la rentrée connue ; sans rentrée connue, la couverture s'arrête la
 * veille de leur début (on ne devine rien). Retourne null si l'API n'a rien d'exploitable.
 */
export function calendrierDepuisApi(
  zone: ZoneScolaire,
  lignes: readonly LigneApiScolaire[],
): CalendrierScolaire | null {
  const zs = zonesDe(zone);
  const plages: VacancesPlage[] = [];
  let finConnue = "";
  let premiereAnnee = "";
  let estimee = false;
  const noter = (p: VacancesPlage) => {
    plages.push(p);
    if (p.fin > finConnue) finConnue = p.fin;
  };
  for (const l of lignes) {
    if (l.population !== undefined && l.population !== "-") continue;
    const z = zoneApi(l.zones);
    if (!z || !zs.includes(z)) continue;
    const nom = typeof l.description === "string" ? l.description.normalize("NFC").trim() : "";
    const debut = jourParis(l.start_date);
    if (!debut) continue;
    const annee = typeof l.annee_scolaire === "string" ? l.annee_scolaire.slice(0, 4) : "";
    if (/^\d{4}$/.test(annee) && (!premiereAnnee || annee < premiereAnnee)) premiereAnnee = annee;
    const reprise = jourParis(l.end_date);
    if (/^d[ée]but des vacances d.[ée]t[ée]$/i.test(nom)) {
      // Seul le début est publié : l'été court jusqu'à la rentrée de l'année suivante.
      const rentree = rentreeDeLAnnee(debut.slice(0, 4));
      if (rentree.jour > debut) {
        if (rentree.estimee) estimee = true;
        noter({ nom: "Vacances d'été", debut, fin: decalerJour(rentree.jour, -1) });
      }
      continue;
    }
    if (/^vacances d.[ée]t[ée]$/i.test(nom)) {
      if (reprise && reprise > debut) noter({ nom, debut, fin: decalerJour(reprise, -1) });
      continue;
    }
    if (!/^vacances (de la toussaint|de no[ëe]l|d.hiver|de printemps)$/i.test(nom)) continue;
    if (!reprise || reprise <= debut) continue;
    noter({ nom, debut, fin: decalerJour(reprise, -1) });
  }
  if (plages.length === 0) return null;
  return {
    zone,
    source: "api",
    couvertureDebut: premiereAnnee ? `${premiereAnnee}-09-01` : DEBUT_COUVERTURE,
    couvertureFin: finConnue,
    vacances: fusionner(plages),
    rentreeEstimee: estimee,
  };
}

/** Le calendrier couvre-t-il toute la fenêtre [debut, fin] ? */
export function couvre(c: CalendrierScolaire, debut: string, fin: string): boolean {
  return debut >= c.couvertureDebut && fin <= c.couvertureFin;
}

/** Fin proposée par défaut : `annees` ans après le début, bornée par la couverture du calendrier. */
export function finFenetreVacances(
  c: CalendrierScolaire,
  debut: string,
  annees: number = ANNEES_FENETRE_DEFAUT,
): string {
  const [a, m, j] = debut.split("-").map(Number) as [number, number, number];
  const cible = decalerJour(
    new Date(Date.UTC(a + annees, m - 1, j, 12)).toISOString().slice(0, 10),
    -1,
  );
  return cible < c.couvertureFin ? cible : c.couvertureFin;
}

export type NuitVacances = { jour: string; motif: "saison" | "bail" | "preparation" };

/**
 * Motif de chaque nuit de [debut, fin] : saisonnier pendant les vacances, bail le reste. À chaque
 * changement entre bail et saisonnier, les `preparation` premières nuits du nouveau segment sont
 * bloquées en « Préparation » (état des lieux, vérification du logement).
 */
export function nuitsVacances(
  c: CalendrierScolaire,
  debut: string,
  fin: string,
  preparation: number,
): NuitVacances[] {
  const base: { jour: string; motif: "saison" | "bail" }[] = [];
  let vi = 0;
  for (let jour = debut; jour <= fin; jour = decalerJour(jour, 1)) {
    while (vi < c.vacances.length && c.vacances[vi]!.fin < jour) vi += 1;
    const v = c.vacances[vi];
    base.push({ jour, motif: v && v.debut <= jour ? "saison" : "bail" });
  }
  let restant = 0;
  return base.map((n, i) => {
    if (i > 0 && n.motif !== base[i - 1]!.motif) restant = preparation;
    if (restant > 0) {
      restant -= 1;
      return { jour: n.jour, motif: "preparation" as const };
    }
    return n;
  });
}
