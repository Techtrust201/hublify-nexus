import { describe, expect, it, vi } from "vitest";
import { creerMagasinChoix, type Distant } from "@/data/evenements-speciaux-client";

function distant(surcharge: Partial<Distant> = {}): Distant & {
  lire: ReturnType<typeof vi.fn>;
  ecrire: ReturnType<typeof vi.fn>;
} {
  return {
    lire: vi.fn(async () => ({ ok: true as const, choix: {}, enregistrable: true })),
    ecrire: vi.fn(async (c: { id: string; actif: boolean }[]) => ({
      ok: true as const,
      enregistres: c.length,
    })),
    ...surcharge,
  } as never;
}

describe("magasin des choix d'événements", () => {
  it("charge les choix du compte", async () => {
    const d = distant({
      lire: async () => ({ ok: true, choix: { a: false }, enregistrable: true }),
    });
    const m = creerMagasinChoix(d);
    await m.charger("org-1");
    expect(m.lire()).toEqual({ choix: { a: false }, charge: true, enregistrable: true });
  });

  it("n'appelle le serveur qu'une fois par compte, sauf si on force", async () => {
    const d = distant();
    const m = creerMagasinChoix(d);
    await m.charger("org-1");
    await m.charger("org-1");
    expect(d.lire).toHaveBeenCalledTimes(1);
    await m.charger("org-1", true);
    expect(d.lire).toHaveBeenCalledTimes(2);
  });

  it("applique le choix tout de suite (optimiste), puis l'enregistre", async () => {
    let fin!: () => void;
    const d = distant({
      ecrire: () =>
        new Promise((ok) => {
          fin = () => ok({ ok: true, enregistres: 1 });
        }),
    });
    const m = creerMagasinChoix(d);
    await m.charger("org-1");
    const p = m.basculer(["a"], false);
    expect(m.lire().choix).toEqual({ a: false });
    fin();
    expect(await p).toEqual({ ok: true });
    expect(m.lire().choix).toEqual({ a: false });
  });

  it("revient en arrière si l'enregistrement échoue", async () => {
    const d = distant({
      ecrire: async () => ({ ok: false, raison: "interdit", message: "Interdit." }),
    });
    const m = creerMagasinChoix(d);
    await m.charger("org-1");
    const r = await m.basculer(["a"], false);
    expect(r).toEqual({ ok: false, localSeulement: false, message: "Interdit." });
    expect(m.lire().choix).toEqual({});
  });

  it("revient en arrière si l'appel serveur lève une erreur", async () => {
    const d = distant({
      ecrire: async () => {
        throw new Error("réseau");
      },
    });
    const m = creerMagasinChoix(d);
    await m.charger("org-1");
    await m.basculer(["a"], false);
    const r = await m.basculer(["b"], false);
    expect(r).toMatchObject({ ok: false, localSeulement: false });
    expect(m.lire().choix).toEqual({});
  });

  it("migration absente : le choix reste pour la visite, signalé comme non enregistré", async () => {
    const d = distant({
      ecrire: async () => ({
        ok: false,
        raison: "migration_absente",
        message: "Visite seulement.",
      }),
    });
    const m = creerMagasinChoix(d);
    await m.charger("org-1");
    const r = await m.basculer(["a", "b"], false);
    expect(r).toEqual({ ok: false, localSeulement: true, message: "Visite seulement." });
    expect(m.lire().choix).toEqual({ a: false, b: false });
    expect(m.lire().enregistrable).toBe(false);
  });

  it("une liste vide ne fait aucun appel", async () => {
    const d = distant();
    const m = creerMagasinChoix(d);
    expect(await m.basculer([], true)).toEqual({ ok: true });
    expect(d.ecrire).not.toHaveBeenCalled();
  });

  it("isole les comptes : un autre compte repart de zéro et ne reçoit pas les choix du premier", async () => {
    const d = distant({
      lire: vi.fn(async () => ({ ok: true as const, choix: {}, enregistrable: true })),
    });
    const m = creerMagasinChoix(d);
    await m.charger("org-1");
    await m.basculer(["a"], false);
    expect(m.lire().choix).toEqual({ a: false });
    const suite = m.charger("org-2");
    expect(m.lire()).toEqual({ choix: {}, charge: false, enregistrable: false });
    await suite;
    expect(m.lire().choix).toEqual({});
  });

  it("une lecture tardive d'un ancien compte est ignorée", async () => {
    let finLecture!: (v: unknown) => void;
    let appel = 0;
    const d = distant({
      lire: () => {
        appel += 1;
        if (appel === 1) {
          return new Promise((ok) => {
            finLecture = ok;
          }) as never;
        }
        return Promise.resolve({ ok: true, choix: { b: false }, enregistrable: true });
      },
    });
    const m = creerMagasinChoix(d);
    const premier = m.charger("org-1");
    await m.charger("org-2");
    finLecture({ ok: true, choix: { a: false }, enregistrable: true });
    await premier;
    expect(m.lire().choix).toEqual({ b: false });
  });

  it("les choix faits pendant la lecture gardent la main", async () => {
    let finLecture!: (v: unknown) => void;
    const d = distant({
      lire: () =>
        new Promise((ok) => {
          finLecture = ok;
        }) as never,
    });
    const m = creerMagasinChoix(d);
    const lecture = m.charger("org-1");
    await m.basculer(["a"], false);
    finLecture({ ok: true, choix: { a: true, b: false }, enregistrable: true });
    await lecture;
    expect(m.lire().choix).toEqual({ a: false, b: false });
  });

  it("une lecture en échec marque l'état comme chargé sans perdre les choix", async () => {
    const d = distant({ lire: async () => ({ ok: false, raison: "non_configure", message: "x" }) });
    const m = creerMagasinChoix(d);
    await m.charger("org-1");
    expect(m.lire()).toMatchObject({ charge: true, choix: {} });
  });

  it("prévient les abonnés à chaque changement", async () => {
    const m = creerMagasinChoix(distant());
    const f = vi.fn();
    const stop = m.abonner(f);
    await m.charger("org-1");
    const n = f.mock.calls.length;
    expect(n).toBeGreaterThan(0);
    stop();
    await m.basculer(["a"], false);
    expect(f.mock.calls.length).toBe(n);
  });
});
