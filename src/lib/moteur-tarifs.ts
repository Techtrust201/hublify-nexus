import type { RegleTarif, ReservationMo1 } from "@/data/planning-mo1";
import { decalerJour, ecartJours, estJourValide } from "@/lib/poignees-periode";

/**
 * Tarifs T1 : moteur de calcul des prix. Fonctions pures, sans accès base ni horloge.
 * Plan Hublify, chantier « tarifs » (vidéo 2 de Yannick). Notes : `docs/TARIFS-MOTEUR.md`.
 *
 * Pour chaque nuit d'un logement, le moteur donne le prix final, le séjour minimum et le détail
 * des étapes appliquées (pour l'afficher plus tard). Ordre d'application, toujours le même :
 *
 *   1. tarif standard du logement ;
 *   2. majoration par jour de la semaine (ex. +20 % samedi et dimanche) ;
 *   3. règle de période (ex. Festival de Cannes) : prix fixe OU pourcentage, séjour minimum propre ;
 *   4. ajustement ponctuel (−/+ % sur quelques jours) ;
 *   5. promotion automatique (créneau vacant, nuit isolée, anticipée, dernière minute, durée).
 *
 * Conventions (celles du dépôt) :
 * - montants en **euros entiers** par nuit, comme `baseNuit` et `variation` ; arrondi décrit plus bas ;
 * - dates `AAAA-MM-JJ` sans fuseau ; tout le calcul de dates passe par `decalerJour` / `ecartJours`
 *   (midi UTC) : aucun changement d'heure ne décale ni ne double une nuit ;
 * - « la nuit du 12 » est la nuit qui commence le soir du 12 ; son jour de semaine est celui du 12 ;
 * - une réservation occupe les nuits `[arrivée, départ[` : le jour du départ est libre ;
 * - « aujourd'hui » est fourni par l'appelant (`jourParisIso()`), le moteur ne lit jamais l'horloge.
 *
 * RÈGLES CHOISIES PAR DÉFAUT (à confirmer par Yannick) :
 *
 * Arrondi. Chaque pourcentage s'applique au prix de l'étape précédente, puis le résultat est
 *   arrondi à l'euro le plus proche, la demi-unité allant vers le haut (192,5 → 193), à chaque
 *   étape : 198 € à −10 % donne 178,2 → 178 €. Le prix ne descend jamais sous 1 €.
 *
 * Priorité des règles de période. Une seule règle de période s'applique à une nuit (les règles ne
 *   se cumulent pas). Si plusieurs couvrent la nuit : (1) celle ciblée sur ce logement avant celle
 *   qui vise « tous » ; (2) la plus courte (un festival de 4 nuits l'emporte sur une saison de
 *   61) ; (3) celle qui commence le plus tard ; (4) l'identifiant le plus grand (ordre alphabétique),
 *   pour un résultat toujours identique. Les règles inactives sont ignorées.
 *   Le pourcentage d'une règle de période part du tarif STANDARD (« ajustement en % du standard » :
 *   la majoration de jour n'est alors pas appliquée sur cette nuit), ou, si la règle le demande
 *   (`base: "apres_majoration"`), du prix après majoration de jour. Un prix fixe remplace tout ce
 *   qui précède. Le séjour minimum de la règle REMPLACE le standard (plus haut ou plus bas) ; une
 *   règle sans séjour minimum laisse le standard.
 *
 * Ajustement ponctuel. Une seule par nuit, jamais cumulée : s'il y en a plusieurs, la plus courte,
 *   puis celle qui commence le plus tard, puis l'identifiant le plus grand. Le pourcentage part du
 *   prix après les étapes 1 à 3.
 *
 * Promotions automatiques. Elles ne se cumulent pas : une seule s'applique. Une règle peut être une
 *   remise (pourcentage négatif) ou une majoration (positif, écarts lot 1). Les remises passent
 *   d'abord : la plus grande remise l'emporte ; sans remise déclenchée, la plus forte majoration
 *   (choix par défaut, à confirmer par Yannick). À valeur égale, l'ordre de `ORDRE_PROMOTIONS`,
 *   puis l'identifiant. Les promos sont écartées dans le
 *   détail (`promotionsEcartees`) pour pouvoir l'expliquer. Créneau vacant et nuit isolée ne
 *   regardent que les RÉSERVATIONS (un blocage ne ferme pas un créneau) et ne s'appliquent qu'aux
 *   nuits libres. Délais d'anticipation : en jours calendaires entre `aujourdhui` et l'arrivée ;
 *   « moins de 48 h » = arrivée aujourd'hui ou demain (délai ≤ 1) ; une nuit passée n'a aucune
 *   promotion de délai. Sans séjour précis (affichage d'un calendrier), chaque nuit est prise pour
 *   l'arrivée d'un séjour d'une nuit : la promotion « durée du séjour » ne se déclenche pas.
 *
 * Séjour minimum d'un séjour : celui de la nuit d'ARRIVÉE (convention Airbnb).
 *
 * Logement sans tarif standard (`tarifStandard: null`) : le prix de la nuit est `null`
 *   (« non tarifé ») ; seule une règle de période en prix fixe donne un prix, les % et les remises
 *   n'ont rien sur quoi s'appliquer. Le séjour minimum, lui, est toujours calculé.
 *
 * Valeurs invalides : `verifierConfiguration` renvoie la liste des messages (pour les formulaires) ;
 *   `calculerNuits` / `calculerSejour` lèvent `ErreurTarifs` si elle n'est pas vide.
 */

// ---------------------------------------------------------------------------------------------
// Types

