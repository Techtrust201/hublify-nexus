import { beforeEach, describe, expect, it } from "vitest";
import { DROITS_PAR_ROLE, type RoleId } from "@/auth/permissions";
import type { DepsEtat } from "@/data/etat-distant";
import { lireHeuresArrivee } from "@/data/heures-arrivee-serveur";
import {
  enregistrerModeleRegle,
  lireModelesRegles,
  supprimerModeleRegle,
} from "@/data/modeles-regles-serveur";
import { oublierSchemaPromotions } from "@/data/promotions-auto-serveur";
import { modeleDepuisSaisie } from "@/lib/modeles-regles";
import type { Sql } from "@/lib/sql";

const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";

function base(o: { pret?: boolean; modeles?: unknown[]; nombre?: number; biens?: unknown[] } = {}) {
  const appels: { texte: string; valeurs: unknown[] }[] = [];
  const query = (texte: string, valeurs: unknown[] = []) => {
    appels.push({ texte, valeurs });
    if (texte.includes("information_schema"))
      return Promise.resolve([{ n: o.pret === false ? 0 : 3 }]);
    if (texte.includes("select id, nom, contenu")) return Promise.resolve(o.modeles ?? []);
    if (texte.includes("select count(*)")) return Promise.resolve([{ n: o.nombre ?? 0 }]);
    if (texte.includes("fiche ->>")) return Promise.resolve(o.biens ?? []);
    return Promise.resolve([]);
  };
  return { tag: Object.assign(async () => [], { query }) as unknown as Sql, appels };
}

function deps(
  e: ReturnType<typeof base>,
  o: { connecte?: boolean; roleId?: RoleId } = {},
): DepsEtat {
  const roleId = o.roleId ?? "gestionnaire";
  return {
    sessionOrg: async () =>
      o.connecte === false
        ? null
        : { orgId: ORG, orgType: "gestionnaire", roleId, droits: [...DROITS_PAR_ROLE[roleId]] },
    sql: () => e.tag,
  };
}

const modele = (() => {
  const v = modeleDepuisSaisie(
    {
      mode: "fixe",
      prixFixe: 80,
      pourcentage: null,
      unite: "%",
      montant: null,
      sejourMinimum: 4,
      couleur: "#e88fb6",
      type: "perso",
      debut: "2026-11-05",
      depart: "2026-11-09",
    },
    "Salon",
    "mr-1",
  );
  if (!v.ok) throw new Error("modèle");
  return v.valeur;
})();

beforeEach(() => oublierSchemaPromotions());

describe("lireModelesRegles", () => {
  it("vide et indisponible sans la 037", async () => {
    expect(await lireModelesRegles(deps(base({ pret: false })))).toEqual({
      ok: true,
      disponible: false,
      modeles: [],
    });
  });
  it("lit les modèles du compte et ignore une ligne illisible", async () => {
    const e = base({
      modeles: [
        { id: "mr-1", nom: "Salon", contenu: modele.contenu },
        { id: "mr-2", nom: "Cassé", contenu: { mode: "fixe", prixFixe: -4 } },
      ],
    });
    const r = await lireModelesRegles(deps(e));
    expect(r).toEqual({ ok: true, disponible: true, modeles: [modele] });
    expect(e.appels.at(-1)?.valeurs).toEqual([ORG]);
  });
  it("refuse sans session", async () => {
    expect((await lireModelesRegles(deps(base(), { connecte: false }))).ok).toBe(false);
  });
});

describe("enregistrerModeleRegle / supprimerModeleRegle", () => {
  it("écrit le modèle sans date ni logement, pour le compte de la session", async () => {
    const e = base();
    expect(await enregistrerModeleRegle(deps(e), modele)).toEqual({ ok: true });
    const w = e.appels.find((a) => a.texte.includes("insert into public.modeles_regles"));
    expect(w?.valeurs.slice(0, 3)).toEqual([ORG, "mr-1", "Salon"]);
    expect(String(w?.valeurs[3])).not.toContain("2026-11");
  });
  it("refuse sans la 037, sans droit finances, ou au-delà de la limite", async () => {
    expect(await enregistrerModeleRegle(deps(base({ pret: false })), modele)).toMatchObject({
      raison: "migration_absente",
    });
    expect(
      await enregistrerModeleRegle(deps(base(), { roleId: "prestataire" }), modele),
    ).toMatchObject({ raison: "interdit" });
    expect(await enregistrerModeleRegle(deps(base({ nombre: 100 })), modele)).toMatchObject({
      raison: "trop_de_modeles",
    });
  });
  it("supprime un modèle du compte", async () => {
    const e = base();
    expect(await supprimerModeleRegle(deps(e), "mr-1")).toEqual({ ok: true });
    const d = e.appels.find((a) => a.texte.includes("delete from public.modeles_regles"));
    expect(d?.valeurs).toEqual([ORG, "mr-1"]);
    expect(
      await supprimerModeleRegle(deps(base(), { roleId: "prestataire" }), "mr-1"),
    ).toMatchObject({
      raison: "interdit",
    });
  });
});

describe("lireHeuresArrivee : heure d'arrivée de la fiche lieu", () => {
  it("ne renvoie que les heures valides, par logement", async () => {
    const e = base({
      biens: [
        { id: "a", heure: "17:30" },
        { id: "b", heure: " 09:05 " },
        { id: "c", heure: "25:00" },
        { id: "d", heure: "tard" },
        { id: "e", heure: null },
      ],
    });
    expect(await lireHeuresArrivee(deps(e))).toEqual({
      ok: true,
      heures: { a: "17:30", b: "09:05" },
    });
    expect(e.appels[0]?.valeurs).toEqual([ORG]);
  });
  it("vide sans le droit de lire les fiches ; refuse sans session", async () => {
    expect(await lireHeuresArrivee(deps(base(), { roleId: "prestataire" }))).toEqual({
      ok: true,
      heures: {},
    });
    expect((await lireHeuresArrivee(deps(base(), { connecte: false }))).ok).toBe(false);
  });
});
