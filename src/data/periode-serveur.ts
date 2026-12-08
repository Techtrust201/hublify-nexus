import type { DepsEtat } from "@/data/etat-distant";
import {
  bienDeLOrg,
  contexteBlocage,
  reservationEnConflit,
  schemaNoteBlocagePret,
} from "@/data/blocage-serveur";
import {
  clePeriode,
  differencePlages,
  genreDuMotif,
  jourMaquette,
  nuitsDeLaPeriode,
  plagesContigues,
  validerRedimension,
  type GenrePeriode,
  type SaisieRedimension,
} from "@/lib/poignees-periode";
import type { Sql } from "@/lib/sql";

/**
 * Planning P3 : allonger ou raccourcir une période (bail, saisonnière, blocage) avec une poignée.
 *
 * Table existante `public.dates_bloquees` (une ligne par logement et par nuit). Aucune migration.
 * Garde-fous côté serveur, même si le navigateur les applique déjà :
 * - droit d'écrire les dates bloquées (`peutEcrireCollection`) et logement de l'organisation ;
 * - la période d'origine existe bien, nuit par nuit, avec ce motif ;
 * - les nuits ajoutées ne chevauchent aucune réservation non annulée (dossier ou calendrier)
 *   et n'appartiennent à aucune autre période ;
 * - suppression et ajout dans une seule requête (atomique).
 */

export type RaisonRedimension =
  | "non_authentifie"
  | "non_configure"
  | "interdit"
  | "introuvable"
  | "invalide"
  | "chevauchement"
  | "occupe";

export type ResultatRedimension =
  | {
      ok: true;
      bienId: string;
      genre: GenrePeriode;
      motif: string;
      debut: string;
      fin: string;
      nuits: number;
    }
  | { ok: false; raison: RaisonRedimension; message: string };

type Nuit = { jour: string; motif: string; note: string | null };

async function nuitsEntre(
  sql: Sql,
  orgId: string,
  bienId: string,
  debut: string,
  fin: string,
  avecNote: boolean,
): Promise<Nuit[]> {
  const rows = (await sql.query(
    `select jour::text as jour, motif${avecNote ? ", note" : ", null::text as note"}
       from public.dates_bloquees
      where org_id = $1::uuid and bien_id = $2
        and jour between $3::date and $4::date
      order by jour`,
    [orgId, bienId, debut, fin],
  )) as Nuit[];
  return rows;
}

function messageReservation(r: { occupant: string; arrivee: string; depart: string }) {
  const qui = r.occupant?.trim() ? ` de ${r.occupant.trim()}` : "";
  return `Impossible : la période chevaucherait la réservation${qui} (${jourMaquette(r.arrivee)} → ${jourMaquette(r.depart)}).`;
}

export async function redimensionnerPeriode(
  deps: DepsEtat,
  saisie: SaisieRedimension,
): Promise<ResultatRedimension> {
  const ctx = await contexteBlocage(deps);
  if (!ctx.ok) {
    return ctx.raison === "interdit"
      ? {
          ok: false,
          raison: "interdit",
          message: "Vous n'avez pas le droit de modifier ces dates.",
        }
      : ctx;
  }
  const { org, sql } = ctx;

  const validation = validerRedimension(saisie);
  if (!validation.ok) return { ok: false, raison: "invalide", message: validation.message };
  const v = validation.valeur;

  if (!(await bienDeLOrg(sql, org.orgId, v.bienId))) {
    return { ok: false, raison: "introuvable", message: "Ce logement est introuvable." };
  }

  const avecNote = await schemaNoteBlocagePret(sql);

  // 1. La période d'origine existe telle qu'affichée : chaque nuit, même motif.
  const attendues = nuitsDeLaPeriode(v.precedent.debut, v.precedent.fin);
  const existantes = await nuitsEntre(
    sql,
    org.orgId,
    v.bienId,
    v.precedent.debut,
    v.precedent.fin,
    avecNote,
  );
  const cle = clePeriode(v.motif);
  const conformes = existantes.filter(
    (n) => clePeriode(n.motif) === cle && genreDuMotif(n.motif) === v.genre,
  );
  if (conformes.length !== attendues.length) {
    return {
      ok: false,
      raison: "introuvable",
      message: "Cette période a changé entre-temps. Rechargez le planning.",
    };
  }
  const motifStocke = conformes[0]?.motif ?? v.motif;
  const note = conformes.find((n) => n.note)?.note ?? null;

  const { ajoutees, retirees } = differencePlages(v.precedent, v.nouveau);

  // 2. Les nuits ajoutées : ni réservation non annulée, ni autre période.
  for (const plage of plagesContigues(ajoutees)) {
    const conflit = await reservationEnConflit(sql, org.orgId, { bienId: v.bienId, ...plage });
    if (conflit) {
      return { ok: false, raison: "chevauchement", message: messageReservation(conflit) };
    }
    const occupees = await nuitsEntre(sql, org.orgId, v.bienId, plage.debut, plage.fin, false);
    const premiere = occupees[0];
    if (premiere) {
      return {
        ok: false,
        raison: "occupe",
        message: `Impossible : le ${jourMaquette(premiere.jour)} fait déjà partie d'une autre période (${premiere.motif || "Bloqué"}).`,
      };
    }
  }

  // 3. Retrait des nuits sorties et ajout des nouvelles, en une seule requête.
  const prefixe = v.genre === "ouverture" ? "ouv" : "blk";
  const ids = ajoutees.map((jour) => `${prefixe}-${v.bienId}-${jour}`);
  await sql.query(
    `with retirees as (
       delete from public.dates_bloquees
        where org_id = $1::uuid and bien_id = $2
          and jour = any($3::date[])
          and motif = any($4::text[])
     )
     insert into public.dates_bloquees (org_id, id, bien_id, jour, motif${avecNote ? ", note" : ""})
     select $1::uuid, n.id, $2, n.jour::date, $7${avecNote ? ", $8" : ""}
       from unnest($5::text[], $6::text[]) as n(id, jour)
     on conflict do nothing`,
    [
      org.orgId,
      v.bienId,
      retirees,
      // Motifs exacts des nuits de la période (variantes de casse ou d'espaces comprises).
      [...new Set(conformes.map((n) => n.motif))],
      ids,
      ajoutees,
      motifStocke,
      ...(avecNote ? [note] : []),
    ],
  );

  return {
    ok: true,
    bienId: v.bienId,
    genre: v.genre,
    motif: motifStocke,
    debut: v.nouveau.debut,
    fin: v.nouveau.fin,
    nuits: nuitsDeLaPeriode(v.nouveau.debut, v.nouveau.fin).length,
  };
}
