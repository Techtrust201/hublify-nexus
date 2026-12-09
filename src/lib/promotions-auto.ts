import {
  PROMOTION_MAJORATION_MAX,
  conditionDePromotion,
  erreursCondition,
  RESOLUTIONS_PROMOTIONS,
  type ConditionPromotion,
  type PromotionAuto,
  type ResolutionPromotions,
  type TypePromotion,
} from "@/lib/moteur-tarifs";

/**
 * Tarifs T5 : règles de promotion automatique (maquette Yannick, vidéo 2, 02:57 à 04:34).
 *
 * Bouton « Règle automatique de promotion » de l'onglet Tarifs : logements concernés,
 * condition de déclenchement, paramètre de la condition, remise en %. Le calcul est celui du
 * moteur T1 (étape 5) : pas de cumul, seule la plus forte remise s'applique.
 *
 * Écarts lot 4 : chaque règle porte une CONDITION GÉNÉRIQUE (`ConditionPromotion` du moteur :
 * délai avant l'arrivée en heures ou en jours dans les deux sens, nuits vacantes de N à M, durée
 * du séjour). Les sept conditions de la maquette ne sont plus que des préréglages
 * (`PREREGLAGES_PROMOTION`) dont tous les seuils restent modifiables. Les règles antérieures
 * (colonne `parametre`) gardent exactement leur comportement.
 *
 * - remise (−1 à −99 %) ou majoration (+1 à +100 %) ; les majorations demandent la 035 ;
 * - une réservation existante compte comme occupée, un blocage non ;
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
  /**
   * Règles antérieures au lot 4 (colonne `parametre`) : bornes et valeur par défaut du seul
   * paramètre de l'ancien formulaire. `null` : pas de paramètre.
   */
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

/**
 * Écarts lot 4 : préréglages. Choisir une condition dans la liste ne fait que PRÉREMPLIR la
 * phrase ; chaque seuil (nombre, unité, sens) reste modifiable. Les valeurs reprennent les
 * exemples de la maquette, rien de plus.
 */
export const PREREGLAGES_PROMOTION: Record<TypePromotion, ConditionPromotion> = {
  creneau_vacant: { genre: "creneau", min: 1, max: 3 },
  nuit_isolee: { genre: "creneau", min: 1, max: 1 },
  anticipee: { genre: "delai", sens: "au_moins", valeur: 30, unite: "jours" },
  tres_anticipee: { genre: "delai", sens: "au_moins", valeur: 90, unite: "jours" },
  derniere_minute: { genre: "delai", sens: "au_plus", valeur: 72, unite: "heures" },
  moins_48h: { genre: "delai", sens: "au_plus", valeur: 48, unite: "heures" },
  duree_sejour: { genre: "duree", min: 7 },
};

/** Pourcentage proposé à l'ouverture si le compte n'en a pas choisi d'autre (réglages). */
export const POURCENTAGE_PROMOTION_DEFAUT = -12;
export const PROMOTIONS_MAX = 50;

export type PromotionStockee = {
  id: string;
  /** Préréglage d'origine (libellé de la règle). */
  type: TypePromotion;
  /** Remise (entier de −99 à −1) ou majoration (de +1 à +100, migration 035). */
  pourcentage: number;
  /** `null` : tous les logements du compte. */
  biens: string[] | null;
  /** Règles antérieures au lot 4 : seuil unique ; `null` dès qu'une `condition` est donnée. */
  parametre: number | null;
  actif: boolean;
  /** Écarts lot 4 (migration 037) : condition générique ; absente sur les règles antérieures. */
  condition?: ConditionPromotion | null;
};