export const JOURS_SEMAINE = [
  "dimanche",
  "lundi",
  "mardi",
  "mercredi",
  "jeudi",
  "vendredi",
  "samedi",
] as const;
export type JourSemaine = (typeof JOURS_SEMAINE)[number];

/** Tarif standard, séjour minimum et majorations par jour de la semaine (écran T2). */
export type ParametrageAnnonce = {
  /** Euros par nuit, entier > 0 ; `null` : logement sans tarif standard. */
  tarifStandard: number | null;
  /** Nuits, entier de 1 à 365. */
  sejourMinimum: number;
  /** Pourcentage par jour (ex. `{ samedi: 20, dimanche: 20 }`). Un jour absent : pas de majoration. */
  majorationsJour: Partial<Record<JourSemaine, number>>;
};

/** Logements visés : « tous », un identifiant ou une liste d'identifiants. */
export type CibleBiens = "tous" | string | string[];

export type BasePourcentage = "standard" | "apres_majoration";

export type AjustementPeriode =
  | { mode: "pourcentage"; pourcentage: number; base?: BasePourcentage }
  | { mode: "prix_fixe"; prix: number }
  /** Écarts lot 2 : euros ajoutés (ou retirés) au tarif standard, au moins 1 € la nuit. */
  | { mode: "montant"; montant: number };

/** Règle de période (écran T4) : première et dernière nuit INCLUSES. */
export type RegleTarifPeriode = {
  id: string;
  nom: string;
  debut: string;
  fin: string;
  biens: CibleBiens;
  ajustement: AjustementPeriode;
  /** Séjour minimum propre à la période ; absent : on garde le standard. */
  sejourMinimum?: number;
  /** `false` : règle désactivée (ensemble inactif). Absent : active. */
  actif?: boolean;
};

/** Ajustement ponctuel (écran T3) : −/+ % sur quelques nuits, bornes incluses. */
export type AjustementPonctuel = {
  id: string;
  bienId: string;
  debut: string;
  fin: string;
  pourcentage: number;
};

export type TypePromotion =
  | "nuit_isolee"
  | "creneau_vacant"
  | "moins_48h"
  | "derniere_minute"
  | "tres_anticipee"
  | "anticipee"
  | "duree_sejour";

/** Ordre de départage à remise égale (le plus ciblé d'abord). */
export const ORDRE_PROMOTIONS: readonly TypePromotion[] = [
  "nuit_isolee",
  "creneau_vacant",
  "moins_48h",
  "derniere_minute",
  "tres_anticipee",
  "anticipee",
  "duree_sejour",
];

/**
 * Écarts lot 4 : condition de déclenchement GÉNÉRIQUE d'une promotion. Les types de la maquette
 * (créneau vacant, nuit isolée, anticipée, très anticipée, dernière minute, moins de 48 h, durée
 * du séjour) ne sont plus que des préréglages de ces trois familles, aux seuils libres :
 * - `delai` : délai entre maintenant et l'arrivée, en heures ou en jours, « au moins » (réservation
 *   anticipée) ou « au plus » (dernière minute) ;
 * - `creneau` : la nuit est dans un trou de `min` à `max` nuits libres entre deux réservations ;
 * - `duree` : le séjour compte au moins `min` nuits (et au plus `max` si renseigné).
 */
export type UniteDelai = "heures" | "jours";
export type SensDelai = "au_moins" | "au_plus";
export type ConditionPromotion =
  | { genre: "delai"; sens: SensDelai; valeur: number; unite: UniteDelai }
  | { genre: "creneau"; min: number; max: number }
  | { genre: "duree"; min: number; max?: number | null };

/**
 * Écarts lot 4 : règle de résolution quand plusieurs promotions se déclenchent sur une nuit.
 * - `reduction_prioritaire` (défaut) : la réduction la plus avantageuse pour le voyageur
 *   l'emporte ; une majoration ne s'applique que si aucune réduction ne se déclenche ;
 * - `compensation` : la plus forte réduction et la plus forte majoration se compensent en un
 *   seul pourcentage (−15 % et +10 % donnent −5 %).
 * Jamais de cumul de deux réductions ni de deux majorations. Voir `docs/PROMOTIONS-REGLES.md`.
 */
export type ResolutionPromotions = "reduction_prioritaire" | "compensation";
export const RESOLUTIONS_PROMOTIONS: readonly ResolutionPromotions[] = [
  "reduction_prioritaire",
  "compensation",
];
export const RESOLUTION_PROMOTIONS_DEFAUT: ResolutionPromotions = "reduction_prioritaire";

/** Bornes techniques des seuils (garde-fous, pas des valeurs métier). */
export const BORNES_CONDITION = {
  delaiJoursMax: 730,
  delaiHeuresMax: 730 * 24,
  /** Un trou de plus de 60 nuits n'est plus un « créneau » ; borne aussi le coût du calcul. */
  creneauNuitsMax: 60,
  dureeNuitsMax: 365,
} as const;

/** Heure d'arrivée retenue quand le logement n'en a pas (celle de la fiche lieu par défaut). */
export const HEURE_ARRIVEE_DEFAUT = "15:00";

type PromotionBase = {
  id: string;
  /**
   * Écarts lot 4 : condition générique. Présente, elle remplace les champs propres au type
   * (`nuitsMax`, `delaiMaxJours`…), qui restent lus pour les règles antérieures.
   */
  condition?: ConditionPromotion;
  /** Remise (négatif, ex. −15) ou majoration (positif, ex. +10, au plus +100). Jamais 0. */
  pourcentage: number;
  biens: CibleBiens;
  /** `false` : promotion désactivée. Absent : active. */
  actif?: boolean;
  /** Libellé affiché dans le détail du prix (sinon celui du type). */
  libelle?: string;
};

