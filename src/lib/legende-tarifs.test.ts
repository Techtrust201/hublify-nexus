import { describe, expect, it } from "vitest";
import {
  construireLegendeTarifs,
  estNuitBail,
  joursEnVacances,
  LIBELLE_LEGENDE_BAIL,
  type EntreesLegende,
} from "@/lib/legende-tarifs";
import type { EvenementPlanning } from "@/lib/evenements-speciaux";

const JOURS = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);

const evt = (id: string, titre: string, debut: string, fin: string, extra: object = {}) =>
  ({
    id,
    titre,
    impact: "Impact modéré",
    debut,
    fin,
    bienIds: ["b1"],
    ...extra,
  }) as EvenementPlanning;

function entrees(o: Partial<EntreesLegende> = {}): EntreesLegende {
  return {
    jours: JOURS,
    bienIds: ["b1", "b2"],
    datesBloquees: [],
    evenements: [],
    vacances: null,
    vueMois: true,
    ...o,
  };
}

describe("légende de l'onglet Tarifs", () => {
  it("rien d'affiché : aucune ligne (pas de légende par défaut)", () => {
    expect(construireLegendeTarifs(entrees())).toEqual([]);
    expect(construireLegendeTarifs(entrees({ jours: [] }))).toEqual([]);
  });

  it("bail : seulement s'il y a une nuit de bail sur un logement et un jour affichés", () => {
    const bail = (bienId: string, date: string, motif = "Ouverture BAIL") => ({
      bienId,
      date,
      motif,
    });
    const avec = construireLegendeTarifs(entrees({ datesBloquees: [bail("b2", "2026-11-10")] }));
    expect(avec).toEqual([
      { id: "bail", genre: "bail", libelle: LIBELLE_LEGENDE_BAIL, teinte: "bail" },
    ]);
    // Hors des jours affichés, sur un logement non affiché, saisonnier ou simple blocage : rien.
    expect(construireLegendeTarifs(entrees({ datesBloquees: [bail("b2", "2026-12-10")] }))).toEqual(
      [],
    );
    expect(construireLegendeTarifs(entrees({ datesBloquees: [bail("b9", "2026-11-10")] }))).toEqual(
      [],
    );
    expect(
      construireLegendeTarifs(
        entrees({
          datesBloquees: [
            bail("b1", "2026-11-10", "Ouverture SAISON"),
            bail("b1", "2026-11-11", "Peinture"),
          ],
        }),
      ),
    ).toEqual([]);
    expect(estNuitBail("Ouverture")).toBe(true); // historique : un bail
    expect(estNuitBail("Ouverture SAISON")).toBe(false);
    expect(estNuitBail("Travaux")).toBe(false);
    expect(estNuitBail(null)).toBe(false);
  });

  it("événements : ceux qui touchent les jours et logements affichés, un par titre, par date", () => {
    const r = construireLegendeTarifs(
      entrees({
        evenements: [
          evt("e2", "Salon du Chocolat", "2026-11-20", "2026-11-22"),
          evt("e1", "Salon Paris Photo", "2026-11-05", "2026-11-09"),
          evt("e3", "Salon Paris Photo", "2026-11-05", "2026-11-09", { bienIds: ["b2"] }), // doublon de titre
          evt("hors", "Trop tard", "2026-12-01", "2026-12-03"),
          evt("ailleurs", "Autre ville", "2026-11-05", "2026-11-06", { bienIds: ["b9"] }),
          evt("avant", "À cheval", "2026-10-28", "2026-11-02", { bienIds: ["b1"] }),
        ],
      }),
    );
    expect(r.map((x) => x.libelle)).toEqual(["À cheval", "Salon Paris Photo", "Salon du Chocolat"]);
    expect(r.every((x) => x.genre === "evenement" && x.teinte === "evenement-trait")).toBe(true);
  });

  it("événements : en vues 3 et 5 jours, la pastille suit l'impact comme la barre", () => {
    const r = construireLegendeTarifs(
      entrees({
        vueMois: false,
        jours: JOURS.slice(0, 5),
        evenements: [
          evt("a", "Fort", "2026-11-01", "2026-11-02", { impact: "Fort impact" }),
          evt("b", "Modéré", "2026-11-03", "2026-11-04"),
        ],
      }),
    );
    expect(r.map((x) => [x.libelle, x.teinte])).toEqual([
      ["Fort", "evenement-fort"],
      ["Modéré", "evenement-modere"],
    ]);
  });

  it("vacances : seulement si elles sont affichées, nommées d'après les données", () => {
    const vacances = [
      { nom: "Vacances de Noël", debut: "2026-12-19", fin: "2027-01-03" },
      { nom: "Vacances de la Toussaint", debut: "2026-10-17", fin: "2026-11-01" },
    ];
    expect(construireLegendeTarifs(entrees({ vacances: null }))).toEqual([]);
    const r = construireLegendeTarifs(entrees({ vacances }));
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({
      genre: "vacances",
      libelle: "Vacances de la Toussaint",
      teinte: "vacances",
    });
    // Fenêtre qui ne touche aucune vacance : rien.
    expect(construireLegendeTarifs(entrees({ vacances, jours: JOURS.slice(5, 15) }))).toEqual([]);
    // Fenêtre de décembre : Noël.
    const decembre = Array.from(
      { length: 31 },
      (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`,
    );
    expect(
      construireLegendeTarifs(entrees({ vacances, jours: decembre })).map((x) => x.libelle),
    ).toEqual(["Vacances de Noël"]);
  });

  it("ordre : bail, événements, vacances", () => {
    const r = construireLegendeTarifs(
      entrees({
        datesBloquees: [{ bienId: "b1", date: "2026-11-02", motif: "Ouverture BAIL" }],
        evenements: [evt("e1", "Salon", "2026-11-05", "2026-11-06")],
        vacances: [{ nom: "Vacances de la Toussaint", debut: "2026-10-17", fin: "2026-11-01" }],
      }),
    );
    expect(r.map((x) => x.genre)).toEqual(["bail", "evenement", "vacances"]);
  });

  it("jours en vacances : bornes incluses", () => {
    const j = joursEnVacances(JOURS, [{ nom: "X", debut: "2026-10-17", fin: "2026-11-01" }]);
    expect([...j]).toEqual(["2026-11-01"]);
    expect(joursEnVacances(JOURS, null).size).toBe(0);
  });
});