function estEntier(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

/** Condition réellement appliquée (générique, ou déduite de l'ancien paramètre). */
export function conditionEffective(p: Pick<PromotionStockee, "type" | "parametre" | "condition">) {
  return conditionDePromotion(
    versMoteur({ id: "x", pourcentage: -1, biens: null, actif: true, ...p }),
  );
}

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

function texteDelai(c: Extract<ConditionPromotion, { genre: "delai" }>): string {
  return c.unite === "heures" ? `${c.valeur} h` : pluriel(c.valeur, "jour");
}

/** Résumé court : « arrivée dans 72 h ou moins », « 1 à 3 nuits vacantes »… */
export function resumeCondition(c: ConditionPromotion): string {
  switch (c.genre) {
    case "delai":
      return `arrivée dans ${texteDelai(c)} ${c.sens === "au_moins" ? "ou plus" : "ou moins"}`;
    case "creneau":
      return c.min === c.max
        ? `${pluriel(c.min, "nuit")} ${c.min > 1 ? "vacantes" : "vacante"} entre 2 réservations`
        : `${c.min} à ${c.max} nuits vacantes`;
    case "duree":
      return c.max == null
        ? `séjour de ${pluriel(c.min, "nuit")} ou plus`
        : `séjour de ${c.min} à ${c.max} nuits`;
  }
}

/** Phrase de la condition, comme dans la maquette. */
export function phraseConditionGenerique(c: ConditionPromotion): string {
  const fin = ", la règle applique une promotion automatique.";
  switch (c.genre) {
    case "delai":
      return `Quand l'arrivée est dans ${texteDelai(c)} ${c.sens === "au_moins" ? "ou plus" : "ou moins"}${fin}`;
    case "creneau":
      return `Dans le cas où ${c.min} à ${pluriel(c.max, "nuit")} sont disponibles entre 2 réservations${fin}`;
    case "duree":
      return `Pour les séjours de ${pluriel(c.min, "nuit")} ou plus${fin}`;
  }
}

/** Phrase de la condition d'un préréglage ou d'un ancien paramètre (compatibilité T5). */
export function phraseCondition(type: TypePromotion, parametre: number | null): string {
  return phraseConditionGenerique(conditionEffective({ type, parametre, condition: null }));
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
  if (
    !estEntier(p["pourcentage"], -99, -1) &&
    !estEntier(p["pourcentage"], 1, PROMOTION_MAJORATION_MAX)
  ) {
    return {
      ok: false,
      message: `L'ajustement doit être une réduction de 1 à 99 % ou une majoration de 1 à ${PROMOTION_MAJORATION_MAX} %.`,
    };
  }
  let parametre: number | null = null;
  let condition: ConditionPromotion | null = null;
  if (p["condition"] !== undefined && p["condition"] !== null) {
    const erreurs = erreursCondition(p["condition"]);
    if (erreurs.length > 0) {
      return { ok: false, message: `${def.libelle} : ${erreurs.join(", ")}.` };
    }
    condition = normaliserCondition(p["condition"] as ConditionPromotion);
  } else if (def.parametre) {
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
      ...(condition ? { condition } : {}),
    },
  };
}