/** Promotion automatique (écran T5). */
export type PromotionAuto = PromotionBase &
  (
    | { type: "nuit_isolee" }
    /** 1 à 3 nuits libres entre deux réservations (`nuitsMax`, 3 par défaut). */
    | { type: "creneau_vacant"; nuitsMax?: number }
    | { type: "moins_48h" }
    /** Arrivée dans `delaiMaxJours` jours ou moins (aujourd'hui compris). */
    | { type: "derniere_minute"; delaiMaxJours: number }
    /** Arrivée dans `delaiMinJours` jours ou plus. */
    | { type: "tres_anticipee"; delaiMinJours: number }
    | { type: "anticipee"; delaiMinJours: number }
    /** Séjour d'au moins `nuitsMin` nuits. */
    | { type: "duree_sejour"; nuitsMin: number }
    /** Écarts lot 4 : préréglage quelconque, seule la `condition` compte. */
    | { type: TypePromotion; condition: ConditionPromotion }
  );

/** Ce que le moteur sait des séjours existants du logement (réservations non annulées). */
export type SejourOccupe = Pick<ReservationMo1, "arrivee" | "depart"> & { bienId?: string };

/** Séjour que l'on est en train de chiffrer (arrivée + nombre de nuits). */
export type SejourCalcule = { arrivee: string; nuits: number };

/** Tout ce dont le moteur a besoin pour UN logement. */
export type ConfigurationTarifaire = {
  bienId: string;
  parametrage: ParametrageAnnonce;
  reglesPeriode?: RegleTarifPeriode[];
  ajustements?: AjustementPonctuel[];
  promotions?: PromotionAuto[];
  /** Séjours existants (toutes réservations non annulées ; ceux d'autres logements sont ignorés). */
  reservations?: SejourOccupe[];
  /** Jour courant AAAA-MM-JJ (Paris), pour les délais d'anticipation. */
  aujourdhui: string;
  /**
   * Écarts lot 4 : instant courant « AAAA-MM-JJTHH:MM » (heure de Paris), pour les délais en
   * heures. Absent : minuit du jour `aujourdhui`.
   */
  maintenant?: string;
  /** Heure d'arrivée du logement « HH:MM » (fiche lieu). Absente : `HEURE_ARRIVEE_DEFAUT`. */
  heureArrivee?: string;
  /** Règle de résolution des promotions. Absente : `RESOLUTION_PROMOTIONS_DEFAUT`. */
  resolution?: ResolutionPromotions;
};

export type EtapeTarif = {
  etape: "standard" | "majoration_jour" | "periode" | "ajustement_ponctuel" | "promotion";
  libelle: string;
  /** Prix avant l'étape (`null` : pas de tarif). */
  avant: number | null;
  apres: number | null;
  pourcentage?: number;
  /** Règle, ajustement ou promotion à l'origine de l'étape. */
  origineId?: string;
};

export type PromotionEcartee = { id: string; type: TypePromotion; pourcentage: number };

export type PrixNuit = {
  /** Nuit (AAAA-MM-JJ). */
  jour: string;
  /** Prix final en euros ; `null` : logement sans tarif standard et sans prix fixe. */
  prix: number | null;
  /** Tarif standard (étape 1), pour afficher « 198 € barré ». */
  prixStandard: number | null;
  sejourMinimum: number;
  /** Étapes réellement appliquées, dans l'ordre. */
  etapes: EtapeTarif[];
  /** Règle de période retenue, s'il y en a une. */
  regleId?: string;
  /** Promotion retenue, s'il y en a une (la principale en mode « compensation »). */
  promotionId?: string;
  /** Écarts lot 4 : toutes les promotions appliquées (deux en mode « compensation »). */
  promotionIds?: string[];
  promotionsEcartees: PromotionEcartee[];
};

export type PrixSejour = {
  arrivee: string;
  nuits: PrixNuit[];
  /** Somme des nuits ; `null` si une nuit n'a pas de prix. */
  total: number | null;
  /** Séjour minimum de la nuit d'arrivée. */
  sejourMinimum: number;
  respecteSejourMinimum: boolean;
};

export class ErreurTarifs extends Error {
  readonly messages: string[];
  constructor(messages: string[]) {
    super(`Configuration tarifaire invalide : ${messages.join(" ; ")}`);
    this.name = "ErreurTarifs";
    this.messages = messages;
  }
}

/** Plafond de nuits calculées d'un coup (même garde-fou que les périodes du planning). */
export const NUITS_CALCUL_MAX = 1000;
/** Prix plancher : une nuit n'est jamais gratuite. */
export const PRIX_PLANCHER = 1;
const POURCENTAGE_MAX = 1000;
/** Séjour minimum le plus long accepté (nuits). */
export const SEJOUR_MINIMUM_MAX = 365;
/** Créneau vacant des règles antérieures sans seuil : 1 à 3 nuits. */
const PORTEE_CRENEAU_VACANT = 3;
/** Majoration automatique la plus forte acceptée (en %). */
export const PROMOTION_MAJORATION_MAX = 100;

// ---------------------------------------------------------------------------------------------
// Briques de calcul

/** Jour de la semaine de la nuit `jour` (midi UTC : insensible au fuseau et à l'heure d'été). */
export function jourSemaineDe(jour: string): JourSemaine {
  return JOURS_SEMAINE[new Date(`${jour}T12:00:00Z`).getUTCDay()] as JourSemaine;
}

