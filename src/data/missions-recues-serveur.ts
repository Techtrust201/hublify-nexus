import type { DepsEtat } from "@/data/etat-distant";
import { peutEcrireCollection } from "@/data/portee-role";
import {
  dateDuJourMissions,
  estHeureValide,
  trierMissionsRecues,
  type EquipeExterne,
  type MissionRecue,
  type StatutMissionRecue,
} from "@/lib/missions-recues";
import type { Sql } from "@/lib/sql";

/**
 * Page « Missions reçues » : lecture et mutations cloisonnées par org_id
 * (tables public.equipes_externes et public.missions_recues, migration 040).
 */

let tablesPretes = false;

export async function schemaMissionsRecuesPret(sql: Sql): Promise<boolean> {
  if (tablesPretes) return true;
  const rows = (await sql.query(
    "select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name in ('equipes_externes', 'missions_recues')",
  )) as { n: number | string }[];
  tablesPretes = Number(rows[0]?.n ?? 0) === 2;
  return tablesPretes;
}

export function oublierSchemaMissionsRecues() {
  tablesPretes = false;
}

export type LectureMissionsRecues =
  | { ok: true; equipes: EquipeExterne[]; missions: MissionRecue[]; enregistrable: boolean }
  | { ok: false; raison: "non_authentifie" | "non_configure"; message: string };

type LigneEquipe = {
  id: string;
  nom_org: string;
  gestionnaire: string;
  role_libelle: string;
  visibilite: string;
  membre_depuis: string;
  actif: boolean;
};

type LigneMission = {
  id: string;
  equipe_id: string;
  org_emetteur: string;
  gestionnaire: string;
  type_mission: string;
  logement: string;
  adresse: string;
  date_mission: string;
  plage_debut: string;
  plage_fin: string;
  duree_min: number | string;
  note: string;
  statut: string;
  heure_choisie: string | null;
  archivee: boolean;
};

function peutModifierMissionsRecues(
  org: NonNullable<Awaited<ReturnType<DepsEtat["sessionOrg"]>>>,
): boolean {
  return peutEcrireCollection(org, "missions") || peutEcrireCollection(org, "reservationsDossier");
}

function normaliserStatut(v: string): StatutMissionRecue {
  if (v === "acc" || v === "ref" || v === "quit") return v;
  return "new";
}

export async function lireMissionsRecues(deps: DepsEtat): Promise<LectureMissionsRecues> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  if (!(await schemaMissionsRecuesPret(sql))) {
    return { ok: true, equipes: [], missions: [], enregistrable: false };
  }

  const [eqRows, mRows] = await Promise.all([
    sql.query(
      "select id, nom_org, gestionnaire, role_libelle, visibilite, membre_depuis, actif from public.equipes_externes where org_id = $1::uuid and actif = true order by membre_depuis asc",
      [org.orgId],
    ) as Promise<LigneEquipe[]>,
    sql.query(
      "select id, equipe_id, org_emetteur, gestionnaire, type_mission, logement, adresse, date_mission, plage_debut, plage_fin, duree_min, note, statut, heure_choisie, archivee from public.missions_recues where org_id = $1::uuid",
      [org.orgId],
    ) as Promise<LigneMission[]>,
  ]);

  const equipes: EquipeExterne[] = eqRows.map((e) => ({
    id: e.id,
    nomOrg: e.nom_org,
    gestionnaire: e.gestionnaire,
    roleLibelle: e.role_libelle,
    visibilite: e.visibilite,
    membreDepuis: e.membre_depuis,
    actif: Boolean(e.actif),
  }));

  const missions: MissionRecue[] = trierMissionsRecues(
    mRows.map((m) => ({
      id: m.id,
      equipeId: m.equipe_id,
      orgEmetteur: m.org_emetteur,
      gestionnaire: m.gestionnaire,
      typeMission: m.type_mission,
      logement: m.logement,
      adresse: m.adresse,
      dateMission: m.date_mission,
      plageDebut: m.plage_debut,
      plageFin: m.plage_fin,
      dureeMin: Number(m.duree_min ?? 60),
      note: m.note,
      statut: normaliserStatut(m.statut),
      heureChoisie: m.heure_choisie,
      archivee: Boolean(m.archivee),
    })),
  );

  return { ok: true, equipes, missions, enregistrable: true };
}

