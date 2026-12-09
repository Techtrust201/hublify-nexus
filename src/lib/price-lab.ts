import { estNuitBail } from "@/lib/legende-tarifs";
import { avecPeriodes } from "@/lib/blocage-barres";
import { genreDuMotif } from "@/lib/poignees-periode";

/**
 * Écarts lot 4 : Price Lab, recommandations du tarif standard calculées à partir de
 * l'occupation réelle d'un mois.
 *
 * Rien n'est inventé : l'occupation = nuits réservées ÷ nuits disponibles, lues dans les
 * réservations et les nuits bloquées / de bail du compte. Les seuils et le pas de variation sont
 * des réglages modifiables (les valeurs par défaut ne sont que des points de départ) ; le prix
 * recommandé = tarif standard actuel × (1 ± pas) arrondi à l'euro. Quand les données ne
 * permettent pas de conclure (aucune réservation dans le compte, trop peu de nuits disponibles,
 * tarif standard absent), le logement n'a aucune recommandation, avec la raison.
 *
 * Fonctions pures, sans date « du jour » : la fenêtre est passée en paramètre.
 */

export type ReglagesPriceLab = {
  /** Sous ce taux d'occupation (en %), on recommande de baisser le tarif. */
  seuilBas: number;
  /** Au-dessus de ce taux (en %), on recommande de le monter. */
  seuilHaut: number;
  /** Variation proposée (en %) quand un seuil est franchi. */
  pas: number;
  /** Nuits disponibles minimum pour que l'occupation du mois soit significative. */
  nuitsMin: number;
};

/** Points de départ, tous modifiables dans l'écran ; ils ne sont pas des règles. */
export const REGLAGES_PRICE_LAB_DEFAUT: ReglagesPriceLab = {
  seuilBas: 40,
  seuilHaut: 80,
  pas: 5,
  nuitsMin: 14,
};

export const PAS_PRICE_LAB_MAX = 50;
export const NUITS_MIN_PRICE_LAB_MAX = 31;

export type ValidationReglagesPriceLab =
  { ok: true; valeur: ReglagesPriceLab } | { ok: false; message: string };

function entier(v: unknown): number | null {
  if (typeof v === "string" && v.trim() !== "") v = Number(v.replace(",", "."));
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function validerReglagesPriceLab(entree: unknown): ValidationReglagesPriceLab {
  const e = (entree ?? {}) as Record<string, unknown>;
  const seuilBas = entier(e["seuilBas"]);
  const seuilHaut = entier(e["seuilHaut"]);
  const pas = entier(e["pas"]);
  const nuitsMin = entier(e["nuitsMin"]);
  if (seuilBas === null || seuilHaut === null || pas === null || nuitsMin === null) {
    return { ok: false, message: "Renseignez les deux seuils, le pas et le nombre de nuits." };
  }
  if (seuilBas < 0 || seuilHaut > 100) {
    return { ok: false, message: "Les seuils d'occupation sont compris entre 0 et 100 %." };
  }
  if (seuilBas >= seuilHaut) {
    return { ok: false, message: "Le seuil bas doit être inférieur au seuil haut." };
  }
  if (!Number.isInteger(pas) || pas < 1 || pas > PAS_PRICE_LAB_MAX) {
    return {
      ok: false,
      message: `Le pas de variation est un entier de 1 à ${PAS_PRICE_LAB_MAX} %.`,
    };
  }
  if (!Number.isInteger(nuitsMin) || nuitsMin < 1 || nuitsMin > NUITS_MIN_PRICE_LAB_MAX) {
    return {
      ok: false,
      message: `Le minimum de nuits disponibles va de 1 à ${NUITS_MIN_PRICE_LAB_MAX}.`,
    };
  }
  return { ok: true, valeur: { seuilBas, seuilHaut, pas, nuitsMin } };
}

/** Réglages relus du stockage local : toute valeur illisible ou invalide retombe sur le défaut. */
export function lireReglagesStockes(texte: string | null | undefined): ReglagesPriceLab {
  if (!texte) return REGLAGES_PRICE_LAB_DEFAUT;
  try {
    const v = validerReglagesPriceLab(JSON.parse(texte));
    return v.ok ? v.valeur : REGLAGES_PRICE_LAB_DEFAUT;
  } catch {
    return REGLAGES_PRICE_LAB_DEFAUT;
  }
}

// ---------------------------------------------------------------------------------------------
// Fenêtre et occupation
// ---------------------------------------------------------------------------------------------

function jourSuivant(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, j + 1, 12)).toISOString().slice(0, 10);
}

