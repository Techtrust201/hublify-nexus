import { describe, expect, it } from "vitest";
import {
  compterMissionsArchivables,
  compterMissionsRecuesNouvelles,
  creneauEnConflit,
  formaterDureeMission,
  genererCreneauxMission,
  statutMissionRecue,
  type MissionRecue,
} from "@/lib/missions-recues";

const base: MissionRecue = {
  id: "m1",
  equipeId: "eq1",
  orgEmetteur: "Conciergerie Cannes Lérins",
  gestionnaire: "Sophie Marchal",
  typeMission: "État des lieux",
  logement: "Villa Californie",
  adresse: "12 avenue de Vallauris, 06400 Cannes",
  dateMission: "2026-12-20",
  plageDebut: "09:00",
  plageFin: "12:00",
  dureeMin: 60,
  note: "Entrée avec photos.",
  statut: "new",
  heureChoisie: null,
  archivee: false,
};

describe("missions-recues (domaine pur)", () => {
  it("génère les créneaux de 30 min qui tiennent dans la plage et détecte les conflits", () => {
    expect(genererCreneauxMission("09:00", "12:00", 60)).toEqual([
      "09:00",
      "09:30",
      "10:00",
      "10:30",
      "11:00",
    ]);
    expect(formaterDureeMission(45)).toBe("45 min");
    expect(formaterDureeMission(90)).toBe("1 h 30");
    const occupes = [{ debut: "10:00", fin: "11:00", titre: "Check-in" }];
    expect(creneauEnConflit(occupes, "09:00", 60)).toBeNull();
    expect(creneauEnConflit(occupes, "09:30", 60)?.titre).toBe("Check-in");
  });

  it("calcule les statuts et compteurs (nouvelles / archivables)", () => {
    const fin: MissionRecue = { ...base, id: "m2", statut: "acc", dateMission: "2026-12-10" };
    const ref: MissionRecue = { ...base, id: "m3", statut: "ref" };
    const acc: MissionRecue = { ...base, id: "m4", statut: "acc", dateMission: "2026-12-22" };
    expect(statutMissionRecue(base, "2026-12-18").code).toBe("new");
    expect(statutMissionRecue(fin, "2026-12-18").code).toBe("fin");
    expect(statutMissionRecue(ref, "2026-12-18").code).toBe("ref");
    expect(statutMissionRecue(acc, "2026-12-18").code).toBe("acc");
    expect(compterMissionsRecuesNouvelles([base, fin, ref, acc])).toBe(1);
    expect(compterMissionsArchivables([base, fin, ref, acc], "2026-12-18")).toBe(2);
  });
});
