import {
  NUITS_CALCUL_MAX,
  verifierConfiguration,
  type AjustementPonctuel,
} from "@/lib/moteur-tarifs";
import { decalerJour, ecartJours, estJourValide } from "@/lib/poignees-periode";
import { jourCourt, ordonnerPlage } from "@/lib/selection-plage";

/**
 * Tarifs T3 : ajustement ponctuel des prix (maquette Yannick, vidéo 2, 01:08 à 01:41).
 *
 * Dans l'onglet Tarifs, on sélectionne quelques nuits d'un ou plusieurs logements, on choisit
 * −10 % ou +10 %, et le prix change aussitôt (198 € devient 178 €). Fonctions pures.
 *
 * Stockage : une ligne par logement et par nuit (`public.ajustements_tarif`, migration 032).
 * Chaque nuit devient un `AjustementPonctuel` d'une nuit pour le moteur T1, qui l'applique
 * après le tarif standard, la majoration du jour et la règle de période.
 *
 * Choix par défaut (à confirmer par Yannick) :
 * - un nouvel ajustement sur une nuit REMPLACE l'ancien (pas de cumul, comme le moteur) ;
 * - « Retirer l'ajustement » remet la nuit au prix calculé sans ajustement ;
 * - la sélection est un rectangle : logements entre la première et la dernière case cliquées
 *   (dans l'ordre affiché) × nuits entre ces deux cases ;
 * - pourcentage proposé : −10 % (exemple de la maquette) ; 366 nuits au plus par envoi.
 */

/** Pourcentage par nuit, par logement : `{ californie: { "2027-05-13": -10 } }`. */
export type AjustementsParBien = Record<string, Record<string, number>>;

export const NUITS_AJUSTEMENT_MAX = 366;
export const LOGEMENTS_AJUSTEMENT_MAX = 200;
export const POURCENTAGE_AJUSTEMENT_DEFAUT = -10;

/** Nuits de `debut` à `fin` incluses. */
export function nuitsDeLaPlage(debut: string, fin: string): string[] {
  const n = ecartJours(debut, fin) + 1;
  if (!(n > 0) || n > NUITS_CALCUL_MAX) return [];
  return Array.from({ length: n }, (_, i) => decalerJour(debut, i));
}

/** Ajustements d'un logement au format du moteur (une entrée par nuit). */
export function ajustementsMoteur(
  bienId: string,
  parJour: Record<string, number> | undefined,
): AjustementPonctuel[] {
  return Object.entries(parJour ?? {})
    .filter(([, p]) => typeof p === "number" && p !== 0)
    .map(([jour, pourcentage]) => ({
      id: `${bienId}-${jour}`,
      bienId,
      debut: jour,
      fin: jour,
      pourcentage,
    }));
}

// ---------------------------------------------------------------------------------------------
// Saisie

/** `fin` = dernière nuit ajustée (incluse). `pourcentage: null` : retirer l'ajustement. */
export type SaisieAjustement = {
  bienIds: string[];
  debut: string;
  fin: string;
  pourcentage: number | null;
};

export type ValidationAjustement =
  { ok: true; valeur: SaisieAjustement } | { ok: false; message: string };

export function validerSaisieAjustement(entree: unknown): ValidationAjustement {
  const s = (entree ?? {}) as Record<string, unknown>;
  const ids = s["bienIds"];
  if (
    !Array.isArray(ids) ||
    ids.length === 0 ||
    ids.length > LOGEMENTS_AJUSTEMENT_MAX ||
    !ids.every((id) => typeof id === "string" && id.length > 0 && id.length <= 200)
  ) {
    return { ok: false, message: "Sélectionnez au moins une nuit d'un logement." };
  }
  const debut = s["debut"];
  const fin = s["fin"];
  if (
    typeof debut !== "string" ||
    typeof fin !== "string" ||
    !estJourValide(debut) ||
    !estJourValide(fin)
  ) {
    return { ok: false, message: "Dates invalides." };
  }
  if (fin < debut) return { ok: false, message: "La fin précède le début." };
  if (ecartJours(debut, fin) + 1 > NUITS_AJUSTEMENT_MAX) {
    return { ok: false, message: `Un ajustement couvre ${NUITS_AJUSTEMENT_MAX} nuits au plus.` };
  }
  const p = s["pourcentage"];
  if (p !== null && (typeof p !== "number" || p === 0)) {
    return { ok: false, message: "Ajustement : pourcentage invalide." };
  }
  if (typeof p === "number") {
    // Bornes du moteur T1 (pas de copie des règles).
    const erreurs = verifierConfiguration({
      bienId: "saisie",
      aujourdhui: "2000-01-01",
      parametrage: { tarifStandard: null, sejourMinimum: 1, majorationsJour: {} },
      ajustements: [{ id: "saisie", bienId: "saisie", debut, fin, pourcentage: p }],
    });
    if (erreurs.length > 0) {
      return { ok: false, message: "Ajustement : entre −99 % et +1000 %." };
    }
  }
  return {
    ok: true,
    valeur: { bienIds: [...new Set(ids as string[])], debut, fin, pourcentage: p as number | null },
  };
}

