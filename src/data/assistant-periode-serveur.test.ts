import { beforeEach, describe, expect, it } from "vitest";
import { DROITS_PAR_ROLE, type DroitId } from "@/auth/permissions";
import {
  appliquerAssistantPeriode,
  lireJoursPreparation,
  oublierSchemaPreparation,
} from "@/data/assistant-periode-serveur";
import { oublierSchemaNoteBlocage } from "@/data/blocage-serveur";
import type { DepsEtat } from "@/data/etat-distant";
import type { Sql } from "@/lib/sql";

const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";

type Nuit = { bien_id: string; jour: string; motif: string };
type Resa = { bien_id: string; occupant: string; arrivee: string; depart: string; statut?: string };

function base(
  options: {
    nuits?: Nuit[];
    dossiers?: Resa[];
    calendrier?: Resa[];
    biens?: { id: string; nom: string }[];
    colonnePreparation?: boolean;
  } = {},
) {
  const appels: { texte: string; valeurs: unknown[] }[] = [];
  const biens = options.biens ?? [
    { id: "b1", nom: "Croisette" },
    { id: "b2", nom: "Forville" },
    { id: "b3", nom: "Californie" },
  ];
  const query = (texte: string, valeurs: unknown[] = []) => {
    appels.push({ texte, valeurs });
    if (texte.includes("information_schema")) {
      const preparation = texte.includes("jours_preparation");
      return Promise.resolve([{ n: preparation && options.colonnePreparation === false ? 0 : 1 }]);
    }
    if (texte.includes("from public.biens") && texte.includes("jours_preparation")) {
      return Promise.resolve([{ id: "b1", jours_preparation: 2 }]);
    }
    if (texte.includes("from public.biens")) {
      const ids = valeurs[1] as string[];
      return Promise.resolve(biens.filter((b) => ids.includes(b.id)));
    }
    if (texte.includes("from public.dates_bloquees")) {
      const ids = valeurs[1] as string[];
      const [debut, fin] = [String(valeurs[2]), String(valeurs[3])];
      return Promise.resolve(
        (options.nuits ?? []).filter(
          (n) => ids.includes(n.bien_id) && n.jour >= debut && n.jour <= fin,
        ),
      );
    }
    if (texte.includes("from public.reservations_dossier") && !texte.includes("reservations_cal")) {
      return Promise.resolve(options.dossiers ?? []);
    }
    if (texte.includes("from public.reservations_cal")) {
      return Promise.resolve(options.calendrier ?? []);
    }
    return Promise.resolve([]);
  };
  const tag = Object.assign(async () => [], { query }) as unknown as Sql;
  return { tag, appels };
}

function deps(
  espion: ReturnType<typeof base>,
  options: { droits?: readonly DroitId[]; connecte?: boolean } = {},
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
    sql: () => espion.tag,
  };
}

const SAISIE = {
  bienIds: ["b1", "b2", "b3"],
  type: "bail",
  debut: "2027-01-01",
  fin: "2027-01-10",
  reste: "autre",
  preparation: 2,
};

const ecriture = (e: ReturnType<typeof base>) =>
  e.appels.find((a) => /insert into public\.dates_bloquees/.test(a.texte));

beforeEach(() => {
  oublierSchemaNoteBlocage();
  oublierSchemaPreparation();
});

