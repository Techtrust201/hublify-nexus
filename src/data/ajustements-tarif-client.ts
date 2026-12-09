import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/auth/auth-context";
import type { LectureAjustements, ResultatAjustement } from "@/data/ajustements-tarif-serveur";
import {
  appliquerSaisieAjustement,
  type AjustementsParBien,
  type SaisieAjustement,
} from "@/lib/ajustement-ponctuel";

/**
 * Tarifs T3 : ajustements ponctuels de l'onglet Tarifs. Chargés une fois par page, affichés
 * aussitôt puis enregistrés ; l'écran revient en arrière si le serveur refuse.
 */

export type EtatAjustements = {
  parBien: AjustementsParBien;
  charge: boolean;
  /** Faux tant que la migration 032 n'est pas appliquée. */
  enregistrable: boolean;
};

export type DistantAjustements = {
  lire: () => Promise<LectureAjustements>;
  ecrire: (saisie: SaisieAjustement) => Promise<ResultatAjustement>;
};

export type RetourAjustement = { ok: true } | { ok: false; message: string };

export function creerMagasinAjustements(distant: DistantAjustements) {
  let etat: EtatAjustements = { parBien: {}, charge: false, enregistrable: false };
  let lecture: Promise<void> | null = null;
  let compte: string | null = null;
  const abonnes = new Set<() => void>();
  const publier = (suivant: EtatAjustements) => {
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
        publier({ parBien: {}, charge: false, enregistrable: false });
      }
      if (lecture && !forcer) return lecture;
      const pour = compte;
      lecture = distant
        .lire()
        .then((r) => {
          if (pour !== compte) return;
          if (r.ok) publier({ parBien: r.parBien, charge: true, enregistrable: r.enregistrable });
          else publier({ ...etat, charge: true });
        })
        .catch(() => {
          if (pour === compte) publier({ ...etat, charge: true });
        });
      return lecture;
    },
    async appliquer(saisie: SaisieAjustement): Promise<RetourAjustement> {
      if (saisie.bienIds.length === 0) {
        return { ok: false, message: "Sélectionnez au moins une nuit d'un logement." };
      }
      const avant = etat.parBien;
      publier({ ...etat, parBien: appliquerSaisieAjustement(avant, saisie) });
      try {
        const r = await distant.ecrire(saisie);
        if (r.ok) return { ok: true };
        publier({
          ...etat,
          parBien: avant,
          ...(r.raison === "migration_absente" ? { enregistrable: false } : {}),
        });
        return { ok: false, message: r.message };
      } catch {
        publier({ ...etat, parBien: avant });
        return { ok: false, message: "L'ajustement n'a pas été enregistré. Réessayez." };
      }
    },
  };
}

export type MagasinAjustements = ReturnType<typeof creerMagasinAjustements>;

let magasin: MagasinAjustements | null = null;

function magasinPartage(): MagasinAjustements {
  if (!magasin) {
    magasin = creerMagasinAjustements({
      lire: async () => (await import("@/data/session-remote")).lireAjustementsTarifDistant(),
      ecrire: async (saisie) =>
        (await import("@/data/session-remote")).appliquerAjustementTarifDistant({ data: saisie }),
    });
  }
  return magasin;
}

const ETAT_SERVEUR: EtatAjustements = { parBien: {}, charge: false, enregistrable: false };

export function useAjustementsTarif(): EtatAjustements {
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

export function appliquerAjustement(saisie: SaisieAjustement): Promise<RetourAjustement> {
  return magasinPartage().appliquer(saisie);
}
