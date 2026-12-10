import { describe, expect, it } from "vitest";
import {
  calculerEcrituresVacances,
  validerAssistant,
  messageAssistant,
} from "@/lib/assistant-periode";
import {
  calendrierDepuisApi,
  calendrierStatique as calendrierStatiqueBrut,
  couvre,
  finFenetreVacances,
  jourParis,
  libelleSourceCalendrier,
  nuitsVacances,
} from "@/lib/vacances-scolaires";

/** Secours statique, qui existe toujours pour les zones A, B, C, Corse et ABC. */
function statique(zone: string) {
  const c = calendrierStatiqueBrut(zone);
  if (!c) throw new Error("secours absent");
  return c;
}

describe("calendrier scolaire statique", () => {
  it("zone C : hiver du 6 au 21 février 2027 (reprise le 22), sans pont de l'Ascension", () => {
    const c = statique("C");
    expect(c.vacances).toContainEqual({
      nom: "Vacances d'hiver",
      debut: "2027-02-06",
      fin: "2027-02-21",
    });
    expect(c.vacances.some((v) => v.debut === "2027-05-07")).toBe(false);
    expect(c.source).toBe("statique");
  });

  it("zones A, B, C réunies : les trois hivers se fondent en une seule plage", () => {
    const c = statique("ABC");
    expect(c.vacances).toContainEqual({
      nom: "Vacances d'hiver",
      debut: "2027-02-06",
      fin: "2027-03-07",
    });
  });

  it("été : du 3 juillet à la veille de la rentrée du 2 septembre 2027", () => {
    const v = statique("A").vacances;
    expect(v).toContainEqual({ nom: "Vacances d'été", debut: "2027-07-03", fin: "2027-09-01" });
    expect(v).toContainEqual({ nom: "Vacances d'été", debut: "2026-07-04", fin: "2026-08-31" });
  });

  it("couverture : jusqu'au 3 juillet 2028 (été 2028 non borné) ; Corse jusqu'en 2027", () => {
    const c = statique("ABC");
    expect(c.couvertureFin).toBe("2028-07-03");
    expect(couvre(c, "2026-09-01", "2028-07-03")).toBe(true);
    expect(couvre(c, "2026-09-01", "2028-08-31")).toBe(false);
    expect(statique("Corse").couvertureFin).toBe("2027-07-02");
  });

  it("fenêtre par défaut : deux ans, bornée par la couverture", () => {
    const c = statique("ABC");
    expect(finFenetreVacances(c, "2026-12-09")).toBe("2028-07-03");
    expect(finFenetreVacances(c, "2026-09-01")).toBe("2028-07-03");
    expect(finFenetreVacances(statique("Corse"), "2026-12-09")).toBe("2027-07-02");
  });
});

describe("calendrier depuis l'API officielle", () => {
  const ligne = (description: string, start: string, end: string, zones: string) => ({
    description,
    start_date: start,
    end_date: end,
    zones,
    population: "-",
  });

  it("convertit minuit heure de Paris (UTC) en jour calendaire", () => {
    expect(jourParis("2026-12-18T23:00:00+00:00")).toBe("2026-12-19");
    expect(jourParis("2027-04-09T22:00:00+00:00")).toBe("2027-04-10");
    expect(jourParis("nimporte")).toBeNull();
  });

  it("retient les vacances, ignore les ponts, clôt l'été par la rentrée connue", () => {
    const c = calendrierDepuisApi("A", [
      ligne("Vacances de Noël", "2026-12-18T23:00:00+00:00", "2027-01-03T23:00:00+00:00", "Zone A"),
      ligne(
        "Pont de l'Ascension",
        "2027-05-06T22:00:00+00:00",
        "2027-05-06T22:00:00+00:00",
        "Zone A",
      ),
      ligne("Vacances d'Hiver", "2027-02-12T23:00:00+00:00", "2027-02-28T23:00:00+00:00", "Zone B"),
      ligne(
        "Début des Vacances d'Été",
        "2028-07-03T22:00:00+00:00",
        "2028-07-03T22:00:00+00:00",
        "Zone A",
      ),
    ]);
    expect(c?.vacances).toEqual([
      { nom: "Vacances de Noël", debut: "2026-12-19", fin: "2027-01-03" },
      { nom: "Vacances d'été", debut: "2028-07-04", fin: "2028-08-31" },
    ]);
    // Rentrée 2028 non publiée : estimée (premier jour de semaine à partir du 1er septembre).
    expect(c?.rentreeEstimee).toBe(true);
    expect(c?.couvertureFin).toBe("2028-08-31");
    expect(c?.source).toBe("api");
  });

  it("n'importe quelle année : vacances et été d'une année absente des données de secours", () => {
    const c = calendrierDepuisApi("B", [
      {
        description: "Vacances de la Toussaint",
        start_date: "2031-10-24T22:00:00+00:00",
        end_date: "2031-11-09T23:00:00+00:00",
        zones: "Zone B",
        population: "-",
        annee_scolaire: "2031-2032",
      },
      {
        description: "Vacances d'Été",
        start_date: "2031-07-04T22:00:00+00:00",
        end_date: "2031-09-01T22:00:00+00:00",
        zones: "Zone B",
        population: "-",
        annee_scolaire: "2030-2031",
      },
    ]);
    expect(c?.couvertureDebut).toBe("2030-09-01");
    expect(c?.vacances).toEqual([
      {
        nom: "Vacances d'Été",
        debut: "2031-07-05",
        fin: "2031-09-01",
      },
      { nom: "Vacances de la Toussaint", debut: "2031-10-25", fin: "2031-11-09" },
    ]);
  });

  it("sans ligne exploitable : null", () => {
    expect(calendrierDepuisApi("A", [])).toBeNull();
    expect(
      calendrierDepuisApi("A", [
        ligne("Pont", "2027-05-06T22:00:00+00:00", "2027-05-06T22:00:00+00:00", "Zone A"),
      ]),
    ).toBeNull();
  });
});

