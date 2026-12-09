import { describe, expect, it } from "vitest";
import type { EvenementMo1 } from "@/data/planning-mo1";
import {
  catalogueDepuisDefinitions,
  horizonCatalogue,
  CATALOGUE_EVENEMENTS_SPECIAUX,
  DEFINITIONS_EVENEMENTS,
  ID_EVENEMENT_MAX,
  projeterOccurrences,
  validerDefinitions,
  categoriesDe,
  depuisEvenementCompte,
  estActif,
  evenementsDuJour,
  evenementsPourPlanning,
  filtrerEvenements,
  joursAvecEvenement,
  libellePeriode,
  listeEvenementsSpeciaux,
  logementsConcernes,
  nombreDeJours,
  reservationsSurPeriode,
  sejoursNonAnnules,
  traitsEvenements,
  validerChoix,
  villeDepuisLieu,
  villesDe,
  type EvenementPlanning,
  type EvenementSpecial,
} from "@/lib/evenements-speciaux";

const cannes = CATALOGUE_EVENEMENTS_SPECIAUX.find((e) => e.id === "spe-festival-cannes-2027")!;
const antibes = CATALOGUE_EVENEMENTS_SPECIAUX.find((e) => e.id === "spe-saint-pierre-2027")!;

const BIENS = [
  { id: "b1", nom: "Studio Croisette", adresse: "12 boulevard de la Croisette, 06400 Cannes" },
  { id: "b2", nom: "Loft Vieil Antibes", adresse: "3 rue Sade, 06600 Antibes" },
  { id: "b3", nom: "Appart Lyon", adresse: "5 rue Mercière, 69002 Lyon", immeubleId: "i1" },
  { id: "b4", nom: "Duplex Cannes-la-Bocca", adresse: "8 avenue Francis Tonner", immeubleId: "i2" },
];
const IMMEUBLES = [
  { id: "i1", adresse: "5 rue Mercière, Lyon" },
  { id: "i2", adresse: "Cannes La Bocca" },
];

describe("catalogue", () => {
  it("a des identifiants uniques, des dates cohérentes et des identifiants acceptés par la base", () => {
    const ids = CATALOGUE_EVENEMENTS_SPECIAUX.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of CATALOGUE_EVENEMENTS_SPECIAUX) {
      expect(e.debut <= e.fin).toBe(true);
      expect(e.id.length).toBeLessThanOrEqual(ID_EVENEMENT_MAX);
      expect(e.source).toBe("catalogue");
    }
  });

  it("reprend les 19 événements de la maquette", () => {
    expect(DEFINITIONS_EVENEMENTS.map((d) => d.titre)).toEqual([
      "Salon Paris Photo",
      "Salon du Chocolat",
      "Salon nautique",
      "Marché de Noël du Suquet",
      "MIDEM",
      "Festival international des jeux",
      "MIPIM",
      "MIPTV",
      "Antibes Art Fair",
      "Fête de la Saint-Pierre",
      "Festival de Cannes",
      "Voiles d'Antibes",
      "Cannes Lions",
      "Jazz à Juan",
      "Festival d'art pyrotechnique",
      "Cannes Yachting Festival",
      "Régates Royales",
      "MIPCOM",
      "Ironman Nice-Côte d'Azur",
    ]);
    for (const d of DEFINITIONS_EVENEMENTS) {
      expect(d.sourceUrl).toMatch(/^https:\/\//);
      expect(d.occurrences.length).toBeGreaterThan(0);
    }
  });

  it("couvre chaque événement jusqu'à l'horizon, une ligne par année", () => {
    for (const d of DEFINITIONS_EVENEMENTS) {
      const annees = CATALOGUE_EVENEMENTS_SPECIAUX.filter((e) =>
        e.id.startsWith(`spe-${d.slug}-`),
      ).map((e) => Number(e.id.slice(-4)));
      expect(annees.at(-1)).toBe(horizonCatalogue());
      expect(new Set(annees).size).toBe(annees.length);
    }
  });

  it("garde les identifiants déjà enregistrés par les comptes (migration 030)", () => {
    const ids = new Set(CATALOGUE_EVENEMENTS_SPECIAUX.map((e) => e.id));
    for (const id of [
      "spe-marche-noel-suquet-2026",
      "spe-midem-2027",
      "spe-festival-jeux-2027",
      "spe-mipim-2027",
      "spe-miptv-2027",
      "spe-antibes-art-fair-2027",
      "spe-saint-pierre-2027",
      "spe-festival-cannes-2027",
      "spe-voiles-antibes-2027",
      "spe-cannes-lions-2027",
    ]) {
      expect(ids.has(id)).toBe(true);
    }
  });

  it("utilise les dates officielles vérifiées", () => {
    const par = (id: string) => CATALOGUE_EVENEMENTS_SPECIAUX.find((e) => e.id === id)!;
    expect(par("spe-festival-cannes-2027")).toMatchObject({
      debut: "2027-05-11",
      fin: "2027-05-22",
      estimee: false,
    });
    expect(par("spe-midem-2027")).toMatchObject({ debut: "2027-01-19", fin: "2027-01-21" });
    expect(par("spe-mipim-2027")).toMatchObject({ debut: "2027-03-16", fin: "2027-03-19" });
    expect(par("spe-miptv-2027").estimee).toBe(true);
  });
});

