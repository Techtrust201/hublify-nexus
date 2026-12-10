import { estIdOffre, type IdOffre, type PeriodeOffre } from "@/design/offres";
import { schemaParrainagePret } from "@/data/parrainage-serveur";
import { codeValide } from "@/lib/parrainage";
import type { Sql } from "@/lib/sql";

/**
 * Ce que le formulaire d'inscription transmet en plus de l'identité : l'offre et la période
 * choisies sur « Quel profil voulez-vous être ? », la demande de devis et le code du parrain
 * reçu avec le lien. Tout est facultatif : une inscription directe n'a rien de tout ça.
 */
export type ChoixInscription = {
  offre: IdOffre | null;
  periode: PeriodeOffre | null;
  devis: boolean;
  code: string | null;
};

export const CHOIX_VIDE: ChoixInscription = {
  offre: null,
  periode: null,
  devis: false,
  code: null,
};

/**
 * Valide ce qui arrive du navigateur. Une valeur inconnue est ignorée (jamais devinée) :
 * - offre absente de `src/design/offres.ts` → aucune offre ;
 * - période sans offre → ignorée ; offre sans période → « mensuel », la valeur par défaut du
 *   commutateur de l'écran de choix ;
 * - code de parrainage mal formé → ignoré.
 */
export function normaliserChoixInscription(brut: unknown): ChoixInscription {
  if (!brut || typeof brut !== "object") return { ...CHOIX_VIDE };
  const o = brut as Record<string, unknown>;
  const offre = estIdOffre(o["offre"]) ? o["offre"] : null;
  const periodeBrute = o["periode"];
  const periode: PeriodeOffre | null = offre
    ? periodeBrute === "annuel"
      ? "annuel"
      : "mensuel"
    : null;
  const codeBrut = typeof o["code"] === "string" ? o["code"].trim().toLowerCase() : "";
  return {
    offre,
    periode,
    devis: Boolean(offre) && (o["devis"] === true || o["devis"] === "1"),
    code: codeBrut && codeValide(codeBrut) ? codeBrut : null,
  };
}

export function choixAEnregistrer(choix: ChoixInscription) {
  return Boolean(choix.offre || choix.code);
}

let schemaAbonnementPret = false;

/** Vrai quand la migration 038 est appliquée ; seul le « oui » est mis en cache. */
export async function schemaAbonnementInscriptionPret(sql: Sql): Promise<boolean> {
  if (schemaAbonnementPret) return true;
  const rows = (await sql.query(
    `select to_regclass('public.org_abonnement') is not null as pret`,
  )) as { pret: boolean }[];
  schemaAbonnementPret = Boolean(rows[0]?.pret);
  return schemaAbonnementPret;
}

export function oublierSchemaAbonnementInscription() {
  schemaAbonnementPret = false;
}

export type ResultatChoix = {
  /** false = migration 038 absente : rien n'est écrit, l'inscription continue. */
  abonnement: "enregistre" | "rien_a_enregistrer" | "schema_absent";
  parrainage: "rattache" | "code_inconnu" | "deja_parraine" | "sans_code" | "schema_absent";
};

/**
 * Enregistre les choix d'inscription d'une organisation qui vient d'être créée.
 * - `org_abonnement` (038) : offre, période, devis, code saisi. Rejouable (upsert).
 * - `parrainages` (027) : rattachement au compte qui porte le code, s'il existe. Un code
 *   inconnu n'empêche pas l'inscription : il reste noté dans `org_abonnement`.
 */
export async function enregistrerChoixInscription(
  sql: Sql,
  orgId: string,
  choix: ChoixInscription,
): Promise<ResultatChoix> {
  let abonnement: ResultatChoix["abonnement"] = "rien_a_enregistrer";
  if (choixAEnregistrer(choix)) {
    if (await schemaAbonnementInscriptionPret(sql)) {
      await sql.query(
        `insert into public.org_abonnement (org_id, offre, periode, devis_demande, code_parrainage_saisi)
         values ($1::uuid, $2, $3, $4, $5)
         on conflict (org_id) do update set
           offre = excluded.offre,
           periode = excluded.periode,
           devis_demande = excluded.devis_demande,
           code_parrainage_saisi = excluded.code_parrainage_saisi,
           updated_at = now()`,
        [orgId, choix.offre, choix.periode, choix.devis, choix.code],
      );
      abonnement = "enregistre";
    } else {
      abonnement = "schema_absent";
    }
  }

  let parrainage: ResultatChoix["parrainage"] = "sans_code";
  if (choix.code) {
    if (!(await schemaParrainagePret(sql))) {
      parrainage = "schema_absent";
    } else {
      const cible = (await sql.query(`select org_id from public.parrainage_codes where code = $1`, [
        choix.code,
      ])) as { org_id: string }[];
      const parrainOrg = cible[0]?.org_id ? String(cible[0].org_id) : "";
      if (!parrainOrg || parrainOrg === orgId) {
        parrainage = "code_inconnu";
      } else {
        const ins = (await sql.query(
          `insert into public.parrainages (filleul_org_id, parrain_org_id, code)
           values ($1::uuid, $2::uuid, $3)
           on conflict (filleul_org_id) do nothing returning parrain_org_id`,
          [orgId, parrainOrg, choix.code],
        )) as unknown[];
        parrainage = ins.length > 0 ? "rattache" : "deja_parraine";
      }
    }
  }
  return { abonnement, parrainage };
}

/** Journal (console + Sentry) sans adresse ni donnée saisie : seulement l'étape et l'erreur. */
export function signalerEchecInscription(etape: "modeles" | "choix", erreur: unknown) {
  const detail = erreur instanceof Error ? `${erreur.name}: ${erreur.message}` : String(erreur);
  console.error(`[inscription] étape « ${etape} » en échec`, detail);
  void import("@sentry/tanstackstart-react")
    .then((Sentry) => {
      Sentry.captureMessage(`inscription : étape « ${etape} » en échec`, {
        level: "error",
        extra: { detail },
      });
    })
    .catch(() => {
      /* SDK absent (tests) ou hors environnement serveur */
    });
}
