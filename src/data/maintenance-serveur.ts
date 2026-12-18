import { randomUUID } from "node:crypto";
import type { DepsEtat } from "@/data/etat-distant";
import { peutEcrireCollection } from "@/data/portee-role";
import {
  dateDuJourIso,
  estSourceMaintenance,
  estUrgenceMaintenance,
  trierMaintenance,
  validerSaisieSignalement,
  type ElementMaintenance,
  type ResolutionMaintenance,
  type SaisieSignalementMaintenance,
} from "@/lib/maintenance";
import type { Sql } from "@/lib/sql";

/**
 * Tiroir « Maintenance » : lecture agrégée (signalements, points d'état des lieux à réparer,
 * rapports d'intervention prestataires) et état résolu / rouvert par organisation
 * (tables public.maintenance_signalements et public.maintenance_resolutions, migration 039).
 */

let tablesPretes = false;

/** Vrai quand la migration 039 est appliquée ; seul le « oui » est mis en cache. */
export async function schemaMaintenancePret(sql: Sql): Promise<boolean> {
  if (tablesPretes) return true;
  const rows = (await sql.query(
    "select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name in ('maintenance_signalements', 'maintenance_resolutions')",
  )) as { n: number | string }[];
  tablesPretes = Number(rows[0]?.n ?? 0) === 2;
  return tablesPretes;
}

/** Pour les tests : oublie le résultat mis en cache. */
export function oublierSchemaMaintenance() {
  tablesPretes = false;
}

export type LectureMaintenance =
  | { ok: true; items: ElementMaintenance[]; enregistrable: boolean }
  | { ok: false; raison: "non_authentifie" | "non_configure"; message: string };

type LigneSignalement = {
  id: string;
  source: string;
  bien_id: string;
  bien_nom: string;
  reservation_id: string | null;
  mission_id: string | null;
  piece: string;
  categorie: string;
  urgence: string;
  libelle_source: string;
  auteur: string;
  description: string;
  nb_photos: number | string;
  date_signalement: string;
  heure_signalement: string;
};

type LigneEdlPoint = {
  dossier_id: string;
  piece_id: string;
  point_id: string;
  libelle: string;
  piece_nom: string;
  logement: string;
  occupant: string;
  date_edl: string;
};

type LigneRapport = {
  id: string;
  mission_id: string;
  texte: string;
  nb_photos: number | string;
  auteur: string;
  date_rapport: string;
};

type LigneResolution = {
  item_id: string;
  resolu_le: string;
  resolu_par: string;
};

function peutModifierMaintenance(
  org: NonNullable<Awaited<ReturnType<DepsEtat["sessionOrg"]>>>,
): boolean {
  return peutEcrireCollection(org, "missions") || peutEcrireCollection(org, "biens");
}