/**
 * Applique un pourcentage à un prix en euros : `prix × (100 + p) / 100`, arrondi à l'euro le plus
 * proche (demi vers le haut), jamais sous `PRIX_PLANCHER`. Le bruit des flottants est retiré
 * avant d'arrondir (1,1 × 125 doit donner 137,5 et non 137,50000000000003).
 */
export function appliquerPourcentage(prix: number, pourcentage: number): number {
  const propre = Math.round(prix * (100 + pourcentage) * 1e6) / 1e6;
  return Math.max(PRIX_PLANCHER, Math.round(propre / 100));
}

function formaterPourcentage(p: number): string {
  const texte = String(Math.round(p * 100) / 100).replace(".", ",");
  return `${p > 0 ? "+" : ""}${texte} %`;
}

function concerne(cible: CibleBiens, bienId: string): boolean {
  if (cible === "tous") return true;
  return Array.isArray(cible) ? cible.includes(bienId) : cible === bienId;
}

function cibleExplicite(cible: CibleBiens): boolean {
  return cible !== "tous";
}

function couvre(r: { debut: string; fin: string }, jour: string): boolean {
  return r.debut <= jour && jour <= r.fin;
}

/** Comparateur de priorité commun : plus court, puis début le plus tardif, puis id le plus grand. */
function departager(
  a: { id: string; debut: string; fin: string },
  b: { id: string; debut: string; fin: string },
): number {
  const duree = ecartJours(a.debut, a.fin) - ecartJours(b.debut, b.fin);
  if (duree !== 0) return duree;
  if (a.debut !== b.debut) return a.debut < b.debut ? 1 : -1;
  if (a.id === b.id) return 0;
  return a.id < b.id ? 1 : -1;
}

/** Règle de période qui l'emporte sur la nuit `jour` (voir les priorités en tête de fichier). */
export function reglePeriodeRetenue(
  regles: RegleTarifPeriode[],
  bienId: string,
  jour: string,
): RegleTarifPeriode | undefined {
  const candidates = regles.filter(
    (r) => r.actif !== false && concerne(r.biens, bienId) && couvre(r, jour),
  );
  return candidates.sort((a, b) => {
    const cibleA = cibleExplicite(a.biens) ? 0 : 1;
    const cibleB = cibleExplicite(b.biens) ? 0 : 1;
    return cibleA !== cibleB ? cibleA - cibleB : departager(a, b);
  })[0];
}

/** Ajustement ponctuel qui l'emporte sur la nuit `jour`. */
export function ajustementRetenu(
  ajustements: AjustementPonctuel[],
  bienId: string,
  jour: string,
): AjustementPonctuel | undefined {
  return ajustements.filter((a) => a.bienId === bienId && couvre(a, jour)).sort(departager)[0];
}

type Occupation = (jour: string) => boolean;

function occupationDe(reservations: SejourOccupe[], bienId: string): Occupation {
  const siennes = reservations.filter((r) => r.bienId === undefined || r.bienId === bienId);
  return (jour) => siennes.some((r) => r.arrivee <= jour && jour < r.depart);
}

/**
 * Créneau libre qui contient la nuit libre `jour` : nombre de nuits libres consécutives, ou
 * `null` s'il n'est pas encadré par deux réservations (ou s'il dépasse `portee` nuits).
 */
export function creneauVacant(occupee: Occupation, jour: string, portee: number): number | null {
  if (occupee(jour)) return null;
  let debut = jour;
  while (!occupee(decalerJour(debut, -1))) {
    debut = decalerJour(debut, -1);
    if (ecartJours(debut, jour) >= portee) return null;
  }
  let fin = jour;
  while (!occupee(decalerJour(fin, 1))) {
    fin = decalerJour(fin, 1);
    if (ecartJours(jour, fin) >= portee) return null;
  }
  const nuits = ecartJours(debut, fin) + 1;
  return nuits <= portee ? nuits : null;
}

type ContexteNuit = {
  jour: string;
  occupee: Occupation;
  aujourdhui: string;
  sejour: SejourCalcule;
  maintenant?: string | undefined;
  heureArrivee?: string | undefined;
};

/**
 * Condition générique d'une promotion. Règles antérieures au lot 4 (sans `condition`) : leur
 * type et leurs champs donnent exactement la condition qu'elles avaient (« moins de 48 h » =
 * arrivée aujourd'hui ou demain, soit au plus 1 jour calendaire).
 */
export function conditionDePromotion(p: PromotionAuto): ConditionPromotion {
  if (p.condition) return p.condition;
  const x = p as PromotionAuto & {
    nuitsMax?: number;
    delaiMaxJours?: number;
    delaiMinJours?: number;
    nuitsMin?: number;
  };
  switch (p.type) {
    case "nuit_isolee":
      return { genre: "creneau", min: 1, max: 1 };
    case "creneau_vacant":
      return { genre: "creneau", min: 1, max: x.nuitsMax ?? PORTEE_CRENEAU_VACANT };
    case "moins_48h":
      return { genre: "delai", sens: "au_plus", valeur: 1, unite: "jours" };
    case "derniere_minute":
      return { genre: "delai", sens: "au_plus", valeur: x.delaiMaxJours ?? 0, unite: "jours" };
    case "tres_anticipee":
    case "anticipee":
      return { genre: "delai", sens: "au_moins", valeur: x.delaiMinJours ?? 0, unite: "jours" };
    case "duree_sejour":
      return { genre: "duree", min: x.nuitsMin ?? 2 };
  }
}

