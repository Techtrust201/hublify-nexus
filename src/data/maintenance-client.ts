import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/auth/auth-context";
import type { LectureMaintenance, ResultatActionMaintenance } from "@/data/maintenance-serveur";
import {
  dateDuJourIso,
  trierMaintenance,
  type ElementMaintenance,
  type SaisieSignalementMaintenance,
} from "@/lib/maintenance";

/**
 * Magasin client du tiroir « Maintenance », partagé entre le bouton clé à molette
 * du bandeau et le tiroir latéral. Cloisonné par orgId.
 */

export type EtatMaintenance = {
  items: ElementMaintenance[];
  charge: boolean;
  enregistrable: boolean;
};

export type DistantMaintenance = {
  lire: () => Promise<LectureMaintenance>;
  resoudre: (itemId: string) => Promise<ResultatActionMaintenance>;
  rouvrir: (itemId: string) => Promise<ResultatActionMaintenance>;
  creer: (saisie: SaisieSignalementMaintenance) => Promise<ResultatActionMaintenance>;
};

export type RetourMaintenance = { ok: true } | { ok: false; message: string };

export function creerMagasinMaintenance(distant: DistantMaintenance) {
  let etat: EtatMaintenance = { items: [], charge: false, enregistrable: false };
  let lecture: Promise<void> | null = null;
  let compte: string | null = null;
  const abonnes = new Set<() => void>();
  const publier = (suivant: EtatMaintenance) => {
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
        publier({ items: [], charge: false, enregistrable: false });
      }
      if (!orgId) return Promise.resolve();
      if (lecture && !forcer) return lecture;
      const pour = compte;
      lecture = distant
        .lire()
        .then((r) => {
          if (pour !== compte) return;
          if (r.ok) {
            publier({ items: r.items, charge: true, enregistrable: r.enregistrable });
          } else {
            publier({ ...etat, charge: true });
          }
        })
        .catch(() => {
          if (pour === compte) publier({ ...etat, charge: true });
        });
      return lecture;
    },
    async resoudre(itemId: string): Promise<RetourMaintenance> {
      const avant = etat.items;
      const resolu = { date: dateDuJourIso(), par: "par vous" };
      publier({
        ...etat,
        items: avant.map((x) => (x.id === itemId ? { ...x, resolution: resolu } : x)),
      });
      try {
        const r = await distant.resoudre(itemId);
        if (r.ok) {
          if (r.resolution) {
            publier({
              ...etat,
              items: etat.items.map((x) =>
                x.id === itemId ? { ...x, resolution: r.resolution ?? resolu } : x,
              ),
            });
          }
          return { ok: true };
        }
        publier({ ...etat, items: avant });
        return { ok: false, message: r.message };
      } catch {
        publier({ ...etat, items: avant });
        return { ok: false, message: "Impossible d'enregistrer la résolution. Réessayez." };
      }
    },
    async rouvrir(itemId: string): Promise<RetourMaintenance> {
      const avant = etat.items;
      publier({
        ...etat,
        items: avant.map((x) => (x.id === itemId ? { ...x, resolution: null } : x)),
      });
      try {
        const r = await distant.rouvrir(itemId);
        if (r.ok) return { ok: true };
        publier({ ...etat, items: avant });
        return { ok: false, message: r.message };
      } catch {
        publier({ ...etat, items: avant });
        return { ok: false, message: "Impossible de rouvrir le problème. Réessayez." };
      }
    },
    async creer(saisie: SaisieSignalementMaintenance): Promise<RetourMaintenance> {
      try {
        const r = await distant.creer(saisie);
        if (r.ok && r.item) {
          publier({
            ...etat,
            items: trierMaintenance([r.item, ...etat.items]),
          });
          return { ok: true };
        }
        return { ok: false, message: r.ok ? "Création incomplète." : r.message };
      } catch {
        return { ok: false, message: "Impossible d'enregistrer le signalement. Réessayez." };
      }
    },
  };
}

let magasin: ReturnType<typeof creerMagasinMaintenance> | null = null;

function magasinPartage() {
  if (!magasin) {
    magasin = creerMagasinMaintenance({
      lire: async () => (await import("@/data/session-remote")).lireMaintenanceDistant(),
      resoudre: async (itemId) =>
        (await import("@/data/session-remote")).marquerMaintenanceResoluDistant({
          data: { itemId },
        }),
      rouvrir: async (itemId) =>
        (await import("@/data/session-remote")).rouvrirMaintenanceDistant({
          data: { itemId },
        }),
      creer: async (saisie) =>
        (await import("@/data/session-remote")).creerSignalementMaintenanceDistant({
          data: saisie,
        }),
    });
  }
  return magasin;
}

const ETAT_SERVEUR: EtatMaintenance = { items: [], charge: false, enregistrable: false };

export function useMaintenance() {
  const auth = useAuth();
  const orgId = auth?.orgId ?? null;
  const m = typeof window === "undefined" ? null : magasinPartage();
  const etat = useSyncExternalStore(
    (f) => (m ? m.abonner(f) : () => {}),
    () => (m ? m.lire() : ETAT_SERVEUR),
    () => ETAT_SERVEUR,
  );

  useEffect(() => {
    if (m && orgId) void m.charger(orgId);
  }, [m, orgId]);

  return {
    ...etat,
    recharger: () => (m && orgId ? m.charger(orgId, true) : Promise.resolve()),
    resoudre: (itemId: string) =>
      m ? m.resoudre(itemId) : Promise.resolve({ ok: false as const, message: "Indisponible." }),
    rouvrir: (itemId: string) =>
      m ? m.rouvrir(itemId) : Promise.resolve({ ok: false as const, message: "Indisponible." }),
    creer: (saisie: SaisieSignalementMaintenance) =>
      m ? m.creer(saisie) : Promise.resolve({ ok: false as const, message: "Indisponible." }),
  };
}
