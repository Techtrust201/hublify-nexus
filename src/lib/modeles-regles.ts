import type { TypeRegle } from "@/data/planning-mo1";
import {
  MONTANT_REGLE_MAX,
  NOM_REGLE_MAX,
  PRIX_FIXE_MAX,
  SEJOUR_MINIMUM_REGLE_MAX,
  type ModeRegle,
  type SaisieRegle,
  type UniteAjustement,
} from "@/lib/regle-periode";

/**
 * Écarts lot 4 : modèles de règles tarifaires (`public.modeles_regles`, migration 037).
 *
 * Un modèle mémorise LA RÈGLE (mode, prix fixe ou ajustement en % ou en €, séjour minimum,
 * couleur, type) et jamais de dates ni de logements : on l'applique à n'importe quelle période et
 * à n'importe quels logements, ceux du panneau au moment de l'application. Le nombre de nuits
 * d'origine est gardé à titre indicatif seulement (« modèle de 4 nuits »).
 */

export const MODELES_MAX = 100;

export type ContenuModele = {
  mode: ModeRegle;
  prixFixe: number | null;
  pourcentage: number | null;
  unite: UniteAjustement;
  montant: number | null;
  sejourMinimum: number | null;
  couleur: string | null;
  type: TypeRegle;
  /** Durée de la règle d'origine, indicatif. */
  nuits: number | null;
};

export type ModeleRegle = { id: string; nom: string; contenu: ContenuModele };

const TYPES: readonly TypeRegle[] = [
  "weekend",
  "haute",
  "basse",
  "evenement",
  "derniere",
  "long",
  "perso",
];

function entier(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}

export type ValidationModele = { ok: true; valeur: ModeleRegle } | { ok: false; message: string };

/** Valide un modèle reçu (client ou base) ; ne garde que les champs connus. */
export function validerModele(entree: unknown): ValidationModele {
  if (!entree || typeof entree !== "object") return { ok: false, message: "Modèle invalide." };
  const e = entree as Record<string, unknown>;
  if (typeof e["id"] !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(e["id"])) {
    return { ok: false, message: "Identifiant de modèle invalide." };
  }
  const nom = typeof e["nom"] === "string" ? e["nom"].trim() : "";
  if (nom.length < 1 || nom.length > NOM_REGLE_MAX) {
    return { ok: false, message: `Donnez un nom au modèle (1 à ${NOM_REGLE_MAX} caractères).` };
  }
  const c = e["contenu"];
  if (!c || typeof c !== "object") return { ok: false, message: "Contenu du modèle invalide." };
  const k = c as Record<string, unknown>;
  const mode: ModeRegle = k["mode"] === "fixe" ? "fixe" : "ajustement";
  const unite: UniteAjustement = k["unite"] === "€" ? "€" : "%";
  let prixFixe: number | null = null;
  let pourcentage: number | null = null;
  let montant: number | null = null;
  if (mode === "fixe") {
    if (!entier(k["prixFixe"], 1, PRIX_FIXE_MAX)) {
      return {
        ok: false,
        message: `Le tarif par nuit doit être un entier de 1 à ${PRIX_FIXE_MAX} €.`,
      };
    }
    prixFixe = k["prixFixe"];
  } else if (unite === "€") {
    if (!entier(k["montant"], -MONTANT_REGLE_MAX, MONTANT_REGLE_MAX) || k["montant"] === 0) {
      return { ok: false, message: "L'ajustement en euros doit être un entier non nul." };
    }
    montant = k["montant"];
  } else {
    if (!entier(k["pourcentage"], -99, 1000)) {
      return { ok: false, message: "L'ajustement doit être un entier entre −99 % et +1 000 %." };
    }
    pourcentage = k["pourcentage"];
  }
  const sm = k["sejourMinimum"] ?? null;
  if (sm !== null && !entier(sm, 1, SEJOUR_MINIMUM_REGLE_MAX)) {
    return {
      ok: false,
      message: `Le séjour minimum doit être de 1 à ${SEJOUR_MINIMUM_REGLE_MAX} nuits.`,
    };
  }
  const couleur = k["couleur"] ?? null;
  if (couleur !== null && !(typeof couleur === "string" && /^#[0-9a-f]{6}$/.test(couleur))) {
    return { ok: false, message: "Couleur invalide." };
  }
  const type = (TYPES as readonly unknown[]).includes(k["type"])
    ? (k["type"] as TypeRegle)
    : "perso";
  const nuits = entier(k["nuits"], 1, 1000) ? k["nuits"] : null;
  return {
    ok: true,
    valeur: {
      id: e["id"],
      nom,
      contenu: {
        mode,
        prixFixe,
        pourcentage,
        unite: mode === "fixe" ? "%" : unite,
        montant,
        sejourMinimum: sm as number | null,
        couleur: couleur as string | null,
        type,
        nuits,
      },
    },
  };
}

/** Modèle tiré de la saisie du panneau (dates et logements écartés). */
export function modeleDepuisSaisie(
  saisie: Pick<
    SaisieRegle,
    | "mode"
    | "prixFixe"
    | "pourcentage"
    | "unite"
    | "montant"
    | "sejourMinimum"
    | "couleur"
    | "type"
    | "debut"
    | "depart"
  >,
  nom: string,
  id: string,
): ValidationModele {
  const nuits =
    saisie.debut && saisie.depart && saisie.depart > saisie.debut
      ? Math.round(
          (Date.parse(`${saisie.depart}T12:00:00Z`) - Date.parse(`${saisie.debut}T12:00:00Z`)) /
            86_400_000,
        )
      : null;
  return validerModele({
    id,
    nom,
    contenu: {
      mode: saisie.mode,
      prixFixe: saisie.prixFixe,
      pourcentage: saisie.pourcentage,
      unite: saisie.unite ?? "%",
      montant: saisie.montant ?? null,
      sejourMinimum: saisie.sejourMinimum,
      couleur: saisie.couleur,
      type: saisie.type,
      nuits,
    },
  });
}

/**
 * Applique un modèle à la saisie courante : les valeurs de la règle viennent du modèle, les dates
 * et les logements restent CEUX DU PANNEAU (n'importe quelle période, n'importe quels logements).
 */
export function saisieDepuisModele(modele: ModeleRegle, courante: SaisieRegle): SaisieRegle {
  const c = modele.contenu;
  return {
    ...courante,
    nom: modele.nom,
    mode: c.mode,
    prixFixe: c.prixFixe,
    pourcentage: c.pourcentage ?? courante.pourcentage,
    unite: c.unite,
    montant: c.montant,
    sejourMinimum: c.sejourMinimum,
    couleur: c.couleur ?? courante.couleur,
    type: c.type,
  };
}

/** Phrase courte pour la liste : « Prix fixe 80 € · séjour min. 4 nuits ». */
export function resumeModele(c: ContenuModele): string {
  const quoi =
    c.mode === "fixe"
      ? `Prix fixe ${c.prixFixe} €`
      : c.unite === "€"
        ? `${(c.montant ?? 0) > 0 ? "+" : "−"}${Math.abs(c.montant ?? 0)} € la nuit`
        : `${(c.pourcentage ?? 0) > 0 ? "+" : ""}${c.pourcentage} %`;
  return c.sejourMinimum ? `${quoi} · séjour min. ${c.sejourMinimum} nuits` : quoi;
}
