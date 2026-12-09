import { schemaParametragePret } from "@/data/parametrage-annonce-serveur";
import { schemaReglesPeriodePret } from "@/data/regles-periode-serveur";
import type { EnsembleRegles, RegleTarif } from "@/data/planning-mo1";
import { listerCollection, lireLigne } from "@/data/metier";
import { devisReservation, sejourMinimumImpose } from "@/lib/devis-reservation";
import type { Sql } from "@/lib/sql";

/**
 * Écarts lot 1 : le séjour minimum est aussi contrôlé côté serveur à la CRÉATION d'une
 * réservation (un navigateur modifié ne le contourne pas). Même calcul que le formulaire
 * (`devisReservation`) : séjour minimum du logement (`biens.sejour_minimum`, migration 031), ou
 * celui de la règle de période active à l'arrivée (`regles.sejour_minimum`, migration 033).
 * Sans ces migrations, rien n'est imposé. Une ligne déjà enregistrée (reprise après coupure,
 * réservation existante) n'est jamais refusée : le contrôle ne vaut que pour une nouvelle.
 * Comme dans le formulaire : Airbnb, Booking.com et les baux ne sont pas bloqués.
 */

export type DonneesSejourMinimum = {
  sejourMinimumBien: number | null;
  regles: RegleTarif[];
  ensembles: EnsembleRegles[];
};

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

function nuitsEntreJours(arrivee: string, depart: string): number {
  return Math.round(
    (Date.parse(`${depart}T00:00:00Z`) - Date.parse(`${arrivee}T00:00:00Z`)) / 86_400_000,
  );
}

/** Vrai si la nouvelle réservation respecte le séjour minimum (ou n'y est pas soumise). */
export function sejourMinimumRespecteLigne(
  ligne: Record<string, unknown>,
  donnees: DonneesSejourMinimum,
): boolean {
  const type = typeof ligne["type"] === "string" ? ligne["type"] : undefined;
  const plateforme = typeof ligne["plateforme"] === "string" ? ligne["plateforme"] : undefined;
  if (!sejourMinimumImpose(type, plateforme)) return true;
  const bienId = String(ligne["bienId"] ?? "");
  const arrivee = String(ligne["arrivee"] ?? "");
  const depart = String(ligne["depart"] ?? "");
  if (!bienId || !JOUR.test(arrivee) || !JOUR.test(depart) || depart <= arrivee) return true;
  const devis = devisReservation(
    {
      bien: { id: bienId, nom: "", baseNuit: 0 },
      parametrage: { sejourMinimum: donnees.sejourMinimumBien, majorationsJour: {} },
      regles: donnees.regles,
      ensembles: donnees.ensembles,
      aujourdhui: arrivee,
    },
    arrivee,
    nuitsEntreJours(arrivee, depart),
  );
  return devis ? devis.respecteSejourMinimum : true;
}

async function chargerDonnees(sql: Sql, orgId: string, bienId: string) {
  let sejourMinimumBien: number | null = null;
  if (await schemaParametragePret(sql)) {
    const rows = (await sql.query(
      `select sejour_minimum from public.biens where org_id = $1::uuid and id = $2 limit 1`,
      [orgId, bienId],
    )) as { sejour_minimum: number | string | null }[];
    const v = rows[0]?.sejour_minimum;
    sejourMinimumBien = v === null || v === undefined ? null : Number(v);
  }
  let regles: RegleTarif[] = [];
  let ensembles: EnsembleRegles[] = [];
  if (await schemaReglesPeriodePret(sql)) {
    regles = (await listerCollection(sql, "regles", orgId)) as RegleTarif[];
    ensembles = (await listerCollection(sql, "ensembles", orgId)) as EnsembleRegles[];
  }
  return { sejourMinimumBien, regles, ensembles };
}

/** Contrôle d'une insertion dans `reservationsDossier` (faux : refusée). */
export async function controlerSejourMinimum(
  sql: Sql,
  orgId: string,
  ligne: Record<string, unknown> & { id: string },
): Promise<boolean> {
  const type = typeof ligne["type"] === "string" ? ligne["type"] : undefined;
  const plateforme = typeof ligne["plateforme"] === "string" ? ligne["plateforme"] : undefined;
  if (!sejourMinimumImpose(type, plateforme)) return true;
  if (await lireLigne(sql, orgId, "reservationsDossier", ligne.id)) return true;
  const bienId = String(ligne["bienId"] ?? "");
  if (!bienId) return true;
  return sejourMinimumRespecteLigne(ligne, await chargerDonnees(sql, orgId, bienId));
}
