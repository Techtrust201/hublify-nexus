/** Date du jour, forme du bandeau Staywise : « Mercredi 2 Décembre 2026 ». */
export function dateAffichee(date = new Date()) {
  const morceaux = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).formatToParts(date);
  return morceaux
    .map((morceau) =>
      morceau.type === "weekday" || morceau.type === "month"
        ? morceau.value.charAt(0).toUpperCase() + morceau.value.slice(1)
        : morceau.value,
    )
    .join("");
}
