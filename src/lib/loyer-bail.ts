/**
 * Écarts lot 4 : loyer mensuel affiché sur la barre « Période bail » de la vue Mois.
 *
 * Le montant n'est jamais saisi ici : il vient de la fiche lieu du logement (`montantLoyer`),
 * loyer + charges pour un bail classique, forfait pour un bail forfaitaire, donc « CC »
 * (charges comprises) dans les deux cas. Aucune valeur n'est inventée :
 *  - fiche non lue (droit manquant, chargement en cours) : la barre garde son libellé ;
 *  - loyer absent ou nul : message neutre « loyer non renseigné ».
 */

export type LoyerBien = { total: number | null };

/** « 650 €/mois CC », « 1 250,50 €/mois CC ». */
export function formaterLoyerMensuel(total: number): string {
  const montant = total.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  return `${montant} €/mois CC`;
}

/**
 * Libellé de la barre d'une période de bail : « Période bail · 650 €/mois CC ».
 * `loyer` vaut `undefined` quand la fiche n'a pas pu être lue (rien n'est affiché de plus).
 */
export function libelleBarreBailAvecLoyer(base: string, loyer: LoyerBien | undefined): string {
  if (!loyer) return base;
  const total = loyer.total;
  if (total === null || !Number.isFinite(total) || total <= 0) {
    return `${base} · loyer non renseigné`;
  }
  return `${base} · ${formaterLoyerMensuel(total)}`;
}
