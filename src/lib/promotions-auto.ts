import type { PromotionAuto, TypePromotion } from "@/lib/moteur-tarifs";

/**
 * Tarifs T5 : règles de promotion automatique (maquette Yannick, vidéo 2, 02:57 à 04:34).
 *
 * Bouton « Règle automatique de promotion » de l'onglet Tarifs : logements concernés,
 * condition de déclenchement, paramètre de la condition, remise en %. Le calcul est celui du
 * moteur T1 (étape 5) : pas de cumul, seule la plus forte remise s'applique.
 *
 * Choix par défaut (à confirmer par Yannick) :
 * - remise seulement (−1 à −99 %) : la maquette écrit « − réduction · + majoration », mais une
 *   « promotion » qui augmente le prix n'a pas de sens dans le moteur, qui l'exclut ;
 * - −10 % proposé ; créneau vacant de 1 à 3 nuits ; dernière minute 7 jours ; réservation
 *   anticipée 30 jours, très anticipée 90 jours ; durée du séjour 7 nuits ;
 * - « Moins de 48 h » : arrivée aujourd'hui ou demain ; une réservation existante compte comme
 *   occupée, un blocage non ;
 * - au plus 50 règles par compte ; « Appliquer » enregistre la liste entière.
 */

export const TYPES_PROMOTION_MAQUETTE: readonly TypePromotion[] = [
  "creneau_vacant",
  "nuit_isolee",
  "anticipee",
  "tres_anticipee",
  "derniere_minute",
  "moins_48h",
  "duree_sejour",
];

export type DefinitionPromotion = {
  libelle: string;
  /** `null` : la condition n'a pas de paramètre. */
  parametre: { min: number; max: number; defaut: number; unite: "nuits" | "jours" } | null;
};

export const DEFINITIONS_PROMOTION: Record<TypePromotion, DefinitionPromotion> = {
  creneau_vacant: {
    libelle: "Créneau vacant",
    parametre: { min: 1, max: 3, defaut: 3, unite: "nuits" },
  },
  nuit_isolee: { libelle: "Nuit isolée", parametre: null },
  anticipee: {
    libelle: "Réservation anticipée",
    parametre: { min: 1, max: 730, defaut: 30, unite: "jours" },
  },
  tres_anticipee: {
    libelle: "Réservation très anticipée",
    parametre: { min: 1, max: 730, defaut: 90, unite: "jours" },
  },
  derniere_minute: {
    libelle: "Dernière minute",
    parametre: { min: 0, max: 365, defaut: 7, unite: "jours" },
  },
  moins_48h: { libelle: "Moins de 48h", parametre: null },
  duree_sejour: {
    libelle: "Durée du séjour",
    parametre: { min: 2, max: 365, defaut: 7, unite: "nuits" },
  },
};

export const POURCENTAGE_PROMOTION_DEFAUT = -10;
export const PROMOTIONS_MAX = 50;

export type PromotionStockee = {
  id: string;
  type: TypePromotion;
  /** Remise, entier de −99 à −1. */
  pourcentage: number;
  /** `null` : tous les logements du compte. */
  biens: string[] | null;
  parametre: number | null;
  actif: boolean;
};

