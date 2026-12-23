export type IconeFaq = "cal" | "doc" | "tool" | "home" | "user";

export interface QuestionFaq {
  question: string;
  reponse: string;
}

export interface CategorieFaq {
  icone: IconeFaq;
  titre: string;
  questions: QuestionFaq[];
}

export const FAQ_ASSISTANCE: CategorieFaq[] = [
  {
    icone: "cal",
    titre: "Réservations et planning",
    questions: [
      {
        question: "Une réservation Airbnb ou Booking n’apparaît pas au planning",
        reponse:
          "Vérifiez dans Outils › Synchronisation que la plateforme est bien connectée et que le logement est associé. La synchronisation se fait toutes les 15 minutes ; un clic sur « Synchroniser maintenant » la force.",
      },
      {
        question: "Comment bloquer des dates ?",
        reponse:
          "Au planning, cliquez-glissez sur les dates du logement puis choisissez « Bloquer » : vous pouvez saisir un motif qui s’affiche sur la période.",
      },
      {
        question: "Deux réservations se chevauchent",
        reponse:
          "Ouvrez l’une des réservations depuis le planning et modifiez ses dates, ou annulez-la. Hücasa bloque automatiquement les dates réservées sur les autres plateformes.",
      },
    ],
  },
  {
    icone: "doc",
    titre: "Paiements et virements",
    questions: [
      {
        question: "Un voyageur dit avoir payé mais le paiement n’apparaît pas",
        reponse:
          "Les paiements par carte apparaissent immédiatement ; un virement peut prendre 1 à 3 jours ouvrés. Ouvrez la réservation › Détails des paiements pour l’enregistrer à la main si besoin.",
      },
      {
        question: "Comment faire un remboursement ?",
        reponse:
          "Ouvrez la réservation › « Remboursement », saisissez les montants (caution, loyer au prorata, upsells) puis « Générer un justificatif ».",
      },
      {
        question: "Les relances automatiques ne partent pas",
        reponse:
          "Vérifiez qu’elles sont activées dans Outils › Automatisation des messages et que l’occupant a une adresse e-mail.",
      },
    ],
  },
  {
    icone: "doc",
    titre: "Baux et documents",
    questions: [
      {
        question: "Comment rédiger et faire signer un bail ?",
        reponse:
          "Depuis le dossier locataire, bandeau « Bail à rédiger » › « Rédiger le bail ». Complétez les 7 étapes puis « Préparer la signature » : le locataire signe en ligne, puis vous.",
      },
      {
        question: "Modifier les conditions générales de mes baux",
        reponse:
          "Outils › Modèle de documents › modèle de bail › « Modifier et attribuer ». Les conditions sont reprises dans chaque nouveau bail.",
      },
      {
        question: "Un bail signé peut-il être modifié ?",
        reponse:
          "Non : un bail signé est verrouillé. Pour une modification, rédigez un avenant depuis le dossier locataire.",
      },
    ],
  },
  {
    icone: "tool",
    titre: "Missions et prestataires",
    questions: [
      {
        question: "Un prestataire n’a pas reçu la mission",
        reponse:
          "Ouvrez la mission › Attribution et vérifiez le prestataire choisi ; il reçoit une notification dans son application. Vous pouvez la renvoyer depuis la carte de la mission.",
      },
      {
        question: "Créer une mission récurrente (linge, jardin…)",
        reponse:
          "Nouvelle action › Mission › cochez « Récurrente » et choisissez la fréquence et la période.",
      },
    ],
  },
  {
    icone: "home",
    titre: "Urgence dans un logement",
    questions: [
      {
        question: "Fuite d’eau, panne de courant, serrure bloquée",
        reponse:
          "Donnez au voyageur les gestes d’urgence (couper l’eau ou le disjoncteur), puis créez une mission « Intervention urgente » attribuée à un prestataire disponible. Pour un danger immédiat : 112.",
      },
      {
        question: "Le voyageur ne peut pas entrer",
        reponse:
          "Vérifiez le code d’accès dans la fiche logement › Accès, renvoyez-le depuis la messagerie. Si la boîte à clés est bloquée, appelez notre ligne d’urgence 24/24.",
      },
    ],
  },
  {
    icone: "user",
    titre: "Compte et abonnement",
    questions: [
      {
        question: "Changer mon mot de passe",
        reponse:
          "Mon compte › Sécurité › Mot de passe : un lien sécurisé vous est envoyé par e-mail.",
      },
      {
        question: "Ajouter un team mate",
        reponse:
          "Gérer l’équipe › « Inviter » : choisissez son rôle, ses logements et ses droits par module.",
      },
    ],
  },
];

export function filtrerFaqAssistance(
  requete: string,
  categorieActive: string | null,
): CategorieFaq[] {
  const q = requete.toLowerCase();
  return FAQ_ASSISTANCE.map((cat) => ({
    ...cat,
    questions: cat.questions.filter(
      (item) => !q || (item.question + item.reponse).toLowerCase().includes(q),
    ),
  })).filter(
    (cat) =>
      cat.questions.length > 0 && (!categorieActive || categorieActive === cat.titre || Boolean(q)),
  );
}

export interface ErreursFormulaireAssistance {
  sujet?: string;
  message?: string;
}

export function validerFormulaireAssistance(
  sujet: string,
  message: string,
): ErreursFormulaireAssistance {
  const titre = sujet.trim();
  const texte = message.trim();
  const erreurs: ErreursFormulaireAssistance = {};
  if (!titre) erreurs.sujet = "Indiquez un sujet.";
  else if (titre.length < 3) erreurs.sujet = "Le sujet doit faire au moins 3 caractères.";
  if (!texte) erreurs.message = "Indiquez un message.";
  else if (texte.length < 8) erreurs.message = "Le message doit faire au moins 8 caractères.";
  return erreurs;
}
