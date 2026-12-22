/**
 * La vitrine repose désormais sur un CSS responsive fluide (sans `zoom` dynamique par section),
 * ce qui garantit une typographie 100 % stable (notamment au basculement Particuliers / Professionnels
 * dans #tarifs) et une mise en page propre sur mobile, tablette, demi-écran et grand écran.
 *
 * Fonction conservée en no-op pour compatibilité d'import : nettoie tout ancien style `#lp-ajustement`.
 */
export function ajusterSectionsVitrine(): void {
  const doc = document;
  doc.getElementById("lp-ajustement")?.remove();
}
