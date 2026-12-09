import { describe, expect, it, vi } from "vitest";
import { creerMagasinAjustements, type DistantAjustements } from "@/data/ajustements-tarif-client";
import type { ResultatAjustement } from "@/data/ajustements-tarif-serveur";

const saisie = { bienIds: ["a"], debut: "2027-05-13", fin: "2027-05-14", pourcentage: -10 };

function distant(s: Partial<DistantAjustements> = {}): DistantAjustements {
  return {
    lire: vi.fn(async () => ({
      ok: true as const,
      parBien: { a: { "2027-05-20": 5 } },
      enregistrable: true,
    })),
    ecrire: vi.fn(async () => ({ ok: true as const, logements: 1, nuits: 2 })),
    ...s,
  };
}

describe("magasin des ajustements", () => {
  it("charge une fois par compte", async () => {
    const d = distant();
    const m = creerMagasinAjustements(d);
    await m.charger("o");
    await m.charger("o");
    expect(d.lire).toHaveBeenCalledTimes(1);
    expect(m.lire().parBien).toEqual({ a: { "2027-05-20": 5 } });
  });

  it("affiche tout de suite (198 € → 178 € sans attendre), puis enregistre", async () => {
    let fin!: () => void;
    const d = distant({
      ecrire: vi.fn(
        () =>
          new Promise<ResultatAjustement>((r) => {
            fin = () => r({ ok: true, logements: 1, nuits: 2 });
          }),
      ),
    });
    const m = creerMagasinAjustements(d);
    await m.charger("o");
    const p = m.appliquer(saisie);
    expect(m.lire().parBien["a"]).toEqual({
      "2027-05-13": -10,
      "2027-05-14": -10,
      "2027-05-20": 5,
    });
    fin();
    expect(await p).toEqual({ ok: true });
  });

  it("refus ou coupure : retour arrière avec message", async () => {
    const m = creerMagasinAjustements(
      distant({
        ecrire: vi.fn(async () => ({
          ok: false as const,
          raison: "migration_absente" as const,
          message: "plus tard",
        })),
      }),
    );
    await m.charger("o");
    expect(await m.appliquer(saisie)).toEqual({ ok: false, message: "plus tard" });
    expect(m.lire().parBien).toEqual({ a: { "2027-05-20": 5 } });
    expect(m.lire().enregistrable).toBe(false);
    const c = creerMagasinAjustements(
      distant({ ecrire: vi.fn(async () => Promise.reject(new Error("x"))) }),
    );
    expect((await c.appliquer(saisie)).ok).toBe(false);
    expect(c.lire().parBien).toEqual({});
    expect((await c.appliquer({ ...saisie, bienIds: [] })).ok).toBe(false);
  });
});
