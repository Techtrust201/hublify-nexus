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
    titre: "Découvrir Hublify",
    resume: "Le menu, la vue générale et où trouver chaque chose.",
    minutes: 1,
    etapes: [
      {
        route: "/vue-generale",
        cible: { css: "aside" },
        titre: "Le menu principal",
        texte:
          "Toutes les rubriques de Hublify sont ici, sur la gauche. Vous pouvez y revenir à tout moment.",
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
        titre: "Le patrimoine",
        texte: "Vos logements se gèrent dans « Patrimoine ».",
      },
      {
        route: "/patrimoines",
        cible: { texte: "+ Ajouter un logement" },
        titre: "Ajoutez un logement",
        texte: "« + Ajouter un logement » ouvre une fiche vierge : adresse, type, capacité.",
      },
      {
        route: "/patrimoines",
        cible: { texte: "Fiche logement" },
        titre: "La fiche logement",
        texte:
          "Chaque logement a sa fiche : informations, couchages, équipements, photos et règles. Complétez-la dans l’ordre qui vous convient.",
      },
    ],
  },
  {
    id: "resa",
    icone: "cal",
    titre: "Créer une réservation",
    resume: "Depuis la vue générale, en quelques clics.",
    minutes: 2,
    etapes: [
      {
        route: "/vue-generale",
        cible: { texte: "+ Nouvelle action" },
        titre: "Nouvelle action",
        texte:
          "Le bouton « + Nouvelle action » crée une réservation, un bail, un blocage de dates ou une mission.",
      },
      {
        route: "/vue-generale",
        titre: "Réservation",
        texte:
          "Choisissez le logement et les dates, puis « Réservation ». Les missions de ménage, check-in et check-out sont créées avec la réservation.",
      },
      {
        route: "/reservations",
        cible: menu("/reservations"),
        titre: "Retrouvez-la",
        texte: "Toutes vos réservations sont listées ici, avec leur statut de paiement.",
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
        cible: { texte: "+ Nouvelle action" },
        titre: "Nouvelle action",
        texte: "Ouvrez « + Nouvelle action ».",
      },
      {
        route: "/vue-generale",
        titre: "Bloquer des dates",
        texte:
          "Choisissez le logement et la période, puis « Bloquer des dates » : usage du propriétaire, travaux… Le logement n’est plus réservable sur ces dates.",
      },
    ],
  },
  {
    id: "tarifs",
    icone: "tag",
    titre: "Régler ses tarifs",
    resume: "Tarif de chaque nuit et recommandations.",
    minutes: 2,
    etapes: [
      {
        route: "/tarifs",
        cible: { texte: "Tarifs Price Lab" },
        titre: "Price Lab",
        texte:
          "Dans les tarifs, « Tarifs Price Lab » ouvre une fenêtre qui propose un tarif selon l’occupation du mois. Aussi dans Outils › Price Lab.",
      },
      {
        route: "/tarifs",
        titre: "Les tarifs",
        texte: "Réglez ici le tarif de vos logements, nuit par nuit ou par période.",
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
        cible: { texte: "+ Nouvelle action" },
        titre: "Nouvelle action",
        texte:
          "Ouvrez « + Nouvelle action » et choisissez une mission : ménage, check-in, check-out, état des lieux…",
      },
      {
        route: "/missions",
        titre: "Le suivi des missions",
        texte:
          "Toutes les missions sont ici : choisissez qui s’en charge (vous, un team mate ou un prestataire) et suivez leur avancement.",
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
        titre: "La messagerie",
        texte: "Ouvrez « Messagerie ».",
      },
      {
        route: "/messagerie",
        cible: { texte: "+ Nouveau message" },
        titre: "Nouveau message",
        texte:
          "« + Nouveau message » écrit à n’importe quel contact : la conversation apparaît ensuite dans la liste.",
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
        titre: "Gestion",
        texte: "Les documents sont dans « Gestion ».",
      },
      {
        route: "/gestion",
        titre: "Les catégories",
        texte:
          "Chaque carte regroupe un type de documents : occupants, états des lieux, logements, prestataires…",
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
        route: "/outils",
        cible: { texte: "Automatisation des messages" },
        titre: "Automatisation des messages",
        texte: "Dans Outils, cet onglet regroupe les messages automatiques.",
      },
      {
        route: "/parametrage",
        titre: "Vos relances",
        texte: "Activez les relances de loyer et de facture et personnalisez leur message.",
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
        titre: "Mon compte",
        texte: "Ouvrez « Mon compte ».",
      },
      {
        route: "/profil",
        cible: { css: 'nav[aria-label="Rubriques du compte"]' },
        titre: "Les rubriques",
        texte:
          "Informations, paiement, notifications, abonnement et sécurité : tout ce qui concerne votre compte.",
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