/** Ne garde que les champs connus (rien d'autre n'est enregistré dans la colonne jsonb). */
export function normaliserCondition(c: ConditionPromotion): ConditionPromotion {
  switch (c.genre) {
    case "delai":
      return { genre: "delai", sens: c.sens, valeur: c.valeur, unite: c.unite };
    case "creneau":
      return { genre: "creneau", min: c.min, max: c.max };
    case "duree":
      return c.max == null
        ? { genre: "duree", min: c.min }
        : { genre: "duree", min: c.min, max: c.max };
  }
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

export type ReglagesSaisis = {
  resolution: ResolutionPromotions;
  pourcentageDefaut: number | null;
};

/** Écarts lot 4 : réglages du compte (règle de résolution, pourcentage proposé). */
export function validerReglagesPromotions(
  entree: unknown,
): { ok: true; valeur: ReglagesSaisis } | { ok: false; message: string } {
  if (!entree || typeof entree !== "object") return { ok: false, message: "Réglages invalides." };
  const r = entree as Record<string, unknown>;
  if (!(RESOLUTIONS_PROMOTIONS as readonly unknown[]).includes(r["resolution"])) {
    return { ok: false, message: "Règle de résolution inconnue." };
  }
  const p = r["pourcentageDefaut"] ?? null;
  if (p !== null && !estEntier(p, -99, -1) && !estEntier(p, 1, PROMOTION_MAJORATION_MAX)) {
    return { ok: false, message: "Pourcentage proposé invalide." };
  }
  return {
    ok: true,
    valeur: {
      resolution: r["resolution"] as ResolutionPromotions,
      pourcentageDefaut: p as number | null,
    },
  };
}

/** Libellés des règles de résolution (fenêtre des promotions, documentation). */
export const LIBELLES_RESOLUTION: Record<ResolutionPromotions, { titre: string; aide: string }> = {
  reduction_prioritaire: {
    titre: "La réduction la plus avantageuse pour le voyageur s'applique",
    aide: "Une majoration ne s'applique que si aucune réduction ne se déclenche. Jamais de cumul.",
  },
  compensation: {
    titre: "La plus forte réduction et la plus forte majoration se compensent",
    aide: "Exemple : −15 % et +10 % donnent −5 %. Deux réductions ne se cumulent jamais.",
  },
};

/** Vrai si au moins une règle porte une condition générique (demande la migration 037). */
export function contientConditions(liste: readonly PromotionStockee[]): boolean {
  return liste.some((p) => Boolean(p.condition));
}

/** Traduction pour le moteur (`PromotionAuto`). */
export function versMoteur(p: PromotionStockee): PromotionAuto {
  const base = {
    id: p.id,
    pourcentage: p.pourcentage,
    biens: p.biens ?? "tous",
    actif: p.actif,
    libelle: DEFINITIONS_PROMOTION[p.type].libelle,
  };
  if (p.condition) return { ...base, type: p.type, condition: p.condition };
  const param = p.parametre ?? DEFINITIONS_PROMOTION[p.type].parametre?.defaut ?? 0;
  switch (p.type) {
    case "nuit_isolee":
      return { ...base, type: "nuit_isolee" };
    case "moins_48h":
      return { ...base, type: "moins_48h" };
    case "creneau_vacant":
      return { ...base, type: p.type, nuitsMax: param };
    case "derniere_minute":
      return { ...base, type: p.type, delaiMaxJours: param };
    case "anticipee":
      return { ...base, type: "anticipee", delaiMinJours: param };
    case "tres_anticipee":
      return { ...base, type: "tres_anticipee", delaiMinJours: param };
    case "duree_sejour":
      return { ...base, type: p.type, nuitsMin: param };
  }
}

/** « −10 % » (remise) ou « +15 % » (majoration). */
export function formaterRemise(p: number): string {
  return `${p < 0 ? "−" : "+"}${Math.abs(p)} %`;
}

/** Vrai si au moins une règle est une majoration (demande la migration 035). */
export function contientMajoration(liste: readonly PromotionStockee[]): boolean {
  return liste.some((p) => p.pourcentage > 0);
}

/**
 * Promotions « durée du séjour » actives qui visent ce logement, la plus forte d'abord (pour
 * l'indicateur de la grille : « Séjours de 7 nuits ou plus : −10 % »). Toute règle dont la
 * condition est une durée compte, quel que soit son préréglage d'origine.
 */
export function promotionsDureeDuBien(
  liste: readonly PromotionStockee[],
  bienId: string,
): { nuitsMin: number; nuitsMax?: number; pourcentage: number }[] {
  return liste
    .filter((p) => p.actif && (p.biens === null || p.biens.includes(bienId)))
    .map((p) => ({ c: conditionEffective(p), pourcentage: p.pourcentage }))
    .filter(
      (x): x is { c: Extract<ConditionPromotion, { genre: "duree" }>; pourcentage: number } =>
        x.c.genre === "duree",
    )
    .map((x) => ({
      nuitsMin: x.c.min,
      ...(x.c.max != null ? { nuitsMax: x.c.max } : {}),
      pourcentage: x.pourcentage,
    }))
    .sort((a, b) => a.nuitsMin - b.nuitsMin || a.pourcentage - b.pourcentage);
}

/** « Séjours de 7 nuits ou plus : −10 % ». */
export function libelleDuree(d: {
  nuitsMin: number;
  nuitsMax?: number;
  pourcentage: number;
}): string {
  const bornes =
    d.nuitsMax == null ? `${d.nuitsMin} nuits ou plus` : `${d.nuitsMin} à ${d.nuitsMax} nuits`;
  return `Séjours de ${bornes} : ${formaterRemise(d.pourcentage)}`;
}

/** « Créneau vacant · 1 à 3 nuits vacantes · −12 % · Tous les logements ». */
export function libelleRegle(p: PromotionStockee, noms: Record<string, string>): string {
  const def = DEFINITIONS_PROMOTION[p.type];
  const cible =
    p.biens === null ? "Tous les logements" : p.biens.map((id) => noms[id] ?? id).join(", ");
  return `${def.libelle} · ${resumeCondition(conditionEffective(p))} · ${formaterRemise(p.pourcentage)} · ${cible}${p.actif ? "" : " · En pause"}`;
}

/** « tous » (null) si chaque logement du compte est coché. */
export function cibleDepuisCoches(
  coches: readonly string[],
  tousLesBiens: readonly string[],
): string[] | null {
  const set = new Set(coches);
  return tousLesBiens.length > 0 && tousLesBiens.every((id) => set.has(id)) ? null : [...set];
}
