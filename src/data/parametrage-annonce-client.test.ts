import { describe, expect, it, vi } from "vitest";
import {
  creerMagasinParametrage,
  type DistantParametrage,
} from "@/data/parametrage-annonce-client";
import type { ResultatParametrage } from "@/data/parametrage-annonce-serveur";

function distant(surcharge: Partial<DistantParametrage> = {}) {
  return {
    lire: vi.fn(async () => ({ ok: true as const, parBien: {}, enregistrable: true })),
    ecrire: vi.fn(async (s: { bienIds: string[] }) => ({
      ok: true as const,
      logements: s.bienIds.length,
    })),
    recharger: vi.fn(async () => {}),
    ...surcharge,
  } as DistantParametrage & {
    lire: ReturnType<typeof vi.fn>;
    ecrire: ReturnType<typeof vi.fn>;
    recharger: ReturnType<typeof vi.fn>;
  };
}

describe("magasin du paramétrage de l'annonce", () => {
  it("charge le compte une fois, sauf si on force ; un autre compte repart de zéro", async () => {
    const d = distant({
      lire: vi.fn(async () => ({
        ok: true as const,
        enregistrable: true,
        parBien: { a: { sejourMinimum: 2, majorationsJour: {} } },
      })),
    });
    const m = creerMagasinParametrage(d);
    await m.charger("org-1");
    await m.charger("org-1");
    expect(d.lire).toHaveBeenCalledTimes(1);
    expect(m.lire().parBien["a"]?.sejourMinimum).toBe(2);
    const autre = m.charger("org-2");
    expect(m.lire()).toEqual({ parBien: {}, charge: false, enregistrable: false });
    await autre;
    expect(d.lire).toHaveBeenCalledTimes(2);
  });

  it("affiche le changement tout de suite, puis l'enregistre (sans Appliquer)", async () => {
    let fin!: () => void;
    const d = distant({
      ecrire: vi.fn(
        () =>
          new Promise<ResultatParametrage>((r) => {
            fin = () => r({ ok: true as const, logements: 2 });
          }),
      ),
    });
    const m = creerMagasinParametrage(d);
    await m.charger("org-1");
    const p = m.enregistrer({ bienIds: ["a", "b"], majorations: { samedi: 20, dimanche: 20 } });
    expect(m.lire().parBien["a"]?.majorationsJour).toEqual({ samedi: 20, dimanche: 20 });
    expect(m.lire().parBien["b"]?.majorationsJour).toEqual({ samedi: 20, dimanche: 20 });
    fin();
    expect(await p).toEqual({ ok: true });
    expect(d.recharger).not.toHaveBeenCalled();
  });

  it("tarif standard : recharge la session (baseNuit)", async () => {
    const d = distant();
    const m = creerMagasinParametrage(d);
    expect(await m.enregistrer({ bienIds: ["a"], tarifStandard: 150 })).toEqual({ ok: true });
    expect(d.recharger).toHaveBeenCalledTimes(1);
    expect(m.lire().parBien).toEqual({});
  });

  it("refus du serveur ou coupure : l'écran revient en arrière avec un message", async () => {
    const d = distant({
      ecrire: vi.fn(async () => ({
        ok: false as const,
        raison: "interdit" as const,
        message: "Vous n'avez pas le droit de modifier les tarifs.",
      })),
    });
    const m = creerMagasinParametrage(d);
    expect(await m.enregistrer({ bienIds: ["a"], sejourMinimum: 3 })).toEqual({
      ok: false,
      message: "Vous n'avez pas le droit de modifier les tarifs.",
    });
    expect(m.lire().parBien["a"]).toBeUndefined();

    const coupe = creerMagasinParametrage(
      distant({ ecrire: vi.fn(async () => Promise.reject(new Error("x"))) }),
    );
    const r = await coupe.enregistrer({ bienIds: ["a"], sejourMinimum: 3 });
    expect(r.ok).toBe(false);
    expect(coupe.lire().parBien["a"]).toBeUndefined();
  });

  it("migration absente : non enregistrable", async () => {
    const d = distant({
      ecrire: vi.fn(async () => ({
        ok: false as const,
        raison: "migration_absente" as const,
        message: "plus tard",
      })),
    });
    const m = creerMagasinParametrage(d);
    await m.charger("org-1");
    await m.enregistrer({ bienIds: ["a"], sejourMinimum: 2 });
    expect(m.lire().enregistrable).toBe(false);
  });

  it("aucun logement coché : rien n'est envoyé", async () => {
    const d = distant();
    const m = creerMagasinParametrage(d);
    expect((await m.enregistrer({ bienIds: [], sejourMinimum: 2 })).ok).toBe(false);
    expect(d.ecrire).not.toHaveBeenCalled();
  });
});
