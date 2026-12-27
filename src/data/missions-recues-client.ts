import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/auth/auth-context";
import type { LectureMissionsRecues, ResultatMissionRecue } from "@/data/missions-recues-serveur";
import {
  dateDuJourMissions,
  estMissionTerminee,
  trierMissionsRecues,
  type EquipeExterne,
  type MissionRecue,
} from "@/lib/missions-recues";

export type EtatMissionsRecues = {
  equipes: EquipeExterne[];
  missions: MissionRecue[];
  charge: boolean;
  enregistrable: boolean;
};

export type DistantMissionsRecues = {
  lire: () => Promise<LectureMissionsRecues>;
  accepter: (missionId: string, heure: string) => Promise<ResultatMissionRecue>;
  refuser: (missionId: string) => Promise<ResultatMissionRecue>;
  archiver: (missionId: string, archivee: boolean) => Promise<ResultatMissionRecue>;
  archiverTerminees: () => Promise<ResultatMissionRecue>;
  quitterEquipe: (equipeId: string) => Promise<ResultatMissionRecue>;
};

export type RetourMissionRecue = { ok: true } | { ok: false; message: string };

export function creerMagasinMissionsRecues(distant: DistantMissionsRecues) {
  let etat: EtatMissionsRecues = { equipes: [], missions: [], charge: false, enregistrable: false };
  let lecture: Promise<void> | null = null;
  let compte: string | null = null;
  const abonnes = new Set<() => void>();
  const publier = (suivant: EtatMissionsRecues) => {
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
        publier({ equipes: [], missions: [], charge: false, enregistrable: false });
      }
      if (!orgId) return Promise.resolve();
      if (lecture && !forcer) return lecture;
      const pour = compte;
      lecture = distant
        .lire()
        .then((r) => {
          if (pour !== compte) return;
          if (r.ok) {
            publier({
              equipes: r.equipes,
              missions: r.missions,
              charge: true,
              enregistrable: r.enregistrable,
            });
          } else {
            publier({ ...etat, charge: true });
          }
        })
        .catch(() => {
          if (pour === compte) publier({ ...etat, charge: true });
        });
      return lecture;
    },
    async accepter(missionId: string, heure: string): Promise<RetourMissionRecue> {
      const avant = etat.missions;
      publier({
        ...etat,
        missions: trierMissionsRecues(
          avant.map((m) => (m.id === missionId ? { ...m, statut: "acc", heureChoisie: heure } : m)),
        ),
      });
      try {
        const r = await distant.accepter(missionId, heure);
        if (r.ok) return { ok: true };
        publier({ ...etat, missions: avant });
        return { ok: false, message: r.message };
      } catch {
        publier({ ...etat, missions: avant });
        return { ok: false, message: "Impossible d'enregistrer l'acceptation. Réessayez." };
      }
    },
    async agir(
      missionId: string,
      action: import("@/lib/missions-recues").ActionMissionAcceptee,
      heure?: string,
    ): Promise<RetourMissionRecue> {
      const pour = compte;
      try {
        const r = await (
          await import("@/data/session-remote")
        ).agirMissionAccepteeDistant({
          data: { missionId, action, ...(heure ? { heure } : {}) },
        });
        if (pour !== compte) return { ok: false, message: "Le compte a changé." };
        const lecture = await distant.lire();
        if (pour === compte && lecture.ok) {
          publier({
            equipes: lecture.equipes,
            missions: lecture.missions,
            charge: true,
            enregistrable: lecture.enregistrable,
          });
        }
        return r.ok ? { ok: true } : { ok: false, message: r.message };
      } catch {
        return { ok: false, message: "Impossible d'enregistrer cette action. Réessayez." };
      }
    },
    async refuser(missionId: string): Promise<RetourMissionRecue> {
      const avant = etat.missions;
      publier({
        ...etat,
        missions: trierMissionsRecues(
          avant.map((m) => (m.id === missionId ? { ...m, statut: "ref", heureChoisie: null } : m)),
        ),
      });
      try {
        const r = await distant.refuser(missionId);
        if (r.ok) return { ok: true };
        publier({ ...etat, missions: avant });
        return { ok: false, message: r.message };
      } catch {
        publier({ ...etat, missions: avant });
        return { ok: false, message: "Impossible d'enregistrer le refus. Réessayez." };
      }
    },
    async archiver(missionId: string, archivee: boolean): Promise<RetourMissionRecue> {
      const avant = etat.missions;
      publier({
        ...etat,
        missions: avant.map((m) => (m.id === missionId ? { ...m, archivee } : m)),
      });
      try {
        const r = await distant.archiver(missionId, archivee);
        if (r.ok) return { ok: true };
        publier({ ...etat, missions: avant });
        return { ok: false, message: r.message };
      } catch {
        publier({ ...etat, missions: avant });
        return { ok: false, message: "Impossible de modifier l'archivage. Réessayez." };
      }
    },
    async archiverTerminees(): Promise<RetourMissionRecue> {
      const avant = etat.missions;
      const auj = dateDuJourMissions();
      publier({
        ...etat,
        missions: avant.map((m) =>
          !m.archivee && (m.statut === "ref" || m.statut === "quit" || estMissionTerminee(m, auj))
            ? { ...m, archivee: true }
            : m,
        ),
      });
      try {
        const r = await distant.archiverTerminees();
        if (r.ok) return { ok: true };
        publier({ ...etat, missions: avant });
        return { ok: false, message: r.message };
      } catch {
        publier({ ...etat, missions: avant });
        return { ok: false, message: "Impossible d'archiver les missions. Réessayez." };
      }
    },
    async quitterEquipe(equipeId: string): Promise<RetourMissionRecue> {
      const avantEq = etat.equipes;
      const avantM = etat.missions;
      const auj = dateDuJourMissions();
      publier({
        ...etat,
        equipes: avantEq.filter((e) => e.id !== equipeId),
        missions: avantM.map((m) =>
          m.equipeId === equipeId &&
          !m.archivee &&
          (m.statut === "new" || (m.statut === "acc" && m.dateMission >= auj))
            ? { ...m, statut: "quit", heureChoisie: null }
            : m,
        ),
      });
      try {
        const r = await distant.quitterEquipe(equipeId);
        if (r.ok) return { ok: true };
        publier({ ...etat, equipes: avantEq, missions: avantM });
        return { ok: false, message: r.message };
      } catch {
        publier({ ...etat, equipes: avantEq, missions: avantM });
        return { ok: false, message: "Impossible de quitter l'équipe. Réessayez." };
      }
    },
  };
}

