import { rechargerSessionDistante } from "@/data/session";
import { redimensionnerPeriodeDistant } from "@/data/session-remote";
import { afficherConfirmationSombre } from "@/lib/confirmation-sombre";
import { messageRedimension, type GenrePeriode, type PlagePeriode } from "@/lib/poignees-periode";

/** Durée de la confirmation avec « Annuler » : assez longue pour se raviser (ms). */
export const DUREE_CONFIRMATION_POIGNEE = 8000;

export type DemandeRedimension = {
  bienId: string;
  bienNom: string;
  genre: GenrePeriode;
  motif: string;
  precedent: PlagePeriode;
  nouveau: PlagePeriode;
};

/**
 * Planning P3 : enregistre la nouvelle plage côté serveur, recharge le planning, puis affiche
 * la confirmation sombre « Période de bail : 5 déc. → 4 mai (151 nuits) · Californie » avec
 * « Annuler », qui remet l'ancienne plage. Renvoie `false` si le serveur a refusé.
 */
export async function appliquerRedimension(
  demande: DemandeRedimension,
  options: { annulation?: boolean } = {},
): Promise<boolean> {
  let resultat: Awaited<ReturnType<typeof redimensionnerPeriodeDistant>>;
  try {
    resultat = await redimensionnerPeriodeDistant({
      data: {
        bienId: demande.bienId,
        genre: demande.genre,
        motif: demande.motif,
        debutPrecedent: demande.precedent.debut,
        finPrecedent: demande.precedent.fin,
        debut: demande.nouveau.debut,
        fin: demande.nouveau.fin,
      },
    });
  } catch {
    afficherConfirmationSombre(
      "Impossible d'enregistrer les nouvelles dates. Vérifiez votre connexion et réessayez.",
    );
    return false;
  }
  if (!resultat.ok) {
    afficherConfirmationSombre(resultat.message);
    await rechargerSessionDistante();
    return false;
  }
  await rechargerSessionDistante();
  const texte = messageRedimension(
    resultat.genre,
    resultat.motif,
    { debut: resultat.debut, fin: resultat.fin },
    demande.bienNom,
  );
  if (options.annulation) {
    afficherConfirmationSombre(`Modification annulée · ${texte}`);
    return true;
  }
  const inverse: DemandeRedimension = {
    ...demande,
    motif: resultat.motif,
    precedent: { debut: resultat.debut, fin: resultat.fin },
    nouveau: demande.precedent,
  };
  afficherConfirmationSombre(texte, {
    duree: DUREE_CONFIRMATION_POIGNEE,
    action: {
      libelle: "Annuler",
      onClick: () => void appliquerRedimension(inverse, { annulation: true }),
    },
  });
  return true;
}
