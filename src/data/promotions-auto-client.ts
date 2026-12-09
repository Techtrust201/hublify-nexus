import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/auth/auth-context";
import type {
  LecturePromotions,
  ReglagesPromotions,
  ResultatPromotions,
} from "@/data/promotions-auto-serveur";
import { RESOLUTION_PROMOTIONS_DEFAUT } from "@/lib/moteur-tarifs";
import type { PromotionStockee } from "@/lib/promotions-auto";

/**
 * Tarifs T5 : règles de promotion automatique du compte. Chargées une fois par page,
 * affichées aussitôt après « Appliquer » puis enregistrées ; retour en arrière si refus.
 */

export type EtatPromotions = {
  promotions: PromotionStockee[];
  charge: boolean;
  /** Faux tant que la migration 034 n'est pas appliquée. */
  enregistrable: boolean;
  /** Écarts lot 1 : faux tant que la migration 035 (majorations) n'est pas appliquée. */
  majorations: boolean;
  /** Écarts lot 4 : faux tant que la migration 037 (seuils libres, réglages) n'est pas appliquée. */
  conditions: boolean;
  reglages: ReglagesPromotions;
};

export type DistantPromotions = {
  lire: () => Promise<LecturePromotions>;
  ecrire: (liste: PromotionStockee[], reglages?: ReglagesPromotions) => Promise<ResultatPromotions>;
};

export type RetourPromotions = { ok: true } | { ok: false; message: string };

const VIDE: EtatPromotions = {
  promotions: [],
  charge: false,
  enregistrable: false,
  majorations: false,
  conditions: false,
  reglages: { resolution: RESOLUTION_PROMOTIONS_DEFAUT, pourcentageDefaut: null },
};

export function creerMagasinPromotions(distant: DistantPromotions) {
  let etat: EtatPromotions = VIDE;
  let lecture: Promise<void> | null = null;
  let compte: string | null = null;
  const abonnes = new Set<() => void>();
  const publier = (suivant: EtatPromotions) => {
    etat = suivant;
    for (const f of abonnes) f();
  };
  return {
    lire: () => etat,
    abonner(f: () => void) {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    charger(orgId: string | null, forcer = false): Promise<void> {
      if (orgId !== compte) {
        compte = orgId;
        lecture = null;
        publier(VIDE);
      }
      if (lecture && !forcer) return lecture;
      const pour = compte;
      lecture = distant
        .lire()
        .then((r) => {
          if (pour !== compte) return;
          if (r.ok)
            publier({
              promotions: r.promotions,
              charge: true,
              enregistrable: r.enregistrable,
              majorations: r.majorations,
              conditions: r.conditions ?? false,
              reglages: r.reglages ?? VIDE.reglages,
            });
          else publier({ ...etat, charge: true });
        })
        .catch(() => {
          if (pour === compte) publier({ ...etat, charge: true });
        });
      return lecture;
    },
    async enregistrer(
      liste: PromotionStockee[],
      reglages?: ReglagesPromotions,
    ): Promise<RetourPromotions> {
      const avant = etat.promotions;
      const reglagesAvant = etat.reglages;
      publier({ ...etat, promotions: liste, ...(reglages && etat.conditions ? { reglages } : {}) });
      try {
        const r = await distant.ecrire(liste, reglages);
        if (r.ok) return { ok: true };
        publier({
          ...etat,
          promotions: avant,
          reglages: reglagesAvant,
          ...(r.raison === "migration_absente"
            ? liste.some((p) => p.pourcentage > 0)
              ? { majorations: false }
              : { enregistrable: false }
            : {}),
        });
        return { ok: false, message: r.message };
      } catch {
        publier({ ...etat, promotions: avant, reglages: reglagesAvant });
        return { ok: false, message: "Les règles n'ont pas été enregistrées. Réessayez." };
      }
    },
  };
}

export type MagasinPromotions = ReturnType<typeof creerMagasinPromotions>;

let magasin: MagasinPromotions | null = null;

function magasinPartage(): MagasinPromotions {
  if (!magasin) {
    magasin = creerMagasinPromotions({
      lire: async () => (await import("@/data/session-remote")).lirePromotionsAutoDistant(),
      ecrire: async (liste, reglages) =>
        (await import("@/data/session-remote")).enregistrerPromotionsAutoDistant({
          data: { liste, ...(reglages ? { reglages } : {}) },
        }),
    });
  }
  return magasin;
}

export function usePromotionsAuto(): EtatPromotions {
  const m = typeof window === "undefined" ? null : magasinPartage();
  const etat = useSyncExternalStore(
    (f) => (m ? m.abonner(f) : () => {}),
    () => (m ? m.lire() : VIDE),
    () => VIDE,
  );
  const orgId = useAuth()?.orgId ?? null;
  useEffect(() => {
    void m?.charger(orgId);
  }, [m, orgId]);
  return etat;
}

export function enregistrerPromotions(
  liste: PromotionStockee[],
  reglages?: ReglagesPromotions,
): Promise<RetourPromotions> {
  return magasinPartage().enregistrer(liste, reglages);
}
