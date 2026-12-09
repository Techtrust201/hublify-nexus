import { calculerSejour, type TypePromotion } from "@/lib/moteur-tarifs";
import { DEFINITIONS_PROMOTION, formaterRemise } from "@/lib/promotions-auto";
import { configurationOnglet, type EntreesOnglet } from "@/lib/tarifs-affichage";

/**
 * Écarts maquette, lot 1 : prix d'un séjour et séjour minimum au moment de réserver.
 *
 * Le prix vient du moteur (`calculerSejour`) : tarif standard, majoration du jour, règle de
 * période, ajustement ponctuel, puis la promotion automatique (y compris « Durée du séjour »,
 * qui ne joue que sur un séjour entier). Le séjour minimum est celui de la nuit d'arrivée.
 *
 * Choix par défaut (à confirmer par Yannick) :
 * - le séjour minimum est imposé aux « Location saisonnière » saisies en direct (Canal Direct,
 *   Autre) ; une réservation Airbnb ou Booking.com déjà acceptée par la plateforme n'est pas
 *   bloquée, elle reçoit seulement un avertissement ; les baux n'ont pas de séjour minimum ;
 * - le prix calculé préremplit « Prix / nuit » (moyenne arrondie au centime) tant que le
 *   gestionnaire ne l'a pas modifié à la main : il garde la main sur le prix final.
 */

export type PromotionDevis = { type: TypePromotion; pourcentage: number; libelle: string };

export type DevisReservation = {
  nuits: number;
  /** `null` : au moins une nuit sans tarif. */
  total: number | null;
  /** Prix moyen par nuit, arrondi au centime. */
  prixMoyen: number | null;
  /** Total sans promotion automatique (pour l'afficher barré). */
  totalSansPromotion: number | null;
  sejourMinimum: number;
  respecteSejourMinimum: boolean;
  /** Promotions appliquées sur au moins une nuit (sans doublon). */
  promotions: PromotionDevis[];
};

export function devisReservation(
  entrees: EntreesOnglet,
  arrivee: string,
  nuits: number,
): DevisReservation | null {
  if (!Number.isInteger(nuits) || nuits < 1 || nuits > 730) return null;
  const { config } = configurationOnglet(entrees);
  let sejour;
  try {
    sejour = calculerSejour(config, arrivee, nuits);
  } catch {
    return null;
  }
  const promotions = new Map<string, PromotionDevis>();
  let sansPromo: number | null = 0;
  for (const n of sejour.nuits) {
    const etape = n.etapes.find((e) => e.etape === "promotion");
    const base = etape ? etape.avant : n.prix;
    sansPromo = sansPromo === null || base === null ? null : sansPromo + base;
    const p = config.promotions?.find((x) => x.id === n.promotionId);
    if (p && etape?.pourcentage !== undefined) {
      const cle = `${p.type}|${etape.pourcentage}`;
      promotions.set(cle, {
        type: p.type,
        pourcentage: etape.pourcentage,
        libelle: `${DEFINITIONS_PROMOTION[p.type].libelle} ${formaterRemise(etape.pourcentage)}`,
      });
    }
  }
  return {
    nuits,
    total: sejour.total,
    prixMoyen: sejour.total === null ? null : Math.round((sejour.total / nuits) * 100) / 100,
    totalSansPromotion: sansPromo,
    sejourMinimum: sejour.sejourMinimum,
    respecteSejourMinimum: sejour.respecteSejourMinimum,
    promotions: [...promotions.values()],
  };
}

/** Le séjour minimum bloque-t-il cette réservation ? (sinon : simple avertissement) */
export function sejourMinimumImpose(type: string | undefined, plateforme: string | undefined) {
  const saisonniere = !type || type === "Location saisonnière";
  const ota = plateforme === "Airbnb" || plateforme === "Booking.com";
  return saisonniere && !ota;
}

/** Le séjour minimum concerne-t-il ce type de réservation ? (les baux : non) */
export function sejourMinimumConcerne(type: string | undefined) {
  return !type || type === "Location saisonnière";
}

function dateFr(jour: string) {
  const [a, m, j] = jour.split("-");
  return `${j}/${m}/${a}`;
}

export function messageSejourMinimum(minimum: number, nuits: number, arrivee: string): string {
  return `Ce logement demande un séjour minimum de ${minimum} nuit${minimum > 1 ? "s" : ""} pour une arrivée le ${dateFr(arrivee)} : ce séjour en compte ${nuits}.`;
}
