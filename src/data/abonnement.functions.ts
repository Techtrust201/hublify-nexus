import { createServerFn } from "@tanstack/react-start";
import { peutGererCompteEntreprise } from "@/data/parametres-droits";
import { schemaAbonnementInscriptionPret } from "@/data/inscription-serveur";
import { estIdOffre, type IdOffre, type PeriodeOffre } from "@/design/offres";
import { estIdPlanCompte, type AbonnementCompte, type IdPlanCompte } from "@/lib/abonnement";
import { sessionDepuisRequete } from "@/lib/session-serveur.server";
import { getSql } from "@/lib/sql";

export type LectureAbonnement =
  | { ok: true; disponible: boolean; abonnement: AbonnementCompte }
  | { ok: false; raison: "non_authentifie" | "non_configure" };

export type EcritureAbonnement =
  | { ok: true; abonnement: AbonnementCompte }
  | {
      ok: false;
      raison: "non_authentifie" | "non_configure" | "interdit" | "migration_absente" | "invalide";
    };

function estOffreValide(v: string | null | undefined): v is IdOffre | IdPlanCompte {
  return estIdOffre(v) || estIdPlanCompte(v);
}

export const chargerAbonnement = createServerFn({ method: "GET" }).handler(
  async (): Promise<LectureAbonnement> => {
    const s = await sessionDepuisRequete();
    if (!s) return { ok: false, raison: "non_authentifie" };
    const sql = getSql();
    if (!sql) return { ok: false, raison: "non_configure" };
    const vide: AbonnementCompte = { offre: null, periode: null, devis: false };
    if (!(await schemaAbonnementInscriptionPret(sql))) {
      return { ok: true, disponible: false, abonnement: vide };
    }
    const rows = (await sql.query(
      `select offre, periode, devis_demande from public.org_abonnement where org_id = $1::uuid`,
      [s.orgId],
    )) as { offre: string | null; periode: string | null; devis_demande: boolean }[];
    const r = rows[0];
    if (!r || !estOffreValide(r.offre)) return { ok: true, disponible: true, abonnement: vide };
    return {
      ok: true,
      disponible: true,
      abonnement: {
        offre: r.offre,
        periode: r.periode === "annuel" ? "annuel" : "mensuel",
        devis: Boolean(r.devis_demande),
      },
    };
  },
);

/**
 * Changement de formule depuis Mon compte. Enregistre seulement le choix : aucun paiement
 * n'est relié (voir `docs/` : la facturation en ligne n'est pas ouverte).
 */
export const choisirAbonnement = createServerFn({ method: "POST" })
  .validator((input: { offre: string; periode: string }) => ({
    offre: estOffreValide(input?.offre) ? input.offre : null,
    periode: (input?.periode === "annuel" ? "annuel" : "mensuel") as PeriodeOffre,
  }))
  .handler(async ({ data }): Promise<EcritureAbonnement> => {
    const s = await sessionDepuisRequete();
    if (!s) return { ok: false, raison: "non_authentifie" };
    if (!peutGererCompteEntreprise(s.droits)) return { ok: false, raison: "interdit" };
    if (!data.offre) return { ok: false, raison: "invalide" };
    const sql = getSql();
    if (!sql) return { ok: false, raison: "non_configure" };
    if (!(await schemaAbonnementInscriptionPret(sql))) {
      return { ok: false, raison: "migration_absente" };
    }
    const devis = data.offre === "professionnel";
    const periode: PeriodeOffre = data.offre === "freemium" || devis ? "mensuel" : data.periode;
    await sql.query(
      `insert into public.org_abonnement (org_id, offre, periode, devis_demande)
       values ($1::uuid, $2, $3, $4)
       on conflict (org_id) do update set
         offre = excluded.offre, periode = excluded.periode,
         devis_demande = excluded.devis_demande, updated_at = now()`,
      [s.orgId, data.offre, periode, devis],
    );
    return { ok: true, abonnement: { offre: data.offre, periode, devis } };
  });
