import type { DepsEtat } from "@/data/etat-distant";
import { peutEcrireCollection } from "@/data/portee-role";
import {
  creneauEnConflit,
  dateDuJourMissions,
  estHeureValide,
  genererCreneauxMission,
  heureEnMinutes,
  minutesEnHeure,
  type ActionMissionAcceptee,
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
  commencee_le?: string | Date | null;
  terminee_le?: string | Date | null;
  annulee_le?: string | Date | null;
};

function iso(v: string | Date): string {
  return new Date(v).toISOString();
}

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
    sql.query("select * from public.missions_recues where org_id = $1::uuid", [
      org.orgId,
    ]) as Promise<LigneMission[]>,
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
      ...(m.commencee_le ? { commenceeLe: iso(m.commencee_le) } : {}),
      ...(m.terminee_le ? { termineeLe: iso(m.terminee_le) } : {}),
      ...(m.annulee_le ? { annuleeLe: iso(m.annulee_le) } : {}),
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
    "update public.missions_recues set archivee = true, updated_at = now() where org_id = $1::uuid and archivee = false and (statut in ('ref', 'quit') or (statut = 'acc' and ((to_jsonb(missions_recues)->>'terminee_le') is not null or ((to_jsonb(missions_recues)->>'commencee_le') is null and date_mission < $2))))",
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

export async function agirMissionAcceptee(
  deps: DepsEtat,
  missionId: string,
  action: ActionMissionAcceptee,
  heure?: string,
): Promise<ResultatMissionRecue> {
  const v = await verifierEcriture(deps);
  if (!v.ok) return v;
  const invalide = (message: string): ResultatMissionRecue => ({
    ok: false,
    raison: "invalide",
    message,
  });
  const id = String(missionId ?? "").trim();
  if (!id || !["commencer", "terminer", "horaire", "annuler"].includes(action))
    return invalide("Action de mission invalide.");

  const colonnes = (await v.sql.query(
    "select count(*)::int as n from information_schema.columns where table_schema = 'public' and table_name = 'missions_recues' and column_name in ('commencee_le', 'terminee_le', 'annulee_le')",
  )) as { n: number | string }[];
  if (Number(colonnes[0]?.n ?? 0) !== 3) {
    return {
      ok: false,
      raison: "migration_absente",
      message: "Cette action sera disponible après la mise à jour de la base (migration 041).",
    };
  }

  const rows = (await v.sql.query(
    "select * from public.missions_recues where org_id = $1::uuid and id = $2",
    [v.orgId, id],
  )) as LigneMission[];
  const m = rows[0];
  if (!m || m.statut !== "acc" || m.archivee || m.terminee_le)
    return invalide("Cette mission n'est plus une mission acceptée active.");

  let requete: string;
  const params: unknown[] = [v.orgId, id];
  const base = "update public.missions_recues set ";
  const condition =
    " where org_id = $1::uuid and id = $2 and statut = 'acc' and archivee = false and terminee_le is null";
  if (action === "commencer") {
    requete =
      base + "commencee_le = now(), updated_at = now()" + condition + " and commencee_le is null";
  } else if (action === "terminer") {
    requete =
      base +
      "terminee_le = now(), updated_at = now()" +
      condition +
      " and commencee_le is not null";
  } else if (action === "annuler") {
    requete =
      base +
      "statut = 'ref', heure_choisie = null, annulee_le = now(), updated_at = now()" +
      condition;
  } else {
    const h = String(heure ?? "");
    const duree = Number(m.duree_min ?? 60);
    if (
      !estHeureValide(h) ||
      !genererCreneauxMission(m.plage_debut, m.plage_fin, duree).includes(h)
    )
      return invalide("Choisissez un horaire dans la plage proposée.");
    const autres = (await v.sql.query(
      "select type_mission, logement, heure_choisie, duree_min from public.missions_recues where org_id = $1::uuid and id <> $2 and statut = 'acc' and date_mission = $3 and heure_choisie is not null and terminee_le is null",
      [v.orgId, id, m.date_mission],
    )) as Pick<LigneMission, "type_mission" | "logement" | "heure_choisie" | "duree_min">[];
    const conflit = creneauEnConflit(
      autres.map((a) => ({
        debut: a.heure_choisie!,
        fin: minutesEnHeure(heureEnMinutes(a.heure_choisie!) + Number(a.duree_min ?? 60)),
        titre: a.type_mission + " · " + a.logement,
      })),
      h,
      duree,
    );
    if (conflit) return invalide("Ce créneau chevauche une autre mission : " + conflit.titre + ".");
    params.push(h);
    requete =
      base + "heure_choisie = $3, updated_at = now()" + condition + " and commencee_le is null";
  }
  const maj = await v.sql.query(requete + " returning id", params);
  if (maj.length === 0) return invalide("La mission a changé entre-temps. Rechargez la page.");
  return { ok: true };
}
