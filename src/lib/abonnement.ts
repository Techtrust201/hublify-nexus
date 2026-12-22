import {
  formaterEuros,
  offreParId,
  prixAnnuelCentimes,
  prixMoisRemise,
  type IdOffre,
  type PeriodeOffre,
} from "@/design/offres";

/**
 * Libellés de l'onglet « Abonnement » de Mon compte. Tout vient de `src/design/offres.ts`,
 * la même source que la landing et le formulaire d'inscription : aucun prix n'est écrit ici.
 */

export type AbonnementCompte = {
  offre: IdOffre | null;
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
  return `Hücasa ${offreParId(a.offre).titreLanding}`;
}

export function periodeLibelle(p: PeriodeOffre | null): string {
  return p === "annuel" ? "Facturation annuelle" : "Facturation mensuelle";
}
