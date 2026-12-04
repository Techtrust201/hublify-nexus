/**
 * Champ « Fournisseur » des produits d'inventaire (migration 025, colonne
 * `inventaire_items.fournisseur`, texte libre facultatif).
 */

export const FOURNISSEUR_MAX = 120;

/** Saisie nettoyée : espaces de bord retirés, espaces internes réduits à un seul. */
export function normaliserFournisseur(saisie: string): string {
  return saisie.trim().replace(/\s+/g, " ");
}

/** Le serveur refuse tout ce qui n'est pas absent, `null` ou une chaîne de 120 caractères au plus. */
export function fournisseurInvalide(valeur: unknown): boolean {
  if (valeur === undefined || valeur === null) return false;
  return typeof valeur !== "string" || valeur.length > FOURNISSEUR_MAX;
}

/** Une collection d'inventaire envoyée en bloc contient-elle un fournisseur invalide ? */
export function inventaireAvecFournisseurInvalide(items: unknown): boolean {
  if (!Array.isArray(items)) return false;
  return items.some(
    (i) =>
      Boolean(i) &&
      typeof i === "object" &&
      fournisseurInvalide((i as Record<string, unknown>)["fournisseur"]),
  );
}
