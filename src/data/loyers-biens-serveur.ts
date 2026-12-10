import type { DepsEtat } from "@/data/etat-distant";
import { montantLoyer } from "@/data/patrimoine-fiche";
import { peutLireFichesLieu } from "@/data/parametres-droits";
import type { LoyerBien } from "@/lib/loyer-bail";

/**
 * Écarts lot 4 : loyer mensuel de chaque logement, lu dans la fiche lieu
 * (`biens.fiche`: typeLoyer, loyerHorsCharges, charges) et calculé par `montantLoyer`.
 * Aucune migration : la donnée existe déjà. Sans le droit de lire les fiches, `disponible`
 * est faux et rien n'est affiché (on ne confond pas « non lu » et « non renseigné »).
 */

export type LectureLoyersBiens =
  | { ok: true; disponible: boolean; loyers: Record<string, LoyerBien> }
  | { ok: false; message: string };

export async function lireLoyersBiens(deps: DepsEtat): Promise<LectureLoyersBiens> {
  const org = await deps.sessionOrg();
  if (!org) return { ok: false, message: "Vous devez être connecté." };
  if (!peutLireFichesLieu(org.droits)) return { ok: true, disponible: false, loyers: {} };
  const sql = deps.sql();
  if (!sql) return { ok: false, message: "Base de données non configurée." };
  const rows = (await sql.query(
    `select id,
            fiche ->> 'typeLoyer' as type_loyer,
            fiche ->> 'loyerHorsCharges' as loyer,
            fiche ->> 'charges' as charges,
            fiche ->> 'bailMarketplace' as marketplace
       from public.biens where org_id = $1::uuid`,
    [org.orgId],
  )) as {
    id: string;
    type_loyer: string | null;
    loyer: string | null;
    charges: string | null;
    marketplace: string | null;
  }[];
  const loyers: Record<string, LoyerBien> = {};
  for (const r of rows) {
    const { total } = montantLoyer({
      typeLoyer: r.type_loyer === "forfaitaire" ? "forfaitaire" : "classique",
      loyerHorsCharges: r.loyer ?? "",
      charges: r.charges ?? "",
    });
    loyers[r.id] = { total, marketplace: r.marketplace !== "false" };
  }
  return { ok: true, disponible: true, loyers };
}
