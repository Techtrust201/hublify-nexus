import { contexteBlocage, schemaNoteBlocagePret } from "@/data/blocage-serveur";
import type { DepsEtat } from "@/data/etat-distant";
import {
  MOTIFS_REMPLACABLES,
  calculerEcritures,
  calculerEcrituresVacances,
  messageRetrait,
  planifierPeriode,
  validerAssistant,
  validerRetraitPeriode,
  type ConflitPlan,
  type NuitExistante,
  type ReservationPlan,
  type SaisieAssistant,
  type SaisieRetraitPeriode,
  type TypeLocation,
} from "@/lib/assistant-periode";
import { MOTIF_PREPARATION, nombreDeNuits } from "@/lib/blocage-motif";
import { chargerCalendrierEtZones } from "@/data/vacances-scolaires-serveur";
import { couvre, nuitsVacances, libelleZone, type NuitVacances } from "@/lib/vacances-scolaires";
import { jourMaquette } from "@/lib/poignees-periode";
import type { Sql } from "@/lib/sql";

/**
 * Planning P4 : appliquer l'assistant « Définir période de location » côté serveur.
 *
 * Écrit dans `public.dates_bloquees` (une ligne par logement et par nuit) :
 * « Ouverture BAIL » (bail), « Ouverture SAISON » (saisonnier), « Préparation » (nuits bloquées
 * après la période). Mémorise le temps de préparation dans `public.biens.jours_preparation`
 * (migration 029) quand la colonne existe.
 *
 * Garde-fous, même si le navigateur les applique déjà :
 * - droit d'écrire les dates bloquées et logements de l'organisation (tous, sinon refus) ;
 * - la période et sa préparation ne chevauchent ni réservation non annulée (dossier ou
 *   calendrier) ni blocage à motif libre : un seul conflit refuse tout, rien n'est écrit ;
 * - le reste de l'année contourne réservations et blocages sans les toucher ;
 * - seules les périodes (bail, saisonnier) et préparations existantes sont remplacées ;
 * - suppression, écriture et mémorisation dans une seule requête (atomique).
 */

let preparationPrete = false;

export async function schemaPreparationPret(sql: Sql): Promise<boolean> {
  if (preparationPrete) return true;
  const rows = (await sql.query(
    `select count(*)::int as n from information_schema.columns
      where table_schema = 'public' and table_name = 'biens'
        and column_name = 'jours_preparation'`,
  )) as { n: number | string }[];
  preparationPrete = Number(rows[0]?.n ?? 0) === 1;
  return preparationPrete;
}

/** Pour les tests : oublie le résultat mis en cache. */
export function oublierSchemaPreparation() {
  preparationPrete = false;
}

export type RaisonAssistant =
  "non_authentifie" | "non_configure" | "interdit" | "introuvable" | "invalide" | "chevauchement";

export type ResultatAssistant =
  | {
      ok: true;
      logements: number;
      type: TypeLocation;
      debut: string;
      fin: string;
      nuitsPeriode: number;
      preparation: number;
      reste: TypeLocation | null;
      modele?: "vacances";
      /** Libellé de la zone du calendrier scolaire (modèle « vacances »). */
      zone?: string;
      /** Origine du calendrier scolaire : API officielle ou données statiques. */
      sourceCalendrier?: "api" | "statique";
      /** Nuits écrites ou réécrites, tous logements confondus. */
      nuitsEcrites: number;
      /** Nuits du reste de l'année laissées en place (réservation ou blocage). */
      nuitsIgnorees: number;
      preparationEnregistree: boolean;
    }
  | { ok: false; raison: RaisonAssistant; message: string };

type ReservationLigne = ReservationPlan & { bien_id: string };

async function reservationsDesBiens(
  sql: Sql,
  orgId: string,
  bienIds: string[],
  debut: string,
  fin: string,
): Promise<ReservationLigne[]> {
  const params = [orgId, bienIds, debut, fin];
  const dossiers = (await sql.query(
    `select bien_id, occupant, arrivee::text as arrivee, depart::text as depart, statut
       from public.reservations_dossier
      where org_id = $1::uuid and bien_id = any($2::text[])
        and arrivee <= $4::date and depart > $3::date`,
    params,
  )) as ReservationLigne[];
  const calendrier = (await sql.query(
    `select c.bien_id, c.voyageur as occupant, c.arrivee::text as arrivee, c.depart::text as depart
       from public.reservations_cal c
      where c.org_id = $1::uuid and c.bien_id = any($2::text[])
        and c.arrivee <= $4::date and c.depart > $3::date
        and not exists (
          select 1 from public.reservations_dossier d
           where d.org_id = c.org_id and d.bien_id = c.bien_id
             and d.arrivee = c.arrivee and d.depart = c.depart
             and d.statut = 'Annulé')`,
    params,
  )) as ReservationLigne[];
  return [...dossiers, ...calendrier];
}

