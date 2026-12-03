import { describe, expect, it } from "vitest";
import {
  TOUS_PROPRIETAIRES,
  canauxDuLogement,
  caracteristiquesLogement,
  decorDuLogement,
  filtrerLogements,
  occupationDuMois,
  proprietairesDistincts,
  resumeParc,
  type SejourCarte,
} from "@/lib/patrimoine-cartes";

const SEJOURS: SejourCarte[] = [
  {
    bienId: "a",
    arrivee: "2026-12-01",
    depart: "2026-12-08",
    plateforme: "Airbnb",
    statut: "Confirmé",
  },
  {
    bienId: "a",
    arrivee: "2026-11-28",
    depart: "2026-12-03",
    plateforme: "Direct",
    statut: "En attente",
  },
  {
    bienId: "a",
    arrivee: "2026-12-10",
    depart: "2026-12-20",
    plateforme: "Booking.com",
    statut: "Annulé",
  },
  {
    bienId: "b",
    arrivee: "2026-12-01",
    depart: "2027-01-10",
    plateforme: "Airbnb",
    statut: "Confirmé",
  },
];

describe("occupationDuMois", () => {
  it("compte les nuits du mois, hors annulations", () => {
    // 7 nuits (1→8) + 2 nuits en décembre (1→3) = 9 / 31
    expect(occupationDuMois(SEJOURS, "a", "2026-12-03")).toEqual({
      mois: "décembre",
      pourcent: 29,
    });
  });
  it("plafonne à 100 % et rend 0 sans séjour", () => {
    expect(occupationDuMois(SEJOURS, "b", "2026-12-15").pourcent).toBe(100);
    expect(occupationDuMois(SEJOURS, "z", "2026-02-15")).toEqual({ mois: "février", pourcent: 0 });
  });
  it("tolère une date invalide", () => {
    expect(occupationDuMois(SEJOURS, "a", "")).toEqual({ mois: "", pourcent: 0 });
  });
});

describe("canauxDuLogement", () => {
  it("liste les canaux observés, sans doublon ni annulation", () => {
    expect(canauxDuLogement(SEJOURS, "a")).toEqual(["Airbnb", "Direct"]);
    expect(canauxDuLogement(SEJOURS, "z")).toEqual([]);
  });
});

const LOGEMENTS = [
  { nom: "Croisette", adresse: "45 boulevard de la Croisette, 06400 Cannes", proprietaire: "—" },
  { nom: "Le Suquet", adresse: "8 rue Saint-Antoine, 06400 Cannes", proprietaire: "Claire Morel" },
  {
    nom: "Cap d'Antibes",
    adresse: "40 chemin de la Garoupe, 06160 Antibes",
    proprietaire: "Émile Faure",
  },
];

describe("filtres de l'en-tête", () => {
  it("propriétaires distincts triés, sans « — »", () => {
    expect(proprietairesDistincts(LOGEMENTS)).toEqual(["Claire Morel", "Émile Faure"]);
  });
  it("filtre par propriétaire", () => {
    const r = filtrerLogements(LOGEMENTS, { recherche: "", proprietaire: "Claire Morel" });
    expect(r.map((l) => l.nom)).toEqual(["Le Suquet"]);
    expect(
      filtrerLogements(LOGEMENTS, { recherche: "", proprietaire: TOUS_PROPRIETAIRES }),
    ).toHaveLength(3);
  });
  it("recherche nom, adresse ou ville sans accents ni casse", () => {
    expect(
      filtrerLogements(LOGEMENTS, { recherche: "ANTIBES", proprietaire: TOUS_PROPRIETAIRES }).map(
        (l) => l.nom,
      ),
    ).toEqual(["Cap d'Antibes"]);
    expect(
      filtrerLogements(LOGEMENTS, {
        recherche: "saint-antoiné",
        proprietaire: TOUS_PROPRIETAIRES,
      }).map((l) => l.nom),
    ).toEqual(["Le Suquet"]);
    expect(
      filtrerLogements(LOGEMENTS, { recherche: "cannes", proprietaire: "Claire Morel" }),
    ).toHaveLength(1);
  });
});

describe("libellés", () => {
  it("résume le parc avec accord", () => {
    expect(resumeParc(15, 62)).toBe("15 logements · 62 couchages");
    expect(resumeParc(1, 1)).toBe("1 logement · 1 couchage");
    expect(resumeParc(0, 0)).toBe("0 logement · 0 couchage");
  });
  it("assemble les caractéristiques renseignées", () => {
    expect(caracteristiquesLogement({ typologie: "T2", surface: "48", voyageurs: 4 })).toBe(
      "T2 · 48 m² · 4 voyageurs",
    );
    expect(caracteristiquesLogement({ typologie: "Studio", surface: "24 m²", voyageurs: 1 })).toBe(
      "Studio · 24 m² · 1 voyageur",
    );
    expect(caracteristiquesLogement({ typologie: "Logement", surface: "—", voyageurs: 0 })).toBe(
      "Logement",
    );
  });
  it("choisit un décor stable", () => {
    expect(decorDuLogement("Croisette")).toBe(decorDuLogement("Croisette"));
    expect(["mer", "salon", "chambre"]).toContain(decorDuLogement(""));
  });
});