/** Applique une saisie à l'état affiché (mise à jour immédiate à l'écran). */
export function appliquerSaisieAjustement(
  etat: AjustementsParBien,
  saisie: SaisieAjustement,
): AjustementsParBien {
  const suivant: AjustementsParBien = { ...etat };
  const nuits = nuitsDeLaPlage(saisie.debut, saisie.fin);
  for (const id of saisie.bienIds) {
    const parJour = { ...(suivant[id] ?? {}) };
    for (const jour of nuits) {
      if (saisie.pourcentage === null) delete parJour[jour];
      else parJour[jour] = saisie.pourcentage;
    }
    suivant[id] = parJour;
  }
  return suivant;
}

// ---------------------------------------------------------------------------------------------
// Sélection dans la grille

export type CaseTarif = { bienId: string; jour: string };
export type SelectionTarifs = { ancre: CaseTarif; courant: CaseTarif };

/** Une case cliquée : nouvelle sélection, extension depuis l'ancre, ou effacement. */
export function cliquerCase(
  selection: SelectionTarifs | null,
  c: CaseTarif,
  etendre: boolean,
): SelectionTarifs | null {
  if (!selection || !etendre) {
    const seule =
      selection &&
      selection.ancre.bienId === selection.courant.bienId &&
      selection.ancre.jour === selection.courant.jour &&
      selection.ancre.bienId === c.bienId &&
      selection.ancre.jour === c.jour;
    return seule ? null : { ancre: c, courant: c };
  }
  return { ancre: selection.ancre, courant: c };
}

export type PlageSelection = {
  bienIds: string[];
  debut: string;
  fin: string;
  nuits: number;
};

/** Rectangle sélectionné : logements dans l'ordre affiché, nuits de `debut` à `fin` incluses. */
export function plageSelection(
  selection: SelectionTarifs | null,
  ordreBiens: readonly string[],
): PlageSelection | null {
  if (!selection) return null;
  const i = ordreBiens.indexOf(selection.ancre.bienId);
  const j = ordreBiens.indexOf(selection.courant.bienId);
  if (i < 0 || j < 0) return null;
  const { debut, fin } = ordonnerPlage(selection.ancre.jour, selection.courant.jour);
  return {
    bienIds: ordreBiens.slice(Math.min(i, j), Math.max(i, j) + 1),
    debut,
    fin,
    nuits: ecartJours(debut, fin) + 1,
  };
}

export function caseSelectionnee(plage: PlageSelection | null, c: CaseTarif): boolean {
  return Boolean(
    plage && plage.bienIds.includes(c.bienId) && c.jour >= plage.debut && c.jour <= plage.fin,
  );
}

// ---------------------------------------------------------------------------------------------
// Textes

function pluriel(n: number, mot: string) {
  return `${n} ${mot}${n > 1 ? "s" : ""}`;
}

/** « +10 % », « −10 % ». */
export function formaterAjustement(p: number): string {
  const t = String(Math.abs(Math.round(p * 100) / 100)).replace(".", ",");
  return `${p < 0 ? "−" : "+"}${t} %`;
}

/** Bandeau de sélection, comme la maquette : « Californie 13 mai → 15 mai · 2 nuits ». */
export function libelleSelection(plage: PlageSelection, noms: Record<string, string>): string {
  const qui =
    plage.bienIds.length === 1
      ? (noms[plage.bienIds[0] as string] ?? "1 logement")
      : `${plage.bienIds.length} logements`;
  const depart = decalerJour(plage.fin, 1);
  return `${qui} ${jourCourt(plage.debut)} → ${jourCourt(depart)} · ${pluriel(plage.nuits, "nuit")}`;
}

/** Confirmation, comme la maquette : « Promotion −10 % appliquée du 13 mai au 15 mai sur 1 logement. » */
export function messageAjustement(saisie: SaisieAjustement): string {
  const du = jourCourt(saisie.debut);
  const au = jourCourt(decalerJour(saisie.fin, 1));
  const sur = pluriel(saisie.bienIds.length, "logement");
  if (saisie.pourcentage === null) return `Ajustement retiré du ${du} au ${au} sur ${sur}.`;
  const nature = saisie.pourcentage < 0 ? "Promotion" : "Hausse";
  return `${nature} ${formaterAjustement(saisie.pourcentage)} appliquée du ${du} au ${au} sur ${sur}.`;
}