describe("appliquerAssistantPeriode", () => {
  it("refuse sans session ou sans droit d'écrire les dates", async () => {
    const e = base();
    expect(await appliquerAssistantPeriode(deps(e, { connecte: false }), SAISIE)).toMatchObject({
      ok: false,
      raison: "non_authentifie",
    });
    expect(
      await appliquerAssistantPeriode(deps(e, { droits: ["voir-reservations"] }), SAISIE),
    ).toMatchObject({ ok: false, raison: "interdit" });
    expect(ecriture(e)).toBeUndefined();
  });

  it("refuse un logement d'une autre organisation", async () => {
    const e = base({ biens: [{ id: "b1", nom: "Croisette" }] });
    expect(await appliquerAssistantPeriode(deps(e), SAISIE)).toMatchObject({
      ok: false,
      raison: "introuvable",
    });
    expect(ecriture(e)).toBeUndefined();
  });

  it("refuse une saisie invalide", async () => {
    const e = base();
    expect(await appliquerAssistantPeriode(deps(e), { ...SAISIE, preparation: 99 })).toMatchObject({
      ok: false,
      raison: "invalide",
    });
  });

  it("trois logements en un passage : bail, préparation et saisonnier, en une requête", async () => {
    const e = base();
    const r = await appliquerAssistantPeriode(deps(e), SAISIE);
    expect(r).toMatchObject({
      ok: true,
      logements: 3,
      nuitsPeriode: 10,
      preparation: 2,
      reste: "saisonnier",
      preparationEnregistree: true,
    });
    const w = ecriture(e);
    expect(w).toBeDefined();
    if (!w) return;
    const [, , , , ids, biens, jours, motifs] = w.valeurs as string[][];
    expect(new Set(biens)).toEqual(new Set(["b1", "b2", "b3"]));
    // Une nuit par logement et par jour, jamais deux.
    const cles = biens!.map((b, i) => `${b}|${jours![i]}`);
    expect(new Set(cles).size).toBe(cles.length);
    const motifDe = (b: string, j: string) => motifs![cles.indexOf(`${b}|${j}`)];
    for (const b of ["b1", "b2", "b3"]) {
      expect(motifDe(b, "2027-01-10")).toBe("Ouverture BAIL");
      expect(motifDe(b, "2027-01-11")).toBe("Préparation");
      expect(motifDe(b, "2027-01-12")).toBe("Préparation");
      expect(motifDe(b, "2027-01-13")).toBe("Ouverture SAISON");
    }
    expect(ids!.find((x) => x.startsWith("prep-b1-2027-01-11"))).toBeTruthy();
    // Mémorisation du temps de préparation dans la même requête.
    expect(w.texte).toMatch(/update public\.biens set jours_preparation/);
    expect(w.valeurs[8]).toBe(2);
    // Garde : seules les périodes et préparations peuvent être remplacées.
    expect(w.texte).toMatch(/where public\.dates_bloquees\.motif = any\(\$4::text\[\]\)/);
    expect(w.valeurs[3]).toEqual([
      "Ouverture",
      "Ouverture BAIL",
      "Ouverture SAISON",
      "Préparation",
    ]);
  });

  it("refuse tout si un seul logement a une réservation sur la période", async () => {
    const e = base({
      dossiers: [
        {
          bien_id: "b2",
          occupant: "Sophie Martin",
          arrivee: "2027-01-05",
          depart: "2027-01-08",
          statut: "Confirmé",
        },
      ],
    });
    const r = await appliquerAssistantPeriode(deps(e), SAISIE);
    expect(r).toMatchObject({ ok: false, raison: "chevauchement" });
    if (!r.ok) expect(r.message).toMatch(/Forville.*Sophie Martin.*Rien n'a été modifié/);
    expect(ecriture(e)).toBeUndefined();
  });

  it("ignore une réservation annulée", async () => {
    const e = base({
      dossiers: [
        {
          bien_id: "b2",
          occupant: "X",
          arrivee: "2027-01-05",
          depart: "2027-01-08",
          statut: "Annulé",
        },
      ],
    });
    expect((await appliquerAssistantPeriode(deps(e), SAISIE)).ok).toBe(true);
  });

  it("refuse si la préparation tombe sur une réservation du calendrier", async () => {
    const e = base({
      calendrier: [
        { bien_id: "b3", occupant: "Airbnb", arrivee: "2027-01-12", depart: "2027-01-14" },
      ],
    });
    expect(await appliquerAssistantPeriode(deps(e), SAISIE)).toMatchObject({
      ok: false,
      raison: "chevauchement",
    });
  });

  it("refuse si la période recouvre un blocage à motif libre", async () => {
    const e = base({ nuits: [{ bien_id: "b1", jour: "2027-01-03", motif: "Travaux" }] });
    const r = await appliquerAssistantPeriode(deps(e), SAISIE);
    expect(r).toMatchObject({ ok: false, raison: "chevauchement" });
    if (!r.ok) expect(r.message).toMatch(/Croisette.*bloqué \(Travaux\)/);
  });

  it("fonctionne sans la migration 029 (rien n'est mémorisé)", async () => {
    const e = base({ colonnePreparation: false });
    const r = await appliquerAssistantPeriode(deps(e), SAISIE);
    expect(r).toMatchObject({ ok: true, preparationEnregistree: false });
    expect(ecriture(e)?.texte).not.toMatch(/jours_preparation/);
  });

  it("supprime les anciennes périodes de la zone qui ne sont plus réécrites", async () => {
    const e = base({
      nuits: [{ bien_id: "b1", jour: "2027-01-13", motif: "Préparation" }],
    });
    await appliquerAssistantPeriode(deps(e), {
      ...SAISIE,
      bienIds: ["b1"],
      reste: "rien",
      preparation: 0,
      fin: "2027-01-20",
    });
    // 13 janvier : réécrit en bail (pas supprimé).
    const w = ecriture(e)!;
    expect(w.valeurs[2]).toEqual([]);
    const jours = w.valeurs[6] as string[];
    expect(jours).toContain("2027-01-13");
  });
});

describe("lireJoursPreparation", () => {
  it("renvoie le temps mémorisé par logement", async () => {
    const e = base();
    expect(await lireJoursPreparation(deps(e))).toEqual({ ok: true, parBien: { b1: 2 } });
  });
  it("vide tant que la 029 n'est pas appliquée", async () => {
    const e = base({ colonnePreparation: false });
    expect(await lireJoursPreparation(deps(e))).toEqual({ ok: true, parBien: {} });
  });
});
