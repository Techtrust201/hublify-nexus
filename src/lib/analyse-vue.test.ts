import { describe, expect, it } from "vitest";
import { etatCanon } from "@/data/etat-canon";
import { netProprietaire } from "@/lib/analyse-finance";
import {
  construireAnalyse,
  exporterEncaissementsCsv,
  piedsFacture,
  sommaireEncaissements,
} from "@/lib/analyse-vue";

const FILTRE = { debut: "2026-01-01", fin: "2026-12-31", aujourdhui: "2026-03-05" };

describe("construireAnalyse", () => {
  const vue = construireAnalyse(etatCanon(), FILTRE);

  it("compte les logements occupés un an plus tôt, sur la même fenêtre", () => {
    const etat = etatCanon();
    const bien = etat.biens[0]!;
    const base = construireAnalyse(etat, FILTRE).kpi.logementsOccupesPrecedent;
    const modele = etat.reservationsDossier[0]!;
    const avecPasse = {
      ...etat,
      reservationsDossier: [
        ...etat.reservationsDossier.filter(
          (r) => !(r.bienId === bien.id && r.arrivee < "2026-01-01"),
        ),
        {
          ...modele,
          id: "prec-1",
          bienId: bien.id,
          arrivee: "2025-03-10",
          depart: "2025-03-14",
          statut: "Confirmé" as const,
        },
        {
          ...modele,
          id: "prec-2",
          bienId: bien.id,
          arrivee: "2025-04-10",
          depart: "2025-04-12",
          statut: "Annulé" as const,
        },
      ],
    };
    const k = construireAnalyse(avecPasse, FILTRE).kpi;
    expect(k.logementsOccupesPrecedent).toBeGreaterThanOrEqual(1);
    expect(k.logementsOccupesPrecedent).toBeLessThanOrEqual(etat.biens.length);
    // Filtré sur ce logement : seul le séjour confirmé de 2025 compte.
    const seul = construireAnalyse(avecPasse, { ...FILTRE, bienId: bien.id }).kpi;
    expect(seul.logementsOccupesPrecedent).toBe(1);
    // Sans séjour un an plus tôt sur ce logement, le compte tombe à 0.
    const sansPasse = {
      ...etat,
      reservationsDossier: etat.reservationsDossier.filter(
        (r) => !(r.bienId === bien.id && r.arrivee < "2026-01-01"),
      ),
    };
    expect(
      construireAnalyse(sansPasse, { ...FILTRE, bienId: bien.id }).kpi.logementsOccupesPrecedent,
    ).toBe(0);
    expect(base).toBeGreaterThanOrEqual(0);
  });

  it("compare à l'année civile précédente, y compris autour d'une année bissextile", () => {
    const etat = etatCanon();
    const bien = etat.biens[0]!;
    const modele = etat.reservationsDossier[0]!;
    const sejour = (id: string, arrivee: string, depart: string) => ({
      ...modele,
      id,
      bienId: bien.id,
      arrivee,
      depart,
      statut: "Confirmé" as const,
    });
    const filtre = (annee: number) => ({
      debut: `${annee}-01-01`,
      fin: `${annee}-12-31`,
      aujourdhui: "2026-03-05",
      bienId: bien.id,
    });
    const etatAvec = (...sejours: ReturnType<typeof sejour>[]) => ({
      ...etat,
      reservationsDossier: sejours,
    });
    // Une nuit le 1er janvier 2024 compte pour 2025, pas pour 2024 lui-même.
    const nuitNouvelAn = etatAvec(sejour("an-2024", "2024-01-01", "2024-01-02"));
    expect(construireAnalyse(nuitNouvelAn, filtre(2025)).kpi.logementsOccupesPrecedent).toBe(1);
    expect(construireAnalyse(nuitNouvelAn, filtre(2024)).kpi.logementsOccupesPrecedent).toBe(0);
    // La courbe « Année précédente » suit la même fenêtre : janvier 2025 voit la nuit du 1er janvier 2024.
    const vue2025 = construireAnalyse(nuitNouvelAn, filtre(2025));
    expect(vue2025.mois[0]?.tauxPrecedent).toBeGreaterThan(0);
    expect(construireAnalyse(nuitNouvelAn, filtre(2024)).mois[0]?.tauxPrecedent).toBe(0);
    // Une nuit le 31 décembre 2023 compte pour 2024.
    const nuitSaintSylvestre = etatAvec(sejour("sy-2023", "2023-12-31", "2024-01-01"));
    expect(construireAnalyse(nuitSaintSylvestre, filtre(2024)).kpi.logementsOccupesPrecedent).toBe(
      1,
    );
  });

  it("fait coïncider attendu, encaissé et restant", () => {
    expect(vue.kpi.loyerAttendu).toBe(vue.kpi.loyerEncaisse + vue.kpi.loyerRestant);
  });

  it("aligne le net propriétaire sur le payout (paye ou montant − OTA)", () => {
    const s = sommaireEncaissements(vue);
    expect(vue.kpi.net).toBe(s.net);
    expect(
      vue.lignes.every(
        (l) =>
          l.net ===
          netProprietaire({
            payeCentimes: l.paye > 0 ? l.paye : undefined,
            montantCentimes: l.ventilation.prixReference,
            fraisPlateformeCentimes: l.ventilation.commissionOta,
          }),
      ),
    ).toBe(true);
    // Ménage et agence restent visibles mais hors formule du net.
    expect(s.menage + s.agence).toBeGreaterThan(0);
    expect(s.net).not.toBe(
      s.prix - s.ajustements - s.ota - s.agence - s.menage - s.autres - s.taxe,
    );
  });

  it("répartit les nuits par canal sans dépasser 100 %", () => {
    expect(vue.canaux.reduce((n, c) => n + c.partNuits, 0)).toBe(100);
    expect(vue.canaux.reduce((n, c) => n + c.commissionOta, 0)).toBe(vue.kpi.commissionsOta);
  });

  it("n'applique aucune commission OTA au direct ni au bail", () => {
    const sansOta = vue.lignes.filter((l) => l.canal === "Direct" || l.canal === "Bail");
    expect(sansOta.length).toBeGreaterThan(0);
    expect(sansOta.every((l) => l.ventilation.commissionOta === 0)).toBe(true);
    const bail = vue.lignes.find((l) => l.canal === "Bail");
    expect(bail?.ventilation.commissionAgenceTtc).toBe(76_800);
  });

  it("retrouve les taux par canal quand la base a stocké 0", () => {
    const base = etatCanon();
    const vueZero = construireAnalyse(
      {
        ...base,
        reservationsDossier: base.reservationsDossier.map((r) => ({
          ...r,
          fraisPlateforme: r.fraisPlateforme ?? 0,
          commissionMontant: r.commissionMontant ?? 0,
          commissionPourcent: r.commissionPourcent ?? 0,
        })),
      },
      FILTRE,
    );
    const sophie = vueZero.lignes.find((l) => l.id === "r-sophie");
    expect(sophie?.ventilation.commissionOta).toBe(18_900);
    expect(sophie?.ventilation.commissionAgenceTtc).toBe(18_900);
    const jean = vueZero.lignes.find((l) => l.id === "r-jean");
    expect(jean?.canal).toBe("Booking.com");
    expect(jean?.ventilation.commissionOta).toBe(5_100);
    expect(jean?.ventilation.commissionAgenceTtc).toBe(5_100);
    const direct = vueZero.lignes.find((l) => l.id === "r-pierre");
    expect(direct?.ventilation.commissionOta).toBe(0);
    expect(direct?.ventilation.commissionAgenceTtc).toBe(6_300);
  });

  it("respecte la commission saisie et le payout de Sophie Martin", () => {
    const sophie = vue.lignes.find((l) => l.id === "r-sophie");
    expect(sophie?.ventilation.commissionAgenceTtc).toBe(18_900);
    expect(sophie?.ventilation.commissionOta).toBe(18_900);
    expect(sophie?.ventilation.taxeSejour).toBe(2_100);
    // paye = 1 260 € → net = payout, sans déduire ménage / agence / taxe.
    expect(sophie?.paye).toBe(126_000);
    expect(sophie?.net).toBe(126_000);
  });

  it("estime le net via montant − OTA quand paye vaut 0", () => {
    const anna = vue.lignes.find((l) => l.id === "r-anna");
    expect(anna?.paye).toBe(0);
    expect(anna?.ventilation.prixReference).toBe(39_000);
    expect(anna?.ventilation.commissionOta).toBe(5_850);
    expect(anna?.net).toBe(39_000 - 5_850);
  });

  it("aligne le TTC des honoraires de la facture sur les commissions", () => {
    const hon = vue.factureProprietaire.filter((l) => l.id.startsWith("hon-"));
    const ttc = hon.reduce((n, l) => n + l.prixUnitaireHt + (l.tvaForcee ?? 0), 0);
    expect(ttc).toBe(vue.kpi.commissionAgenceTtc);
    for (const ligne of hon) {
      expect(ligne.prixUnitaireHt + (ligne.tvaForcee ?? 0)).toBeGreaterThan(0);
      expect(ligne.tauxTva).toBe(0.2);
    }
  });

  it("sépare le reversement et le montant dû selon qui encaisse", () => {
    const pieds = piedsFacture(vue);
    const netsPercus = vue.lignes.filter((l) => l.percoit).reduce((n, l) => n + l.net, 0);
    const honorairesDirects = vue.lignes
      .filter((l) => !l.percoit)
      .reduce((n, l) => n + l.ventilation.commissionAgenceTtc, 0);
    expect(pieds.reverse).toBe(netsPercus);
    expect(pieds.du).toBeGreaterThanOrEqual(honorairesDirects);
    expect(vue.lignes.some((l) => l.percoit)).toBe(true);
    expect(vue.lignes.some((l) => !l.percoit)).toBe(true);
  });

  it("ignore les séjours annulés dans les totaux et annule leur commission", () => {
    const base = etatCanon();
    const annule = construireAnalyse(
      {
        ...base,
        reservationsDossier: base.reservationsDossier.map((r) => ({ ...r, statut: "Annulé" })),
      },
      FILTRE,
    );
    expect(annule.kpi.net).toBe(0);
    expect(annule.kpi.loyerAttendu).toBe(0);
    expect(annule.historique.length).toBeGreaterThan(0);
    expect(
      annule.historique.every((h) => h.commission === 0 && h.statutPaiement === "Annulé"),
    ).toBe(true);
  });

  it("exporte un CSV dont la ligne TOTAL reprend le sommaire", () => {
    const csv = exporterEncaissementsCsv(vue);
    const lignes = csv.split("\n");
    expect(lignes[0]).toContain("Net propriétaire");
    expect(lignes.at(-1)).toMatch(/^TOTAL;/);
    expect(lignes.length).toBe(vue.lignes.length + 2);
  });

  it("borne la période demandée", () => {
    const mars = construireAnalyse(etatCanon(), {
      debut: "2026-03-01",
      fin: "2026-03-31",
      aujourdhui: "2026-03-05",
    });
    expect(mars.lignes.every((l) => l.checkOut > "2026-03-01" && l.checkIn <= "2026-03-31")).toBe(
      true,
    );
    expect(mars.kpi.loyerAttendu).toBeLessThan(vue.kpi.loyerAttendu);
  });
});
