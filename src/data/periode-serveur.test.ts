import { beforeEach, describe, expect, it } from "vitest";
import { DROITS_PAR_ROLE, type DroitId } from "@/auth/permissions";
import { oublierSchemaNoteBlocage } from "@/data/blocage-serveur";
import type { DepsEtat } from "@/data/etat-distant";
import { redimensionnerPeriode } from "@/data/periode-serveur";
import type { Sql } from "@/lib/sql";

const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const jour = (n: number) => `2026-12-${String(n).padStart(2, "0")}`;

type Nuit = { jour: string; motif: string; note: string | null };
type Dossier = { occupant: string; arrivee: string; depart: string; statut: string };
type Cal = { occupant: string; arrivee: string; depart: string };

function base(options: {
  nuits?: Nuit[];
  dossiers?: Dossier[];
  calendrier?: Cal[];
  bienExiste?: boolean;
  colonneNote?: boolean;
}) {
  const appels: { texte: string; valeurs: unknown[] }[] = [];
  const nuits = options.nuits ?? [];
  const query = (texte: string, valeurs: unknown[] = []) => {
    appels.push({ texte, valeurs });
    if (texte.includes("information_schema")) {
      return Promise.resolve([{ n: options.colonneNote === false ? 0 : 1 }]);
    }
    if (texte.includes("from public.biens")) {
      return Promise.resolve(options.bienExiste === false ? [] : [{ "?column?": 1 }]);
    }
    if (texte.includes("from public.dates_bloquees")) {
      const debut = String(valeurs[2]);
      const fin = String(valeurs[3]);
      return Promise.resolve(nuits.filter((n) => n.jour >= debut && n.jour <= fin));
    }
    if (texte.includes("from public.reservations_dossier") && !texte.includes("reservations_cal")) {
      const debut = String(valeurs[2]);
      const fin = String(valeurs[3]);
      return Promise.resolve(
        (options.dossiers ?? []).filter(
          (r) => r.statut !== "Annulé" && r.arrivee <= fin && r.depart > debut,
        ),
      );
    }
    if (texte.includes("from public.reservations_cal")) {
      const debut = String(valeurs[2]);
      const fin = String(valeurs[3]);
      return Promise.resolve(
        (options.calendrier ?? []).filter((r) => r.arrivee <= fin && r.depart > debut),
      );
    }
    return Promise.resolve([]);
  };
  const tag = Object.assign(async () => [], { query }) as unknown as Sql;
  return { tag, appels };
}

function deps(
  espion: ReturnType<typeof base>,
  options: { droits?: readonly DroitId[]; connecte?: boolean; sql?: boolean } = {},
): DepsEtat {
  return {
    sessionOrg: async () =>
      options.connecte === false
        ? null
        : {
            orgId: ORG,
            orgType: "gestionnaire",
            roleId: "gestionnaire",
            droits: [...(options.droits ?? DROITS_PAR_ROLE.gestionnaire)],
            email: "contact@tech-trust.fr",
            prenom: "Hugo",
            nom: "Portier",
          },
    sql: () => (options.sql === false ? null : espion.tag),
  };
}

const travaux = (de: number, a: number, note: string | null = null): Nuit[] =>
  Array.from({ length: a - de + 1 }, (_, i) => ({ jour: jour(de + i), motif: "Travaux", note }));

const saisie = (fin: number, extra: Record<string, unknown> = {}) => ({
  bienId: "bien-1",
  genre: "blocage",
  motif: "Travaux",
  debutPrecedent: jour(10),
  finPrecedent: jour(12),
  debut: jour(10),
  fin: jour(fin),
  ...extra,
});

const ecritures = (e: ReturnType<typeof base>) =>
  e.appels.filter((a) => /insert into public\.dates_bloquees/.test(a.texte));

beforeEach(() => oublierSchemaNoteBlocage());

describe("redimensionnerPeriode : accès", () => {
  it("refuse sans session, sans droit d'écriture ou sans base", async () => {
    const e = base({ nuits: travaux(10, 12) });
    expect(await redimensionnerPeriode(deps(e, { connecte: false }), saisie(14))).toMatchObject({
      ok: false,
      raison: "non_authentifie",
    });
    expect(
      await redimensionnerPeriode(deps(e, { droits: ["voir-reservations"] }), saisie(14)),
    ).toMatchObject({ ok: false, raison: "interdit" });
    expect(await redimensionnerPeriode(deps(e, { sql: false }), saisie(14))).toMatchObject({
      ok: false,
      raison: "non_configure",
    });
    expect(ecritures(e)).toEqual([]);
  });

  it("refuse une saisie invalide, un logement d'une autre organisation", async () => {
    const e = base({ nuits: travaux(10, 12) });
    expect(await redimensionnerPeriode(deps(e), saisie(12))).toMatchObject({
      ok: false,
      raison: "invalide",
    });
    const autre = base({ nuits: travaux(10, 12), bienExiste: false });
    expect(await redimensionnerPeriode(deps(autre), saisie(14))).toMatchObject({
      ok: false,
      raison: "introuvable",
    });
    expect(ecritures(e)).toEqual([]);
    expect(ecritures(autre)).toEqual([]);
  });
});

