import { describe, expect, it } from "vitest";
import {
  MODELES_RAPIDES,
  MOTIF_BAIL,
  MOTIF_SAISON,
  ajouterUnAn,
  calculerEcritures,
  estRemplacable,
  finFenetreAnnee,
  jourLong,
  messageAssistant,
  periodesDuLogement,
  planifierPeriode,
  typeDuMotif,
  validerAssistant,
} from "@/lib/assistant-periode";
import { genreDuMotif, libelleBarreOuverture, nomPeriode } from "@/lib/poignees-periode";

const nuits = (debut: string, fin: string, motif: string) => {
  const out: { jour: string; motif: string }[] = [];
  for (
    let d = Date.parse(`${debut}T12:00:00Z`);
    d <= Date.parse(`${fin}T12:00:00Z`);
    d += 86_400_000
  ) {
    out.push({ jour: new Date(d).toISOString().slice(0, 10), motif });
  }
  return out;
};

describe("motifs bail / saisonnier", () => {
  it("distingue le saisonnier du bail ; l'existant « Ouverture BAIL » reste un bail", () => {
    expect(typeDuMotif("Ouverture BAIL")).toBe("bail");
    expect(typeDuMotif("Ouverture")).toBe("bail");
    expect(typeDuMotif("Ouverture SAISON")).toBe("saisonnier");
    expect(typeDuMotif(" ouverture  saison ")).toBe("saisonnier");
    expect(typeDuMotif("Travaux")).toBeNull();
    expect(typeDuMotif("Préparation")).toBeNull();
  });

  it("le saisonnier est une ouverture pour les poignées, avec son propre libellé", () => {
    expect(genreDuMotif(MOTIF_SAISON)).toBe("ouverture");
    expect(libelleBarreOuverture(MOTIF_SAISON)).toBe("Période saisonnière");
    expect(nomPeriode("ouverture", MOTIF_SAISON)).toBe("Période saisonnière");
    expect(libelleBarreOuverture(MOTIF_BAIL)).toBe("Période bail");
  });

  it("seules les périodes et les préparations sont remplaçables", () => {
    expect(estRemplacable("Ouverture BAIL")).toBe(true);
    expect(estRemplacable("Ouverture SAISON")).toBe(true);
    expect(estRemplacable("Préparation")).toBe(true);
    expect(estRemplacable("preparation")).toBe(true);
    expect(estRemplacable("Travaux")).toBe(false);
    expect(estRemplacable("Maintenance")).toBe(false);
  });
});

describe("fenêtre du reste de l'année", () => {
  it("douze mois à partir du début (maquette : jusqu'au 01 décembre 2027)", () => {
    expect(ajouterUnAn("2026-12-01")).toBe("2027-12-01");
    expect(finFenetreAnnee("2026-12-01")).toBe("2027-11-30");
    expect(ajouterUnAn("2028-02-29")).toBe("2029-02-28");
  });
});

describe("planifierPeriode", () => {
  it("bail, puis préparation bloquée, puis saisonnier jusqu'à la fin de la fenêtre", () => {
    const p = planifierPeriode({
      type: "bail",
      debut: "2026-09-01",
      fin: "2027-05-05",
      reste: "autre",
      preparation: 2,
    });
    expect(p.principale).toEqual({ debut: "2026-09-01", fin: "2027-05-05", motif: MOTIF_BAIL });
    expect(p.preparation).toEqual({ debut: "2027-05-06", fin: "2027-05-07" });
    expect(p.reste).toEqual({
      debut: "2027-05-08",
      fin: "2027-08-31",
      motif: MOTIF_SAISON,
      type: "saisonnier",
    });
    expect(p.zone).toEqual({ debut: "2026-09-01", fin: "2027-08-31" });
  });

  it("saisonnier : le reste de l'année passe en bail", () => {
    const p = planifierPeriode({
      type: "saisonnier",
      debut: "2026-12-01",
      fin: "2027-06-01",
      reste: "autre",
      preparation: 1,
    });
    expect(p.principale.motif).toBe(MOTIF_SAISON);
    expect(p.reste?.motif).toBe(MOTIF_BAIL);
    expect(p.reste?.debut).toBe("2027-06-03");
  });

  it("« ne rien changer » : rien après un bail → la préparation est bloquée, le reste intact", () => {
    const p = planifierPeriode({
      type: "bail",
      debut: "2027-01-01",
      fin: "2027-01-10",
      reste: "rien",
      preparation: 3,
    });
    expect(p.preparation).toEqual({ debut: "2027-01-11", fin: "2027-01-13" });
    expect(p.reste).toBeNull();
    expect(p.zone).toEqual({ debut: "2027-01-01", fin: "2027-01-13" });
  });

  it("préparation à 0 : aucune nuit bloquée", () => {
    const p = planifierPeriode({
      type: "bail",
      debut: "2027-01-01",
      fin: "2027-01-10",
      reste: "autre",
      preparation: 0,
    });
    expect(p.preparation).toBeNull();
    expect(p.reste?.debut).toBe("2027-01-11");
  });

  it("une période d'un an ou plus ne laisse pas de reste", () => {
    const p = planifierPeriode({
      type: "bail",
      debut: "2027-01-01",
      fin: "2027-12-31",
      reste: "autre",
      preparation: 0,
    });
    expect(p.reste).toBeNull();
  });
});

