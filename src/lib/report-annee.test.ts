import { describe, expect, it } from "vitest";
import { estBissextile, memeDateAnnee, reporterSurAnnee, REPORT_K_MAX } from "@/lib/report-annee";

const JOURS = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
const jour = (iso: string) => JOURS[new Date(`${iso}T12:00:00Z`).getUTCDay()];
const nuits = (d: string, f: string) =>
  Math.round((Date.parse(`${f}T12:00:00Z`) - Date.parse(`${d}T12:00:00Z`)) / 86_400_000);

describe("années bissextiles", () => {
  it("règle grégorienne", () => {
    expect([2024, 2028, 2000, 2400].map(estBissextile)).toEqual([true, true, true, true]);
    expect([2026, 2027, 2100, 1900].map(estBissextile)).toEqual([false, false, false, false]);
  });
  it("memeDateAnnee : le 29 février n'existe que les années bissextiles", () => {
    expect(memeDateAnnee("2028-02-29", 1)).toBe("2029-03-01");
    expect(memeDateAnnee("2028-02-29", 4)).toBe("2032-02-29");
    expect(memeDateAnnee("2028-02-29", 72)).toBe("2100-03-01"); // 2100 n'est pas bissextile
    expect(memeDateAnnee("2027-02-28", 1)).toBe("2028-02-28");
    expect(memeDateAnnee("2026-12-31", 1)).toBe("2027-12-31");
  });
});

describe("garder les dates", () => {
  it("période ordinaire : mêmes jours et mois, k années plus tard", () => {
    expect(reporterSurAnnee({ debut: "2026-12-01", depart: "2027-01-06" }, 1, "dates")).toEqual({
      ok: true,
      debut: "2027-12-01",
      depart: "2028-01-06",
      nuits: 36,
    });
    expect(
      reporterSurAnnee({ debut: "2026-05-12", depart: "2026-05-24" }, 3, "dates"),
    ).toMatchObject({
      debut: "2029-05-12",
      depart: "2029-05-24",
    });
  });
  it("fin d'année et période à cheval sur deux années", () => {
    const r = reporterSurAnnee({ debut: "2026-12-30", depart: "2027-01-03" }, 1, "dates");
    expect(r).toEqual({ ok: true, debut: "2027-12-30", depart: "2028-01-03", nuits: 4 });
    const r2 = reporterSurAnnee({ debut: "2027-12-31", depart: "2028-01-01" }, 2, "dates");
    expect(r2).toMatchObject({ debut: "2029-12-31", depart: "2030-01-01", nuits: 1 });
  });
  it("29 février : la nuit disparaît les années non bissextiles, jamais l'inverse", () => {
    // 28 et 29 février (2 nuits) → une seule nuit en 2029.
    expect(reporterSurAnnee({ debut: "2028-02-28", depart: "2028-03-01" }, 1, "dates")).toEqual({
      ok: true,
      debut: "2029-02-28",
      depart: "2029-03-01",
      nuits: 1,
    });
    // Départ le 29 février (dernière nuit le 28) : inchangé en durée.
    expect(
      reporterSurAnnee({ debut: "2028-02-27", depart: "2028-02-29" }, 1, "dates"),
    ).toMatchObject({
      debut: "2029-02-27",
      depart: "2029-03-01",
      nuits: 2,
    });
    // Première nuit le 29 février : elle saute au 1er mars.
    expect(
      reporterSurAnnee({ debut: "2028-02-29", depart: "2028-03-05" }, 1, "dates"),
    ).toMatchObject({
      debut: "2029-03-01",
      depart: "2029-03-05",
      nuits: 4,
    });
    // Vers une année bissextile : le 28 reste le 28.
    expect(
      reporterSurAnnee({ debut: "2027-02-28", depart: "2027-03-02" }, 1, "dates"),
    ).toMatchObject({
      debut: "2028-02-28",
      depart: "2028-03-02",
    });
    // Quatre ans plus tard : le 29 février existe de nouveau.
    expect(
      reporterSurAnnee({ debut: "2028-02-29", depart: "2028-03-02" }, 4, "dates"),
    ).toMatchObject({
      debut: "2032-02-29",
      depart: "2032-03-02",
      nuits: 2,
    });
  });
  it("une période réduite à la nuit du 29 février ne se reporte pas sur une année ordinaire", () => {
    const r = reporterSurAnnee({ debut: "2028-02-29", depart: "2028-03-01" }, 1, "dates");
    expect(r.ok).toBe(false);
    expect(!r.ok && r.message).toContain("29 février");
    expect(reporterSurAnnee({ debut: "2028-02-29", depart: "2028-03-01" }, 4, "dates").ok).toBe(
      true,
    );
  });
});

