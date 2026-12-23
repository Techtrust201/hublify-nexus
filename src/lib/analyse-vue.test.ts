import { describe, expect, it } from "vitest";
import { etatCanon } from "@/data/etat-canon";
import { netProprietaire } from "@/lib/analyse-finance";
import {
  construireAnalyse,
  exerciceParDefaut,
  fenetreCinqMois,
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

  it("calcule le taux d'occupation précédent sur la capacité de l'année civile précédente", () => {
    const etat = etatCanon();
    const bien = etat.biens[0]!;
    const modele = etat.reservationsDossier[0]!;
    // Février 2023 (28 jours) est entièrement occupé ; la période courante est février 2024 (29 jours).
    const etatPrec = {
      ...etat,
      reservationsDossier: [
        {
          ...modele,
          id: "fev-2023-plein",
          bienId: bien.id,
          arrivee: "2023-02-01",
          depart: "2023-03-01",
          statut: "Confirmé" as const,
        },
      ],
    };
    const vue = construireAnalyse(etatPrec, {
      debut: "2024-02-01",
      fin: "2024-02-29",
      aujourdhui: "2026-03-05",
      bienId: bien.id,
    });
    expect(vue.mois).toHaveLength(1);
    expect(vue.mois[0]?.tauxPrecedent).toBe(100);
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

  describe("revenus au prorata des nuits de la période", () => {
    const AN_2026 = { debut: "2026-01-01", fin: "2026-12-31", aujourdhui: "2026-12-04" };
    const AN_2025 = { debut: "2025-01-01", fin: "2025-12-31", aujourdhui: "2026-12-04" };
    const base = etatCanon();
    const bien = base.biens[0]!;
    const modele = base.reservationsDossier[0]!;
    const sejour = (
      id: string,
      arrivee: string,
      depart: string,
      montant: number,
      extra: Record<string, unknown> = {},
    ) => ({
      ...modele,
      id,
      bienId: bien.id,
      arrivee,
      depart,
      montant,
      paye: 0,
      reductionMontant: 0,
      reductionPourcent: 0,
      fraisPlateforme: 0,
      commissionMontant: 0,
      commissionPourcent: 0,
      fraisMenage: 0,
      taxeSejour: 0,
      upsellIds: [],
      plateforme: "Direct" as const,
      type: "Saisonnier",
      statut: "Confirmé" as const,
      ...extra,
    });
    const avec = (liste: ReturnType<typeof sejour>[]) => ({
      ...base,
      reservationsDossier: liste as unknown as typeof base.reservationsDossier,
    });

    it("un bail d'un an commencé en novembre ne pèse que pour ses 53 nuits de 2026", () => {
      // 09/11/2026 → 09/11/2027 : 365 nuits, dont 53 en 2026.
      const etat = avec([
        sejour("bail", "2026-11-09", "2027-11-09", 73_000, { type: "Bail meublé" }),
      ]);
      const k = construireAnalyse(etat, AN_2026).kpi;
      expect(k.revenuTotal).toBe(Math.round(7_300_000 * (53 / 365)));
      // Le loyer attendu suit la même règle : plus de « séjour entier » (7 300 000) pour 53 nuits.
      expect(k.loyerAttendu).toBe(k.revenuTotal);
      // Le tableau des encaissements, lui, garde le séjour entier, ligne par ligne.
      expect(construireAnalyse(etat, AN_2026).lignes[0]!.ventilation.prixReference).toBe(7_300_000);
    });

    it("un séjour à cheval sur deux années se répartit au lieu de compter deux fois", () => {
      const etat = avec([sejour("cheval", "2025-12-30", "2026-01-03", 400)]);
      const a2025 = construireAnalyse(etat, AN_2025).kpi.revenuTotal;
      const a2026 = construireAnalyse(etat, AN_2026).kpi.revenuTotal;
      expect(a2025).toBe(20_000);
      expect(a2026).toBe(20_000);
      expect(a2025 + a2026).toBe(40_000);
    });

    it("n'ajoute rien pour une réservation annulée, ni aux revenus ni aux nuits", () => {
      const etat = avec([
        sejour("ok", "2026-03-01", "2026-03-05", 400),
        sejour("annule", "2024-12-10", "2026-12-10", 9_600, { statut: "Annulé" }),
      ]);
      const v = construireAnalyse(etat, AN_2026);
      expect(v.kpi.revenuTotal).toBe(40_000);
      expect(v.kpi.nuitsReservees).toBe(4);
      expect(v.lignes.map((l) => l.id)).toEqual(["ok"]);
      expect(v.kpi.logementsOccupesPrecedent).toBe(0);
    });

    it("le graphique répartit le brut par mois et le net vaut brut − commissions", () => {
      const etat = avec([
        sejour("avril", "2026-04-28", "2026-05-02", 400, {
          plateforme: "Airbnb",
          // Payout partiel saisi : il ne doit pas tirer le net du graphique vers le bas.
          paye: 50,
        }),
      ]);
      const v = construireAnalyse(etat, AN_2026);
      const avril = v.mois.find((m) => m.cle === "2026-04")!;
      const mai = v.mois.find((m) => m.cle === "2026-05")!;
      // 3 nuits en avril (28, 29, 30), 1 nuit en mai.
      expect(avril.revenuBrut).toBe(30_000);
      expect(mai.revenuBrut).toBe(10_000);
      const commission = v.lignes[0]!.ventilation.commissionOta;
      expect(commission).toBeGreaterThan(0);
      expect(avril.revenuNet + mai.revenuNet).toBe(40_000 - commission);
      expect(v.mois.reduce((n, m) => n + m.revenuBrut, 0)).toBe(v.kpi.revenuTotal);
      expect(v.kpi.commissionsOtaPeriode).toBe(commission);
    });

    it("les mois s'additionnent au centime près du total, même quand le prorata ne tombe pas juste", () => {
      // 100,01 € sur 7 nuits à cheval sur trois mois : aucun centime perdu ni créé.
      const etat = avec([
        sejour("trois-mois", "2026-03-29", "2026-04-05", 100.01, { plateforme: "Airbnb" }),
        sejour("deux-mois", "2026-05-30", "2026-06-02", 99.99, { plateforme: "Booking.com" }),
        sejour("annee", "2026-02-10", "2026-09-20", 1234.57, { type: "Bail meublé" }),
      ]);
      const v = construireAnalyse(etat, AN_2026);
      const somme = (cle: "revenuBrut" | "revenuNet") => v.mois.reduce((n, m) => n + m[cle], 0);
      expect(somme("revenuBrut")).toBe(v.kpi.revenuTotal);
      expect(somme("revenuNet")).toBe(v.kpi.revenuTotal - v.kpi.commissionsOtaPeriode);
      expect(v.kpi.revenuTotal).toBe(10_001 + 9_999 + 123_457);
    });

    it("un séjour sans nuit ne fausse pas le prix moyen par nuit", () => {
      const etat = avec([
        sejour("jour", "2026-03-10", "2026-03-10", 500),
        sejour("court", "2026-03-20", "2026-03-22", 200),
      ]);
      const k = construireAnalyse(etat, AN_2026).kpi;
      expect(k.nuitsCourteDuree).toBe(2);
      expect(k.revenuCourteDuree).toBe(20_000);
    });

    it("le revenu moyen par nuit s'appuie sur les nuits de la période, hors bail", () => {
      const etat = avec([
        sejour("court", "2025-12-30", "2026-01-03", 400),
        sejour("bail", "2026-01-01", "2026-12-31", 36_500, { type: "Bail meublé" }),
      ]);
      const k = construireAnalyse(etat, AN_2026).kpi;
      expect(k.nuitsCourteDuree).toBe(2);
      expect(k.revenuCourteDuree).toBe(20_000);
    });

    describe("loyers attendus, encaissés et restant au prorata (défaut 1)", () => {
      it("un bail commencé en novembre n'attend que ses 53 nuits de 2026, et l'encaissé suit", () => {
        // 73 000 € sur 365 nuits, 1 500 € déjà reçus.
        const etat = avec([
          sejour("bail", "2026-11-09", "2027-11-09", 73_000, { type: "Bail meublé", paye: 1_500 }),
        ]);
        const k = construireAnalyse(etat, AN_2026).kpi;
        const attendu = Math.round(7_300_000 * (53 / 365));
        const encaisse = Math.round(150_000 * (53 / 365));
        expect(k.loyerAttendu).toBe(attendu);
        expect(k.loyerEncaisse).toBe(encaisse);
        expect(k.loyerRestant).toBe(attendu - encaisse);
        expect(k.loyerRestant).toBeGreaterThanOrEqual(0);
      });

      it("un séjour à cheval sur deux années n'est attendu qu'une fois en tout", () => {
        const etat = avec([sejour("cheval", "2025-12-30", "2026-01-03", 400, { paye: 400 })]);
        const a2025 = construireAnalyse(etat, AN_2025).kpi;
        const a2026 = construireAnalyse(etat, AN_2026).kpi;
        expect(a2025.loyerAttendu + a2026.loyerAttendu).toBe(40_000);
        expect(a2025.loyerEncaisse + a2026.loyerEncaisse).toBe(40_000);
        expect(a2025.loyerRestant + a2026.loyerRestant).toBe(0);
      });

      it("attendu = encaissé + restant pour tout mélange de séjours, sans restant négatif", () => {
        const etat = avec([
          sejour("a", "2026-03-29", "2026-04-05", 100.01, { paye: 33.33 }),
          sejour("b", "2025-12-20", "2026-01-10", 999.99, { paye: 999.99 }),
          sejour("c", "2026-12-20", "2027-02-10", 5_000, { type: "Bail meublé", paye: 1 }),
          sejour("d", "2026-05-01", "2026-05-04", 300, { paye: 500 }),
        ]);
        for (const filtre of [
          AN_2026,
          AN_2025,
          { ...AN_2026, debut: "2026-04-01", fin: "2026-04-30" },
        ]) {
          const k = construireAnalyse(etat, filtre).kpi;
          expect(k.loyerAttendu).toBe(k.loyerEncaisse + k.loyerRestant);
          expect(k.loyerRestant).toBeGreaterThanOrEqual(0);
          expect(k.loyerAttendu).toBe(k.revenuTotal);
        }
      });

      it("ne compte pas un séjour annulé ni un séjour hors période", () => {
        const etat = avec([
          sejour("annule", "2026-03-01", "2026-03-05", 400, { statut: "Annulé", paye: 400 }),
          sejour("hors", "2027-03-01", "2027-03-05", 400),
        ]);
        const k = construireAnalyse(etat, AN_2026).kpi;
        expect([k.loyerAttendu, k.loyerEncaisse, k.loyerRestant]).toEqual([0, 0, 0]);
      });
    });

    describe("évolution du revenu sur une base cohérente (défaut 2)", () => {
      it("compare des nuits à des nuits : deux années identiques donnent 0 %, pas -97 %", () => {
        // Même séjour en 2025 et en 2026, entièrement payé.
        const etat = avec([
          sejour("n-1", "2025-03-01", "2025-03-05", 400, { paye: 400 }),
          sejour("n", "2026-03-01", "2026-03-05", 400, { paye: 400 }),
        ]);
        const k = construireAnalyse(etat, AN_2026).kpi;
        expect(k.variationRevenu).toBe(0);
        expect(k.variationEncaisse).toBe(0);
      });

      it("ne dépend plus du séjour entier d'un bail commencé avant la période", () => {
        // 2026 : un séjour de 4 nuits (400 €) ; 2027 : un bail d'un an (365 nuits) commencé en 2026.
        const etat = avec([
          sejour("court", "2026-03-01", "2026-03-05", 400, { paye: 400 }),
          sejour("bail", "2026-11-09", "2027-11-09", 73_000, { type: "Bail meublé", paye: 1_500 }),
        ]);
        const an2027 = { debut: "2027-01-01", fin: "2027-12-31", aujourdhui: "2026-12-04" };
        const v2026 = construireAnalyse(etat, AN_2026).kpi;
        const v2027 = construireAnalyse(etat, an2027).kpi;
        const rev2026 = 40_000 + Math.round(7_300_000 * (53 / 365));
        const rev2027 = Math.round(7_300_000 * (312 / 365));
        expect(v2026.revenuTotal).toBe(rev2026);
        expect(v2027.revenuTotal).toBe(rev2027);
        expect(v2027.variationRevenu).toBe(Math.round(((rev2027 - rev2026) / rev2026) * 100));
        // Avant correction : encaissé du séjour entier (1 500 €) contre l'encaissé de 2026 par arrivée.
        expect(v2027.variationRevenu).toBeGreaterThan(0);
      });

      it("la fenêtre précédente couvre exactement la même plage, un 29 février compris", () => {
        // Un bail à 100 € la nuit sur 2027 et 2028. Février 2028 : 29 nuits ; février 2027 : 28.
        const etat = avec([
          sejour("bail", "2027-01-01", "2029-01-01", 73_100, { type: "Bail meublé" }),
        ]);
        const fev2028 = { debut: "2028-02-01", fin: "2028-02-29", aujourdhui: "2026-12-04" };
        const k = construireAnalyse(etat, fev2028).kpi;
        expect(k.revenuTotal).toBe(29 * 10_000);
        // 2027-02-01 → 2027-02-28 : 28 nuits à 100 € ; +1 nuit = +3,57 % → 4 %.
        expect(k.variationRevenu).toBe(4);
        // Le 29/02/2028 seul se compare au 28/02/2027 seul : une nuit des deux côtés.
        const jour = { debut: "2028-02-29", fin: "2028-02-29", aujourdhui: "2026-12-04" };
        expect(construireAnalyse(etat, jour).kpi.variationRevenu).toBe(0);
      });

      it("renvoie null quand la période précédente est vide, et ignore ses séjours annulés", () => {
        const etat = avec([
          sejour("n", "2026-03-01", "2026-03-05", 400),
          sejour("annule", "2025-03-01", "2025-03-05", 400, { statut: "Annulé", paye: 400 }),
        ]);
        const k = construireAnalyse(etat, AN_2026).kpi;
        expect(k.variationRevenu).toBeNull();
        expect(k.variationEncaisse).toBeNull();
      });

      it("filtre par logement des deux côtés", () => {
        const autre = base.biens.find((b) => b.id !== bien.id)!;
        const etat = avec([
          sejour("a-1", "2025-03-01", "2025-03-05", 400),
          sejour("a", "2026-03-01", "2026-03-05", 800),
          { ...sejour("b-1", "2025-03-01", "2025-03-05", 4_000), bienId: autre.id },
        ]);
        const k = construireAnalyse(etat, { ...AN_2026, bienId: bien.id }).kpi;
        expect(k.variationRevenu).toBe(100);
      });
    });

    describe("« Frais de ménage » ne montre que le ménage (défaut 3)", () => {
      const mission = (id: string, type: string, date: string) =>
        ({
          ...base.missions[0]!,
          id,
          bienId: bien.id,
          type,
          date,
          statut: "a_faire",
        }) as (typeof base.missions)[number];

      it("isole les missions de ménage du total des frais de gestion", () => {
        const etat = {
          ...base,
          reservationsDossier: [],
          edl: [],
          missions: [
            mission("m1", "Menage", "2026-03-01"),
            mission("m2", "Menage", "2026-04-01"),
            mission("m3", "Check-in", "2026-03-01"),
            mission("m4", "Maintenance", "2026-03-02"),
          ],
        };
        const k = construireAnalyse(etat, AN_2026).kpi;
        // Ménage 45 € × 2 ; le linge (12 € × 2), le check-in (20 €) et les travaux (80 €) restent dans les frais de gestion.
        expect(k.fraisMenageHt).toBe(9_000);
        expect(k.nbMenages).toBe(2);
        expect(k.fraisGestionHt).toBe(9_000 + 2_400 + 2_000 + 8_000);
        expect(k.fraisMenageHt).toBeLessThan(k.fraisGestionHt);
      });

      it("vaut 0 sans mission de ménage, même avec d'autres frais", () => {
        const etat = {
          ...base,
          reservationsDossier: [],
          edl: [],
          missions: [mission("m3", "Check-in", "2026-03-01")],
        };
        const k = construireAnalyse(etat, AN_2026).kpi;
        expect([k.fraisMenageHt, k.nbMenages]).toEqual([0, 0]);
        expect(k.fraisGestionHt).toBe(2_000);
      });
    });
  });
});

describe("exerciceParDefaut et fenetreCinqMois", () => {
  it("cale la période par défaut sur le mois en cours (1er du mois → 1er du mois suivant)", () => {
    expect(exerciceParDefaut("2026-12-23")).toEqual({ debut: "2026-12-01", fin: "2027-01-01" });
    expect(exerciceParDefaut("2026-04-15")).toEqual({ debut: "2026-04-01", fin: "2026-05-01" });
  });

  it("construit une fenêtre glissante de 5 mois, y compris à cheval sur deux années", () => {
    expect(fenetreCinqMois("2026-12-01")).toEqual({ debut: "2026-08-01", fin: "2026-12-31" });
    expect(fenetreCinqMois("2026-02-01")).toEqual({ debut: "2025-10-01", fin: "2026-02-28" });
  });
});
