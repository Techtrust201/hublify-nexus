/**
 * Domaine pur de la page « Missions reçues » (maquette Hücasa, V.tmrecv).
 */

export type StatutMissionRecue = "new" | "acc" | "ref" | "quit";

export type EquipeExterne = {
  id: string;
  nomOrg: string;
  gestionnaire: string;
  roleLibelle: string;
  visibilite: string;
  membreDepuis: string;
  actif: boolean;
};

export type MissionRecue = {
  id: string;
  equipeId: string;
  orgEmetteur: string;
  gestionnaire: string;
  typeMission: string;
  logement: string;
  adresse: string;
  dateMission: string;
  plageDebut: string;
  plageFin: string;
  dureeMin: number;
  note: string;
  statut: StatutMissionRecue;
  heureChoisie: string | null;
  archivee: boolean;
  commenceeLe?: string;
  termineeLe?: string;
  annuleeLe?: string;
};

export type ActionMissionAcceptee = "commencer" | "terminer" | "horaire" | "annuler";

export type CreneauOccupe = {
  debut: string;
  fin: string;
  titre: string;
};

const JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"] as const;

const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
] as const;

const MOIS_COURTS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
] as const;

export function heureEnMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return (h ?? 0) * 60 + (m ?? 0);
}

export function minutesEnHeure(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
}

export function estHeureValide(v: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
}

export function dateDuJourMissions(maintenant: Date = new Date()): string {
  const y = maintenant.getFullYear();
  const m = String(maintenant.getMonth() + 1).padStart(2, "0");
  const d = String(maintenant.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + d;
}

export function formaterDateLongueMission(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d);
  const jour = JOURS[dt.getDay()] ?? "";
  const mois = MOIS[m - 1] ?? "";
  return jour + " " + d + " " + mois + " " + y;
}

export function formaterDateCourteMission(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return d + " " + (MOIS_COURTS[m - 1] ?? "") + " " + y;
}

export function formaterDureeMission(dureeMin: number): string {
  if (dureeMin >= 60) {
    const h = Math.floor(dureeMin / 60);
    const r = dureeMin % 60;
    return h + " h" + (r ? " " + r : "");
  }
  return dureeMin + " min";
}

/** Créneaux par pas de 30 minutes qui tiennent dans la plage proposée (tmSlots). */
export function genererCreneauxMission(
  plageDebut: string,
  plageFin: string,
  dureeMin: number,
): string[] {
  const a = heureEnMinutes(plageDebut);
  const b = heureEnMinutes(plageFin) - dureeMin;
  const res: string[] = [];
  for (let t = a; t <= b; t += 30) {
    res.push(minutesEnHeure(t));
  }
  return res;
}

/** Renvoie le premier créneau occupé qui chevauche [heureDebut, heureDebut + dureeMin], sinon null. */
export function creneauEnConflit(
  occupes: readonly CreneauOccupe[],
  heureDebut: string,
  dureeMin: number,
): CreneauOccupe | null {
  const a = heureEnMinutes(heureDebut);
  const b = a + dureeMin;
  for (const o of occupes) {
    const oa = heureEnMinutes(o.debut);
    const ob = heureEnMinutes(o.fin);
    if (a < ob && b > oa) return o;
  }
  return null;
}

export function estMissionTerminee(m: MissionRecue, aujourdhui: string): boolean {
  return (
    m.statut === "acc" && (Boolean(m.termineeLe) || (!m.commenceeLe && m.dateMission < aujourdhui))
  );
}

export function statutMissionRecue(
  m: MissionRecue,
  aujourdhui: string,
): { libelle: string; code: "new" | "acc" | "fin" | "ref" } {
  if (m.statut === "new") return { libelle: "☑ Nouvelle demande", code: "new" };
  if (m.statut === "ref") return { libelle: m.annuleeLe ? "✕ Annulée" : "✕ Refusée", code: "ref" };
  if (m.statut === "quit") return { libelle: "Annulée · équipe quittée", code: "ref" };
  if (estMissionTerminee(m, aujourdhui)) return { libelle: "✓ Terminée", code: "fin" };
  if (m.commenceeLe) return { libelle: "● En cours", code: "acc" };
  return { libelle: "✓ Acceptée", code: "acc" };
}

export function compterMissionsRecuesNouvelles(missions: readonly MissionRecue[]): number {
  return missions.filter((m) => m.statut === "new" && !m.archivee).length;
}

export function compterMissionsArchivables(
  missions: readonly MissionRecue[],
  aujourdhui: string,
): number {
  return missions.filter(
    (m) =>
      !m.archivee &&
      (m.statut === "ref" || m.statut === "quit" || estMissionTerminee(m, aujourdhui)),
  ).length;
}

export function trierMissionsRecues(missions: readonly MissionRecue[]): MissionRecue[] {
  return [...missions].sort((a, b) => {
    const an = a.statut === "new" ? 1 : 0;
    const bn = b.statut === "new" ? 1 : 0;
    if (bn !== an) return bn - an;
    return a.dateMission < b.dateMission ? -1 : a.dateMission > b.dateMission ? 1 : 0;
  });
}

export function initialesOrg(nom: string): string {
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