/** Les nuits d'un mois « AAAA-MM » (première à dernière nuit incluse) ; vide si le mois est invalide. */
export function nuitsDuMois(mois: string): string[] {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(mois);
  if (!m) return [];
  const annee = Number(m[1]);
  const numero = Number(m[2]);
  const dernier = new Date(Date.UTC(annee, numero, 0, 12)).getUTCDate();
  return Array.from(
    { length: dernier },
    (_, i) => `${m[1]}-${m[2]}-${String(i + 1).padStart(2, "0")}`,
  );
}

export type SejourPriceLab = {
  bienId: string;
  arrivee: string;
  depart: string;
  statut?: string;
  /** « Location saisonnière » ou un bail : seule la location saisonnière compte comme occupation. */
  type?: string | undefined;
};

export type NuitBloqueePriceLab = { bienId: string; date: string; motif?: string | null };

export type BienPriceLab = { id: string; nom: string; prixStandard: number | null };

const TYPE_SAISONNIER = "Location saisonnière";

/** Un séjour compté dans l'occupation : non annulé, et saisonnier (le type absent vaut saisonnier). */
export function estSejourSaisonnier(s: Pick<SejourPriceLab, "statut" | "type">): boolean {
  return s.statut !== "Annulé" && (s.type === undefined || s.type === TYPE_SAISONNIER);
}

export type StatutRecommandation = "baisser" | "hausser" | "maintenir" | "insuffisant";

export type LignePriceLab = {
  bienId: string;
  nom: string;
  prixActuel: number | null;
  nuitsReservees: number;
  nuitsDisponibles: number;
  /** Taux d'occupation en %, une décimale ; null si les données sont insuffisantes. */
  occupation: number | null;
  statut: StatutRecommandation;
  /** Variation proposée en % (négative = baisse) ; 0 si on maintient, null si insuffisant. */
  variation: number | null;
  prixRecommande: number | null;
  /** Pourquoi il n'y a pas de recommandation (données insuffisantes ou tarif absent). */
  raison: string | null;
};

export type ResultatPriceLab = {
  /** Raison pour laquelle aucune recommandation n'est possible du tout ; null sinon. */
  vide: string | null;
  lignes: LignePriceLab[];
};

export type EntreesPriceLab = {
  /** Nuits de la fenêtre étudiée (voir `nuitsDuMois`). */
  nuits: readonly string[];
  biens: readonly BienPriceLab[];
  /** Tous les séjours du compte (toutes dates) : ils servent à savoir si l'on a des données. */
  sejours: readonly SejourPriceLab[];
  nuitsBloquees: readonly NuitBloqueePriceLab[];
  reglages: ReglagesPriceLab;
};