describe("projeterOccurrences", () => {
  it("projette les années sans date publiée, même semaine, marquées estimées", () => {
    const sortie = projeterOccurrences(
      { occurrences: [{ annee: 2027, debut: "2027-05-11", fin: "2027-05-22", estimee: false }] },
      2029,
    );
    expect(sortie.map((o) => [o.annee, o.debut, o.fin, o.estimee])).toEqual([
      [2027, "2027-05-11", "2027-05-22", false],
      [2028, "2028-05-09", "2028-05-20", true],
      [2029, "2029-05-08", "2029-05-19", true],
    ]);
    // Même jour de la semaine (mardi).
    for (const o of sortie) expect(new Date(`${o.debut}T12:00:00Z`).getUTCDay()).toBe(2);
    expect(sortie[1]?.remarque).toContain("2027");
  });

  it("une date officielle remplace la projection de son année", () => {
    const sortie = projeterOccurrences(
      {
        occurrences: [
          { annee: 2026, debut: "2026-06-27", fin: "2026-06-28", estimee: false },
          { annee: 2028, debut: "2028-06-24", fin: "2028-06-25", estimee: false },
        ],
      },
      2028,
    );
    expect(sortie.map((o) => [o.annee, o.debut, o.estimee])).toEqual([
      [2026, "2026-06-27", false],
      [2027, "2027-06-26", true],
      [2028, "2028-06-24", false],
    ]);
  });

  it("projette un événement à cheval sur deux années", () => {
    const [, suivante] = projeterOccurrences(
      { occurrences: [{ annee: 2026, debut: "2026-11-28", fin: "2027-01-03", estimee: false }] },
      2027,
    );
    expect(suivante).toMatchObject({ annee: 2027, debut: "2027-11-27", fin: "2028-01-02" });
  });

  it("sans édition connue, ne renvoie rien", () => {
    expect(projeterOccurrences({ occurrences: [] })).toEqual([]);
  });
});

describe("estActif", () => {
  it("un événement sans choix enregistré est actif", () => {
    expect(estActif({}, "x")).toBe(true);
    expect(estActif({ x: true }, "x")).toBe(true);
    expect(estActif({ x: false }, "x")).toBe(false);
  });
});

