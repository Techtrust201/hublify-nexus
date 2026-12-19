/**
 * Domaine pur du tiroir « Maintenance » (maquette Hücasa).
 * Agrège trois sources : remarques d'état des lieux (edl), rapports des prestataires (presta)
 * et signalements des résidents depuis l'application (app).
 */

export type SourceMaintenance = "edl" | "presta" | "app";
export type UrgenceMaintenance = "Faible" | "Normale" | "Urgente";

export type ResolutionMaintenance = {
  date: string;
  par: string;
};

export type LienMaintenance = {
  vers: "/vue-generale" | "/reservations" | "/gestion" | "/missions";
  libelle: string;
};

export type ElementMaintenance = {
  id: string;
  source: SourceMaintenance;
  libelleSource: string;
  bienId: string;
  bienNom: string;
  auteur: string;
  texte: string;
  categorie?: string;
  urgence?: UrgenceMaintenance;
  nbPhotos: number;
  date: string;
  heure: string;
  lien?: LienMaintenance;
  resolution: ResolutionMaintenance | null;
};

export type SaisieSignalementMaintenance = {
  source?: SourceMaintenance;
  bienId?: string;
  bienNom: string;
  reservationId?: string | null;
  missionId?: string | null;
  piece?: string;
  categorie?: string;
  urgence?: UrgenceMaintenance;
  libelleSource?: string;
  auteur?: string;
  description: string;
  nbPhotos?: number;
  dateSignalement?: string;
  heureSignalement?: string;
};

export const SOURCES_MAINTENANCE: Record<
  SourceMaintenance,
  { libelle: string; filtre: string; couleur: string }
> = {
  edl: { libelle: "État des lieux", filtre: "État des lieux", couleur: "#7c3aed" },
  presta: { libelle: "Prestataire", filtre: "Prestataires", couleur: "#0e7490" },
  app: { libelle: "Résident", filtre: "Résidents", couleur: "#c2410c" },
};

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

const REGEX_DATE_ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Formate une date ISO YYYY-MM-DD au format court de la maquette (« 30 nov. »). */
export function formaterDateCourteMaintenance(iso: string): string {
  if (!REGEX_DATE_ISO.test(iso)) return iso;
  const [, moisStr, jourStr] = iso.split("-");
  const mois = Number(moisStr) - 1;
  const jour = Number(jourStr);
  const libelleMois = MOIS_COURTS[mois];
  if (!libelleMois || !Number.isFinite(jour) || jour < 1 || jour > 31) return iso;
  return `${jour} ${libelleMois}`;
}

/** Trie les éléments du plus récent au plus ancien (date + heure). */
export function trierMaintenance(items: readonly ElementMaintenance[]): ElementMaintenance[] {
  return [...items].sort((a, b) => {
    const ka = `${a.date} ${a.heure}`;
    const kb = `${b.date} ${b.heure}`;
    if (ka === kb) return a.id.localeCompare(b.id);
    return ka < kb ? 1 : -1;
  });
}

/** Compte les problèmes non résolus (toutes sources ou une source donnée). */
export function compterMaintenanceOuverts(
  items: readonly ElementMaintenance[],
  source?: SourceMaintenance | "",
): number {
  return items.filter((x) => !x.resolution && (!source || x.source === source)).length;
}

export function estSourceMaintenance(v: unknown): v is SourceMaintenance {
  return v === "edl" || v === "presta" || v === "app";
}

export function estUrgenceMaintenance(v: unknown): v is UrgenceMaintenance {
  return v === "Faible" || v === "Normale" || v === "Urgente";
}

export function dateDuJourIso(maintenant: Date = new Date()): string {
  const y = maintenant.getFullYear();
  const m = String(maintenant.getMonth() + 1).padStart(2, "0");
  const d = String(maintenant.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export type SaisieSignalementValide = {
  source: SourceMaintenance;
  bienId: string;
  bienNom: string;
  reservationId: string | null;
  missionId: string | null;
  piece: string;
  categorie: string;
  urgence: UrgenceMaintenance;
  libelleSource: string;
  auteur: string;
  description: string;
  nbPhotos: number;
  dateSignalement: string;
  heureSignalement: string;
};

/** Valide et normalise une saisie de signalement de maintenance avant écriture en base. */
export function validerSaisieSignalement(
  input: SaisieSignalementMaintenance,
  maintenant: Date = new Date(),
): { ok: true; valeur: SaisieSignalementValide } | { ok: false; message: string } {
  const description = (input.description ?? "").trim();
  if (description.length === 0 || description.length > 2000) {
    return { ok: false, message: "Indiquez une description du problème (1 à 2000 caractères)." };
  }
  const bienNom = (input.bienNom ?? "").trim();
  if (bienNom.length === 0 || bienNom.length > 160) {
    return { ok: false, message: "Indiquez le logement concerné." };
  }
  const source: SourceMaintenance = estSourceMaintenance(input.source) ? input.source : "app";
  const urgence: UrgenceMaintenance = estUrgenceMaintenance(input.urgence)
    ? input.urgence
    : "Normale";
  const dateSignalement =
    input.dateSignalement && REGEX_DATE_ISO.test(input.dateSignalement)
      ? input.dateSignalement
      : dateDuJourIso(maintenant);
  const nbPhotos =
    typeof input.nbPhotos === "number" && Number.isFinite(input.nbPhotos) && input.nbPhotos >= 0
      ? Math.min(20, Math.floor(input.nbPhotos))
      : 0;
  const libelleDefaut =
    source === "edl"
      ? "État des lieux · résident"
      : source === "presta"
        ? "Rapport prestataire"
        : "Application résident · J’ai un problème";
  return {
    ok: true,
    valeur: {
      source,
      bienId: (input.bienId ?? "").trim().slice(0, 120),
      bienNom,
      reservationId: input.reservationId ? String(input.reservationId).trim().slice(0, 120) : null,
      missionId: input.missionId ? String(input.missionId).trim().slice(0, 120) : null,
      piece: (input.piece ?? "").trim().slice(0, 80),
      categorie: (input.categorie ?? "").trim().slice(0, 80),
      urgence,
      libelleSource: (input.libelleSource ?? "").trim().slice(0, 160) || libelleDefaut,
      auteur: (input.auteur ?? "").trim().slice(0, 120) || "Résident",
      description,
      nbPhotos,
      dateSignalement,
      heureSignalement: (input.heureSignalement ?? "").trim().slice(0, 10),
    },
  };
}