export type ResultatMissionRecue =
  | { ok: true }
  | {
      ok: false;
      raison: "non_authentifie" | "non_configure" | "interdit" | "invalide" | "migration_absente";
      message: string;
    };

async function verifierEcriture(deps: DepsEtat): Promise<
  | { ok: true; orgId: string; sql: Sql }
  | {
      ok: false;
      raison: "non_authentifie" | "non_configure" | "interdit" | "migration_absente";
      message: string;
    }
> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  if (!peutModifierMissionsRecues(org)) {
    return {
      ok: false,
      raison: "interdit",
      message: "Vous n'avez pas le droit de répondre aux missions reçues.",
    };
  }
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  if (!(await schemaMissionsRecuesPret(sql))) {
    return {
      ok: false,
      raison: "migration_absente",
      message: "L'enregistrement sera disponible après la mise à jour de la base.",
    };
  }
  return { ok: true, orgId: org.orgId, sql };
}

export async function accepterMissionRecue(
  deps: DepsEtat,
  missionId: string,
  heure: string,
): Promise<ResultatMissionRecue> {
  const v = await verifierEcriture(deps);
  if (!v.ok) return v;
  const id = (missionId ?? "").trim();
  if (!id || !estHeureValide(heure)) {
    return {
      ok: false,
      raison: "invalide",
      message: "Choisissez votre heure de début avant d’accepter.",
    };
  }
  await v.sql.query(
    "update public.missions_recues set statut = 'acc', heure_choisie = $3, updated_at = now() where org_id = $1::uuid and id = $2",
    [v.orgId, id, heure],
  );
  return { ok: true };
}

export async function refuserMissionRecue(
  deps: DepsEtat,
  missionId: string,
): Promise<ResultatMissionRecue> {
  const v = await verifierEcriture(deps);
  if (!v.ok) return v;
  const id = (missionId ?? "").trim();
  if (!id) return { ok: false, raison: "invalide", message: "Identifiant de mission invalide." };
  await v.sql.query(
    "update public.missions_recues set statut = 'ref', heure_choisie = null, updated_at = now() where org_id = $1::uuid and id = $2",
    [v.orgId, id],
  );
  return { ok: true };
}

export async function archiverMissionRecue(
  deps: DepsEtat,
  missionId: string,
  archivee: boolean,
): Promise<ResultatMissionRecue> {
  const v = await verifierEcriture(deps);
  if (!v.ok) return v;
  const id = (missionId ?? "").trim();
  if (!id) return { ok: false, raison: "invalide", message: "Identifiant de mission invalide." };
  await v.sql.query(
    "update public.missions_recues set archivee = $3, updated_at = now() where org_id = $1::uuid and id = $2",
    [v.orgId, id, Boolean(archivee)],
  );
  return { ok: true };
}

export async function archiverMissionsTerminees(
  deps: DepsEtat,
  maintenant: Date = new Date(),
): Promise<ResultatMissionRecue> {
  const v = await verifierEcriture(deps);
  if (!v.ok) return v;
  const auj = dateDuJourMissions(maintenant);
  await v.sql.query(
    "update public.missions_recues set archivee = true, updated_at = now() where org_id = $1::uuid and archivee = false and (statut in ('ref', 'quit') or (statut = 'acc' and date_mission < $2))",
    [v.orgId, auj],
  );
  return { ok: true };
}

export async function quitterEquipeExterne(
  deps: DepsEtat,
  equipeId: string,
  maintenant: Date = new Date(),
): Promise<ResultatMissionRecue> {
  const v = await verifierEcriture(deps);
  if (!v.ok) return v;
  const id = (equipeId ?? "").trim();
  if (!id) return { ok: false, raison: "invalide", message: "Équipe invalide." };
  const auj = dateDuJourMissions(maintenant);
  await v.sql.query(
    "update public.equipes_externes set actif = false, updated_at = now() where org_id = $1::uuid and id = $2",
    [v.orgId, id],
  );
  await v.sql.query(
    "update public.missions_recues set statut = 'quit', heure_choisie = null, updated_at = now() where org_id = $1::uuid and equipe_id = $2 and archivee = false and (statut = 'new' or (statut = 'acc' and date_mission >= $3))",
    [v.orgId, id, auj],
  );
  return { ok: true };
}
