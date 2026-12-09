import { decalerJour, ecartJours, estJourValide, nuitsDeLaPeriode } from "@/lib/poignees-periode";
import {
  MOTIF_PREPARATION,
  MOTIFS_OUVERTURE,
  estMotifOuverture,
  nombreDeNuits,
} from "@/lib/blocage-motif";
import { ZONE_SCOLAIRE_DEFAUT, estZoneScolaire, type ZoneScolaire } from "@/lib/vacances-scolaires";

/**
 * Planning P4 : assistant « Définir période de location » en 4 étapes — règles pures.
 * Maquette Yannick, vidéo 1, 01:26–02:25 :
 * 1. Logements concernés (un, plusieurs ou tous) ;
 * 2. Période à définir : bail ou saisonnier, dates, modèles rapides ;
 * 3. Le reste de l'année : l'ouvrir dans l'autre type, ou ne rien changer ;
 * 4. Temps de préparation : nuits bloquées après la fin de la période.
 * « Une période de bail suivie d'une période bloquée — vu qu'il n'y a rien après, ça va se
 * bloquer — et ensuite une période de location saisonnière. »
 *
 * Stockage : `dates_bloquees`, une ligne par logement et par nuit (bornes incluses).
 * - bail : motif « Ouverture BAIL » (et « Ouverture », historique) ;
 * - saisonnier : motif « Ouverture SAISON » (nouveau, réservé) ;
 * - préparation : motif « Préparation » (blocage réservé, barre « Bloqué · Préparation »).
 * Une réservation couvre [arrivée, départ[ : elle n'est jamais recouverte.
 */

export type TypeLocation = "bail" | "saisonnier";
export type ResteAnnee = "autre" | "rien";

export const MOTIF_BAIL = "Ouverture BAIL";
export const MOTIF_SAISON = "Ouverture SAISON";

/**
 * Temps de préparation proposé par défaut : 2 jours, comme la maquette live (captures
 * 07d « Temps de préparation à chaque changement entre bail et saisonnier : 2 jours »).
 * La vidéo 1 (04:50) évoquait « une marche de un jour » : la maquette live fait foi.
 */
export const PREPARATION_DEFAUT = 2;
export const PREPARATION_MAX = 30;
export const LOGEMENTS_MAX = 200;
/** Une période définie par l'assistant ne dépasse pas 3 ans. */
export const NUITS_ASSISTANT_MAX = 1000;

export function motifDuType(type: TypeLocation): string {
  return type === "bail" ? MOTIF_BAIL : MOTIF_SAISON;
}

export function autreType(type: TypeLocation): TypeLocation {
  return type === "bail" ? "saisonnier" : "bail";
}

function normaliser(texte: string) {
  return texte.normalize("NFD").replace(/\p{M}/gu, "").trim().replace(/\s+/g, " ").toLowerCase();
}

/** Type de location d'une nuit : « Ouverture SAISON » → saisonnier ; autre ouverture → bail. */
export function typeDuMotif(motif: string | null | undefined): TypeLocation | null {
  const m = motif ?? "";
  if (!estMotifOuverture(m)) return null;
  return normaliser(m) === normaliser(MOTIF_SAISON) ? "saisonnier" : "bail";
}

export function estMotifPreparation(motif: string | null | undefined): boolean {
  return normaliser(motif ?? "") === normaliser(MOTIF_PREPARATION);
}

/** Nuits que l'assistant a le droit de remplacer : périodes (bail, saisonnier) et préparations. */
export function estRemplacable(motif: string | null | undefined): boolean {
  return estMotifOuverture(motif ?? "") || estMotifPreparation(motif);
}

/** Motifs exacts remplaçables (pour la garde SQL). */
export const MOTIFS_REMPLACABLES: readonly string[] = [...MOTIFS_OUVERTURE, MOTIF_PREPARATION];

/** Même jour un an plus tard (29 février → 28 février). */
export function ajouterUnAn(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number) as [number, number, number];
  const cible = new Date(Date.UTC(a + 1, m - 1, j, 12));
  if (cible.getUTCMonth() !== m - 1) cible.setUTCDate(0);
  return cible.toISOString().slice(0, 10);
}

/**
 * Fenêtre « reste de l'année » : douze mois à partir du début de la période, comme la maquette
 * (« jusqu'au 01 décembre 2027 » pour une période qui commence le 01/12/2026). Dernière nuit :
 * la veille du même jour un an plus tard.
 */
