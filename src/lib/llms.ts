import { urlDuSite } from "@/lib/site";

/**
 * /llms.txt : présentation factuelle de Hublify pour les moteurs et assistants IA.
 * Uniquement ce qui existe dans l'application ; les limites actuelles sont écrites telles quelles.
 */
export function genererLlmsTxt(): string {
  return [
    "# Hublify",
    "",
    "> Hublify est un logiciel web français de gestion de biens en location (saisonnière et bail), édité par TECH-TRUST AGENCY. Il réunit dans un seul espace le planning, les réservations, les loyers et quittances, les documents, les ménages et prestataires, et la messagerie.",
    "",
    "## Ce que fait Hublify aujourd'hui",
    "- Planning des logements : séjours, baux, blocages et missions sur un même calendrier.",
    "- Réservations et occupants : saisie des séjours, dossiers locataires, canal d'origine noté (Airbnb, Booking, direct).",
    "- Loyers : suivi des paiements et génération de quittances PDF.",
    "- Documents et outils : modèles de documents, baux, états des lieux, livret d'accueil, événements spéciaux.",
    "- Tarifs : tarif standard par logement, règles par période, promotions, et un Price Lab qui recommande un ajustement selon le taux d'occupation du logement.",
    "- Ménages et prestataires : missions d'intervention, suivi et facturation des prestataires.",
    "- Équipe : comptes membres avec droits par rôle.",
    "- Espaces dédiés pour les locataires, les propriétaires et les prestataires.",
    "",
    "## Limites actuelles",
    "- Pas de synchronisation automatique avec Airbnb, Booking ou un channel manager (le canal d'une réservation est saisi à la main).",
    "- Pas de paiement en ligne intégré pour le moment.",
    "",
    "## Pages utiles",
    `- [Accueil](${urlDuSite("/")}) : présentation du logiciel`,
    `- [Choix du profil et offres](${urlDuSite("/choix-du-profil")})`,
    `- [FAQ](${urlDuSite("/faq")})`,
    `- [Guides bailleurs](${urlDuSite("/guides")})`,
    `- [Modèles de documents](${urlDuSite("/modeles")})`,
    `- [Nouveautés](${urlDuSite("/nouveautes")})`,
    `- [Conditions d'utilisation](${urlDuSite("/cgu")})`,
    `- [Conditions de vente](${urlDuSite("/cgv")})`,
    `- [Confidentialité](${urlDuSite("/confidentialite")})`,
    "",
    "## Contact",
    "- contact@hublify.fr",
    "",
  ].join("\n");
}