function minutesDe(heure: string | undefined): number {
  const m = /^(\d{2}):(\d{2})$/.exec(heure ?? "");
  if (!m) return minutesDe(HEURE_ARRIVEE_DEFAUT);
  return Math.min(23, Number(m[1])) * 60 + Math.min(59, Number(m[2]));
}

/**
 * Délai en heures entre `maintenant` et l'arrivée (jour d'arrivée à `heureArrivee`), en heures
 * d'horloge de Paris (un changement d'heure ne décale pas le seuil). Peut être négatif.
 */
export function delaiAvantArriveeHeures(
  arrivee: string,
  aujourdhui: string,
  maintenant?: string,
  heureArrivee?: string,
): number {
  const [jourNow, heureNow] = (
    maintenant && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(maintenant)
      ? [maintenant.slice(0, 10), maintenant.slice(11, 16)]
      : [aujourdhui, "00:00"]
  ) as [string, string];
  const minutes =
    ecartJours(jourNow, arrivee) * 1440 + minutesDe(heureArrivee) - minutesDe(heureNow);
  return minutes / 60;
}

/** La condition est-elle remplie pour cette nuit ? */
export function conditionRemplie(c: ConditionPromotion, ctx: ContexteNuit): boolean {
  switch (c.genre) {
    case "creneau": {
      const nuits = creneauVacant(ctx.occupee, ctx.jour, c.max);
      return nuits !== null && nuits >= c.min && nuits <= c.max;
    }
    case "duree":
      return ctx.sejour.nuits >= c.min && (c.max == null || ctx.sejour.nuits <= c.max);
    case "delai": {
      // Délais en jours : jours calendaires entre aujourd'hui et l'arrivée (comportement T5).
      const delai =
        c.unite === "jours"
          ? ecartJours(ctx.aujourdhui, ctx.sejour.arrivee)
          : delaiAvantArriveeHeures(
              ctx.sejour.arrivee,
              ctx.aujourdhui,
              ctx.maintenant,
              ctx.heureArrivee,
            );
      if (delai < 0) return false; // arrivée passée : aucune promotion de délai
      return c.sens === "au_moins" ? delai >= c.valeur : delai <= c.valeur;
    }
  }
}

/** Faux ou vrai : la promotion se déclenche-t-elle pour cette nuit ? */
export function promotionDeclenchee(promo: PromotionAuto, ctx: ContexteNuit): boolean {
  return conditionRemplie(conditionDePromotion(promo), ctx);
}

/** Messages d'erreur d'une condition générique (liste vide : valide). */
export function erreursCondition(c: unknown): string[] {
  if (!c || typeof c !== "object") return ["condition manquante"];
  const x = c as Record<string, unknown>;
  const B = BORNES_CONDITION;
  switch (x["genre"]) {
    case "delai": {
      const erreurs: string[] = [];
      if (x["sens"] !== "au_moins" && x["sens"] !== "au_plus")
        erreurs.push("sens du délai inconnu");
      if (x["unite"] !== "heures" && x["unite"] !== "jours")
        erreurs.push("unité du délai inconnue");
      const max = x["unite"] === "heures" ? B.delaiHeuresMax : B.delaiJoursMax;
      if (!estEntier(x["valeur"], 0, max)) {
        erreurs.push(`délai de 0 à ${max} ${x["unite"] === "heures" ? "heures" : "jours"}`);
      }
      return erreurs;
    }
    case "creneau":
      if (
        !estEntier(x["min"], 1, B.creneauNuitsMax) ||
        !estEntier(x["max"], 1, B.creneauNuitsMax)
      ) {
        return [`créneau de 1 à ${B.creneauNuitsMax} nuits`];
      }
      return (x["min"] as number) > (x["max"] as number)
        ? ["créneau : le minimum dépasse le maximum"]
        : [];
    case "duree":
      if (!estEntier(x["min"], 1, B.dureeNuitsMax))
        return [`durée de 1 à ${B.dureeNuitsMax} nuits`];
      if (x["max"] != null) {
        if (!estEntier(x["max"], 1, B.dureeNuitsMax))
          return [`durée de 1 à ${B.dureeNuitsMax} nuits`];
        if ((x["max"] as number) < (x["min"] as number)) {
          return ["durée : le minimum dépasse le maximum"];
        }
      }
      return [];
    default:
      return ["famille de condition inconnue"];
  }
}

const LIBELLES_PROMOTION: Record<TypePromotion, string> = {
  nuit_isolee: "Nuit isolée",
  creneau_vacant: "Créneau vacant",
  moins_48h: "Moins de 48 h",
  derniere_minute: "Dernière minute",
  tres_anticipee: "Réservation très anticipée",
  anticipee: "Réservation anticipée",
  duree_sejour: "Durée du séjour",
};

/** Rang d'une promotion : les remises (la plus forte d'abord), puis les majorations (idem). */
function rangPromotion(p: PromotionAuto): number {
  return p.pourcentage < 0 ? p.pourcentage : 1000 - p.pourcentage;
}

/**
 * La plus forte remise d'abord, puis la plus forte majoration ; à égalité, `ORDRE_PROMOTIONS`,
 * puis l'identifiant.
 */