export function finFenetreAnnee(debut: string): string {
  return decalerJour(ajouterUnAn(debut), -1);
}

export type Plage = { debut: string; fin: string };

export type PlanPeriode = {
  type: TypeLocation;
  principale: Plage & { motif: string };
  /** Nuits bloquées « Préparation » juste après la fin de la période (null si 0 jour). */
  preparation: Plage | null;
  /** Reste de l'année dans l'autre type (null si « ne rien changer » ou rien à remplir). */
  reste: (Plage & { motif: string; type: TypeLocation }) | null;
  /** Nuits que l'assistant peut réécrire (du début de la période à la fin du reste). */
  zone: Plage;
};

export type SaisiePlan = {
  type: TypeLocation;
  debut: string;
  fin: string;
  reste: ResteAnnee;
  preparation: number;
};

/**
 * Découpage : [début, fin] dans le type choisi, puis `preparation` nuits bloquées, puis, si
 * l'on ouvre le reste de l'année, l'autre type jusqu'à la fin de la fenêtre de douze mois.
 */
export function planifierPeriode(s: SaisiePlan): PlanPeriode {
  const principale = { debut: s.debut, fin: s.fin, motif: motifDuType(s.type) };
  const preparation =
    s.preparation > 0
      ? { debut: decalerJour(s.fin, 1), fin: decalerJour(s.fin, s.preparation) }
      : null;
  const apres = preparation ? preparation.fin : s.fin;
  let reste: PlanPeriode["reste"] = null;
  if (s.reste === "autre") {
    const finFenetre = finFenetreAnnee(s.debut);
    const debutReste = decalerJour(apres, 1);
    if (debutReste <= finFenetre) {
      const t = autreType(s.type);
      reste = { debut: debutReste, fin: finFenetre, motif: motifDuType(t), type: t };
    }
  }
  const zoneFin = reste ? reste.fin : apres;
  return { type: s.type, principale, preparation, reste, zone: { debut: s.debut, fin: zoneFin } };
}

export type NuitExistante = { jour: string; motif: string };
export type ReservationPlan = {
  arrivee: string;
  depart: string;
  occupant?: string | null | undefined;
  statut?: string | null | undefined;
};

export type ConflitPlan =
  | { type: "reservation"; jour: string; occupant: string; arrivee: string; depart: string }
  | { type: "blocage"; jour: string; motif: string };

export type EcrituresPlan = {
  /** Nuits à écrire (insertion, ou remplacement d'une période / préparation existante). */
  ecrire: NuitExistante[];
  /** Périodes et préparations existantes de la zone qui ne sont pas réécrites : supprimées. */
  supprimer: string[];
  /** Nuits du reste de l'année laissées telles quelles (réservation ou blocage existant). */
  ignorees: string[];
};

function reservationSurNuit(r: ReservationPlan, jour: string) {
  if (r.statut === "Annulé" || !r.arrivee || !r.depart) return false;
  return r.arrivee <= jour && jour < r.depart;
}

/**
 * Nuits à écrire pour un logement. La période et sa préparation ne recouvrent jamais une
 * réservation non annulée ni un blocage (motif libre) : sinon, refus avec le premier conflit.
 * Le reste de l'année contourne réservations et blocages, sans les toucher.
 */