function messageConflit(nom: string, c: ConflitPlan): string {
  if (c.type === "reservation") {
    const qui = c.occupant ? ` de ${c.occupant}` : "";
    return `Impossible pour ${nom} : la période chevaucherait la réservation${qui} (${jourMaquette(c.arrivee)} → ${jourMaquette(c.depart)}). Rien n'a été modifié.`;
  }
  return `Impossible pour ${nom} : le ${jourMaquette(c.jour)} est bloqué (${c.motif || "Bloqué"}). Rien n'a été modifié.`;
}

export async function appliquerAssistantPeriode(
  deps: DepsEtat,
  saisie: SaisieAssistant,
): Promise<ResultatAssistant> {
  const ctx = await contexteBlocage(deps);
  if (!ctx.ok) {
    return ctx.raison === "interdit"
      ? {
          ok: false,
          raison: "interdit",
          message: "Vous n'avez pas le droit de définir des périodes.",
        }
      : ctx;
  }
  const { org, sql } = ctx;

  const validation = validerAssistant(saisie);
  if (!validation.ok) return { ok: false, raison: "invalide", message: validation.message };
  const v = validation.valeur;

  const biens = (await sql.query(
    `select id, nom from public.biens where org_id = $1::uuid and id = any($2::text[])`,
    [org.orgId, v.bienIds],
  )) as { id: string; nom: string }[];
  if (biens.length !== v.bienIds.length) {
    return { ok: false, raison: "introuvable", message: "Un des logements est introuvable." };
  }
  const nomDe = new Map(biens.map((b) => [b.id, b.nom]));

  let plan = planifierPeriode(v);
  let nuitsScolaires: NuitVacances[] | null = null;
  let sourceCalendrier: "api" | "statique" | undefined;
  if (v.modele === "vacances") {
    const charge = await chargerCalendrierEtZones(v.zone ?? "ABC");
    if (!charge.ok) {
      return {
        ok: false,
        raison: "invalide",
        message:
          charge.raison === "zone_inconnue"
            ? "Cette zone de vacances scolaires n'est pas publiée par le calendrier officiel. Choisissez une autre zone."
            : "Le calendrier scolaire de cette zone est indisponible pour le moment (API officielle injoignable). Réessayez plus tard ou choisissez une autre zone.",
      };
    }
    const calendrier = charge.calendrier;
    if (!couvre(calendrier, v.debut, v.fin)) {
      return {
        ok: false,
        raison: "invalide",
        message: `Le calendrier scolaire n'est connu que du ${jourMaquette(calendrier.couvertureDebut)} au ${jourMaquette(calendrier.couvertureFin)}. Choisissez des dates dans cette fenêtre.`,
      };
    }
    sourceCalendrier = calendrier.source;
    nuitsScolaires = nuitsVacances(calendrier, v.debut, v.fin, v.preparation);
    plan = { ...plan, zone: { debut: v.debut, fin: v.fin }, preparation: null, reste: null };
  }
  const nuits = (await sql.query(
    `select bien_id, jour::text as jour, motif
       from public.dates_bloquees
      where org_id = $1::uuid and bien_id = any($2::text[])
        and jour between $3::date and $4::date`,
    [org.orgId, v.bienIds, plan.zone.debut, plan.zone.fin],
  )) as (NuitExistante & { bien_id: string })[];
  const reservations = await reservationsDesBiens(
    sql,
    org.orgId,
    v.bienIds,
    plan.zone.debut,
    plan.zone.fin,
  );

  const ids: string[] = [];
  const bienEcrit: string[] = [];
  const jourEcrit: string[] = [];
  const motifEcrit: string[] = [];
  const bienSup: string[] = [];
  const jourSup: string[] = [];
  let ignorees = 0;
  for (const bienId of v.bienIds) {
    const nuitsBien = nuits.filter((n) => n.bien_id === bienId);
    const resaBien = reservations.filter((x) => x.bien_id === bienId);
    const r = nuitsScolaires
      ? {
          ok: true as const,
          valeur: calculerEcrituresVacances(nuitsScolaires, nuitsBien, resaBien),
        }
      : calculerEcritures(plan, nuitsBien, resaBien);
    if (!r.ok) {
      return {
        ok: false,
        raison: "chevauchement",
        message: messageConflit(nomDe.get(bienId) ?? bienId, r.conflit),
      };
    }
    for (const n of r.valeur.ecrire) {
      const prefixe = n.motif === "Préparation" ? "prep" : "ouv";
      ids.push(`${prefixe}-${bienId}-${n.jour}`);
      bienEcrit.push(bienId);
      jourEcrit.push(n.jour);
      motifEcrit.push(n.motif);
    }
    for (const jour of r.valeur.supprimer) {
      bienSup.push(bienId);
      jourSup.push(jour);
    }
    ignorees += r.valeur.ignorees.length;
  }

  const avecNote = await schemaNoteBlocagePret(sql);
  const avecPreparation = await schemaPreparationPret(sql);
  const params: unknown[] = [
    org.orgId,
    bienSup,
    jourSup,
    [...MOTIFS_REMPLACABLES],
    ids,
    bienEcrit,
    jourEcrit,
    motifEcrit,
  ];
  let memoriser = "";
  if (avecPreparation) {
    params.push(v.preparation, v.bienIds);
    memoriser = `, memo as (
       update public.biens set jours_preparation = $9::smallint
        where org_id = $1::uuid and id = any($10::text[])
     )`;
  }
  await sql.query(
    `with retirees as (
       delete from public.dates_bloquees d
        using unnest($2::text[], $3::text[]) as s(bien_id, jour)
        where d.org_id = $1::uuid and d.bien_id = s.bien_id and d.jour = s.jour::date
          and d.motif = any($4::text[])
     )${memoriser}
     insert into public.dates_bloquees (org_id, id, bien_id, jour, motif${avecNote ? ", note" : ""})
     select $1::uuid, n.id, n.bien_id, n.jour::date, n.motif${avecNote ? ", null" : ""}
       from unnest($5::text[], $6::text[], $7::text[], $8::text[]) as n(id, bien_id, jour, motif)
     on conflict (org_id, bien_id, jour) do update
       set motif = excluded.motif${avecNote ? ", note = null" : ""}, updated_at = now()
       where public.dates_bloquees.motif = any($4::text[])`,
    params,
  );

  return {
    ok: true,
    logements: v.bienIds.length,
    type: v.type,
    debut: v.debut,
    fin: v.fin,
    nuitsPeriode: nombreDeNuits(v.debut, v.fin),
    preparation: v.preparation,
    reste: plan.reste?.type ?? null,
    ...(v.modele === "vacances"
      ? {
          modele: "vacances" as const,
          zone: libelleZone(v.zone ?? "ABC"),
          ...(sourceCalendrier ? { sourceCalendrier } : {}),
        }
      : {}),
    nuitsEcrites: ids.length,
    nuitsIgnorees: ignorees,
    preparationEnregistree: avecPreparation,
  };
}