describe("listeEvenementsSpeciaux", () => {
  const compte: EvenementMo1[] = [
    {
      id: "ev-1",
      titre: "Salon du vin",
      lieu: "Lyon Centre · à 500 m",
      dates: "10 - 12 mars 2027",
      impact: "Fort impact",
      description: "",
    },
    {
      id: "ev-illisible",
      titre: "Sans date",
      lieu: "Paris",
      dates: "bientôt",
      impact: "Impact modéré",
      description: "",
    },
    {
      id: cannes.id,
      titre: "Doublon du catalogue",
      lieu: "Cannes",
      dates: "11 - 22 mai 2027",
      impact: "Fort impact",
      description: "",
    },
  ];

  it("fusionne le catalogue et les événements du compte, triés par début", () => {
    const liste = listeEvenementsSpeciaux(compte);
    expect(liste).toHaveLength(CATALOGUE_EVENEMENTS_SPECIAUX.length + 1);
    const ajoute = liste.find((e) => e.id === "ev-1")!;
    expect(ajoute).toMatchObject({
      categorie: "Ajouté",
      source: "compte",
      ville: "Lyon Centre",
      debut: "2027-03-10",
      fin: "2027-03-12",
    });
    const debuts = liste.map((e) => e.debut);
    expect([...debuts].sort()).toEqual(debuts);
  });

  it("ignore les dates illisibles et ne double pas un identifiant du catalogue", () => {
    const liste = listeEvenementsSpeciaux(compte);
    expect(liste.find((e) => e.id === "ev-illisible")).toBeUndefined();
    expect(liste.filter((e) => e.id === cannes.id)).toHaveLength(1);
    expect(liste.find((e) => e.id === cannes.id)?.source).toBe("catalogue");
  });

  it("depuisEvenementCompte renvoie null si les dates sont illisibles", () => {
    expect(depuisEvenementCompte(compte[1]!)).toBeNull();
  });

  it("villeDepuisLieu prend le début de la localisation", () => {
    expect(villeDepuisLieu("Cannes, Palais")).toBe("Cannes");
    expect(villeDepuisLieu("")).toBe("—");
  });
});

describe("logementsConcernes", () => {
  it("catalogue : la ville figure dans l'adresse du logement ou de son immeuble", () => {
    expect(logementsConcernes(cannes, BIENS, IMMEUBLES).map((b) => b.id)).toEqual(["b1", "b4"]);
    expect(logementsConcernes(antibes, BIENS, IMMEUBLES).map((b) => b.id)).toEqual(["b2"]);
  });

  it("catalogue : ignore les accents et la casse, et exige un mot entier", () => {
    const ev: EvenementSpecial = { ...cannes, ville: "Mêlée" };
    expect(
      logementsConcernes(ev, [{ id: "x", nom: "X", adresse: "1 rue de la MELEE" }]),
    ).toHaveLength(1);
    const court: EvenementSpecial = { ...cannes, ville: "Can" };
    expect(logementsConcernes(court, BIENS, IMMEUBLES)).toEqual([]);
  });

  it("événement du compte : le nom (ou le dernier mot) du logement figure dans le lieu", () => {
    const ev: EvenementSpecial = {
      ...cannes,
      source: "compte",
      lieu: "Vieux port · près du Antibes",
    };
    expect(logementsConcernes(ev, BIENS).map((b) => b.id)).toEqual(["b2"]);
  });

  it("aucun logement : liste vide", () => {
    expect(logementsConcernes(cannes, [])).toEqual([]);
  });
});

describe("evenementsPourPlanning", () => {
  const liste = listeEvenementsSpeciaux([]);

  it("ne garde que les événements actifs, avec leurs logements", () => {
    const tous = evenementsPourPlanning(liste, {}, BIENS, IMMEUBLES);
    expect(tous).toHaveLength(liste.length);
    expect(tous.find((e) => e.id === cannes.id)?.bienIds).toEqual(["b1", "b4"]);

    const sans = evenementsPourPlanning(liste, { [cannes.id]: false }, BIENS, IMMEUBLES);
    expect(sans.find((e) => e.id === cannes.id)).toBeUndefined();
    expect(sans).toHaveLength(liste.length - 1);
  });
});