export async function lireMaintenance(deps: DepsEtat): Promise<LectureMaintenance> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  if (!(await schemaMaintenancePret(sql))) {
    return { ok: true, items: [], enregistrable: false };
  }

  const [signalements, edlPoints, rapports, resolutions] = await Promise.all([
    sql.query(
      "select id, source, bien_id, bien_nom, reservation_id, mission_id, piece, categorie, urgence, libelle_source, auteur, description, nb_photos, date_signalement, heure_signalement from public.maintenance_signalements where org_id = $1::uuid",
      [org.orgId],
    ) as Promise<LigneSignalement[]>,
    sql
      .query(
        "select p.dossier_id, p.piece_id, p.id as point_id, p.libelle, pc.nom as piece_nom, d.logement, d.occupant, to_char(d.date_edl, 'YYYY-MM-DD') as date_edl from public.edl_points p join public.edl_pieces pc on pc.org_id = p.org_id and pc.dossier_id = p.dossier_id and pc.id = p.piece_id join public.edl_dossiers d on d.org_id = p.org_id and d.id = p.dossier_id where p.org_id = $1::uuid and p.etat = 'a_reparer'",
        [org.orgId],
      )
      .catch(() => [] as LigneEdlPoint[]) as Promise<LigneEdlPoint[]>,
    sql
      .query(
        "select id, mission_id, texte, coalesce(array_length(photos, 1), 0)::int as nb_photos, auteur, date_rapport from public.rapports_intervention where org_id = $1::uuid and trim(texte) <> ''",
        [org.orgId],
      )
      .catch(() => [] as LigneRapport[]) as Promise<LigneRapport[]>,
    sql.query(
      "select item_id, resolu_le, resolu_par from public.maintenance_resolutions where org_id = $1::uuid",
      [org.orgId],
    ) as Promise<LigneResolution[]>,
  ]);

  const resParId = new Map<string, ResolutionMaintenance>(
    resolutions.map((r) => [r.item_id, { date: r.resolu_le, par: r.resolu_par }]),
  );

  const items: ElementMaintenance[] = [];

  for (const s of signalements) {
    const source = estSourceMaintenance(s.source) ? s.source : "app";
    const urgence = estUrgenceMaintenance(s.urgence) ? s.urgence : undefined;
    items.push({
      id: s.id,
      source,
      libelleSource: s.libelle_source,
      bienId: s.bien_id,
      bienNom: s.bien_nom || "Logement",
      auteur: s.auteur,
      texte: s.piece ? s.piece + " : " + s.description : s.description,
      ...(s.categorie ? { categorie: s.categorie } : {}),
      ...(urgence ? { urgence } : {}),
      nbPhotos: Number(s.nb_photos ?? 0),
      date: s.date_signalement,
      heure: s.heure_signalement ?? "",
      ...(s.reservation_id
        ? { lien: { vers: "/vue-generale", libelle: "Voir la réservation sur le planning" } }
        : s.mission_id
          ? { lien: { vers: "/missions", libelle: "Voir la mission et le rapport" } }
          : {}),
      resolution: resParId.get(s.id) ?? null,
    });
  }

  for (const e of edlPoints) {
    const id = "edl:" + e.dossier_id + ":" + e.piece_id + ":" + e.point_id;
    items.push({
      id,
      source: "edl",
      libelleSource: "État des lieux · résident",
      bienId: "",
      bienNom: e.logement || "Logement",
      auteur: e.occupant || "Résident",
      texte: e.piece_nom ? e.piece_nom + " : " + e.libelle : e.libelle,
      nbPhotos: 0,
      date: e.date_edl || dateDuJourIso(),
      heure: "",
      lien: { vers: "/gestion", libelle: "Voir l’état des lieux" },
      resolution: resParId.get(id) ?? null,
    });
  }

  for (const r of rapports) {
    const id = "rep:" + r.id;
    items.push({
      id,
      source: "presta",
      libelleSource: "Rapport prestataire",
      bienId: "",
      bienNom: "Intervention",
      auteur: r.auteur || "Prestataire",
      texte: r.texte,
      nbPhotos: Number(r.nb_photos ?? 0),
      date: /^\d{4}-\d{2}-\d{2}$/.test(r.date_rapport) ? r.date_rapport : dateDuJourIso(),
      heure: "",
      lien: { vers: "/missions", libelle: "Voir la mission et le rapport" },
      resolution: resParId.get(id) ?? null,
    });
  }

  return { ok: true, items: trierMaintenance(items), enregistrable: true };
}

export type ResultatActionMaintenance =
  | { ok: true; resolution?: ResolutionMaintenance; item?: ElementMaintenance }
  | {
      ok: false;
      raison: "non_authentifie" | "non_configure" | "interdit" | "invalide" | "migration_absente";
      message: string;
    };

