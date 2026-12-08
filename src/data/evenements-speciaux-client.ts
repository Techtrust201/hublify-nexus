import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/auth/auth-context";
import type { LectureChoix, ResultatChoix } from "@/data/evenements-speciaux-serveur";
import type { ChoixEvenements } from "@/lib/evenements-speciaux";

/**
 * Planning P5 : choix des événements spéciaux, partagés entre l'onglet Outils et le planning.
 * Chargés une fois par page, mis à jour tout de suite à l'écran puis enregistrés côté serveur.
 */

export type EtatChoix = {
  choix: ChoixEvenements;
  /** Lecture serveur terminée (réussie ou non). */
  charge: boolean;
  /** Faux tant que la migration 030 n'est pas appliquée : le choix vaut pour la visite. */
  enregistrable: boolean;
};

export type Distant = {
  lire: () => Promise<LectureChoix>;
  ecrire: (choix: { id: string; actif: boolean }[]) => Promise<ResultatChoix>;
};

export type Retour =
  | { ok: true }
  | { ok: false; localSeulement: boolean; message: string };

export function creerMagasinChoix(distant: Distant) {
  let etat: EtatChoix = { choix: {}, charge: false, enregistrable: false };
  let lecture: Promise<void> | null = null;
  let compte: string | null = null;
  const abonnes = new Set<() => void>();
  const publier = (suivant: EtatChoix) => {
    etat = suivant;
    for (const f of abonnes) f();
  };

  return {
    lire: () => etat,
    abonner(f: () => void) {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    /** Charge les choix du compte ; un autre compte repart de zéro (aucun mélange). */
    charger(orgId: string | null, forcer = false): Promise<void> {
      if (orgId !== compte) {
        compte = orgId;
        lecture = null;
        publier({ choix: {}, charge: false, enregistrable: false });
      }
      if (lecture && !forcer) return lecture;
      const pour = compte;
      lecture = distant
        .lire()
        .then((r) => {
          if (pour !== compte) return;
          if (r.ok) {
            // Les choix faits pendant la lecture gardent la main.
            publier({
              choix: { ...r.choix, ...etat.choix },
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
    /** Active ou désactive un ou plusieurs événements. */
    async basculer(ids: readonly string[], actif: boolean): Promise<Retour> {
      if (ids.length === 0) return { ok: true };
      const avant = etat.choix;
      const suivant = { ...avant };
      for (const id of ids) suivant[id] = actif;
      publier({ ...etat, choix: suivant });
      try {
        const r = await distant.ecrire(ids.map((id) => ({ id, actif })));
        if (r.ok) return { ok: true };
        if (r.raison === "migration_absente") {
          publier({ ...etat, enregistrable: false });
          return { ok: false, localSeulement: true, message: r.message };
        }
        publier({ ...etat, choix: avant });
        return { ok: false, localSeulement: false, message: r.message };
      } catch {
        publier({ ...etat, choix: avant });
        return {
          ok: false,
          localSeulement: false,
          message: "Le choix n'a pas été enregistré. Réessayez.",
        };
      }
    },
  };
}

export type MagasinChoix = ReturnType<typeof creerMagasinChoix>;

let magasin: MagasinChoix | null = null;

function magasinPartage(): MagasinChoix {
  if (!magasin) {
    magasin = creerMagasinChoix({
      lire: async () => (await import("@/data/session-remote")).lireChoixEvenementsDistant(),
      ecrire: async (choix) =>
        (await import("@/data/session-remote")).enregistrerChoixEvenementsDistant({
          data: { choix },
        }),
    });
  }
  return magasin;
}

const ETAT_SERVEUR: EtatChoix = { choix: {}, charge: false, enregistrable: false };

/** Choix du compte ; charge la liste au premier usage dans la page. */
export function useChoixEvenements(): EtatChoix {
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

export function basculerEvenements(ids: readonly string[], actif: boolean): Promise<Retour> {
  return magasinPartage().basculer(ids, actif);
}

