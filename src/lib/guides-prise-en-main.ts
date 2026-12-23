/**
 * Les 12 guides « Prise en main Hublify » de la maquette Claude (vue `aide`, tableau TUTOS),
 * rapportés aux écrans réels de Hublify. Chaque étape ouvre la bonne page et encadre l'élément
 * réel quand il est visible (lien du menu, bouton, titre) ; sinon la bulle s'affiche au centre.
 */

export type CibleGuide = { css?: string; texte?: string };

export type EtapeGuide = {
  /** Page à ouvrir avant l'étape (chemin + recherche éventuelle). */
  route?: string;
  cible?: CibleGuide;
  titre: string;
  texte: string;
};

export type Guide = {
  id: string;
  icone: string;
  titre: string;
  resume: string;
  minutes: number;
  etapes: readonly EtapeGuide[];
};

const menu = (href: string): CibleGuide => ({ css: `aside a[href="${href}"]` });

export const GUIDES: readonly Guide[] = [
  {
    id: "ui",
    icone: "home",
    titre: "Découvrir Hücasa",
    resume: "Le menu, la vue générale et où trouver chaque chose.",
    minutes: 1,
    etapes: [
      {
        route: "/vue-generale",
        cible: { css: "aside" },
        titre: "Le menu principal",
        texte:
          "Toutes les rubriques de Hücasa sont ici, sur la gauche. Vous pouvez y revenir à tout moment.",
      },
      {
        cible: menu("/vue-generale"),
        titre: "La vue générale",
        texte: "Votre tableau de bord : arrivées et départs du jour, missions, paiements à suivre.",
      },
      {
        cible: menu("/reservations"),
        titre: "Les réservations",
        texte: "La liste de tous vos séjours et baux, avec leurs paiements.",
      },
      {
        cible: menu("/patrimoines"),
        titre: "Le patrimoine",
        texte: "Vos logements, immeubles et propriétaires.",
      },
      {
        cible: menu("/messagerie"),
        titre: "La messagerie",
        texte: "Vos conversations : voyageurs, locataires, propriétaires et prestataires.",
      },
      {
        cible: menu("/profil"),
        titre: "Mon compte",
        texte:
          "Votre société, vos notifications et votre abonnement. Vous savez maintenant vous repérer !",
      },
    ],
  },
  {
    id: "logement",
    icone: "building",
    titre: "Ajouter un logement",
    resume: "Créer la fiche, la compléter et voir l’annonce.",
    minutes: 2,
    etapes: [
      {
        route: "/vue-generale",
        cible: menu("/patrimoines"),
        titre: "Ouvrez le patrimoine",
        texte: "Cliquez sur « Patrimoine » dans le menu.",
      },
      {
        route: "/patrimoines",
        cible: { texte: "+ Ajouter un logement" },
        titre: "Ajoutez un logement",
        texte: "Cliquez sur « + Ajouter un logement » pour ouvrir une fiche vierge.",
      },
      {
        route: "/patrimoines",
        titre: "Les onglets de la fiche",
        texte:
          "Informations générales, Bail, Saisonnier, Immeuble et Photos : remplissez-les dans l’ordre qui vous convient.",
      },
      {
        route: "/patrimoines",
        titre: "Les photos",
        texte: "Ici, vous classez vos photos par pièce.",
      },
      {
        route: "/patrimoines",
        titre: "Choisissez la pièce puis les photos",
        texte:
          "Indiquez la pièce (Séjour, Chambre, Extérieur…) puis ajoutez une ou plusieurs photos.",
      },
      {
        route: "/patrimoines",
        titre: "Enregistrez",
        texte:
          "Quand la fiche est prête, cliquez sur « Enregistrer ». Le logement apparaît alors au planning.",
      },
    ],
  },
  {
    id: "resa",
    icone: "cal",
    titre: "Créer une réservation",
    resume: "Depuis le planning, en quelques clics.",
    minutes: 2,
    etapes: [
      {
        route: "/vue-generale",
        cible: { texte: "Calendrier plein écran" },
        titre: "Ouvrez le planning",
        texte: "Depuis la vue générale, cliquez sur « Calendrier plein écran ».",
      },
      {
        route: "/planning",
        titre: "Choisissez les dates",
        texte:
          "Sur la ligne d’un logement, cliquez sur un jour, ou cliquez-glissez sur plusieurs jours.",
      },
      {
        route: "/planning",
        titre: "Réservation",
        texte: "Cliquez sur « Réservation » : les dates sont déjà remplies.",
      },
      {
        route: "/planning",
        titre: "L’occupant",
        texte: "Tapez le nom : Hücasa propose les voyageurs et locataires déjà connus.",
      },
      {
        route: "/reservations",
        cible: menu("/reservations"),
        titre: "Créez la réservation",
        texte:
          "Vérifiez les dates et le canal puis cliquez sur « Créer ». Les missions de ménage, check-in et check-out sont créées automatiquement.",
      },
    ],
  },
  {
    id: "bloquer",
    icone: "padlock",
    titre: "Bloquer des dates",
    resume: "Rendre un logement indisponible avec un motif.",
    minutes: 1,
    etapes: [
      {
        route: "/vue-generale",
        cible: { texte: "Calendrier plein écran" },
        titre: "Ouvrez le planning",
        texte: "Depuis la vue générale, cliquez sur « Calendrier plein écran ».",
      },
      {
        route: "/planning",
        titre: "Cliquez une case vide",
        texte:
          "Cliquez une nuit libre d’un logement (ou faites glisser sur plusieurs nuits) : un menu s’ouvre.",
      },
      { route: "/planning", titre: "Bloquer", texte: "Choisissez « Bloquer » dans le menu." },
      {
        route: "/planning",
        titre: "Le motif",
        texte:
          "Écrivez votre motif ou choisissez une suggestion : il s’affichera sur le planning (ex. « Usage du propriétaire »).",
      },
      {
        route: "/planning",
        titre: "Validez",
        texte:
          "Choisissez les dates puis cliquez sur « Bloquer ». Pour débloquer, cliquez simplement sur la période grisée du planning.",
      },
    ],
  },
  {
    id: "tarifs",
    icone: "tag",
    titre: "Régler ses tarifs",
    resume: "Tarif standard, règles et promotions automatiques.",
    minutes: 2,
    etapes: [
      {
        route: "/tarifs",
        cible: { texte: "Calendrier plein écran" },
        titre: "Ouvrez le planning",
        texte: "Depuis la vue générale, cliquez sur « Calendrier plein écran ».",
      },
      {
        route: "/tarifs",
        titre: "L’onglet Tarifs",
        texte: "Cliquez sur « Tarifs » pour voir le prix de chaque nuit.",
      },
      {
        route: "/tarifs",
        titre: "Choisissez un logement",
        texte:
          "Cochez un logement : sa barre de paramétrage s’affiche (séjour minimum, tarif standard, jours spéciaux).",
      },
      {
        route: "/tarifs",
        titre: "Règle tarifaire",
        texte:
          "Pour une période (salon, vacances…), créez une règle : prix fixe ou ajustement en + ou −, en € ou en %.",
      },
      {
        route: "/tarifs",
        titre: "Promotions automatiques",
        texte:
          "Ces règles baissent le prix toutes seules : nuits isolées, dernière minute, long séjour…",
      },
    ],
  },
  {
    id: "mission",
    icone: "tool",
    titre: "Attribuer une mission",
    resume: "Ménage, check-in, état des lieux : à vous, à un team mate ou à un prestataire.",
    minutes: 2,
    etapes: [
      {
        route: "/vue-generale",
        cible: { texte: "Calendrier plein écran" },
        titre: "Ouvrez le planning",
        texte: "Depuis la vue générale, cliquez sur « Calendrier plein écran ».",
      },
      {
        route: "/planning",
        titre: "Choisissez un jour",
        texte: "Cliquez sur un jour d’un logement.",
      },
      {
        route: "/missions",
        titre: "Les missions",
        texte: "Choisissez le type : ménage, check-in, état des lieux…",
      },
      {
        route: "/missions",
        titre: "Attribution et période",
        texte:
          "Choisissez qui s’en charge (vous, le propriétaire, un team mate ou un prestataire) et la période d’intervention, puis enregistrez.",
      },
    ],
  },
  {
    id: "msg",
    icone: "chat",
    titre: "Envoyer un message",
    resume: "Écrire à un voyageur, un propriétaire ou un prestataire.",
    minutes: 1,
    etapes: [
      {
        route: "/vue-generale",
        cible: menu("/messagerie"),
        titre: "Ouvrez la messagerie",
        texte: "Cliquez sur « Messagerie ».",
      },
      {
        route: "/messagerie",
        cible: { texte: "+ Nouveau message" },
        titre: "Nouveau message",
        texte: "Cliquez ici pour écrire à n’importe quel contact.",
      },
      {
        route: "/messagerie",
        titre: "Choisissez le destinataire",
        texte:
          "Voyageurs, locataires, propriétaires et prestataires sont dans la liste. Écrivez puis envoyez : la conversation apparaît à gauche.",
      },
    ],
  },
  {
    id: "docs",
    icone: "doc",
    titre: "Gérer les documents",
    resume: "Baux, quittances, diagnostics, rangés par catégorie.",
    minutes: 1,
    etapes: [
      {
        route: "/vue-generale",
        cible: menu("/gestion"),
        titre: "Ouvrez Gestion",
        texte: "Cliquez sur « Gestion ».",
      },
      {
        route: "/gestion",
        titre: "Les catégories",
        texte:
          "Chaque carte regroupe un type de documents : occupants (baux, quittances), états des lieux, logements, prestataires…",
      },
      {
        route: "/gestion",
        titre: "Documents obligatoires",
        texte: "Hücasa vous signale les diagnostics manquants ou expirés pour chaque logement.",
      },
      {
        route: "/gestion",
        cible: { texte: "+ Ajouter un document" },
        titre: "Ajouter un document",
        texte: "Déposez un fichier et rattachez-le à un logement ou à un contact.",
      },
    ],
  },
  {
    id: "relances",
    icone: "bell",
    titre: "Automatiser les relances",
    resume: "Rappels de paiement, loyers et factures impayés.",
    minutes: 1,
    etapes: [
      {
        route: "/vue-generale",
        cible: menu("/outils"),
        titre: "Ouvrez les outils",
        texte: "Cliquez sur « Outils ».",
      },
      {
        route: "/outils",
        cible: { texte: "Automatisation des messages" },
        titre: "Automatisation des messages",
        texte: "Cliquez sur cet onglet.",
      },
      {
        route: "/parametrage",
        titre: "Vos relances",
        texte:
          "Activez chaque relance, réglez le délai et personnalisez le message. Elles partent chaque matin et s’arrêtent dès que le paiement arrive.",
      },
    ],
  },
  {
    id: "equipe",
    icone: "users",
    titre: "Inviter un team mate",
    resume: "Partager le travail avec des droits adaptés.",
    minutes: 1,
    etapes: [
      {
        route: "/vue-generale",
        cible: menu("/team"),
        titre: "Gérer l’équipe",
        texte: "Ouvrez « Gérer l’équipe » dans le menu.",
      },
      {
        route: "/team",
        cible: { texte: "Inviter un team mate" },
        titre: "Invitez",
        texte: "Ajoutez un collaborateur : rôle, logements et droits par module.",
      },
    ],
  },
  {
    id: "analyse",
    icone: "chart",
    titre: "Suivre ses performances",
    resume: "Taux d’occupation, revenus et comparaisons.",
    minutes: 1,
    etapes: [
      {
        route: "/vue-generale",
        cible: menu("/analyse"),
        titre: "L’analyse",
        texte: "Ouvrez « Analyse ».",
      },
      {
        route: "/analyse",
        cible: { css: "main h1" },
        titre: "Vos indicateurs",
        texte: "Occupation, revenus par logement et par canal : changez la période pour comparer.",
      },
    ],
  },
  {
    id: "compte",
    icone: "gear",
    titre: "Paramétrer son compte",
    resume: "Société, notifications, abonnement, sécurité.",
    minutes: 1,
    etapes: [
      {
        route: "/vue-generale",
        cible: menu("/profil"),
        titre: "Paramètres",
        texte: "Cliquez sur « Mon compte ».",
      },
      {
        route: "/profil",
        cible: { css: 'nav[aria-label="Rubriques du compte"]' },
        titre: "Les rubriques",
        texte:
          "Société, notifications, abonnement et sécurité : tout ce qui concerne votre compte.",
      },
      {
        route: "/profil",
        titre: "Zone sensible",
        texte:
          "Résilier ou supprimer vos données : deux actions séparées, toujours confirmées en deux étapes.",
      },
    ],
  },
];