export async function marquerMaintenanceResolu(
  deps: DepsEtat,
  itemId: string,
  maintenant: Date = new Date(),
): Promise<ResultatActionMaintenance> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  if (!peutModifierMaintenance(org)) {
    return {
      ok: false,
      raison: "interdit",
      message: "Vous n'avez pas le droit de modifier la maintenance.",
    };
  }
  const id = (itemId ?? "").trim();
  if (id.length === 0 || id.length > 180) {
    return { ok: false, raison: "invalide", message: "Identifiant de problème invalide." };
  }
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  if (!(await schemaMaintenancePret(sql))) {
    return {
      ok: false,
      raison: "migration_absente",
      message:
        "L'enregistrement de la maintenance sera disponible après la mise à jour de la base.",
    };
  }
  const date = dateDuJourIso(maintenant);
  const par = "par vous";
  await sql.query(
    "insert into public.maintenance_resolutions (org_id, item_id, resolu_le, resolu_par, updated_at) values ($1::uuid, $2, $3, $4, now()) on conflict (org_id, item_id) do update set resolu_le = excluded.resolu_le, resolu_par = excluded.resolu_par, updated_at = now()",
    [org.orgId, id, date, par],
  );
  return { ok: true, resolution: { date, par } };
}

export async function rouvrirMaintenance(
  deps: DepsEtat,
  itemId: string,
): Promise<ResultatActionMaintenance> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  if (!peutModifierMaintenance(org)) {
    return {
      ok: false,
      raison: "interdit",
      message: "Vous n'avez pas le droit de modifier la maintenance.",
    };
  }
  const id = (itemId ?? "").trim();
  if (id.length === 0 || id.length > 180) {
    return { ok: false, raison: "invalide", message: "Identifiant de problème invalide." };
  }
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  if (!(await schemaMaintenancePret(sql))) {
    return {
      ok: false,
      raison: "migration_absente",
      message:
        "L'enregistrement de la maintenance sera disponible après la mise à jour de la base.",
    };
  }
  await sql.query(
    "delete from public.maintenance_resolutions where org_id = $1::uuid and item_id = $2",
    [org.orgId, id],
  );
  return { ok: true };
}

export async function creerSignalementMaintenance(
  deps: DepsEtat,
  saisie: SaisieSignalementMaintenance,
  maintenant: Date = new Date(),
): Promise<ResultatActionMaintenance> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  if (!peutModifierMaintenance(org)) {
    return {
      ok: false,
      raison: "interdit",
      message: "Vous n'avez pas le droit d'ajouter un problème de maintenance.",
    };
  }
  const valide = validerSaisieSignalement(saisie, maintenant);
  if (!valide.ok) {
    return { ok: false, raison: "invalide", message: valide.message };
  }
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  if (!(await schemaMaintenancePret(sql))) {
    return {
      ok: false,
      raison: "migration_absente",
      message:
        "L'enregistrement de la maintenance sera disponible après la mise à jour de la base.",
    };
  }
  const v = valide.valeur;
  const id = "mt-" + randomUUID().slice(0, 12);
  await sql.query(
    "insert into public.maintenance_signalements (org_id, id, source, bien_id, bien_nom, reservation_id, mission_id, piece, categorie, urgence, libelle_source, auteur, description, nb_photos, date_signalement, heure_signalement, updated_at) values ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, now())",
    [
      org.orgId,
      id,
      v.source,
      v.bienId,
      v.bienNom,
      v.reservationId,
      v.missionId,
      v.piece,
      v.categorie,
      v.urgence,
      v.libelleSource,
      v.auteur,
      v.description,
      v.nbPhotos,
      v.dateSignalement,
      v.heureSignalement,
    ],
  );
  const item: ElementMaintenance = {
    id,
    source: v.source,
    libelleSource: v.libelleSource,
    bienId: v.bienId,
    bienNom: v.bienNom,
    auteur: v.auteur,
    texte: v.piece ? v.piece + " : " + v.description : v.description,
    ...(v.categorie ? { categorie: v.categorie } : {}),
    urgence: v.urgence,
    nbPhotos: v.nbPhotos,
    date: v.dateSignalement,
    heure: v.heureSignalement,
    resolution: null,
  };
  return { ok: true, item };
}