function estEntier(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

/** Phrase de la condition, comme dans la maquette. */
export function phraseCondition(type: TypePromotion, parametre: number | null): string {
  const p = parametre ?? DEFINITIONS_PROMOTION[type].parametre?.defaut ?? 0;
  switch (type) {
    case "creneau_vacant":
      return `Dans le cas où 1 à ${p} nuit${p > 1 ? "s" : ""} sont disponibles entre 2 réservations, la règle applique une promotion automatique.`;
    case "nuit_isolee":
      return "Quand une seule nuit reste libre entre 2 réservations, la règle applique une promotion automatique.";
    case "anticipee":
    case "tres_anticipee":
      return `Quand l'arrivée est dans ${p} jours ou plus, la règle applique une promotion automatique.`;
    case "derniere_minute":
      return `Quand l'arrivée est dans ${p} jour${p > 1 ? "s" : ""} ou moins, la règle applique une promotion automatique.`;
    case "moins_48h":
      return "Quand l'arrivée est aujourd'hui ou demain, la règle applique une promotion automatique.";
    case "duree_sejour":
      return `Pour un séjour de ${p} nuits ou plus, la règle applique une promotion automatique.`;
  }
}

export type ValidationPromotion =
  { ok: true; valeur: PromotionStockee } | { ok: false; message: string };

export function validerPromotion(entree: unknown): ValidationPromotion {
  if (!entree || typeof entree !== "object") return { ok: false, message: "Règle invalide." };
  const p = entree as Record<string, unknown>;
  if (typeof p["id"] !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(p["id"])) {
    return { ok: false, message: "Identifiant de règle invalide." };
  }
  const type = p["type"];
  if (typeof type !== "string" || !(type in DEFINITIONS_PROMOTION)) {
    return { ok: false, message: "Condition de déclenchement inconnue." };
  }
  const def = DEFINITIONS_PROMOTION[type as TypePromotion];
  if (!estEntier(p["pourcentage"], -99, -1)) {
    return { ok: false, message: "La promotion doit être une réduction de 1 à 99 %." };
  }
  let parametre: number | null = null;
  if (def.parametre) {
    const { min, max, unite } = def.parametre;
    if (!estEntier(p["parametre"], min, max)) {
      return { ok: false, message: `${def.libelle} : de ${min} à ${max} ${unite}.` };
    }
    parametre = p["parametre"];
  }
  let biens: string[] | null = null;
  if (p["biens"] !== null && p["biens"] !== undefined) {
    if (
      !Array.isArray(p["biens"]) ||
      p["biens"].length === 0 ||
      p["biens"].length > 500 ||
      !p["biens"].every((b) => typeof b === "string" && b.length > 0 && b.length <= 120)
    ) {
      return { ok: false, message: "Choisissez au moins un logement." };
    }
    biens = [...new Set(p["biens"] as string[])];
  }
  return {
    ok: true,
    valeur: {
      id: p["id"],
      type: type as TypePromotion,
      pourcentage: p["pourcentage"],
      biens,
      parametre,
      actif: p["actif"] !== false,
    },
  };
}

export type ValidationListe =
  { ok: true; valeur: PromotionStockee[] } | { ok: false; message: string };

export function validerListePromotions(entree: unknown): ValidationListe {
  if (!Array.isArray(entree)) return { ok: false, message: "Liste de règles invalide." };
  if (entree.length > PROMOTIONS_MAX) {
    return { ok: false, message: `Au plus ${PROMOTIONS_MAX} règles de promotion.` };
  }
  const valeur: PromotionStockee[] = [];
  const ids = new Set<string>();
  for (const e of entree) {
    const v = validerPromotion(e);
    if (!v.ok) return v;
    if (ids.has(v.valeur.id)) return { ok: false, message: "Deux règles ont le même identifiant." };
    ids.add(v.valeur.id);
    valeur.push(v.valeur);
  }
  return { ok: true, valeur };
}

/** Traduction pour le moteur (`PromotionAuto`). */
export function versMoteur(p: PromotionStockee): PromotionAuto {
  const base = {
    id: p.id,
    pourcentage: p.pourcentage,
    biens: p.biens ?? "tous",
    actif: p.actif,
  };
  const param = p.parametre ?? DEFINITIONS_PROMOTION[p.type].parametre?.defaut ?? 0;
  switch (p.type) {
    case "nuit_isolee":
    case "moins_48h":
      return { ...base, type: p.type };
    case "creneau_vacant":
      return { ...base, type: p.type, nuitsMax: param };
    case "derniere_minute":
      return { ...base, type: p.type, delaiMaxJours: param };
    case "anticipee":
    case "tres_anticipee":
      return { ...base, type: p.type, delaiMinJours: param };
    case "duree_sejour":
      return { ...base, type: p.type, nuitsMin: param };
  }
}

export function formaterRemise(p: number): string {
  return `−${Math.abs(p)} %`;
}

/** « Créneau vacant (1 à 3 nuits) · −12 % · Tous les logements ». */
export function libelleRegle(p: PromotionStockee, noms: Record<string, string>): string {
  const def = DEFINITIONS_PROMOTION[p.type];
  const cond =
    p.type === "creneau_vacant"
      ? `${def.libelle} (1 à ${p.parametre} nuits)`
      : def.parametre
        ? `${def.libelle} (${p.parametre} ${def.parametre.unite})`
        : def.libelle;
  const cible =
    p.biens === null ? "Tous les logements" : p.biens.map((id) => noms[id] ?? id).join(", ");
  return `${cond} · ${formaterRemise(p.pourcentage)} · ${cible}`;
}

/** « tous » (null) si chaque logement du compte est coché. */
export function cibleDepuisCoches(
  coches: readonly string[],
  tousLesBiens: readonly string[],
): string[] | null {
  const set = new Set(coches);
  return tousLesBiens.length > 0 && tousLesBiens.every((id) => set.has(id)) ? null : [...set];
}
