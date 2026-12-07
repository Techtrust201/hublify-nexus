import { createServerFn } from "@tanstack/react-start";
import { estRolePortail } from "@/auth/permissions";
import { peutGererCompteEntreprise } from "@/data/parametres-droits";
import { schemaParrainagePret } from "@/data/parrainage-serveur";
import { codeValide, extraireCode, genererCode, validerInvitation } from "@/lib/parrainage";
import { sessionDepuisRequete } from "@/lib/session-serveur.server";
import { getSql } from "@/lib/sql";

export type EtatParrainage = {
  /** false = migration 027 absente : lien générique, saisie désactivée. */
  actif: boolean;
  code: string | null;
  peutGerer: boolean;
  parrain: { nom: string; depuis: string } | null;
  filleuls: { nom: string; depuis: string }[];
  invitations: { nom: string; email: string; le: string }[];
};

type Ko = {
  ok: false;
  raison: "non_authentifie" | "interdit" | "non_configure" | "message";
  message?: string;
};

const VIDE: EtatParrainage = {
  actif: false,
  code: null,
  peutGerer: false,
  parrain: null,
  filleuls: [],
  invitations: [],
};

async function contexte() {
  const s = await sessionDepuisRequete();
  if (!s || estRolePortail(s.roleId)) return null;
  return s;
}

type Ligne = Record<string, unknown>;
const texte = (v: unknown) => (v == null ? "" : String(v));
const date = (v: unknown) => (v instanceof Date ? v.toISOString() : texte(v));

async function codeDeLorg(
  sql: NonNullable<ReturnType<typeof getSql>>,
  orgId: string,
  orgNom: string,
  creer: boolean,
) {
  const rows = (await sql.query(`select code from public.parrainage_codes where org_id = $1`, [
    orgId,
  ])) as Ligne[];
  if (rows[0]) return texte(rows[0]["code"]);
  if (!creer) return null;
  for (let essai = 0; essai < 5; essai += 1) {
    const code = genererCode(orgNom, Math.random() * 1e9);
    const ins = (await sql.query(
      `insert into public.parrainage_codes (org_id, code) values ($1, $2)
         on conflict do nothing returning code`,
      [orgId, code],
    )) as Ligne[];
    if (ins[0]) return texte(ins[0]["code"]);
    const deja = (await sql.query(`select code from public.parrainage_codes where org_id = $1`, [
      orgId,
    ])) as Ligne[];
    if (deja[0]) return texte(deja[0]["code"]);
  }
  return null;
}

export const chargerParrainage = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ ok: true; data: EtatParrainage } | Ko> => {
    const s = await contexte();
    if (!s) return { ok: false, raison: "non_authentifie" };
    const sql = getSql();
    if (!sql) return { ok: false, raison: "non_configure" };
    const peutGerer = peutGererCompteEntreprise(s.droits);
    if (!(await schemaParrainagePret(sql))) return { ok: true, data: { ...VIDE, peutGerer } };
    const code = await codeDeLorg(sql, s.orgId, s.orgNom ?? "", true);
    const parrain = (await sql.query(
      `select o.nom, p.cree_le from public.parrainages p join public.orgs o on o.id = p.parrain_org_id
        where p.filleul_org_id = $1`,
      [s.orgId],
    )) as Ligne[];
    const filleuls = (await sql.query(
      `select o.nom, p.cree_le from public.parrainages p join public.orgs o on o.id = p.filleul_org_id
        where p.parrain_org_id = $1 order by p.cree_le desc limit 200`,
      [s.orgId],
    )) as Ligne[];
    const invitations = (await sql.query(
      `select nom, email, cree_le from public.parrainage_invitations
        where org_id = $1 order by cree_le desc limit 200`,
      [s.orgId],
    )) as Ligne[];
    return {
      ok: true,
      data: {
        actif: true,
        code,
        peutGerer,
        parrain: parrain[0]
          ? { nom: texte(parrain[0]["nom"]), depuis: date(parrain[0]["cree_le"]) }
          : null,
        filleuls: filleuls.map((f) => ({ nom: texte(f["nom"]), depuis: date(f["cree_le"]) })),
        invitations: invitations.map((i) => ({
          nom: texte(i["nom"]),
          email: texte(i["email"]),
          le: date(i["cree_le"]),
        })),
      },
    };
  },
);

export const definirParrain = createServerFn({ method: "POST" })
  .validator((input: { saisie: string }) => ({ code: extraireCode(String(input?.saisie ?? "")) }))
  .handler(async ({ data }): Promise<{ ok: true; parrain: string } | Ko> => {
    const s = await contexte();
    if (!s) return { ok: false, raison: "non_authentifie" };
    if (!peutGererCompteEntreprise(s.droits)) return { ok: false, raison: "interdit" };
    const sql = getSql();
    if (!sql || !(await schemaParrainagePret(sql))) return { ok: false, raison: "non_configure" };
    if (!data.code || !codeValide(data.code)) {
      return { ok: false, raison: "message", message: "Code de parrainage invalide." };
    }
    const cible = (await sql.query(
      `select c.org_id, o.nom from public.parrainage_codes c join public.orgs o on o.id = c.org_id
        where c.code = $1`,
      [data.code],
    )) as Ligne[];
    const parrainOrg = cible[0] ? texte(cible[0]["org_id"]) : "";
    if (!parrainOrg)
      return { ok: false, raison: "message", message: "Aucun compte Hüblify ne porte ce code." };
    if (parrainOrg === s.orgId) {
      return {
        ok: false,
        raison: "message",
        message: "Vous ne pouvez pas vous parrainer vous-même.",
      };
    }
    const ins = (await sql.query(
      `insert into public.parrainages (filleul_org_id, parrain_org_id, code) values ($1, $2, $3)
         on conflict (filleul_org_id) do nothing returning parrain_org_id`,
      [s.orgId, parrainOrg, data.code],
    )) as Ligne[];
    if (!ins[0]) {
      return {
        ok: false,
        raison: "message",
        message: "Votre compte a déjà un parrain : ce parrainage est définitif.",
      };
    }
    return { ok: true, parrain: texte(cible[0]?.["nom"]) };
  });

export const enregistrerInvitation = createServerFn({ method: "POST" })
  .validator((input: { nom: string; email: string }) => ({
    nom: String(input?.nom ?? "").trim(),
    email: String(input?.email ?? "").trim(),
  }))
  .handler(async ({ data }): Promise<{ ok: true } | Ko> => {
    const s = await contexte();
    if (!s) return { ok: false, raison: "non_authentifie" };
    const erreur = validerInvitation(data.nom, data.email);
    if (erreur) return { ok: false, raison: "message", message: erreur };
    const sql = getSql();
    if (!sql || !(await schemaParrainagePret(sql))) return { ok: false, raison: "non_configure" };
    const n = (await sql.query(
      `select count(*)::int as n from public.parrainage_invitations where org_id = $1`,
      [s.orgId],
    )) as Ligne[];
    if (Number(n[0]?.["n"] ?? 0) >= 200) {
      return { ok: false, raison: "message", message: "Limite de 200 invitations atteinte." };
    }
    await sql.query(
      `insert into public.parrainage_invitations (org_id, nom, email) values ($1, $2, $3)
         on conflict (org_id, lower(email)) do update set nom = excluded.nom, cree_le = now()`,
      [s.orgId, data.nom, data.email],
    );
    return { ok: true };
  });