describe("planning : jours, traits, en-têtes", () => {
  const ev: EvenementPlanning = {
    id: "e",
    titre: "Festival",
    impact: "Fort impact",
    debut: "2027-05-11",
    fin: "2027-05-13",
    bienIds: ["b1"],
  };
  const cles = ["2027-05-09", "2027-05-10", "2027-05-11", "2027-05-12", "2027-05-13", "2027-05-14"];

  it("evenementsDuJour filtre par jour et par logement", () => {
    expect(evenementsDuJour([ev], "b1", "2027-05-12")).toHaveLength(1);
    expect(evenementsDuJour([ev], "b1", "2027-05-14")).toHaveLength(0);
    expect(evenementsDuJour([ev], "b2", "2027-05-12")).toHaveLength(0);
  });

  it("traitsEvenements donne le trait continu sur les jours visibles", () => {
    expect(traitsEvenements([ev], "b1", cles)).toEqual([
      { id: "e", titre: "Festival", debut: 2, fin: 4 },
    ]);
    expect(traitsEvenements([ev], "b2", cles)).toEqual([]);
  });

  it("traitsEvenements coupe aux bords de la fenêtre visible", () => {
    expect(traitsEvenements([ev], "b1", cles.slice(3))).toEqual([
      { id: "e", titre: "Festival", debut: 0, fin: 1 },
    ]);
    expect(traitsEvenements([ev], "b1", cles.slice(0, 3))).toEqual([
      { id: "e", titre: "Festival", debut: 2, fin: 2 },
    ]);
    expect(traitsEvenements([ev], "b1", ["2027-06-01"])).toEqual([]);
  });

  it("joursAvecEvenement ignore un événement sans logement concerné", () => {
    expect([...joursAvecEvenement([ev], cles)]).toEqual(["2027-05-11", "2027-05-12", "2027-05-13"]);
    expect(joursAvecEvenement([{ ...ev, bienIds: [] }], cles).size).toBe(0);
  });
});

describe("filtres de la liste", () => {
  const liste = listeEvenementsSpeciaux([]);
  const base = {
    recherche: "",
    ville: "",
    categorie: "",
    horizon: "tout" as const,
    aujourdhui: "2027-05-01",
  };

  it("recherche sans accent ni casse, sur titre, ville et catégorie", () => {
    expect(filtrerEvenements(liste, { ...base, recherche: "FESTIVAL" }).map((e) => e.id)).toContain(
      cannes.id,
    );
    expect(
      filtrerEvenements(liste, { ...base, recherche: "salon / congres" }).length,
    ).toBeGreaterThan(0);
    expect(filtrerEvenements(liste, { ...base, recherche: "zzz" })).toEqual([]);
  });

  it("filtre par ville et par catégorie", () => {
    const v = filtrerEvenements(liste, { ...base, ville: "Antibes" });
    expect(v.length).toBeGreaterThan(0);
    expect(v.every((e) => e.ville === "Antibes")).toBe(true);
    const c = filtrerEvenements(liste, { ...base, categorie: "Sport" });
    expect(c.every((e) => e.categorie === "Sport")).toBe(true);
  });

  it("l'horizon 12 mois exclut le passé et le trop lointain", () => {
    const r = filtrerEvenements(liste, { ...base, horizon: "12-mois" });
    expect(r.find((e) => e.fin < "2027-05-01")).toBeUndefined();
    expect(r.find((e) => e.id === cannes.id)).toBeDefined();
    const loin = filtrerEvenements(liste, {
      ...base,
      horizon: "12-mois",
      aujourdhui: "2025-01-01",
    });
    expect(loin).toEqual([]);
  });

  it("villesDe et categoriesDe sont triées et sans doublon", () => {
    expect(villesDe(liste)).toEqual(["Antibes", "Cannes", "Nice", "Paris"]);
    const cats = categoriesDe(liste);
    expect(new Set(cats).size).toBe(cats.length);
    expect([...cats].sort((a, b) => a.localeCompare(b, "fr"))).toEqual(cats);
  });
});

describe("libellés et comptages", () => {
  it("libellePeriode", () => {
    expect(libellePeriode("2026-12-05", "2026-12-06")).toBe("5 déc. → 6 déc. 2026");
    expect(libellePeriode("2027-05-03", "2027-05-03")).toBe("3 mai 2027");
    expect(libellePeriode("2026-12-30", "2027-01-02")).toBe("30 déc. 2026 → 2 janv. 2027");
  });

  it("nombreDeJours inclut les deux bornes", () => {
    expect(nombreDeJours("2027-05-11", "2027-05-22")).toBe(12);
    expect(nombreDeJours("2027-05-11", "2027-05-11")).toBe(1);
    expect(nombreDeJours("2027-02-27", "2027-03-01")).toBe(3);
  });

  it("reservationsSurPeriode compte les séjours qui chevauchent, sur les bons logements", () => {
    const sejours = [
      { bienId: "b1", arrivee: "2027-05-10", depart: "2027-05-12" },
      { bienId: "b1", arrivee: "2027-05-22", depart: "2027-05-25" },
      { bienId: "b1", arrivee: "2027-05-05", depart: "2027-05-11" },
      { bienId: "b2", arrivee: "2027-05-12", depart: "2027-05-14" },
    ];
    expect(reservationsSurPeriode(cannes, ["b1"], sejours)).toBe(2);
    expect(reservationsSurPeriode(cannes, [], sejours)).toBe(0);
  });

  it("sejoursNonAnnules écarte les annulés et les doublons", () => {
    const s = (statut: string, bienId = "b1") => ({
      bienId,
      arrivee: "2027-01-01",
      depart: "2027-01-03",
      statut,
    });
    const r = sejoursNonAnnules(
      [s("Confirmé"), s("Annulé", "b2")],
      [
        { bienId: "b1", arrivee: "2027-01-01", depart: "2027-01-03" },
        { bienId: "b2", arrivee: "2027-01-01", depart: "2027-01-03" },
        { bienId: "b3", arrivee: "2027-01-01", depart: "2027-01-03" },
      ],
    );
    expect(r.map((x) => x.bienId)).toEqual(["b1", "b3"]);
  });
});