let magasin: ReturnType<typeof creerMagasinMissionsRecues> | null = null;

function magasinPartage() {
  if (!magasin) {
    magasin = creerMagasinMissionsRecues({
      lire: async () => (await import("@/data/session-remote")).lireMissionsRecuesDistant(),
      accepter: async (missionId, heure) =>
        (await import("@/data/session-remote")).accepterMissionRecueDistant({
          data: { missionId, heure },
        }),
      refuser: async (missionId) =>
        (await import("@/data/session-remote")).refuserMissionRecueDistant({
          data: { missionId },
        }),
      archiver: async (missionId, archivee) =>
        (await import("@/data/session-remote")).archiverMissionRecueDistant({
          data: { missionId, archivee },
        }),
      archiverTerminees: async () =>
        (await import("@/data/session-remote")).archiverMissionsTermineesDistant(),
      quitterEquipe: async (equipeId) =>
        (await import("@/data/session-remote")).quitterEquipeExterneDistant({
          data: { equipeId },
        }),
    });
  }
  return magasin;
}

const ETAT_SERVEUR: EtatMissionsRecues = {
  equipes: [],
  missions: [],
  charge: false,
  enregistrable: false,
};

export function useMissionsRecues() {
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
    accepter: (missionId: string, heure: string) =>
      m
        ? m.accepter(missionId, heure)
        : Promise.resolve({ ok: false as const, message: "Indisponible." }),
    agir: (
      missionId: string,
      action: import("@/lib/missions-recues").ActionMissionAcceptee,
      heure?: string,
    ) =>
      m
        ? m.agir(missionId, action, heure)
        : Promise.resolve({ ok: false as const, message: "Indisponible." }),
    refuser: (missionId: string) =>
      m ? m.refuser(missionId) : Promise.resolve({ ok: false as const, message: "Indisponible." }),
    archiver: (missionId: string, archivee: boolean) =>
      m
        ? m.archiver(missionId, archivee)
        : Promise.resolve({ ok: false as const, message: "Indisponible." }),
    archiverTerminees: () =>
      m ? m.archiverTerminees() : Promise.resolve({ ok: false as const, message: "Indisponible." }),
    quitterEquipe: (equipeId: string) =>
      m
        ? m.quitterEquipe(equipeId)
        : Promise.resolve({ ok: false as const, message: "Indisponible." }),
  };
}
