import type { DepsEtat, OrgSession } from "@/data/etat-distant";
import { peutEcrireCollection } from "@/data/portee-role";
import {
  MOTIFS_OUVERTURE,
  blocageChevaucheReservation,
  messageChevauchementBlocage,
  nuitsBloquees,
  validerBlocage,
  type BlocageValide,
  type SaisieBlocage,
} from "@/lib/blocage-motif";
import type { Sql } from "@/lib/sql";

/**
 * Blocage de dates avec motif (P2a) : création et modification côté serveur.
 *
 * Réutilise la table existante `public.dates_bloquees` (une ligne par logement et par nuit,
 * colonne `motif` depuis la 002). La note facultative vient de la migration 028 : tant
 * qu'elle n'est pas appliquée, la note n'est ni lue ni écrite, le blocage s'enregistre quand même.
 *
 * Règle métier : un blocage ne peut pas chevaucher une réservation existante (non annulée).
 */

let notePrete = false;

export async function schemaNoteBlocagePret(sql: Sql): Promise<boolean> {
  if (notePrete) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from information_schema.columns
      where table_schema = 'public' and table_name = 'dates_bloquees'
        and column_name = 'note'`,
  )) as { n: number | string }[];
  // On ne retient que le « oui » : une migration appliquée plus tard est vue sans redéployer.
  notePrete = Number(rows[0]?.n ?? 0) === 1;
  return notePrete;
}

/** Pour les tests : oublie le résultat mis en cache. */
export function oublierSchemaNoteBlocage() {
  notePrete = false;
}

export type RaisonBlocage =
  "non_authentifie" | "non_configure" | "interdit" | "introuvable" | "invalide" | "chevauchement";

export type ResultatBlocage =
  | {
      ok: true;
      bienId: string;
      debut: string;
      fin: string;
      motif: string;
      /** Nombre de nuits bloquées (bornes incluses). */
      nuits: number;
      /** `null` si aucune note, ou si la migration 028 n'est pas appliquée. */
      note: string | null;
      noteEnregistree: boolean;
    }
  | { ok: false; raison: RaisonBlocage; message: string };

type ReservationTrouvee = { occupant: string; arrivee: string; depart: string };

export async function bienDeLOrg(sql: Sql, orgId: string, bienId: string) {
  const rows = (await sql.query(
    `select 1 from public.biens where org_id = $1::uuid and id = $2 limit 1`,
    [orgId, bienId],
  )) as unknown[];
  return rows.length > 0;
}

/**
 * Première réservation non annulée du logement qui chevauche les nuits bloquées.
 * Deux sources, comme le planning : `reservations_dossier` et `reservations_cal`. Une ligne
 * du calendrier n'est ignorée que si elle correspond (même logement, mêmes dates) à une
 * réservation annulée du dossier.
 */
export async function reservationEnConflit(
  sql: Sql,
  orgId: string,
  blocage: { bienId: string; debut: string; fin: string },
): Promise<ReservationTrouvee | null> {
  const params = [orgId, blocage.bienId, blocage.debut, blocage.fin];
  const dossiers = (await sql.query(
    `select occupant, arrivee::text as arrivee, depart::text as depart, statut
       from public.reservations_dossier
      where org_id = $1::uuid and bien_id = $2
        and arrivee <= $4::date and depart > $3::date
      order by arrivee`,
    params,
  )) as { occupant: string; arrivee: string; depart: string; statut: string }[];
  const calendrier = (await sql.query(
    `select c.voyageur as occupant, c.arrivee::text as arrivee, c.depart::text as depart
       from public.reservations_cal c
      where c.org_id = $1::uuid and c.bien_id = $2
        and c.arrivee <= $4::date and c.depart > $3::date
        and not exists (
          select 1 from public.reservations_dossier d
           where d.org_id = c.org_id and d.bien_id = c.bien_id
             and d.arrivee = c.arrivee and d.depart = c.depart
             and d.statut = 'Annulé')
      order by c.arrivee`,
    params,
  )) as { occupant: string; arrivee: string; depart: string }[];

  const candidates: ReservationTrouvee[] = [
    ...dossiers.filter((r) => blocageChevaucheReservation(blocage, r)),
    ...calendrier.filter((r) => blocageChevaucheReservation(blocage, r)),
  ].sort((a, b) => a.arrivee.localeCompare(b.arrivee));
  return candidates[0] ?? null;
}

async function joursBloquesExistants(
  sql: Sql,
  orgId: string,
  bienId: string,
  debut: string,
  fin: string,
) {
  const rows = (await sql.query(
    `select jour::text as jour from public.dates_bloquees
      where org_id = $1::uuid and bien_id = $2
        and jour between $3::date and $4::date
        and motif <> all($5::text[])`,
    [orgId, bienId, debut, fin, [...MOTIFS_OUVERTURE]],
  )) as { jour: string }[];
  return rows.map((r) => r.jour);
}

async function ecrireNuits(sql: Sql, orgId: string, v: BlocageValide, avecNote: boolean) {
  const nuits = nuitsBloquees(v.debut, v.fin);
  const ids = nuits.map((jour) => `blk-${v.bienId}-${jour}`);
  if (avecNote) {
    // Note non transmise (undefined) : on garde celle qui est en base.
    await sql.query(
      `insert into public.dates_bloquees (org_id, id, bien_id, jour, motif, note)
       select $1::uuid, n.id, $2, n.jour::date, $5, $6
         from unnest($3::text[], $4::text[]) as n(id, jour)
       on conflict (org_id, bien_id, jour) do update
         set motif = excluded.motif,
             note = case when $7::boolean then excluded.note else public.dates_bloquees.note end,
             updated_at = now()`,
      [orgId, v.bienId, ids, nuits, v.motif, v.note ?? null, v.note !== undefined],
    );
    return;
  }
  await sql.query(
    `insert into public.dates_bloquees (org_id, id, bien_id, jour, motif)
     select $1::uuid, n.id, $2, n.jour::date, $5
       from unnest($3::text[], $4::text[]) as n(id, jour)
     on conflict (org_id, bien_id, jour) do update
       set motif = excluded.motif,
           updated_at = now()`,
    [orgId, v.bienId, ids, nuits, v.motif],
  );
}

/** Retire les nuits de l'ancienne plage qui ne font plus partie de la nouvelle (blocages seulement). */
async function retirerNuitsSorties(
  sql: Sql,
  orgId: string,
  bienId: string,
  precedent: { debut: string; fin: string },
  nouveau: { debut: string; fin: string },
) {
  await sql.query(
    `delete from public.dates_bloquees
      where org_id = $1::uuid and bien_id = $2
        and jour between $3::date and $4::date
        and (jour < $5::date or jour > $6::date)
        and motif <> all($7::text[])`,
    [
      orgId,
      bienId,
      precedent.debut,
      precedent.fin,
      nouveau.debut,
      nouveau.fin,
      [...MOTIFS_OUVERTURE],
    ],
  );
}

async function lireNote(
  sql: Sql,
  orgId: string,
  bienId: string,
  jour: string,
): Promise<string | null> {
  const rows = (await sql.query(
    `select note from public.dates_bloquees
      where org_id = $1::uuid and bien_id = $2 and jour = $3::date`,
    [orgId, bienId, jour],
  )) as { note: string | null }[];
  return rows[0]?.note ?? null;
}

export async function contexteBlocage(
  deps: DepsEtat,
): Promise<
  { ok: true; org: OrgSession; sql: Sql } | { ok: false; raison: RaisonBlocage; message: string }
> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, raison: "non_authentifie", message: "Vous devez être connecté." };
  if (!peutEcrireCollection(org, "datesBloquees")) {
    return {
      ok: false,
      raison: "interdit",
      message: "Vous n'avez pas le droit de bloquer des dates.",
    };
  }
  const sql = deps.sql();
  if (!sql) {
    return { ok: false, raison: "non_configure", message: "Base de données non configurée." };
  }
  return { ok: true, org, sql };
}

async function enregistrer(
  deps: DepsEtat,
  saisie: SaisieBlocage,
  modification: boolean,
): Promise<ResultatBlocage> {
  const ctx = await contexteBlocage(deps);
  if (!ctx.ok) return ctx;
  const { org, sql } = ctx;

  const validation = validerBlocage(saisie, { modification });
  if (!validation.ok) return { ok: false, raison: "invalide", message: validation.message };
  const v = validation.valeur;

  if (!(await bienDeLOrg(sql, org.orgId, v.bienId))) {
    return { ok: false, raison: "introuvable", message: "Ce logement est introuvable." };
  }

  if (modification) {
    const plage = v.precedent ?? { debut: v.debut, fin: v.fin };
    const existants = await joursBloquesExistants(sql, org.orgId, v.bienId, plage.debut, plage.fin);
    if (existants.length === 0) {
      return {
        ok: false,
        raison: "introuvable",
        message: "Aucun blocage à modifier sur cette période.",
      };
    }
  }

  const conflit = await reservationEnConflit(sql, org.orgId, v);
  if (conflit) {
    return { ok: false, raison: "chevauchement", message: messageChevauchementBlocage(conflit) };
  }

  const avecNote = await schemaNoteBlocagePret(sql);
  if (modification && v.precedent) {
    await retirerNuitsSorties(sql, org.orgId, v.bienId, v.precedent, v);
  }
  await ecrireNuits(sql, org.orgId, v, avecNote);

  const note = avecNote ? await lireNote(sql, org.orgId, v.bienId, v.debut) : null;
  return {
    ok: true,
    bienId: v.bienId,
    debut: v.debut,
    fin: v.fin,
    motif: v.motif,
    nuits: nuitsBloquees(v.debut, v.fin).length,
    note,
    noteEnregistree: avecNote,
  };
}

/** Crée (ou remplace, nuit par nuit) un blocage avec motif sur un logement. */
export function creerBlocageMotif(deps: DepsEtat, saisie: SaisieBlocage) {
  return enregistrer(deps, saisie, false);
}

/**
 * Modifie un blocage existant : motif, note, et éventuellement la plage
 * (`debutPrecedent` / `finPrecedent` = plage actuelle).
 */
export function modifierBlocageMotif(deps: DepsEtat, saisie: SaisieBlocage) {
  return enregistrer(deps, saisie, true);
}
