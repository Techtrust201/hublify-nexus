import type { DepsEtat } from "@/data/etat-distant";
import { peutLireFichesLieu } from "@/data/parametres-droits";

/**
 * Écarts lot 4 : heure d'arrivée de chaque logement, lue dans la fiche lieu
 * (`biens.fiche ->> 'heureArrivee'`) : elle sert aux promotions dont le seuil est en heures.
 * Seules les heures valides « HH:MM » sont renvoyées ; un logement sans fiche n'a pas d'entrée
 * (le moteur prend alors `HEURE_ARRIVEE_DEFAUT`, jamais autre chose).
 */

export const FORMAT_HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

export type LectureHeuresArrivee =
  { ok: true; heures: Record<string, string> } | { ok: false; message: string };

export async function lireHeuresArrivee(deps: DepsEtat): Promise<LectureHeuresArrivee> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, message: "Vous devez être connecté." };
  if (!peutLireFichesLieu(org.droits)) return { ok: true, heures: {} };
  const sql = deps.sql();
  if (!sql) return { ok: false, message: "Base de données non configurée." };
  const rows = (await sql.query(
    `select id, fiche ->> 'heureArrivee' as heure from public.biens where org_id = $1::uuid`,
    [org.orgId],
  )) as { id: string; heure: string | null }[];
  const heures: Record<string, string> = {};
  for (const r of rows) {
    const h = typeof r.heure === "string" ? r.heure.trim() : "";
    if (FORMAT_HEURE.test(h)) heures[r.id] = h;
  }
  return { ok: true, heures };
}