export function calculerPriceLab(e: EntreesPriceLab): ResultatPriceLab {
  if (e.nuits.length === 0) return { vide: "La période choisie est invalide.", lignes: [] };
  if (e.biens.length === 0) return { vide: "Aucun logement à analyser.", lignes: [] };
  const saisonniers = e.sejours.filter(estSejourSaisonnier);
  if (saisonniers.length === 0) {
    return {
      vide: "Aucune réservation enregistrée : l'occupation ne peut pas être calculée.",
      lignes: [],
    };
  }

  // Lot 3 : si le compte utilise des périodes, une nuit sans aucune date bloquée (ni période, ni
  // préparation, ni blocage) et sans réservation est « Bloqué · aucune période » : indisponible.
  const orgAvecPeriodes = avecPeriodes(e.nuitsBloquees.map((n) => ({ motif: n.motif ?? "" })));

  const lignes: LignePriceLab[] = e.biens.map((bien) => {
    const datesDuBien = new Set(
      e.nuitsBloquees.filter((n) => n.bienId === bien.id).map((n) => n.date),
    );
    const bloquees = new Set(
      e.nuitsBloquees
        .filter(
          (n) =>
            n.bienId === bien.id && e.nuits.includes(n.date) && genreDuMotif(n.motif) === "blocage",
        )
        .map((n) => n.date),
    );
    const bail = new Set(
      e.nuitsBloquees
        .filter((n) => n.bienId === bien.id && estNuitBail(n.motif))
        .map((n) => n.date),
    );
    const mesSejours = e.sejours.filter((s) => s.bienId === bien.id && s.statut !== "Annulé");
    const reservees = new Set<string>();
    const horsSaison = new Set<string>();
    for (const nuit of e.nuits) {
      for (const s of mesSejours) {
        if (s.arrivee <= nuit && nuit < s.depart) {
          if (estSejourSaisonnier(s)) reservees.add(nuit);
          else horsSaison.add(nuit);
        }
      }
    }
    let indisponibles = 0;
    for (const nuit of e.nuits) {
      if (reservees.has(nuit)) continue;
      const sansPeriode = orgAvecPeriodes && !datesDuBien.has(nuit) && !horsSaison.has(nuit);
      if (bloquees.has(nuit) || bail.has(nuit) || horsSaison.has(nuit) || sansPeriode) {
        indisponibles += 1;
      }
    }
    const nuitsDisponibles = e.nuits.length - indisponibles;
    // Aucune période (ouverture saisonnière ou bail) de ce logement ne couvre le mois analysé.
    const nuitsDuMoisSet = new Set(e.nuits);
    const periodeSurLeMois = e.nuitsBloquees.some(
      (n) =>
        n.bienId === bien.id && nuitsDuMoisSet.has(n.date) && genreDuMotif(n.motif) === "ouverture",
    );
    const aucunePeriodeOuverte = orgAvecPeriodes && nuitsDisponibles === 0 && !periodeSurLeMois;
    const base = {
      bienId: bien.id,
      nom: bien.nom,
      prixActuel: bien.prixStandard,
      nuitsReservees: reservees.size,
      nuitsDisponibles,
    };
    if (nuitsDisponibles < e.reglages.nuitsMin) {
      return {
        ...base,
        occupation: null,
        statut: "insuffisant" as const,
        variation: null,
        prixRecommande: null,
        raison: aucunePeriodeOuverte
          ? "Aucune période ouverte ce mois-ci : rien à analyser"
          : `Données insuffisantes : ${nuitsDisponibles} nuit${nuitsDisponibles > 1 ? "s" : ""} disponible${nuitsDisponibles > 1 ? "s" : ""} sur la période (minimum ${e.reglages.nuitsMin}).`,
      };
    }
    const occupation = Math.round((reservees.size / nuitsDisponibles) * 1000) / 10;
    if (bien.prixStandard === null || bien.prixStandard <= 0) {
      return {
        ...base,
        occupation,
        statut: "insuffisant" as const,
        variation: null,
        prixRecommande: null,
        raison: "Aucun tarif standard n'est défini pour ce logement.",
      };
    }
    const variation =
      occupation < e.reglages.seuilBas
        ? -e.reglages.pas
        : occupation > e.reglages.seuilHaut
          ? e.reglages.pas
          : 0;
    const prixRecommande =
      variation === 0
        ? bien.prixStandard
        : Math.max(1, Math.round(bien.prixStandard * (1 + variation / 100)));
    const statut: StatutRecommandation =
      prixRecommande === bien.prixStandard ? "maintenir" : variation < 0 ? "baisser" : "hausser";
    return {
      ...base,
      occupation,
      statut,
      variation: statut === "maintenir" ? 0 : variation,
      prixRecommande,
      raison: null,
    };
  });

  const exploitables = lignes.some((l) => l.statut !== "insuffisant");
  return {
    vide: exploitables
      ? null
      : "Données insuffisantes sur la période choisie pour recommander un tarif.",
    lignes,
  };
}

/** Lignes dont le tarif standard peut changer (cochables). */
export function estApplicable(l: LignePriceLab): boolean {
  return (l.statut === "baisser" || l.statut === "hausser") && l.prixRecommande !== null;
}
