/**
 * Textes de l'encart d'aide, relevés sur l'artefact rendu
 * (getComputedStyle, frame _f/1796218868-5ac0). L'accueil, la messagerie,
 * le parrainage, la prise en main, le contact et les paramètres n'en affichent pas.
 */
export const ASTUCES_CADRE: Record<string, readonly string[]> = {
  reservations: [
    "Cliquez une ligne pour ouvrir la carte de la réservation ; le stylo à droite de « Détails » permet de la modifier.",
    "Les missions check-in, check-out et ménage sont créées automatiquement à chaque réservation : attribuez-les depuis le planning.",
    "Une réservation « En attente » est une réservation directe dont aucun paiement n’a encore été reçu.",
  ],
  gestion: [
    "Ajoutez les diagnostics manquants depuis l’alerte rouge : ils disparaissent dès qu’un document est déposé.",
  ],
  patrimoine: [
    "La fiche logement affiche les configurations de couchage possibles : l’occupant choisit la sienne au check-in.",
  ],
  analyse: ["Les chiffres sont recalculés en direct à partir des réservations de la simulation."],
  outils: [
    "Les prix des upsells sont ceux proposés à l’occupant lors de son check-in dans l’application.",
  ],
  formations: [
    "Chaque module renvoie vers l’écran concerné : marquez-le terminé une fois le geste pris en main.",
  ],
  equipe: [
    "Cliquez un team mate dans le menu de gauche pour voir ses missions à venir.",
    "Le rôle propose des droits d’accès par défaut ; vous pouvez les ajuster module par module.",
    "Un team mate retiré perd son accès : ses missions à venir repassent en attente d’attribution.",
  ],
};

export function cleAstuce(pathname: string): string | null {
  if (pathname === "/reservations" || pathname.startsWith("/reservations/")) return "reservations";
  if (pathname === "/gestion" || pathname.startsWith("/gestion/")) return "gestion";
  if (pathname === "/patrimoines" || pathname.startsWith("/patrimoines/")) return "patrimoine";
  if (pathname === "/analyse" || pathname.startsWith("/analyse/")) return "analyse";
  if (
    pathname === "/outils" ||
    (pathname.startsWith("/outils/") && pathname !== "/outils/debuter")
  ) {
    return "outils";
  }
  if (pathname === "/team" || pathname.startsWith("/team/") || pathname === "/missions-recues")
    return "equipe";
  if (pathname === "/formations" || pathname.startsWith("/formations/")) return "formations";
  return null;
}

/** La maquette n'affiche pas le bandeau bleu sur ces écrans. */
export function sansBandeau(pathname: string) {
  return (
    pathname === "/parrainage" ||
    pathname.startsWith("/parrainage/") ||
    pathname === "/outils/debuter" ||
    pathname === "/prise-en-main" ||
    pathname === "/assistance" ||
    pathname.startsWith("/assistance/") ||
    pathname === "/profil" ||
    pathname.startsWith("/profil/")
  );
}