describe("calculerEcritures", () => {
  const plan = planifierPeriode({
    type: "bail",
    debut: "2027-01-01",
    fin: "2027-01-05",
    reste: "autre",
    preparation: 2,
  });

  it("écrit bail, préparation et saisonnier sans chevauchement ni trou", () => {
    const r = calculerEcritures(plan, [], []);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const parJour = new Map(r.valeur.ecrire.map((n) => [n.jour, n.motif]));
    expect(parJour.size).toBe(r.valeur.ecrire.length);
    expect(parJour.get("2027-01-01")).toBe(MOTIF_BAIL);
    expect(parJour.get("2027-01-05")).toBe(MOTIF_BAIL);
    expect(parJour.get("2027-01-06")).toBe("Préparation");
    expect(parJour.get("2027-01-07")).toBe("Préparation");
    expect(parJour.get("2027-01-08")).toBe(MOTIF_SAISON);
    expect(parJour.get("2027-12-31")).toBe(MOTIF_SAISON);
    expect(r.valeur.ecrire.length).toBe(365);
  });

  it("refuse si la période chevauche une réservation (départ exclu)", () => {
    const r = calculerEcritures(
      plan,
      [],
      [{ arrivee: "2027-01-04", depart: "2027-01-09", occupant: "Sophie Martin" }],
    );
    expect(r).toMatchObject({ ok: false, conflit: { type: "reservation", jour: "2027-01-04" } });
  });

  it("accepte une réservation qui part le premier jour (départ exclu) ou annulée", () => {
    expect(calculerEcritures(plan, [], [{ arrivee: "2026-12-28", depart: "2027-01-01" }]).ok).toBe(
      true,
    );
    expect(
      calculerEcritures(
        plan,
        [],
        [{ arrivee: "2027-01-02", depart: "2027-01-04", statut: "Annulé" }],
      ).ok,
    ).toBe(true);
  });

  it("refuse si la préparation tombe sur une réservation", () => {
    const r = calculerEcritures(plan, [], [{ arrivee: "2027-01-07", depart: "2027-01-08" }]);
    expect(r).toMatchObject({ ok: false, conflit: { type: "reservation", jour: "2027-01-07" } });
  });

  it("refuse si la période recouvre un blocage à motif libre", () => {
    const r = calculerEcritures(plan, nuits("2027-01-03", "2027-01-03", "Travaux"), []);
    expect(r).toMatchObject({ ok: false, conflit: { type: "blocage", motif: "Travaux" } });
  });

  it("le reste de l'année contourne réservations et blocages", () => {
    const r = calculerEcritures(plan, nuits("2027-02-10", "2027-02-12", "Peinture"), [
      { arrivee: "2027-03-01", depart: "2027-03-04" },
    ]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valeur.ignorees).toEqual([
      "2027-02-10",
      "2027-02-11",
      "2027-02-12",
      "2027-03-01",
      "2027-03-02",
      "2027-03-03",
    ]);
    expect(r.valeur.ecrire.some((n) => n.jour === "2027-03-01")).toBe(false);
    expect(r.valeur.supprimer).toEqual([]);
  });

  it("remplace les périodes existantes ; supprime celles qui ne sont plus couvertes", () => {
    const court = planifierPeriode({
      type: "bail",
      debut: "2027-01-01",
      fin: "2027-01-05",
      reste: "rien",
      preparation: 1,
    });
    const r = calculerEcritures(
      court,
      [
        ...nuits("2027-01-01", "2027-01-03", MOTIF_BAIL),
        ...nuits("2027-01-04", "2027-01-06", MOTIF_SAISON),
      ],
      [],
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Nuits déjà « Ouverture BAIL » : pas réécrites inutilement.
    expect(r.valeur.ecrire).toEqual([
      { jour: "2027-01-04", motif: MOTIF_BAIL },
      { jour: "2027-01-05", motif: MOTIF_BAIL },
      { jour: "2027-01-06", motif: "Préparation" },
    ]);
    expect(r.valeur.supprimer).toEqual([]);
  });

  it("supprime une ancienne préparation de la zone qui n'est plus réécrite", () => {
    const plan2 = planifierPeriode({
      type: "bail",
      debut: "2027-01-01",
      fin: "2027-01-02",
      reste: "rien",
      preparation: 0,
    });
    const r = calculerEcritures(plan2, nuits("2027-01-02", "2027-01-02", "Préparation"), []);
    expect(r.ok && r.valeur.ecrire).toEqual([
      { jour: "2027-01-01", motif: MOTIF_BAIL },
      { jour: "2027-01-02", motif: MOTIF_BAIL },
    ]);
  });
});

describe("validerAssistant", () => {
  const BASE = {
    bienIds: ["a", "b", "c"],
    type: "bail",
    debut: "2027-01-01",
    fin: "2027-05-05",
    reste: "autre",
    preparation: 1,
  };
  it("accepte une saisie complète et dédoublonne les logements", () => {
    const r = validerAssistant({ ...BASE, bienIds: ["a", "a", " b "] });
    expect(r).toMatchObject({ ok: true, valeur: { bienIds: ["a", "b"], preparation: 1 } });
  });
  it.each([
    [{ bienIds: [] }, /au moins un logement/],
    [{ type: "autre" }, /bail ou saisonnière/],
    [{ debut: "2027-02-30" }, /pas valides/],
    [{ fin: "2026-12-31" }, /après son début/],
    [{ reste: "?" }, /reste de l'année/],
    [{ preparation: -1 }, /0 à 30/],
    [{ preparation: 31 }, /0 à 30/],
    [{ preparation: 1.5 }, /0 à 30/],
    [{ fin: "2030-01-01" }, /1000 nuits/],
  ])("refuse %o", (patch, attendu) => {
    const r = validerAssistant({ ...BASE, ...patch });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(attendu);
  });
});

describe("résumés et libellés", () => {
  it("periodesDuLogement : périodes avec leurs nuits de préparation", () => {
    const p = periodesDuLogement([
      ...nuits("2026-09-01", "2026-09-05", MOTIF_BAIL),
      ...nuits("2026-09-06", "2026-09-07", "Préparation"),
      ...nuits("2026-09-08", "2026-09-10", MOTIF_SAISON),
      ...nuits("2026-10-01", "2026-10-01", "Travaux"),
    ]);
    expect(p).toEqual([
      { debut: "2026-09-01", fin: "2026-09-05", type: "bail", preparation: 2 },
      { debut: "2026-09-08", fin: "2026-09-10", type: "saisonnier", preparation: 0 },
    ]);
  });

  it("jourLong au format de la maquette", () => {
    expect(jourLong("2026-09-01")).toBe("01 septembre 2026");
  });

  it("modèles rapides : toute l'année ; vacances scolaires indisponible", () => {
    const bail = MODELES_RAPIDES.find((m) => m.id === "annee-bail");
    expect(bail?.appliquer?.("2026-12-01")).toEqual({
      type: "bail",
      debut: "2026-12-01",
      fin: "2027-11-30",
    });
    expect(MODELES_RAPIDES.find((m) => m.id === "vacances")?.appliquer).toBeNull();
  });

  it("message de confirmation", () => {
    expect(
      messageAssistant({
        type: "bail",
        logements: 3,
        nuitsPeriode: 5,
        preparation: 2,
        reste: "saisonnier",
      }),
    ).toBe(
      "Période de bail (5 nuits) · préparation 2 j · reste de l'année en saisonnier · 3 logements",
    );
  });
});