function comparerPromotions(a: PromotionAuto, b: PromotionAuto): number {
  const ra = rangPromotion(a);
  const rb = rangPromotion(b);
  if (ra !== rb) return ra - rb;
  const ordre = ORDRE_PROMOTIONS.indexOf(a.type) - ORDRE_PROMOTIONS.indexOf(b.type);
  if (ordre !== 0) return ordre;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export type ResolutionAppliquee = {
  /** Promotions appliquées, la principale d'abord (0, 1 ou 2 en mode « compensation »). */
  appliquees: PromotionAuto[];
  ecartees: PromotionAuto[];
  /** Pourcentage unique appliqué au prix (0 : aucun changement). */
  pourcentage: number;
};

/**
 * Écarts lot 4 : LA règle de résolution des promotions déclenchées sur une nuit (voir
 * `ResolutionPromotions`). Fonction pure, testée seule.
 */
export function resoudrePromotions(
  declenchees: readonly PromotionAuto[],
  mode: ResolutionPromotions = RESOLUTION_PROMOTIONS_DEFAUT,
): ResolutionAppliquee {
  const triees = [...declenchees].sort(comparerPromotions);
  const reduction = triees.find((p) => p.pourcentage < 0);
  const majoration = triees.find((p) => p.pourcentage > 0);
  let appliquees: PromotionAuto[];
  if (mode === "compensation" && reduction && majoration) {
    appliquees =
      Math.abs(reduction.pourcentage) >= majoration.pourcentage
        ? [reduction, majoration]
        : [majoration, reduction];
  } else {
    const seule = reduction ?? majoration;
    appliquees = seule ? [seule] : [];
  }
  const pourcentage = Math.max(
    -99,
    appliquees.reduce((somme, p) => somme + p.pourcentage, 0),
  );
  return {
    appliquees,
    ecartees: triees.filter((p) => !appliquees.includes(p)),
    pourcentage,
  };
}

// ---------------------------------------------------------------------------------------------
// Validation

function estEntier(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

function pourcentageValide(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v > -100 && v <= POURCENTAGE_MAX;
}

function verifierPlage(nom: string, debut: unknown, fin: unknown, erreurs: string[]) {
  if (!estJourValide(debut) || !estJourValide(fin)) {
    erreurs.push(`${nom} : dates invalides (AAAA-MM-JJ attendu)`);
  } else if (fin < debut) {
    erreurs.push(`${nom} : la fin précède le début`);
  }
}

/** Messages d'erreur de la configuration (liste vide : elle est valide). */
export function verifierConfiguration(config: ConfigurationTarifaire): string[] {
  const erreurs: string[] = [];
  const { parametrage: p } = config;
  if (!config.bienId) erreurs.push("logement : identifiant manquant");
  if (!estJourValide(config.aujourdhui)) erreurs.push("aujourd'hui : date invalide");
  if (p.tarifStandard !== null && !estEntier(p.tarifStandard, 1, Number.MAX_SAFE_INTEGER)) {
    erreurs.push("tarif standard : entier strictement positif (euros) ou absent");
  }
  if (!estEntier(p.sejourMinimum, 1, SEJOUR_MINIMUM_MAX)) {
    erreurs.push(`séjour minimum : entier de 1 à ${SEJOUR_MINIMUM_MAX} nuits`);
  }
  for (const [jour, pc] of Object.entries(p.majorationsJour)) {
    if (!(JOURS_SEMAINE as readonly string[]).includes(jour)) {
      erreurs.push(`majoration : « ${jour} » n'est pas un jour de la semaine`);
    } else if (!pourcentageValide(pc)) {
      erreurs.push(`majoration du ${jour} : pourcentage invalide`);
    }
  }
  for (const r of config.reglesPeriode ?? []) {
    const nom = `règle « ${r.nom || r.id} »`;
    verifierPlage(nom, r.debut, r.fin, erreurs);
    if (r.ajustement.mode === "montant") {
      if (!estEntier(r.ajustement.montant, -100_000, 100_000) || r.ajustement.montant === 0) {
        erreurs.push(`${nom} : montant entier non nul de −100 000 € à +100 000 €`);
      }
    } else if (r.ajustement.mode === "prix_fixe") {
      if (!estEntier(r.ajustement.prix, 1, Number.MAX_SAFE_INTEGER)) {
        erreurs.push(`${nom} : prix fixe entier strictement positif (euros)`);
      }
    } else if (!pourcentageValide(r.ajustement.pourcentage)) {
      erreurs.push(`${nom} : pourcentage invalide`);
    }
    if (r.sejourMinimum !== undefined && !estEntier(r.sejourMinimum, 1, SEJOUR_MINIMUM_MAX)) {
      erreurs.push(`${nom} : séjour minimum de 1 à ${SEJOUR_MINIMUM_MAX} nuits`);
    }
  }
  for (const a of config.ajustements ?? []) {
    const nom = `ajustement « ${a.id} »`;
    verifierPlage(nom, a.debut, a.fin, erreurs);
    if (!pourcentageValide(a.pourcentage)) erreurs.push(`${nom} : pourcentage invalide`);
  }
  for (const promo of config.promotions ?? []) {
    const nom = `promotion « ${promo.id} »`;
    if (!(
      typeof promo.pourcentage === "number" &&
      Number.isFinite(promo.pourcentage) &&
      promo.pourcentage !== 0 &&
      promo.pourcentage > -100 &&
      promo.pourcentage <= PROMOTION_MAJORATION_MAX
    )) {
      erreurs.push(
        `${nom} : remise de −99 % à −1 % ou majoration de +1 % à +${PROMOTION_MAJORATION_MAX} %`,
      );
    }
    if (promo.condition) {
      for (const e of erreursCondition(promo.condition)) erreurs.push(`${nom} : ${e}`);
      continue;
    }
    const legacy = promo as PromotionAuto & {
      nuitsMax?: number;
      delaiMaxJours?: number;
      delaiMinJours?: number;
      nuitsMin?: number;
    };
    if (promo.type === "creneau_vacant" && legacy.nuitsMax !== undefined) {
      if (!estEntier(legacy.nuitsMax, 1, BORNES_CONDITION.creneauNuitsMax)) {
        erreurs.push(
          `${nom} : un créneau vacant compte de 1 à ${BORNES_CONDITION.creneauNuitsMax} nuits`,
        );
      }
    }
    if (promo.type === "derniere_minute" && !estEntier(legacy.delaiMaxJours, 0, 365)) {
      erreurs.push(`${nom} : délai de dernière minute de 0 à 365 jours`);
    }
    if (
      (promo.type === "tres_anticipee" || promo.type === "anticipee") &&
      !estEntier(legacy.delaiMinJours, 1, 730)
    ) {
      erreurs.push(`${nom} : délai d'anticipation de 1 à 730 jours`);
    }
    if (promo.type === "duree_sejour" && !estEntier(legacy.nuitsMin, 2, 365)) {
      erreurs.push(`${nom} : durée minimale de 2 à 365 nuits`);
    }
  }
  if (
    config.resolution !== undefined &&
    !(RESOLUTIONS_PROMOTIONS as readonly string[]).includes(config.resolution)
  ) {
    erreurs.push("résolution des promotions inconnue");
  }
  if (config.heureArrivee !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(config.heureArrivee)) {
    erreurs.push("heure d'arrivée : HH:MM attendu");
  }
  return erreurs;
}

function exigerValide(config: ConfigurationTarifaire) {
  const erreurs = verifierConfiguration(config);
  if (erreurs.length > 0) throw new ErreurTarifs(erreurs);
}

// ---------------------------------------------------------------------------------------------
// Calcul

function calculerUneNuit(
  config: ConfigurationTarifaire,
  occupee: Occupation,
  jour: string,
  sejour: SejourCalcule,
): PrixNuit {
  const { parametrage } = config;
  const etapes: EtapeTarif[] = [];
  const standard = parametrage.tarifStandard;
  let prix: number | null = standard;
  let sejourMinimum = parametrage.sejourMinimum;

  // 1. Tarif standard.
  etapes.push({
    etape: "standard",
    libelle: standard === null ? "Pas de tarif standard" : "Tarif standard",
    avant: null,
    apres: standard,
  });

  // 2. Majoration par jour de la semaine.
  const semaine = jourSemaineDe(jour);
  const majoration = parametrage.majorationsJour[semaine];
  let prixMajore = standard;
  if (majoration !== undefined && majoration !== 0 && standard !== null) {
    prixMajore = appliquerPourcentage(standard, majoration);
    etapes.push({
      etape: "majoration_jour",
      libelle: `Majoration du ${semaine} (${formaterPourcentage(majoration)})`,
      avant: standard,
      apres: prixMajore,
      pourcentage: majoration,
    });
  }
  prix = prixMajore;

  // 3. Règle de période.
  const regle = reglePeriodeRetenue(config.reglesPeriode ?? [], config.bienId, jour);
  if (regle) {
    if (regle.sejourMinimum !== undefined) sejourMinimum = regle.sejourMinimum;
    const avant = prix;
    if (regle.ajustement.mode === "montant") {
      const m = regle.ajustement.montant;
      prix = standard === null ? null : Math.max(1, standard + m);
      etapes.push({
        etape: "periode",
        libelle: `${regle.nom} (${m > 0 ? "+" : "−"}${Math.abs(m)} €)`,
        avant,
        apres: prix,
        origineId: regle.id,
      });
    } else if (regle.ajustement.mode === "prix_fixe") {
      prix = regle.ajustement.prix;
      etapes.push({
        etape: "periode",
        libelle: `${regle.nom} (prix fixe)`,
        avant,
        apres: prix,
        origineId: regle.id,
      });
    } else {
      const partDe = regle.ajustement.base === "apres_majoration" ? prixMajore : standard;
      const pc = regle.ajustement.pourcentage;
      prix = partDe === null ? null : appliquerPourcentage(partDe, pc);
      etapes.push({
        etape: "periode",
        libelle: `${regle.nom} (${formaterPourcentage(pc)})`,
        avant,
        apres: prix,
        pourcentage: pc,
        origineId: regle.id,
      });
    }
  }

  // 4. Ajustement ponctuel.
  const ajustement = ajustementRetenu(config.ajustements ?? [], config.bienId, jour);
  if (ajustement && prix !== null) {
    const avant = prix;
    prix = appliquerPourcentage(prix, ajustement.pourcentage);
    etapes.push({
      etape: "ajustement_ponctuel",
      libelle: `Ajustement ponctuel (${formaterPourcentage(ajustement.pourcentage)})`,
      avant,
      apres: prix,
      pourcentage: ajustement.pourcentage,
      origineId: ajustement.id,
    });
  }

  // 5. Promotion automatique : une seule règle de résolution (`resoudrePromotions`).
  const ctx: ContexteNuit = {
    jour,
    occupee,
    aujourdhui: config.aujourdhui,
    sejour,
    maintenant: config.maintenant,
    heureArrivee: config.heureArrivee,
  };
  const declenchees = (prix === null ? [] : (config.promotions ?? []))
    .filter((p) => p.actif !== false && concerne(p.biens, config.bienId))
    .filter((p) => promotionDeclenchee(p, ctx));
  const resolution = resoudrePromotions(declenchees, config.resolution);
  const retenue = resolution.appliquees[0];
  const ecartees = resolution.ecartees;
  if (retenue && prix !== null && resolution.pourcentage !== 0) {
    const avant = prix;
    prix = appliquerPourcentage(prix, resolution.pourcentage);
    etapes.push({
      etape: "promotion",
      libelle: resolution.appliquees
        .map(
          (p) =>
            `${p.libelle ?? LIBELLES_PROMOTION[p.type]} (${formaterPourcentage(p.pourcentage)})`,
        )
        .join(" + "),
      avant,
      apres: prix,
      pourcentage: resolution.pourcentage,
      origineId: retenue.id,
    });
  }

  return {
    jour,
    prix,
    prixStandard: standard,
    sejourMinimum,
    etapes,
    ...(regle ? { regleId: regle.id } : {}),
    ...(retenue && resolution.pourcentage !== 0
      ? { promotionId: retenue.id, promotionIds: resolution.appliquees.map((p) => p.id) }
      : {}),
    promotionsEcartees: ecartees.map((p) => ({
      id: p.id,
      type: p.type,
      pourcentage: p.pourcentage,
    })),
  };
}

/**
 * Prix et séjour minimum de chaque nuit de `debut` à `fin` (incluses), pour l'affichage d'un
 * calendrier : chaque nuit est chiffrée comme l'arrivée d'un séjour d'une nuit.
 */
export function calculerNuits(
  config: ConfigurationTarifaire,
  debut: string,
  fin: string,
): PrixNuit[] {
  exigerValide(config);
  const erreurs: string[] = [];
  verifierPlage("période demandée", debut, fin, erreurs);
  if (erreurs.length === 0 && ecartJours(debut, fin) + 1 > NUITS_CALCUL_MAX) {
    erreurs.push(`période demandée : au plus ${NUITS_CALCUL_MAX} nuits`);
  }
  if (erreurs.length > 0) throw new ErreurTarifs(erreurs);
  const occupee = occupationDe(config.reservations ?? [], config.bienId);
  const nombre = ecartJours(debut, fin) + 1;
  return Array.from({ length: nombre }, (_, i) => {
    const jour = decalerJour(debut, i);
    return calculerUneNuit(config, occupee, jour, { arrivee: jour, nuits: 1 });
  });
}

/** Prix d'un séjour précis : chaque nuit connaît l'arrivée et la durée (promos d'anticipation et de durée). */
export function calculerSejour(
  config: ConfigurationTarifaire,
  arrivee: string,
  nuits: number,
): PrixSejour {
  exigerValide(config);
  const erreurs: string[] = [];
  if (!estJourValide(arrivee)) erreurs.push("arrivée : date invalide (AAAA-MM-JJ attendu)");
  if (!estEntier(nuits, 1, NUITS_CALCUL_MAX)) {
    erreurs.push(`séjour : de 1 à ${NUITS_CALCUL_MAX} nuits`);
  }
  if (erreurs.length > 0) throw new ErreurTarifs(erreurs);
  const occupee = occupationDe(config.reservations ?? [], config.bienId);
  const detail = Array.from({ length: nuits }, (_, i) =>
    calculerUneNuit(config, occupee, decalerJour(arrivee, i), { arrivee, nuits }),
  );
  const prixConnus = detail.map((n) => n.prix).filter((p): p is number => p !== null);
  const total =
    prixConnus.length === detail.length ? prixConnus.reduce((somme, p) => somme + p, 0) : null;
  const sejourMinimum = (detail[0] as PrixNuit).sejourMinimum;
  return {
    arrivee,
    nuits: detail,
    total,
    sejourMinimum,
    respecteSejourMinimum: nuits >= sejourMinimum,
  };
}

// ---------------------------------------------------------------------------------------------
// Passerelle avec les règles existantes (`public.regles`, onglet Tarifs actuel)

/** Règle enregistrée, avec les champs de T4 (colonnes de la migration 033, lues si elle est appliquée). */
export type RegleTarifEtendue = RegleTarif;

/**
 * Convertit une règle existante : `fin` y est EXCLUE (« Week-end mars » du 6 au 8 = 2 nuits), le
 * moteur l'inclut, donc `fin − 1 jour`. Comme `prixDuJour`, une règle est inactive si son
 * ensemble est inactif ou introuvable. Renvoie `null` quand la règle ne couvre aucune nuit
 * (`debut >= fin` : c'est le cas d'une règle créée avec début = fin, que `prixDuJour` ne voit jamais).
 */
export function regleDepuisRegleTarif(
  regle: RegleTarifEtendue,
  ensemblesActifs: ReadonlySet<string>,
): RegleTarifPeriode | null {
  if (!estJourValide(regle.debut) || !estJourValide(regle.fin) || regle.debut >= regle.fin) {
    return null;
  }
  const fixe = regle.modif === "fixe" && typeof regle.prixFixe === "number" && regle.prixFixe > 0;
  const enMontant =
    regle.modif === "montant" && typeof regle.montant === "number" && regle.montant !== 0;
  return {
    id: regle.id,
    nom: regle.nom,
    debut: regle.debut,
    fin: decalerJour(regle.fin, -1),
    biens: regle.biens,
    ajustement: fixe
      ? { mode: "prix_fixe", prix: regle.prixFixe as number }
      : enMontant
        ? { mode: "montant", montant: regle.montant as number }
        : { mode: "pourcentage", pourcentage: regle.variation },
    ...(regle.sejourMinimum != null ? { sejourMinimum: regle.sejourMinimum } : {}),
    actif: ensemblesActifs.has(regle.ensembleId),
  };
}
