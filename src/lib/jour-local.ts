/**
 * Jour calendaire LOCAL (fuseau de l'appareil, comme `AUJOURD_HUI_MO1`) au format AAAA-MM-JJ.
 * `toISOString()` donne le jour UTC : en France, entre minuit et 1-2 h, il renvoie la veille.
 */
export function jourLocalIso(ref: Date = new Date()): string {
  const annee = ref.getFullYear();
  const mois = String(ref.getMonth() + 1).padStart(2, "0");
  const jour = String(ref.getDate()).padStart(2, "0");
  return `${annee}-${mois}-${jour}`;
}

const FORMAT_PARIS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Jour calendaire en Europe/Paris (AAAA-MM-JJ), quel que soit le fuseau de l'appareil ou du
 * serveur : un serveur en UTC voit encore « hier » entre minuit et 1-2 h à Paris, et un
 * appareil à l'étranger voit un autre jour. À appeler au moment de s'en servir, pas au
 * chargement du module : un onglet laissé ouvert passe minuit.
 */
export function jourParisIso(ref: Date = new Date()): string {
  const parts = FORMAT_PARIS.formatToParts(ref);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const FORMAT_PARIS_HEURE = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Paris",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * Écarts lot 4 : instant courant en heure de Paris, « AAAA-MM-JJTHH:MM » (délais en heures des
 * promotions automatiques). À appeler au moment de s'en servir.
 */
export function maintenantParisIso(ref: Date = new Date()): string {
  return `${jourParisIso(ref)}T${FORMAT_PARIS_HEURE.format(ref)}`;
}