export function calculerEcritures(
  plan: PlanPeriode,
  existantes: readonly NuitExistante[],
  reservations: readonly ReservationPlan[],
): { ok: true; valeur: EcrituresPlan } | { ok: false; conflit: ConflitPlan } {
  const parJour = new Map<string, string>();
  for (const n of existantes) if (!parJour.has(n.jour)) parJour.set(n.jour, n.motif ?? "");

  const obstacle = (jour: string): ConflitPlan | null => {
    const r = reservations.find((x) => reservationSurNuit(x, jour));
    if (r) {
      return {
        type: "reservation",
        jour,
        occupant: (r.occupant ?? "").trim(),
        arrivee: r.arrivee,
        depart: r.depart,
      };
    }
    const motif = parJour.get(jour);
    if (motif !== undefined && !estRemplacable(motif)) return { type: "blocage", jour, motif };
    return null;
  };

  const ecrire: NuitExistante[] = [];
  const strictes: { plage: Plage; motif: string }[] = [
    { plage: plan.principale, motif: plan.principale.motif },
    ...(plan.preparation ? [{ plage: plan.preparation, motif: MOTIF_PREPARATION }] : []),
  ];
  for (const { plage, motif } of strictes) {
    for (const jour of nuitsDeLaPeriode(
      plage.debut,
      plage.fin,
      NUITS_ASSISTANT_MAX + PREPARATION_MAX,
    )) {
      const o = obstacle(jour);
      if (o) return { ok: false, conflit: o };
      ecrire.push({ jour, motif });
    }
  }
  const ignorees: string[] = [];
  if (plan.reste) {
    for (const jour of nuitsDeLaPeriode(plan.reste.debut, plan.reste.fin, 400)) {
      if (obstacle(jour)) ignorees.push(jour);
      else ecrire.push({ jour, motif: plan.reste.motif });
    }
  }
  const ecrits = new Set(ecrire.map((n) => n.jour));
  const supprimer = [...parJour.entries()]
    .filter(
      ([jour, motif]) =>
        jour >= plan.zone.debut &&
        jour <= plan.zone.fin &&
        !ecrits.has(jour) &&
        estRemplacable(motif),
    )
    .map(([jour]) => jour)
    .sort();
  // Une nuit déjà au bon motif n'est pas réécrite inutilement.
  const utiles = ecrire.filter((n) => parJour.get(n.jour) !== n.motif);
  return { ok: true, valeur: { ecrire: utiles, supprimer, ignorees } };
}

/**
 * Modèle « vacances scolaires » : toutes les nuits de la fenêtre sont écrites (saisonnier pendant
 * les vacances, bail le reste, préparation à chaque changement). Comme pour le reste de l'année
 * de l'assistant, une réservation ou un blocage libre n'est jamais recouvert : la nuit est laissée
 * telle quelle et comptée dans `ignorees` plutôt que de refuser deux ans de calendrier.
 */
export function calculerEcrituresVacances(
  nuits: readonly { jour: string; motif: "saison" | "bail" | "preparation" }[],
  existantes: readonly NuitExistante[],
  reservations: readonly ReservationPlan[],
): EcrituresPlan {
  const parJour = new Map<string, string>();
  for (const n of existantes) if (!parJour.has(n.jour)) parJour.set(n.jour, n.motif ?? "");
  const motifDe = {
    saison: MOTIF_SAISON,
    bail: MOTIF_BAIL,
    preparation: MOTIF_PREPARATION,
  } as const;
  const ecrire: NuitExistante[] = [];
  const ignorees: string[] = [];
  for (const n of nuits) {
    const motifExistant = parJour.get(n.jour);
    const bloquee =
      reservations.some((r) => reservationSurNuit(r, n.jour)) ||
      (motifExistant !== undefined && !estRemplacable(motifExistant));
    if (bloquee) {
      ignorees.push(n.jour);
      continue;
    }
    ecrire.push({ jour: n.jour, motif: motifDe[n.motif] });
  }
  const debut = nuits[0]?.jour ?? "";
  const fin = nuits[nuits.length - 1]?.jour ?? "";
  const ecrits = new Set(ecrire.map((n) => n.jour));
  const supprimer = [...parJour.entries()]
    .filter(
      ([jour, motif]) => jour >= debut && jour <= fin && !ecrits.has(jour) && estRemplacable(motif),
    )
    .map(([jour]) => jour)
    .sort();
  return { ecrire: ecrire.filter((n) => parJour.get(n.jour) !== n.motif), supprimer, ignorees };
}

export type SaisieAssistant = {
  bienIds?: unknown;
  type?: unknown;
  debut?: unknown;
  fin?: unknown;
  reste?: unknown;
  preparation?: unknown;
  /** « vacances » : saisonnier pendant les vacances scolaires, bail le reste (lot 3). */
  modele?: unknown;
  zone?: unknown;
};

export type AssistantValide = SaisiePlan & {
  bienIds: string[];
  modele?: "vacances";
  zone?: ZoneScolaire;
};

