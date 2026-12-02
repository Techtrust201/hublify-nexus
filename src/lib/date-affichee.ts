/** Date du bandeau : « Mercredi 2 décembre 2026 » (mois en minuscule, comme la maquette). */
export function dateAffichee(date = new Date()) {
  const texte = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}
