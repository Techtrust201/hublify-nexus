import type { BienMo1, EnsembleRegles, RegleTarif } from "@/data/planning-mo1";
import { ajustementsMoteur } from "@/lib/ajustement-ponctuel";
import {
  calculerNuits,
  regleDepuisRegleTarif,
  verifierConfiguration,
  type ConfigurationTarifaire,
  type PrixNuit,
  type RegleTarifPeriode,
  type ResolutionPromotions,
  type SejourOccupe,
  type TypePromotion,
} from "@/lib/moteur-tarifs";
import { versMoteur, type PromotionStockee } from "@/lib/promotions-auto";
import { parametrageDuBien, type ParametrageStocke } from "@/lib/parametrage-annonce";

/**
 * Tarifs T3 : l'onglet Tarifs affiche le prix calculé par le moteur T1 (`calculerNuits`) au
 * lieu de `prixDuJour`. Corrige trois défauts de l'ancien calcul :
 * - une règle créée pour un logement ne s'applique plus aux autres (`biens` respecté) ;
 * - des règles qui se chevauchent ne s'additionnent plus : une seule s'applique (priorité du
 *   moteur : ciblée sur le logement, puis la plus courte, puis la plus tardive) ;
 * - l'arrondi est celui du moteur (25 € à −34 % donne 17 €, et non 16 €).
 * La fin d'une règle existante reste exclue, comme avant (`regleDepuisRegleTarif`).
 *
 * Une donnée invalide (règle à −100 % par exemple) ne casse pas l'affichage : elle est écartée,
 * et un logement dont le paramétrage même est invalide est affiché sans prix.
 */

export type ResumePrixNuit = {
  prix: number | null;
  prixStandard: number | null;
  /** Règle de période appliquée à cette nuit. */
  regle: RegleTarif | null;
  pourcentageRegle: number | null;
  /** Majoration du jour de la semaine appliquée (T2). */
  majorationJour: number | null;
  /** Ajustement ponctuel appliqué (T3). */
  ajustement: number | null;
  /** Promotion automatique retenue (T5) : la plus forte, jamais cumulée. */
  promotion: { type: TypePromotion; pourcentage: number } | null;
  sejourMinimum: number;
};

export type EntreesOnglet = {
  bien: BienMo1;
  parametrage?: ParametrageStocke | undefined;
  regles: readonly RegleTarif[];
  ensembles: readonly EnsembleRegles[];
  ajustements?: Record<string, number> | undefined;
  /** T5 : règles de promotion du compte et séjours existants (créneau vacant, nuit isolée). */
  promotions?: readonly PromotionStockee[] | undefined;
  reservations?: readonly SejourOccupe[] | undefined;
  aujourdhui: string;
  /** Écarts lot 4 : instant courant (Paris) pour les délais en heures. */
  maintenant?: string | undefined;
  /** Écarts lot 4 : heure d'arrivée du logement (fiche lieu). */
  heureArrivee?: string | undefined;
  /** Écarts lot 4 : règle de résolution des promotions du compte. */
  resolution?: ResolutionPromotions | undefined;
};

function reglesValides(regles: readonly RegleTarif[], ensembles: readonly EnsembleRegles[]) {
  const actifs = new Set(ensembles.filter((e) => e.actif).map((e) => e.id));
  return regles
    .map((r) => ({ source: r, periode: regleDepuisRegleTarif(r, actifs) }))
    .filter((x): x is { source: RegleTarif; periode: RegleTarifPeriode } => x.periode !== null)
    .filter(
      (x) =>
        verifierConfiguration({
          bienId: "verif",
          aujourdhui: "2000-01-01",
          parametrage: { tarifStandard: null, sejourMinimum: 1, majorationsJour: {} },
          reglesPeriode: [x.periode],
        }).length === 0,
    );
}

/**
 * Configuration du moteur pour un logement (onglet Tarifs et formulaire de réservation) : les
 * règles et ajustements invalides sont écartés, comme à l'affichage.
 */
export function configurationOnglet(entrees: EntreesOnglet): {
  config: ConfigurationTarifaire;
  regles: { source: RegleTarif; periode: RegleTarifPeriode }[];
} {
  const regles = reglesValides(entrees.regles, entrees.ensembles);
  const config: ConfigurationTarifaire = {
    bienId: entrees.bien.id,
    parametrage: parametrageDuBien(entrees.bien.baseNuit, entrees.parametrage),
    reglesPeriode: regles.map((r) => r.periode),
    ajustements: ajustementsMoteur(entrees.bien.id, entrees.ajustements).filter(
      (a) => a.pourcentage > -100 && a.pourcentage <= 1000,
    ),
    promotions: (entrees.promotions ?? []).map(versMoteur),
    reservations: (entrees.reservations ?? []).filter(
      (r) => r.bienId === undefined || r.bienId === entrees.bien.id,
    ),
    aujourdhui: entrees.aujourdhui,
    ...(entrees.maintenant ? { maintenant: entrees.maintenant } : {}),
    ...(entrees.heureArrivee && /^([01]\d|2[0-3]):[0-5]\d$/.test(entrees.heureArrivee)
      ? { heureArrivee: entrees.heureArrivee }
      : {}),
    ...(entrees.resolution ? { resolution: entrees.resolution } : {}),
  };
  return { config, regles };
}

/** Prix de chaque nuit affichée (`jours`, triés ou non) pour un logement. */
export function prixOngletTarifs(
  entrees: EntreesOnglet,
  jours: readonly string[],
): Map<string, ResumePrixNuit> {
  const sortie = new Map<string, ResumePrixNuit>();
  if (jours.length === 0) return sortie;
  const tries = [...jours].sort();
  const { config, regles } = configurationOnglet(entrees);
  let nuits: PrixNuit[];
  try {
    nuits = calculerNuits(config, tries[0] as string, tries[tries.length - 1] as string);
  } catch {
    return sortie;
  }
  const parId = new Map(regles.map((r) => [r.source.id, r.source]));
  for (const n of nuits) {
    const etape = (nom: string) => n.etapes.find((e) => e.etape === nom);
    const periode = etape("periode");
    sortie.set(n.jour, {
      prix: n.prix,
      prixStandard: n.prixStandard,
      regle: n.regleId ? (parId.get(n.regleId) ?? null) : null,
      pourcentageRegle: periode?.pourcentage ?? null,
      majorationJour: periode ? null : (etape("majoration_jour")?.pourcentage ?? null),
      ajustement: etape("ajustement_ponctuel")?.pourcentage ?? null,
      promotion: promotionDe(n, config),
      sejourMinimum: n.sejourMinimum,
    });
  }
  return sortie;
}

function promotionDe(n: PrixNuit, config: ConfigurationTarifaire): ResumePrixNuit["promotion"] {
  if (!n.promotionId) return null;
  const p = config.promotions?.find((x) => x.id === n.promotionId);
  const etape = n.etapes.find((e) => e.etape === "promotion");
  return p && etape?.pourcentage !== undefined
    ? { type: p.type, pourcentage: etape.pourcentage }
    : null;
}