describe("validerChoix", () => {
  it("accepte un lot valide et retire les espaces", () => {
    expect(validerChoix([{ id: " a ", actif: false }])).toEqual([{ id: "a", actif: false }]);
  });

  it("refuse les entrées invalides", () => {
    expect(validerChoix(null)).toBeNull();
    expect(validerChoix([])).toBeNull();
    expect(validerChoix("x")).toBeNull();
    expect(validerChoix([null])).toBeNull();
    expect(validerChoix([{ id: "a", actif: "oui" }])).toBeNull();
    expect(validerChoix([{ id: 3, actif: true }])).toBeNull();
    expect(validerChoix([{ id: "  ", actif: true }])).toBeNull();
    expect(validerChoix([{ id: "x".repeat(ID_EVENEMENT_MAX + 1), actif: true }])).toBeNull();
    expect(
      validerChoix(Array.from({ length: 501 }, (_, i) => ({ id: `e${i}`, actif: true }))),
    ).toBeNull();
  });
});

describe("horizon glissant", () => {
  it("projette pour n'importe quelle année, sans borne 2028", () => {
    expect(horizonCatalogue("2026-12-09")).toBe(2028);
    expect(horizonCatalogue("2031-01-15")).toBe(2033);
    const cat = catalogueDepuisDefinitions(DEFINITIONS_EVENEMENTS, horizonCatalogue("2031-01-15"));
    const annees = new Set(cat.map((e) => Number(e.id.slice(-4))));
    expect(Math.max(...annees)).toBe(2033);
    expect(cat.filter((e) => e.id.endsWith("-2033")).every((e) => e.estimee)).toBe(true);
  });
});

describe("fichier de données du catalogue", () => {
  it("charge les 19 événements depuis le JSON versionné", () => {
    expect(DEFINITIONS_EVENEMENTS).toHaveLength(19);
  });
  it("refuse une saisie fausse : slug en double, dates inversées, année incohérente", () => {
    const base = DEFINITIONS_EVENEMENTS[0]!;
    expect(() => validerDefinitions([base, base])).toThrow(/double/);
    expect(() =>
      validerDefinitions([
        {
          ...base,
          occurrences: [{ annee: 2027, debut: "2027-05-10", fin: "2027-05-01", estimee: false }],
        },
      ]),
    ).toThrow(/invalides/);
    expect(() =>
      validerDefinitions([
        {
          ...base,
          occurrences: [{ annee: 2026, debut: "2027-05-01", fin: "2027-05-02", estimee: false }],
        },
      ]),
    ).toThrow(/incohérente/);
    expect(() => validerDefinitions([{ ...base, categorie: "Autre" }])).toThrow(/catégorie/);
  });
  it("ajouter une édition officielle remplace la projection de son année", () => {
    const base = DEFINITIONS_EVENEMENTS[0]!;
    const def = validerDefinitions([
      {
        ...base,
        occurrences: [
          ...base.occurrences,
          { annee: 2028, debut: "2028-11-09", fin: "2028-11-12", estimee: false },
        ],
      },
    ])[0]!;
    const o = projeterOccurrences(def, 2028).find((x) => x.annee === 2028)!;
    expect(o).toMatchObject({ debut: "2028-11-09", estimee: false });
  });
});
