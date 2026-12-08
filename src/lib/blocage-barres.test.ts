import { describe, expect, it } from "vitest";
import {
  barresBlocage,
  estBlocageAffiche,
  libelleBarreBlocage,
  motifSeulBarreBlocage,
  titreBarreBlocage,
} from "@/lib/blocage-barres";

const jours = Array.from({ length: 10 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
const b = (date: string, motif: string, note?: string) => ({
  id: `blk-${date}`,
  bienId: "bien-1",
  date,
  motif,
  ...(note ? { note } : {}),
});

describe("barresBlocage", () => {
  it("réunit les nuits consécutives de même motif en une seule barre", () => {
    const barres = barresBlocage(jours, [
      b("2026-12-03", "Travaux", "Peinture du salon"),
      b("2026-12-04", "Travaux", "Peinture du salon"),
      b("2026-12-05", "travaux "),
    ]);
    expect(barres).toHaveLength(1);
    expect(barres[0]).toMatchObject({
      debut: "2026-12-03",
      fin: "2026-12-05",
      premier: 2,
      nbJours: 3,
      motif: "Travaux",
      notes: ["Peinture du salon"],
    });
  });

  it("sépare les barres quand le motif change ou qu'une nuit est libre", () => {
    const barres = barresBlocage(jours, [
      b("2026-12-01", "Travaux"),
      b("2026-12-02", "Usage du propriétaire"),
      b("2026-12-04", "Usage du propriétaire"),
    ]);
    expect(barres.map((x) => [x.debut, x.fin, x.motif])).toEqual([
      ["2026-12-01", "2026-12-01", "Travaux"],
      ["2026-12-02", "2026-12-02", "Usage du propriétaire"],
      ["2026-12-04", "2026-12-04", "Usage du propriétaire"],
    ]);
  });

  it("ignore les périodes de bail « Ouverture » et « Ouverture BAIL »", () => {
    const barres = barresBlocage(jours, [
      b("2026-12-06", "Ouverture"),
      b("2026-12-07", "Ouverture BAIL"),
      b("2026-12-08", "ouverture  bail"),
    ]);
    expect(barres).toEqual([]);
    expect(estBlocageAffiche({ motif: "Ouverture" })).toBe(false);
    expect(estBlocageAffiche({ motif: "Travaux" })).toBe(true);
  });

  it("ne garde que la partie visible d'un blocage qui dépasse les jours affichés", () => {
    const barres = barresBlocage(jours, [b("2026-11-30", "Travaux"), b("2026-12-01", "Travaux")]);
    expect(barres).toHaveLength(1);
    expect(barres[0]).toMatchObject({ debut: "2026-12-01", premier: 0, nbJours: 1 });
  });
});

describe("libellés", () => {
  it("écrit « Bloqué · <motif> »", () => {
    expect(libelleBarreBlocage("peinture")).toBe("Bloqué · peinture");
    expect(libelleBarreBlocage("Travaux")).toBe("Bloqué · Travaux");
  });

  it("écrit « Bloqué » seul pour l'ancien motif « Bloqué » ou un motif vide", () => {
    expect(libelleBarreBlocage("Bloqué")).toBe("Bloqué");
    expect(libelleBarreBlocage("")).toBe("Bloqué");
  });

  it("ajoute la note au survol", () => {
    expect(titreBarreBlocage({ motif: "Travaux", notes: ["Peinture du salon"] })).toBe(
      "Bloqué · Travaux — Peinture du salon",
    );
    expect(titreBarreBlocage({ motif: "Travaux", notes: [] })).toBe("Bloqué · Travaux");
  });
});

describe("motifSeulBarreBlocage", () => {
  it("renvoie le motif seul", () => {
    expect(motifSeulBarreBlocage("Travaux")).toBe("Travaux");
    expect(motifSeulBarreBlocage(" peinture ")).toBe("peinture");
  });

  it("renvoie « Bloqué » pour un motif vide ou « Bloqué »", () => {
    expect(motifSeulBarreBlocage("")).toBe("Bloqué");
    expect(motifSeulBarreBlocage("Bloqué")).toBe("Bloqué");
  });
});