describe("garder les jours de la semaine", () => {
  const cas: [string, string, number][] = [
    ["2026-12-04", "2026-12-06", 1], // vendredi → dimanche (week-end)
    ["2026-12-30", "2027-01-03", 1], // à cheval sur deux années
    ["2028-02-28", "2028-03-02", 1], // autour du 29 février
    ["2028-02-29", "2028-03-05", 1], // première nuit le 29 février
    ["2026-07-04", "2026-09-01", 2], // vacances d'été
    ["2027-12-31", "2028-01-02", 5],
    ["2024-02-29", "2024-03-02", 4],
    ["2026-01-01", "2026-01-02", 10],
  ];
  it.each(cas)(
    "%s → %s sur k=%i : même jour de semaine, même durée, année cible respectée",
    (debut, depart, k) => {
      const r = reporterSurAnnee({ debut, depart }, k, "semaine");
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(jour(r.debut)).toBe(jour(debut));
      expect(jour(r.depart)).toBe(jour(depart));
      expect(nuits(r.debut, r.depart)).toBe(nuits(debut, depart));
      expect(r.nuits).toBe(nuits(debut, depart));
      // Le début reporté reste à moins de 4 jours de la même date, k années plus tard.
      const base = memeDateAnnee(debut, k);
      expect(Math.abs(nuits(base, r.debut))).toBeLessThanOrEqual(3);
    },
  );
  it("valeurs connues (vérifiées au calendrier)", () => {
    // 4 décembre 2026 = vendredi ; en 2027 le vendredi le plus proche du 4 décembre est le 3.
    expect(reporterSurAnnee({ debut: "2026-12-04", depart: "2026-12-06" }, 1, "semaine")).toEqual({
      ok: true,
      debut: "2027-12-03",
      depart: "2027-12-05",
      nuits: 2,
    });
    // Samedi 30 décembre 2028 → samedi 29 décembre 2029.
    expect(
      reporterSurAnnee({ debut: "2028-12-30", depart: "2029-01-06" }, 1, "semaine"),
    ).toMatchObject({
      debut: "2029-12-29",
      depart: "2030-01-05",
    });
  });
  it("k = 28 : le calendrier se répète à l'identique (cycle de 28 ans, hors siècles)", () => {
    const r = reporterSurAnnee({ debut: "2026-12-04", depart: "2026-12-06" }, 28, "semaine");
    expect(r).toMatchObject({ debut: "2054-12-04", depart: "2054-12-06" });
  });
});

describe("garde-fous", () => {
  it("k entier de 1 à REPORT_K_MAX", () => {
    const p = { debut: "2026-05-01", depart: "2026-05-03" };
    for (const k of [0, -1, 1.5, REPORT_K_MAX + 1, Number.NaN]) {
      expect(reporterSurAnnee(p, k, "dates").ok, String(k)).toBe(false);
    }
    expect(reporterSurAnnee(p, REPORT_K_MAX, "dates").ok).toBe(true);
  });
  it("période invalide ou sans nuit", () => {
    expect(reporterSurAnnee({ debut: "", depart: "2026-05-03" }, 1, "dates").ok).toBe(false);
    expect(reporterSurAnnee({ debut: "2026-02-30", depart: "2026-03-03" }, 1, "dates").ok).toBe(
      false,
    );
    expect(reporterSurAnnee({ debut: "2026-05-03", depart: "2026-05-03" }, 1, "semaine").ok).toBe(
      false,
    );
  });
});