export function guideParId(id: string | null | undefined): Guide | undefined {
  return GUIDES.find((g) => g.id === id);
}

/** Libellé de la carte : « 3 étapes · 2 min » ou « ✓ Terminé · revoir ». */
export function libelleCarte(guide: Guide, termine: boolean): string {
  return termine ? "✓ Terminé · revoir" : `${guide.etapes.length} étapes · ${guide.minutes} min`;
}

/** Chemin attendu pour une étape : celle-ci, sinon la dernière étape précédente qui en fixe un. */
export function routeEtape(guide: Guide, index: number): string | undefined {
  for (let i = Math.min(index, guide.etapes.length - 1); i >= 0; i -= 1) {
    const r = guide.etapes[i]?.route;
    if (r) return r;
  }
  return undefined;
}

// ------------------------------------------------------------ Progression (par compte, sur l'appareil)

export const CLE_PROGRESSION = (userId: string) => `hublify.guides-termines.v1.${userId}`;

export function lireProgression(brut: string | null): string[] {
  if (!brut) return [];
  try {
    const v = JSON.parse(brut) as unknown;
    return Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string" && Boolean(guideParId(x)))
      : [];
  } catch {
    return [];
  }
}

export function ajouterTermine(liste: readonly string[], id: string): string[] {
  return liste.includes(id) ? [...liste] : [...liste, id];
}

/**
 * Guides dont toutes les pages sont ouvertes au compte : un guide ne doit jamais mener vers
 * un écran « accès refusé » (ex. Tarifs sans le droit finances, Équipe sans gérer l'équipe).
 */
export function guidesAccessibles(
  droitRequis: (chemin: string) => string | undefined,
  droits: readonly string[],
): Guide[] {
  return GUIDES.filter((g) =>
    g.etapes.every((_, i) => {
      const route = routeEtape(g, i);
      if (!route) return true;
      const requis = droitRequis(route.split("?")[0] ?? route);
      return !requis || droits.includes(requis);
    }),
  );
}
