import {
  formaterEuros,
  offreParId,
  prixAnnuelCentimes,
  prixMoisRemise,
  type IdOffre,
  type PeriodeOffre,
} from "@/design/offres";

/**
 * Libellés de l'onglet « Abonnement » de Mon compte.
 * Les helpers `prixAffiche` / `titreAbonnement` restent alignés sur `src/design/offres.ts`
 * pour la landing et l'inscription ; les 3 formules de Mon compte (`PLANS_COMPTE`) suivent
 * la maquette (Solo 290 €/an, Pro 690 €/an, Agence 1 490 €/an).
 */

export type IdPlanCompte = "solo" | "pro" | "agence";

export type PlanCompte = {
  id: IdPlanCompte;
  nom: string;
  detail: string;
  prixMensuel: number;
  prixAnnuel: number;
};

export const PLANS_COMPTE: readonly PlanCompte[] = [
  { id: "solo", nom: "Solo", detail: "1 à 5 logements", prixMensuel: 29, prixAnnuel: 290 },
  { id: "pro", nom: "Pro", detail: "jusqu’à 20 logements", prixMensuel: 69, prixAnnuel: 690 },
  {
    id: "agence",
    nom: "Agence",
    detail: "logements illimités, multi-utilisateurs",
    prixMensuel: 149,
    prixAnnuel: 1490,
  },
];

export function estIdPlanCompte(v: string | null | undefined): v is IdPlanCompte {
  return v === "solo" || v === "pro" || v === "agence";
}

export function planCompteParId(id: IdPlanCompte): PlanCompte {
  return PLANS_COMPTE.find((p) => p.id === id) ?? PLANS_COMPTE[0]!;
}

export function versIdPlanCompte(offre: IdOffre | IdPlanCompte | null): IdPlanCompte | null {
  if (!offre) return null;
  if (estIdPlanCompte(offre)) return offre;
  if (offre === "standard") return "pro";
  if (offre === "professionnel") return "agence";
  return null;
}

export function formaterPrixEntier(euros: number): string {
  return `${euros.toLocaleString("fr-FR")} €`;
}

export type AbonnementCompte = {
  offre: IdOffre | IdPlanCompte | null;
  periode: PeriodeOffre | null;
  devis: boolean;
};

export const ABONNEMENT_VIDE: AbonnementCompte = { offre: null, periode: null, devis: false };

/** « 24,90 € / mois », « 19,92 € / mois, facturé 239,04 € par an », « Gratuit », « Sur devis ». */
export function prixAffiche(id: IdOffre, periode: PeriodeOffre, devis = false): string {
  const offre = offreParId(id);
  if (devis) return "Sur devis";
  if (offre.prixMoisCentimes == null) return "Gratuit";
  const mois = prixMoisRemise(offre.prixMoisCentimes, periode);
  if (mois == null) return "Gratuit";
  if (periode === "mensuel") return `${formaterEuros(mois)} / mois`;
  return `${formaterEuros(mois)} / mois, facturé ${formaterEuros(prixAnnuelCentimes(offre.prixMoisCentimes))} par an`;
}

export function titreAbonnement(a: AbonnementCompte): string {
  if (!a.offre) return "Aucune formule choisie";
  if (estIdPlanCompte(a.offre)) return `Hücasa ${planCompteParId(a.offre).nom}`;
  return `Hücasa ${offreParId(a.offre).titreLanding}`;
}

export function periodeLibelle(p: PeriodeOffre | null): string {
  return p === "annuel" ? "Facturation annuelle" : "Facturation mensuelle";
}