describe("nuits du modèle « vacances »", () => {
  const c = statique("A");

  it("saisonnier pendant les vacances, bail le reste, préparation à chaque changement", () => {
    const n = nuitsVacances(c, "2026-10-14", "2026-11-04", 2);
    const motif = (j: string) => n.find((x) => x.jour === j)?.motif;
    expect(motif("2026-10-14")).toBe("bail");
    expect(motif("2026-10-16")).toBe("bail");
    // Toussaint : 17 octobre → 1er novembre ; les 2 premières nuits sont la préparation.
    expect(motif("2026-10-17")).toBe("preparation");
    expect(motif("2026-10-18")).toBe("preparation");
    expect(motif("2026-10-19")).toBe("saison");
    expect(motif("2026-11-01")).toBe("saison");
    expect(motif("2026-11-02")).toBe("preparation");
    expect(motif("2026-11-03")).toBe("preparation");
    expect(motif("2026-11-04")).toBe("bail");
  });

  it("préparation de 0 jour : aucune nuit bloquée", () => {
    const n = nuitsVacances(c, "2026-10-14", "2026-11-04", 0);
    expect(n.some((x) => x.motif === "preparation")).toBe(false);
    expect(n.filter((x) => x.motif === "saison")).toHaveLength(16);
  });
});

describe("écritures du modèle « vacances »", () => {
  const c = statique("A");
  const nuits = nuitsVacances(c, "2026-10-14", "2026-10-21", 1);

  it("n'écrase ni réservation ni blocage libre, remplace les périodes existantes", () => {
    const r = calculerEcrituresVacances(
      nuits,
      [
        { jour: "2026-10-14", motif: "Ouverture SAISON" },
        { jour: "2026-10-15", motif: "Travaux" },
      ],
      [{ arrivee: "2026-10-19", depart: "2026-10-21", occupant: "Dupont", statut: "Confirmé" }],
    );
    expect(r.ignorees).toEqual(["2026-10-15", "2026-10-19", "2026-10-20"]);
    const ecrit = new Map(r.ecrire.map((e) => [e.jour, e.motif]));
    expect(ecrit.get("2026-10-14")).toBe("Ouverture BAIL");
    expect(ecrit.get("2026-10-17")).toBe("Préparation");
    expect(ecrit.get("2026-10-18")).toBe("Ouverture SAISON");
    expect(ecrit.get("2026-10-21")).toBe("Ouverture SAISON");
  });
});

describe("validation du modèle « vacances »", () => {
  const base = {
    bienIds: ["b1"],
    debut: "2026-12-09",
    fin: "2028-07-03",
    preparation: 2,
    modele: "vacances",
  };

  it("accepte sans type ni reste ; zone par défaut A, B, C", () => {
    const v = validerAssistant(base);
    expect(v.ok && v.valeur).toMatchObject({
      type: "saisonnier",
      reste: "rien",
      modele: "vacances",
      zone: "ABC",
      preparation: 2,
    });
  });

  it("refuse zone ou modèle inconnus", () => {
    // La validité d'une zone se vérifie côté serveur, sur la liste publiée par l'API.
    expect(validerAssistant({ ...base, zone: "Z" }).ok).toBe(true);
    expect(validerAssistant({ ...base, zone: "x".repeat(80) }).ok).toBe(false);
    expect(validerAssistant({ ...base, zone: 3 }).ok).toBe(false);
    expect(validerAssistant({ ...base, modele: "autre" }).ok).toBe(false);
    const sans = validerAssistant({ ...base, modele: undefined });
    expect(sans.ok).toBe(false);
  });

  it("message de confirmation", () => {
    expect(
      messageAssistant({
        type: "saisonnier",
        logements: 2,
        nuitsPeriode: 573,
        preparation: 2,
        reste: null,
        modele: "vacances",
        zone: "Zones A, B, C",
      }),
    ).toBe(
      "Vacances scolaires en saisonnier, bail le reste (Zones A, B, C) · 573 nuits · préparation 2 j · 2 logements",
    );
  });
});

describe("libelleSourceCalendrier : une année non publiée n'est pas une panne", () => {
  const jour = (j: string) => `le ${j}`;
  it("calendrier officiel", () => {
    expect(libelleSourceCalendrier("api", undefined, "2027-07-02", jour)).toBe(
      "calendrier officiel (data.education.gouv.fr)",
    );
  });
  it("année pas encore publiée : message exact, sans mot de panne", () => {
    const m = libelleSourceCalendrier("statique", "annee_non_publiee", "2027-07-02", jour);
    expect(m).toBe(
      "calendrier officiel pas encore publié pour cette année : dates de secours (arrêtés connus), jusqu'au le 2027-07-02",
    );
    expect(m).not.toMatch(/indisponible|panne/i);
  });
  it("vraie erreur de l'API (ou motif inconnu) : message de panne conservé", () => {
    expect(libelleSourceCalendrier("statique", "api_indisponible", "2027-07-02", jour)).toBe(
      "données de secours (API officielle indisponible)",
    );
    expect(libelleSourceCalendrier("statique", undefined, "2027-07-02", jour)).toBe(
      "données de secours (API officielle indisponible)",
    );
  });
});