describe("redimensionnerPeriode : période d'origine", () => {
  it("refuse si une nuit de la période d'origine manque ou a un autre motif", async () => {
    const trouee = base({ nuits: [...travaux(10, 10), ...travaux(12, 12)] });
    expect(await redimensionnerPeriode(deps(trouee), saisie(14))).toMatchObject({
      ok: false,
      raison: "introuvable",
    });
    const autreMotif = base({
      nuits: [...travaux(10, 11), { jour: jour(12), motif: "Peinture", note: null }],
    });
    expect(await redimensionnerPeriode(deps(autreMotif), saisie(14))).toMatchObject({
      ok: false,
      raison: "introuvable",
    });
    expect(ecritures(trouee)).toEqual([]);
  });
});

describe("redimensionnerPeriode : garde-fous", () => {
  it("refuse d'allonger sur une réservation du dossier (arrivée comptée)", async () => {
    const e = base({
      nuits: travaux(10, 12),
      dossiers: [
        { occupant: "Sophie Martin", arrivee: jour(15), depart: jour(18), statut: "Confirmé" },
      ],
    });
    const r = await redimensionnerPeriode(deps(e), saisie(15));
    expect(r).toMatchObject({ ok: false, raison: "chevauchement" });
    if (!r.ok) expect(r.message).toContain("Sophie Martin");
    expect(ecritures(e)).toEqual([]);
  });

  it("refuse sur une réservation du calendrier", async () => {
    const e = base({
      nuits: travaux(10, 12),
      calendrier: [{ occupant: "Airbnb", arrivee: jour(13), depart: jour(14) }],
    });
    expect(await redimensionnerPeriode(deps(e), saisie(14))).toMatchObject({
      ok: false,
      raison: "chevauchement",
    });
  });

  it("ignore une réservation annulée et accepte de finir le jour du départ", async () => {
    const e = base({
      nuits: travaux(10, 12),
      dossiers: [{ occupant: "Annulée", arrivee: jour(13), depart: jour(16), statut: "Annulé" }],
      calendrier: [{ occupant: "Jean", arrivee: jour(2), depart: jour(10) }],
    });
    // Le départ de Jean (10) est libre : la période commence déjà le 10.
    const r = await redimensionnerPeriode(deps(e), saisie(15, { debut: jour(10) }));
    expect(r.ok).toBe(true);
  });

  it("refuse d'allonger sur les nuits d'une autre période", async () => {
    const e = base({
      nuits: [...travaux(10, 12), ...travaux(15, 16).map((n) => ({ ...n, motif: "Peinture" }))],
    });
    const r = await redimensionnerPeriode(deps(e), saisie(15));
    expect(r).toMatchObject({ ok: false, raison: "occupe" });
    if (!r.ok) expect(r.message).toContain("15 déc.");
    expect(ecritures(e)).toEqual([]);
  });
});

describe("redimensionnerPeriode : écriture", () => {
  it("allonge : un seul ordre SQL, nuits ajoutées avec la note recopiée", async () => {
    const e = base({ nuits: travaux(10, 12, "Salon") });
    const r = await redimensionnerPeriode(deps(e), saisie(14));
    expect(r).toEqual({
      ok: true,
      bienId: "bien-1",
      genre: "blocage",
      motif: "Travaux",
      debut: jour(10),
      fin: jour(14),
      nuits: 5,
    });
    const [ecriture] = ecritures(e);
    expect(ecritures(e)).toHaveLength(1);
    expect(ecriture?.texte).toMatch(/^\s*with retirees as \(\s*delete from public\.dates_bloquees/);
    expect(ecriture?.valeurs).toEqual([
      ORG,
      "bien-1",
      [],
      ["Travaux"],
      ["blk-bien-1-2026-12-13", "blk-bien-1-2026-12-14"],
      [jour(13), jour(14)],
      "Travaux",
      "Salon",
    ]);
  });

  it("raccourcit : supprime les nuits sorties, sans en ajouter", async () => {
    const e = base({ nuits: travaux(10, 12) });
    const r = await redimensionnerPeriode(deps(e), saisie(12, { fin: jour(11) }));
    expect(r).toMatchObject({ ok: true, fin: jour(11), nuits: 2 });
    const [ecriture] = ecritures(e);
    expect(ecriture?.valeurs[2]).toEqual([jour(12)]);
    expect(ecriture?.valeurs[4]).toEqual([]);
  });

  it("déplace le début d'une période de bail avec le préfixe « ouv » et le motif d'origine", async () => {
    const nuitsBail: Nuit[] = [10, 11, 12].map((n) => ({
      jour: jour(n),
      motif: "Ouverture BAIL",
      note: null,
    }));
    const e = base({ nuits: nuitsBail });
    const r = await redimensionnerPeriode(deps(e), {
      bienId: "bien-1",
      genre: "ouverture",
      motif: "ouverture bail",
      debutPrecedent: jour(10),
      finPrecedent: jour(12),
      debut: jour(8),
      fin: jour(12),
    });
    expect(r).toMatchObject({ ok: true, motif: "Ouverture BAIL", debut: jour(8), nuits: 5 });
    const [ecriture] = ecritures(e);
    expect(ecriture?.valeurs[4]).toEqual(["ouv-bien-1-2026-12-08", "ouv-bien-1-2026-12-09"]);
    expect(ecriture?.valeurs[6]).toBe("Ouverture BAIL");
  });

  it("sans la colonne « note » (migration 028 absente), écrit sans note", async () => {
    const e = base({ nuits: travaux(10, 12), colonneNote: false });
    const r = await redimensionnerPeriode(deps(e), saisie(13));
    expect(r.ok).toBe(true);
    const [ecriture] = ecritures(e);
    expect(ecriture?.texte).not.toMatch(/\bnote\b/);
    expect(ecriture?.valeurs).toHaveLength(7);
  });
});
