import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  chargerCalendrierEtZones,
  oublierCalendrierScolaire,
} from "@/data/vacances-scolaires-serveur";

const ligne = (
  description: string,
  start_date: string,
  end_date: string,
  zones: string,
  annee_scolaire = "2026-2027",
) => ({ description, start_date, end_date, zones, population: "-", annee_scolaire });

const lignes = [
  ligne("Vacances de Noël", "2026-12-18T23:00:00+00:00", "2027-01-03T23:00:00+00:00", "Zone A"),
  ligne(
    "Début des Vacances d'Été",
    "2028-07-03T22:00:00+00:00",
    "2028-07-03T22:00:00+00:00",
    "Zone A",
    "2027-2028",
  ),
  ligne(
    "Vacances d'Été austral",
    "2026-12-18T23:00:00+00:00",
    "2027-01-31T23:00:00+00:00",
    "Réunion",
  ),
  ligne(
    "Vacances après 3ème période",
    "2027-03-15T23:00:00+00:00",
    "2027-03-29T23:00:00+00:00",
    "Réunion",
  ),
  ligne(
    "Vacances de Carnaval",
    "2027-02-05T23:00:00+00:00",
    "2027-02-21T23:00:00+00:00",
    "Guadeloupe",
  ),
  ligne(
    "Vacances de Pâques",
    "2027-03-24T23:00:00+00:00",
    "2027-04-11T23:00:00+00:00",
    "Guadeloupe",
  ),
  ligne(
    "Vacances 2ème période",
    "2027-06-05T13:00:00+00:00",
    "2027-06-20T13:00:00+00:00",
    "Wallis et Futuna",
  ),
];

const reponse = (corps: unknown, ok = true) =>
  ({ ok, json: async () => corps }) as unknown as Response;

async function charger(zone: string, corps: unknown, ok = true) {
  const deps = { fetch: (async () => reponse(corps, ok)) as unknown as typeof fetch };
  return chargerCalendrierEtZones(zone, deps);
}

describe("calendrier scolaire côté serveur", () => {
  beforeEach(() => oublierCalendrierScolaire());

  it("utilise l'API officielle et la met en cache 24 h", async () => {
    const f = vi.fn(async () => reponse(lignes));
    let t = 1000;
    const deps = { fetch: f as unknown as typeof fetch, maintenant: () => t };
    const a = await chargerCalendrierEtZones("A", deps);
    expect(a.ok && a.calendrier.source).toBe("api");
    expect(a.ok && a.calendrier.vacances[0]).toEqual({
      nom: "Vacances de Noël",
      debut: "2026-12-19",
      fin: "2027-01-03",
    });
    await chargerCalendrierEtZones("A", deps);
    expect(f).toHaveBeenCalledTimes(1);
    t += 25 * 60 * 60 * 1000;
    await chargerCalendrierEtZones("A", deps);
    expect(f).toHaveBeenCalledTimes(2);
    expect(String((f.mock.calls[0] as unknown[])[0])).toContain("fr-en-calendrier-scolaire");
  });

  it("API injoignable : données statiques pour A, B, C ; nouvel essai au bout de 10 min", async () => {
    const f = vi.fn(async () => {
      throw new Error("réseau");
    });
    let t = 0;
    const deps = { fetch: f as unknown as typeof fetch, maintenant: () => t };
    const a = await chargerCalendrierEtZones("B", deps);
    expect(a.ok && a.calendrier.source).toBe("statique");
    expect(a.ok && a.calendrier.couvertureFin).toBe("2028-07-03");
    expect(a.zones.map((z) => z.id)).toEqual(["ABC", "Zone A", "Zone B", "Zone C", "Corse"]);
    await chargerCalendrierEtZones("B", deps);
    expect(f).toHaveBeenCalledTimes(1);
    t += 11 * 60 * 1000;
    await chargerCalendrierEtZones("B", deps);
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("propose toutes les zones publiées par l'API, Corse et outre-mer comprises", async () => {
    const a = await charger("ABC", lignes);
    expect(a.zones.map((z) => z.id)).toEqual([
      "ABC",
      "Zone A",
      "Guadeloupe",
      "Réunion",
      "Wallis et Futuna",
    ]);
  });

  it("La Réunion : été austral et vacances « après Nème période » dates en heure de Paris", async () => {
    const a = await charger("Réunion", lignes);
    expect(a.ok && a.calendrier.vacances).toEqual([
      { nom: "Vacances d'Été austral", debut: "2026-12-19", fin: "2027-01-31" },
      { nom: "Vacances après 3ème période", debut: "2027-03-16", fin: "2027-03-29" },
    ]);
  });

  it("Guadeloupe : Carnaval et Pâques, dates en heure de Paris", async () => {
    const a = await charger("Guadeloupe", lignes);
    expect(a.ok && a.calendrier.vacances).toEqual([
      { nom: "Vacances de Carnaval", debut: "2027-02-06", fin: "2027-02-21" },
      { nom: "Vacances de Pâques", debut: "2027-03-25", fin: "2027-04-11" },
    ]);
  });

  it("zone inconnue de l'API : refus ; outre-mer sans API ni secours : indisponible", async () => {
    const inconnue = await charger("Atlantide", lignes);
    expect(inconnue).toMatchObject({ ok: false, raison: "zone_inconnue" });
    oublierCalendrierScolaire();
    const panne = await charger("Réunion", {}, false);
    expect(panne).toMatchObject({ ok: false, raison: "indisponible" });
    oublierCalendrierScolaire();
    const secours = await charger("Corse", {}, false);
    expect(secours.ok && secours.calendrier.source).toBe("statique");
  });

  it("Corse : API joignable mais année pas encore publiée → motif « annee_non_publiee », pas une panne", async () => {
    const corse = [
      ligne(
        "Vacances de la Toussaint",
        "2026-10-16T22:00:00+00:00",
        "2026-11-01T23:00:00+00:00",
        "Corse",
      ),
      ligne("Vacances de Noël", "2026-12-18T23:00:00+00:00", "2027-01-03T23:00:00+00:00", "Corse"),
      ligne(
        "Vacances de printemps",
        "2027-04-09T22:00:00+00:00",
        "2027-04-25T22:00:00+00:00",
        "Corse",
      ),
    ];
    const r = await charger("Corse", corse);
    expect(r.ok && r.calendrier.source).toBe("statique");
    expect(r.ok && r.calendrier.motifSecours).toBe("annee_non_publiee");
  });

  it("vraie panne de l'API : motif « api_indisponible »", async () => {
    const r = await charger("Corse", {}, false);
    expect(r.ok && r.calendrier.motifSecours).toBe("api_indisponible");
  });

  it("calendrier issu de l'API : aucun motif de secours", async () => {
    const r = await charger("Zone A", lignes);
    expect(r.ok && r.calendrier.source).toBe("api");
    expect(r.ok && r.calendrier.motifSecours).toBeUndefined();
  });
});