/** Temps de préparation mémorisé par logement (vide tant que la 029 n'est pas appliquée). */
export async function lireJoursPreparation(
  deps: DepsEtat,
): Promise<{ ok: true; parBien: Record<string, number> } | { ok: false; message: string }> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, message: "Vous devez être connecté." };
  const sql = deps.sql();
  if (!sql) return { ok: false, message: "Base de données non configurée." };
  if (!(await schemaPreparationPret(sql))) return { ok: true, parBien: {} };
  const rows = (await sql.query(
    `select id, jours_preparation from public.biens
      where org_id = $1::uuid and jours_preparation is not null`,
    [org.orgId],
  )) as { id: string; jours_preparation: number | string }[];
  return {
    ok: true,
    parBien: Object.fromEntries(rows.map((r) => [r.id, Number(r.jours_preparation)])),
  };
}

export type ResultatRetrait =
  | { ok: true; nuitsRetirees: number; message: string }
  | { ok: false; raison: RaisonAssistant; message: string };

/**
 * Écarts lot 3 : bouton « Retirer » d'une période (maquette vidéo 1, 02:05). Supprime les nuits
 * de la période (motifs d'ouverture du type) et ses nuits « Préparation » qui suivent.
 * Ne touche ni aux réservations ni aux blocages à motif libre.
 */
export async function retirerPeriode(
  deps: DepsEtat,
  saisie: SaisieRetraitPeriode,
): Promise<ResultatRetrait> {
  const ctx = await contexteBlocage(deps);
  if (!ctx.ok) {
    return ctx.raison === "interdit"
      ? {
          ok: false,
          raison: "interdit",
          message: "Vous n'avez pas le droit de retirer des périodes.",
        }
      : ctx;
  }
  const { org, sql } = ctx;
  const v = validerRetraitPeriode(saisie);
  if (!v.ok) return { ok: false, raison: "invalide", message: v.message };
  const r = v.valeur;
  const bien = (await sql.query(
    `select nom from public.biens where org_id = $1::uuid and id = $2`,
    [org.orgId, r.bienId],
  )) as { nom: string }[];
  if (!bien[0]) return { ok: false, raison: "introuvable", message: "Logement introuvable." };
  const supprimees = (await sql.query(
    `delete from public.dates_bloquees
      where org_id = $1::uuid and bien_id = $2
        and ((jour between $3::date and $4::date and motif = any($5::text[]))
          or ($6::date is not null and jour between $6::date and $7::date and motif = $8))
      returning jour`,
    [
      org.orgId,
      r.bienId,
      r.debut,
      r.fin,
      r.motifs,
      r.preparation?.debut ?? null,
      r.preparation?.fin ?? null,
      MOTIF_PREPARATION,
    ],
  )) as { jour: string }[];
  if (supprimees.length === 0) {
    return {
      ok: false,
      raison: "introuvable",
      message: "Cette période n'existe plus : rechargez le planning.",
    };
  }
  return {
    ok: true,
    nuitsRetirees: supprimees.length,
    message: messageRetrait(bien[0].nom, { type: saisie.type, debut: r.debut, fin: r.fin }),
  };
}