export function validerAssistant(
  s: SaisieAssistant,
): { ok: true; valeur: AssistantValide } | { ok: false; message: string } {
  const brut = Array.isArray(s.bienIds) ? s.bienIds : [];
  const bienIds = [
    ...new Set(
      brut
        .filter((x): x is string => typeof x === "string")
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ];
  if (bienIds.length === 0) return { ok: false, message: "Choisissez au moins un logement." };
  if (bienIds.length > LOGEMENTS_MAX || bienIds.some((x) => x.length > 200)) {
    return { ok: false, message: "Liste de logements invalide." };
  }
  const vacances = s.modele === "vacances";
  if (s.modele !== undefined && s.modele !== null && !vacances) {
    return { ok: false, message: "Modèle rapide inconnu." };
  }
  if (vacances && s.zone !== undefined && !estZoneScolaire(s.zone)) {
    return { ok: false, message: "Zone de vacances scolaires inconnue." };
  }
  if (!vacances && s.type !== "bail" && s.type !== "saisonnier") {
    return { ok: false, message: "Choisissez une période de bail ou saisonnière." };
  }
  if (!estJourValide(s.debut) || !estJourValide(s.fin)) {
    return { ok: false, message: "Les dates de la période ne sont pas valides." };
  }
  if (s.fin < s.debut) {
    return { ok: false, message: "La fin de la période doit être après son début." };
  }
  if (ecartJours(s.debut, s.fin) + 1 > NUITS_ASSISTANT_MAX) {
    return { ok: false, message: `Une période ne peut pas dépasser ${NUITS_ASSISTANT_MAX} nuits.` };
  }
  if (!vacances && s.reste !== "autre" && s.reste !== "rien") {
    return { ok: false, message: "Indiquez ce que devient le reste de l'année." };
  }
  const p = typeof s.preparation === "number" ? s.preparation : Number.NaN;
  if (!Number.isInteger(p) || p < 0 || p > PREPARATION_MAX) {
    return {
      ok: false,
      message: `Le temps de préparation doit être un nombre entier de 0 à ${PREPARATION_MAX} jours.`,
    };
  }
  if (vacances) {
    return {
      ok: true,
      valeur: {
        bienIds,
        type: "saisonnier",
        debut: s.debut,
        fin: s.fin,
        reste: "rien",
        preparation: p,
        modele: "vacances",
        zone: estZoneScolaire(s.zone) ? s.zone : ZONE_SCOLAIRE_DEFAUT,
      },
    };
  }
  return {
    ok: true,
    valeur: {
      bienIds,
      type: s.type as TypeLocation,
      debut: s.debut,
      fin: s.fin,
      reste: s.reste as ResteAnnee,
      preparation: p,
    },
  };
}

const MOIS_LONGS = [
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

/** « 01 septembre 2026 » — format long de la maquette. */
export function jourLong(iso: string): string {
  const [a, m, j] = iso.split("-");
  return `${j} ${MOIS_LONGS[Number(m) - 1] ?? ""} ${a}`;
}

/** « 01/12/2027 » */
export function jourCourtNumerique(iso: string): string {
  const [a, m, j] = iso.split("-");
  return `${j}/${m}/${a}`;
}

export function libelleType(type: TypeLocation): string {
  return type === "bail" ? "Bail" : "Saisonnier";
}

export type PeriodeResumee = Plage & { type: TypeLocation; preparation: number };

/**
 * Périodes d'un logement (bail / saisonnier) pour la liste « Périodes des logements
 * sélectionnés » : suites de nuits consécutives de même type, avec les nuits « Préparation »
 * qui suivent immédiatement.
 */
export function periodesDuLogement(nuits: readonly NuitExistante[]): PeriodeResumee[] {
  const triees = [...nuits].sort((a, b) => a.jour.localeCompare(b.jour));
  const out: PeriodeResumee[] = [];
  let courante: PeriodeResumee | null = null;
  let precedent = "";
  for (const n of triees) {
    const t = typeDuMotif(n.motif);
    const suite = precedent && decalerJour(precedent, 1) === n.jour;
    if (t) {
      if (courante && suite && courante.type === t && courante.preparation === 0) {
        courante.fin = n.jour;
      } else {
        courante = { debut: n.jour, fin: n.jour, type: t, preparation: 0 };
        out.push(courante);
      }
    } else if (estMotifPreparation(n.motif) && courante && suite) {
      courante.preparation += 1;
    } else {
      courante = null;
    }
    precedent = n.jour;
  }
  return out;
}

export type ModeleRapide = {
  id: "annee-bail" | "annee-saison" | "vacances";
  libelle: string;
  /** null : le modèle ne se résume pas à (type, début, fin) — voir `scolaire`. */
  appliquer: ((debut: string) => { type: TypeLocation; debut: string; fin: string }) | null;
  /** Modèle fondé sur le calendrier des vacances scolaires (zone et couverture côté serveur). */
  scolaire?: boolean;
};

export const MODELES_RAPIDES: readonly ModeleRapide[] = [
  {
    id: "annee-bail",
    libelle: "Toute l'année en bail",
    appliquer: (debut) => ({ type: "bail", debut, fin: finFenetreAnnee(debut) }),
  },
  {
    id: "annee-saison",
    libelle: "Toute l'année en saisonnier",
    appliquer: (debut) => ({ type: "saisonnier", debut, fin: finFenetreAnnee(debut) }),
  },
  {
    id: "vacances",
    libelle: "Vacances scolaires en saisonnier, bail le reste",
    appliquer: null,
    scolaire: true,
  },
];

/** Confirmation après application. */
export function messageAssistant(r: {
  type: TypeLocation;
  logements: number;
  nuitsPeriode: number;
  preparation: number;
  reste: TypeLocation | null;
  modele?: "vacances" | undefined;
  zone?: string | undefined;
}): string {
  const l = `${r.logements} logement${r.logements > 1 ? "s" : ""}`;
  if (r.modele === "vacances") {
    const z = r.zone ? ` (${r.zone})` : "";
    const prep = r.preparation > 0 ? ` · préparation ${r.preparation} j` : "";
    return `Vacances scolaires en saisonnier, bail le reste${z} · ${r.nuitsPeriode} nuits${prep} · ${l}`;
  }
  const t = r.type === "bail" ? "Période de bail" : "Période saisonnière";
  const morceaux = [`${t} (${r.nuitsPeriode} nuit${r.nuitsPeriode > 1 ? "s" : ""})`];
  if (r.preparation > 0) morceaux.push(`préparation ${r.preparation} j`);
  if (r.reste) morceaux.push(`reste de l'année en ${r.reste === "bail" ? "bail" : "saisonnier"}`);
  return `${morceaux.join(" · ")} · ${l}`;
}

/** Écarts lot 3 : retrait d'une période (bouton « Retirer » de la liste des périodes). */
export type SaisieRetraitPeriode = {
  bienId: string;
  type: TypeLocation;
  debut: string;
  fin: string;
  preparation: number;
};

export type RetraitPeriode = {
  bienId: string;
  /** Motifs exacts des nuits de la période (bail : « Ouverture » et « Ouverture BAIL »). */
  motifs: string[];
  debut: string;
  fin: string;
  /** Nuits « Préparation » qui suivent, ou null s'il n'y en a pas. */
  preparation: { debut: string; fin: string } | null;
};

export function validerRetraitPeriode(
  s: Partial<SaisieRetraitPeriode> | null | undefined,
): { ok: true; valeur: RetraitPeriode } | { ok: false; message: string } {
  const bienId = typeof s?.bienId === "string" ? s.bienId.trim() : "";
  if (!bienId) return { ok: false, message: "Logement manquant." };
  if (s?.type !== "bail" && s?.type !== "saisonnier") {
    return { ok: false, message: "Type de période inconnu." };
  }
  const debut = String(s.debut ?? "");
  const fin = String(s.fin ?? "");
  if (!estJourValide(debut) || !estJourValide(fin) || fin < debut) {
    return { ok: false, message: "Les dates de la période ne sont pas valides." };
  }
  if (nombreDeNuits(debut, fin) > NUITS_ASSISTANT_MAX) {
    return { ok: false, message: "Période trop longue." };
  }
  const prep = Number(s.preparation ?? 0);
  if (!Number.isInteger(prep) || prep < 0 || prep > PREPARATION_MAX) {
    return { ok: false, message: "Temps de préparation invalide." };
  }
  return {
    ok: true,
    valeur: {
      bienId,
      motifs:
        s.type === "saisonnier"
          ? [MOTIF_SAISON]
          : MOTIFS_OUVERTURE.filter((m) => m !== MOTIF_SAISON),
      debut,
      fin,
      preparation: prep > 0 ? { debut: decalerJour(fin, 1), fin: decalerJour(fin, prep) } : null,
    },
  };
}

/** « Période retirée : Croisette · Bail (01 septembre 2026 → 05 mai 2027) » */
export function messageRetrait(nom: string, p: { type: TypeLocation; debut: string; fin: string }) {
  return `Période retirée : ${nom} · ${libelleType(p.type)} (${jourLong(p.debut)} → ${jourLong(p.fin)})`;
}

/** Écarts lot 3 : nombre de périodes d'un logement, pour la pastille « Période N » du planning. */
export function nombrePeriodes(nuits: readonly { date: string; motif: string }[]): number {
  return periodesDuLogement(nuits.map((n) => ({ jour: n.date, motif: n.motif }))).length;
}
