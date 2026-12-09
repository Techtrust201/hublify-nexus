import { describe, expect, it } from "vitest";
import { DROITS_PAR_ROLE, type DroitId } from "@/auth/permissions";
import { retirerPeriode } from "@/data/assistant-periode-serveur";
import type { DepsEtat } from "@/data/etat-distant";
import { validerRetraitPeriode } from "@/lib/assistant-periode";
import type { Sql } from "@/lib/sql";

// Écarts lot 3 : bouton « Retirer » d'une période (assistant « Définir période de location »).
const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";

function espion(options: { supprimees?: number; bien?: boolean } = {}) {
  const appels: { texte: string; valeurs: unknown[] }[] = [];
  const query = (texte: string, valeurs: unknown[] = []) => {
    appels.push({ texte, valeurs });
    if (texte.includes("from public.biens")) {
      return Promise.resolve(options.bien === false ? [] : [{ nom: "Croisette" }]);
    }
    if (texte.includes("delete from public.dates_bloquees")) {
      return Promise.resolve(
        Array.from({ length: options.supprimees ?? 12 }, (_, i) => ({ jour: `j${i}` })),
      );
    }
    return Promise.resolve([]);
  };
  return { tag: Object.assign(async () => [], { query }) as unknown as Sql, appels };
}

function deps(e: ReturnType<typeof espion>, droits?: readonly DroitId[]): DepsEtat {
  return {
    sessionOrg: async () => ({
      orgId: ORG,
      orgType: "gestionnaire",
      roleId: "gestionnaire",
      droits: [...(droits ?? DROITS_PAR_ROLE.gestionnaire)],
      email: "contact@tech-trust.fr",
      prenom: "Hugo",
      nom: "Portier",
    }),
    sql: () => e.tag,
  };
}

const SAISIE = {
  bienId: "b1",
  type: "bail" as const,
  debut: "2026-09-01",
  fin: "2027-05-05",
  preparation: 2,
};

describe("validerRetraitPeriode", () => {
  it("bail : motifs « Ouverture » et « Ouverture BAIL », préparation le lendemain de la fin", () => {
    const v = validerRetraitPeriode(SAISIE);
    expect(v).toEqual({
      ok: true,
      valeur: {
        bienId: "b1",
        motifs: ["Ouverture", "Ouverture BAIL"],
        debut: "2026-09-01",
        fin: "2027-05-05",
        preparation: { debut: "2027-05-06", fin: "2027-05-07" },
      },
    });
  });

  it("saisonnier sans préparation", () => {
    const v = validerRetraitPeriode({ ...SAISIE, type: "saisonnier", preparation: 0 });
    expect(v.ok && v.valeur.motifs).toEqual(["Ouverture SAISON"]);
    expect(v.ok && v.valeur.preparation).toBeNull();
  });

  it("refuse dates inversées, type inconnu et préparation hors bornes", () => {
    expect(validerRetraitPeriode({ ...SAISIE, fin: "2026-08-01" }).ok).toBe(false);
    expect(validerRetraitPeriode({ ...SAISIE, type: "x" as never }).ok).toBe(false);
    expect(validerRetraitPeriode({ ...SAISIE, preparation: 31 }).ok).toBe(false);
    expect(validerRetraitPeriode({ ...SAISIE, bienId: " " }).ok).toBe(false);
  });
});

describe("retirerPeriode", () => {
  it("supprime la période et sa préparation, seulement ces motifs", async () => {
    const e = espion();
    const r = await retirerPeriode(deps(e), SAISIE);
    expect(r).toEqual({
      ok: true,
      nuitsRetirees: 12,
      message: "Période retirée : Croisette · Bail (01 septembre 2026 → 05 mai 2027)",
    });
    const sup = e.appels.find((a) => a.texte.includes("delete from public.dates_bloquees"));
    expect(sup?.valeurs).toEqual([
      ORG,
      "b1",
      "2026-09-01",
      "2027-05-05",
      ["Ouverture", "Ouverture BAIL"],
      "2027-05-06",
      "2027-05-07",
      "Préparation",
    ]);
  });

  it("période déjà retirée : message clair", async () => {
    const r = await retirerPeriode(deps(espion({ supprimees: 0 })), SAISIE);
    expect(r).toMatchObject({ ok: false, raison: "introuvable" });
  });

  it("logement d'une autre organisation : refus sans suppression", async () => {
    const e = espion({ bien: false });
    const r = await retirerPeriode(deps(e), SAISIE);
    expect(r).toMatchObject({ ok: false, raison: "introuvable" });
    expect(e.appels.some((a) => a.texte.includes("delete"))).toBe(false);
  });

  it("sans droit d'écrire les dates bloquées : refus", async () => {
    const e = espion();
    const r = await retirerPeriode(deps(e, []), SAISIE);
    expect(r).toMatchObject({ ok: false, raison: "interdit" });
    expect(e.appels).toEqual([]);
  });
});
