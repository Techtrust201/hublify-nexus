import { beforeEach, describe, expect, it } from "vitest";
import { DROITS_PAR_ROLE } from "@/auth/permissions";
import type { DepsEtat } from "@/data/etat-distant";
import {
  enregistrerChoixEvenements,
  lireChoixEvenements,
  oublierSchemaChoixEvenements,
} from "@/data/evenements-speciaux-serveur";
import type { Sql } from "@/lib/sql";

const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";

function base(
  options: { table?: boolean; lignes?: { evenement_id: string; actif: boolean }[] } = {},
) {
  const appels: { texte: string; valeurs: unknown[] }[] = [];
  const query = (texte: string, valeurs: unknown[] = []) => {
    appels.push({ texte, valeurs });
    if (texte.includes("information_schema.tables")) {
      return Promise.resolve([{ n: options.table === false ? 0 : 1 }]);
    }
    if (texte.includes("from public.evenements_speciaux_choix")) {
      return Promise.resolve(options.lignes ?? []);
    }
    return Promise.resolve([]);
  };
  const tag = Object.assign(async () => [], { query }) as unknown as Sql;
  return { tag, appels };
}

function deps(
  espion: ReturnType<typeof base>,
  options: { connecte?: boolean; roleId?: "gestionnaire" | "lecteur"; sql?: boolean } = {},
): DepsEtat {
  const roleId = options.roleId ?? "gestionnaire";
  return {
    sessionOrg: async () =>
      options.connecte === false
        ? null
        : {
            orgId: ORG,
            orgType: "gestionnaire",
            roleId,
            droits: [...DROITS_PAR_ROLE[roleId]],
            email: "contact@tech-trust.fr",
            prenom: "Hugo",
            nom: "Portier",
          },
    sql: () => (options.sql === false ? null : espion.tag),
  };
}

const ecritures = (e: ReturnType<typeof base>) =>
  e.appels.filter((a) => /insert into public\.evenements_speciaux_choix/.test(a.texte));

beforeEach(() => oublierSchemaChoixEvenements());

describe("lireChoixEvenements", () => {
  it("refuse sans session et sans base configurée", async () => {
    const e = base();
    expect(await lireChoixEvenements(deps(e, { connecte: false }))).toMatchObject({
      ok: false,
      raison: "non_authentifie",
    });
    expect(await lireChoixEvenements(deps(e, { sql: false }))).toMatchObject({
      ok: false,
      raison: "non_configure",
    });
  });

  it("table absente : aucun choix (tout est actif), non enregistrable, aucune lecture de la table", async () => {
    const e = base({ table: false });
    expect(await lireChoixEvenements(deps(e))).toEqual({
      ok: true,
      choix: {},
      enregistrable: false,
    });
    expect(e.appels.some((a) => a.texte.includes("from public.evenements_speciaux_choix"))).toBe(
      false,
    );
  });

  it("table présente : lit les choix de l'organisation seulement", async () => {
    const e = base({
      lignes: [
        { evenement_id: "a", actif: false },
        { evenement_id: "b", actif: true },
      ],
    });
    expect(await lireChoixEvenements(deps(e))).toEqual({
      ok: true,
      enregistrable: true,
      choix: { a: false, b: true },
    });
    const lecture = e.appels.find((a) => a.texte.includes("from public.evenements_speciaux_choix"));
    expect(lecture?.valeurs).toEqual([ORG]);
    expect(lecture?.texte).toMatch(/where org_id = \$1/);
  });
});

describe("enregistrerChoixEvenements", () => {
  it("refuse sans session, sans droit d'écriture et sans base", async () => {
    const e = base();
    expect(
      await enregistrerChoixEvenements(deps(e, { connecte: false }), [{ id: "a", actif: false }]),
    ).toMatchObject({ ok: false, raison: "non_authentifie" });
    expect(
      await enregistrerChoixEvenements(deps(e, { roleId: "lecteur" }), [{ id: "a", actif: false }]),
    ).toMatchObject({ ok: false, raison: "interdit" });
    expect(
      await enregistrerChoixEvenements(deps(e, { sql: false }), [{ id: "a", actif: false }]),
    ).toMatchObject({ ok: false, raison: "non_configure" });
    expect(ecritures(e)).toHaveLength(0);
  });

  it("table absente : migration_absente et rien n'est écrit", async () => {
    const e = base({ table: false });
    const r = await enregistrerChoixEvenements(deps(e), [{ id: "a", actif: false }]);
    expect(r).toMatchObject({ ok: false, raison: "migration_absente" });
    expect(ecritures(e)).toHaveLength(0);
  });

  it("table présente : un seul envoi, rattaché à l'organisation de la session", async () => {
    const e = base();
    const r = await enregistrerChoixEvenements(deps(e), [
      { id: "a", actif: false },
      { id: "b", actif: true },
      { id: "a", actif: true },
    ]);
    expect(r).toEqual({ ok: true, enregistres: 2 });
    expect(ecritures(e)).toHaveLength(1);
    expect(ecritures(e)[0]?.valeurs).toEqual([ORG, ["a", "b"], [true, true]]);
  });

  it("revérifie la table quand elle était absente puis ajoutée", async () => {
    const sans = base({ table: false });
    await enregistrerChoixEvenements(deps(sans), [{ id: "a", actif: false }]);
    const avec = base();
    const r = await enregistrerChoixEvenements(deps(avec), [{ id: "a", actif: false }]);
    expect(r.ok).toBe(true);
  });
});
