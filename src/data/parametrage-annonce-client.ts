import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/auth/auth-context";
import type { LectureParametrage, ResultatParametrage } from "@/data/parametrage-annonce-serveur";
import {
  appliquerSaisie,
  type ParametrageStocke,
  type SaisieParametrage,
} from "@/lib/parametrage-annonce";

/**
 * Tarifs T2 : séjour minimum et majorations par jour, partagés par l'onglet Tarifs.
 * Chargés une fois par page, mis à jour tout de suite à l'écran puis enregistrés côté serveur
 * (aucun bouton « Appliquer »). Le tarif standard vit dans la session (`baseNuit`) : après
 * son enregistrement, la session est rechargée.
 */

export type EtatParametrage = {
  parBien: Record<string, ParametrageStocke>;
  /** Lecture serveur terminée (réussie ou non). */
  charge: boolean;
  /** Faux tant que la migration 031 n'est pas appliquée. */
  enregistrable: boolean;
};

export type DistantParametrage = {
  lire: () => Promise<LectureParametrage>;
  ecrire: (saisie: SaisieParametrage) => Promise<ResultatParametrage>;
  /** Recharge la session (tarif standard = `baseNuit`). */
  recharger: () => Promise<void>;
};

export type RetourParametrage = { ok: true } | { ok: false; message: string };

export function creerMagasinParametrage(distant: DistantParametrage) {
  let etat: EtatParametrage = { parBien: {}, charge: false, enregistrable: false };
  let lecture: Promise<void> | null = null;
  let compte: string | null = null;
  const abonnes = new Set<() => void>();
  const publier = (suivant: EtatParametrage) => {
    etat = suivant;
    for (const f of abonnes) f();
  };

  return {
    lire: () => etat,
    abonner(f: () => void) {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    /** Charge le paramétrage du compte ; un autre compte repart de zéro (aucun mélange). */
    charger(orgId: string | null, forcer = false): Promise<void> {
      if (orgId !== compte) {
        compte = orgId;
        lecture = null;
        publier({ parBien: {}, charge: false, enregistrable: false });
      }
      if (lecture && !forcer) return lecture;
      const pour = compte;
      lecture = distant
        .lire()
        .then((r) => {
          if (pour !== compte) return;
          if (r.ok) {
            publier({
              parBien: { ...r.parBien, ...etat.parBien },
              charge: true,
              enregistrable: r.enregistrable,
            });
          } else publier({ ...etat, charge: true });
        })
        .catch(() => {
          if (pour === compte) publier({ ...etat, charge: true });
        });
      return lecture;
    },
    /** Un changement : affiché aussitôt, enregistré, annulé à l'écran si le serveur refuse. */
    async enregistrer(saisie: SaisieParametrage): Promise<RetourParametrage> {
      if (saisie.bienIds.length === 0)
        return { ok: false, message: "Cochez au moins un logement." };
      const avant = etat.parBien;
      const touche = saisie.sejourMinimum !== undefined || saisie.majorations !== undefined;
      if (touche) {
        const suivant = { ...avant };
        for (const id of saisie.bienIds) suivant[id] = appliquerSaisie(avant[id], saisie);
        publier({ ...etat, parBien: suivant });
      }
      const annuler = () => {
        if (touche) publier({ ...etat, parBien: avant });
      };
      try {
        const r = await distant.ecrire(saisie);
        if (!r.ok) {
          annuler();
          if (r.raison === "migration_absente") publier({ ...etat, enregistrable: false });
          return { ok: false, message: r.message };
        }
        if (saisie.tarifStandard !== undefined) await distant.recharger();
        return { ok: true };
      } catch {
        annuler();
        return { ok: false, message: "Le changement n'a pas été enregistré. Réessayez." };
      }
    },
  };
}

export type MagasinParametrage = ReturnType<typeof creerMagasinParametrage>;

let magasin: MagasinParametrage | null = null;

function magasinPartage(): MagasinParametrage {
  if (!magasin) {
    magasin = creerMagasinParametrage({
      lire: async () => (await import("@/data/session-remote")).lireParametragesAnnonceDistant(),
      ecrire: async (saisie) =>
        (await import("@/data/session-remote")).enregistrerParametrageAnnonceDistant({
          data: saisie,
        }),
      recharger: async () => (await import("@/data/session")).rechargerSessionDistante(),
    });
  }
  return magasin;
}

const ETAT_SERVEUR: EtatParametrage = { parBien: {}, charge: false, enregistrable: false };

/** Paramétrage du compte ; charge au premier usage dans la page. */
export function useParametragesAnnonce(): EtatParametrage {
  const m = typeof window === "undefined" ? null : magasinPartage();
  const etat = useSyncExternalStore(
    (f) => (m ? m.abonner(f) : () => {}),
    () => (m ? m.lire() : ETAT_SERVEUR),
    () => ETAT_SERVEUR,
  );
  const orgId = useAuth()?.orgId ?? null;
  useEffect(() => {
    void m?.charger(orgId);
  }, [m, orgId]);
  return etat;
}

export function enregistrerParametrage(saisie: SaisieParametrage): Promise<RetourParametrage> {
  return magasinPartage().enregistrer(saisie);
}
