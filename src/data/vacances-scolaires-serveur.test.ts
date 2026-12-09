import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  chargerCalendrierScolaire,
  oublierCalendrierScolaire,
} from "@/data/vacances-scolaires-serveur";

const lignes = [
  {
    description: "Vacances de Noël",
    start_date: "2026-12-18T23:00:00+00:00",
    end_date: "2027-01-03T23:00:00+00:00",
    zones: "Zone A",
    population: "-",
  },
  {
    description: "Début des Vacances d'Été",
    start_date: "2028-07-03T22:00:00+00:00",
    end_date: "2028-07-03T22:00:00+00:00",
    zones: "Zone A",
    population: "-",
  },
];

const reponse = (corps: unknown, ok = true) =>
  ({ ok, json: async () => corps }) as unknown as Response;

describe("calendrier scolaire côté serveur", () => {
  beforeEach(() => oublierCalendrierScolaire());

  it("utilise l'API officielle et la met en cache 24 h", async () => {
    const f = vi.fn(async () => reponse(lignes));
    let t = 1000;
    const deps = { fetch: f as unknown as typeof fetch, maintenant: () => t };
    const a = await chargerCalendrierScolaire("A", deps);
    expect(a.source).toBe("api");
    expect(a.vacances[0]).toEqual({
      nom: "Vacances de Noël",
      debut: "2026-12-19",
      fin: "2027-01-03",
    });
    await chargerCalendrierScolaire("A", deps);
    expect(f).toHaveBeenCalledTimes(1);
    t += 25 * 60 * 60 * 1000;
    await chargerCalendrierScolaire("A", deps);
    expect(f).toHaveBeenCalledTimes(2);
    const url = String((f.mock.calls[0] as unknown[])[0]);
    expect(url).toContain("fr-en-calendrier-scolaire");
  });

  it("API injoignable : données statiques, nouvel essai au bout de 10 min", async () => {
    const f = vi.fn(async () => {
      throw new Error("réseau");
    });
    let t = 0;
    const deps = { fetch: f as unknown as typeof fetch, maintenant: () => t };
    const a = await chargerCalendrierScolaire("B", deps);
    expect(a.source).toBe("statique");
    expect(a.couvertureFin).toBe("2028-07-03");
    await chargerCalendrierScolaire("B", deps);
    expect(f).toHaveBeenCalledTimes(1);
    t += 11 * 60 * 1000;
    await chargerCalendrierScolaire("B", deps);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("réponse en erreur ou vide : données statiques", async () => {
    const mauvaise = { fetch: (async () => reponse({}, false)) as unknown as typeof fetch };
    expect((await chargerCalendrierScolaire("C", mauvaise)).source).toBe("statique");
    oublierCalendrierScolaire();
    const vide = { fetch: (async () => reponse([])) as unknown as typeof fetch };
    expect((await chargerCalendrierScolaire("C", vide)).source).toBe("statique");
  });

  it("API qui couvre moins que le statique : statique préféré", async () => {
    const court = [lignes[0]];
    const d = { fetch: (async () => reponse(court)) as unknown as typeof fetch };
    expect((await chargerCalendrierScolaire("A", d)).source).toBe("statique");
  });
});
