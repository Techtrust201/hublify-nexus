import type { MissionMo1 } from "@/data/planning-mo1";
import { emojiMission } from "@/data/v1-metier";
import {
  JOURS_MAX_PRESTATION,
  ecrireDescription,
  heureAffichee,
  joursPrestation,
  plageValide,
  type AttributionPrestation,
  type MetaPrestation,
} from "@/lib/gestionnaire-planning";
import { decoderChoixAssigne, fusionnerMetaFenetre } from "@/lib/fenetre-mission";
import { decalerJour, ecartJours, estJourValide } from "@/lib/poignees-periode";

/**
 * Planning P6 : assistant « Configurer la mission » en 4 étapes — règles pures.
 * Maquette Yannick, vidéo 1, 03:51–04:16 (« une autre prestation, de la maintenance, plomberie,
 * fuite sous l'évier, valider, continuer, là t'as ton créneau, la date de créneau qui a été définie
 * en faisant la sélection, pas de tarif parce que c'est moi qui le fais, créer la mission ») :
 * 1. Logement, type de prestation, sous-type, description, réservation liée ;
 * 2. Période d'intervention : dates de la sélection, « Entre les deux réservations » ;
 * 3. Prestataire et paiement : qui paie, qui intervient, tarif facultatif ;
 * 4. Consignes pour le prestataire, puis « Créer la mission » ou « Proposer sur le marketplace ».
 *
 * Aucune nouvelle table : une mission est une ligne `missions` par jour, avec sa méta JSON dans
 * `description` (même format que la fenêtre « Créer une Mission »). Le sous-type est le « type
 * libre » existant (`meta.typeLibre`), le marketplace est `meta.marketplace`, comme l'action
 * « Proposer sur le marketplace » du panneau de la mission.
 */

export type TypeAssistantMission = MissionMo1["type"];

export const TYPES_ASSISTANT_MISSION: Array<{ id: TypeAssistantMission; label: string }> = [
  { id: "Maintenance", label: "Maintenance" },
  { id: "Menage", label: "Ménage" },
  { id: "Check-in", label: "Check-in" },
  { id: "Check-out", label: "Check-out" },
  { id: "Inventaire", label: "État des lieux" },
];

/** Sous-types proposés pour une maintenance (liste de la maquette). */
export const SOUS_TYPES_MAINTENANCE = [
  "Buanderie",
  "Plomberie",
  "Électricité",
  "Jardinage",
  "Entretien piscine",
  "Travaux",
] as const;

export const SOUS_TYPE_AUTRE = "__autre__";
export const HEURE_DEBUT_DEFAUT = "10:00";
export const HEURE_FIN_DEFAUT = "14:00";
export const DESCRIPTION_MAX = 200;
export const CONSIGNES_MAX = 2000;
export const SOUS_TYPE_MAX = 60;
export const TARIF_MAX = 100_000;

export function aDesSousTypes(type: TypeAssistantMission) {
  return type === "Maintenance";
}

export function libelleTypeMission(type: TypeAssistantMission) {
  return TYPES_ASSISTANT_MISSION.find((t) => t.id === type)?.label ?? type;
}

/** Titre de la fenêtre : « Configurer la mission · Plomberie ». */
export function titreAssistant(type: TypeAssistantMission, sousType: string) {
  const propre = sousType.trim();
  return `Configurer la mission · ${aDesSousTypes(type) && propre ? propre : libelleTypeMission(type)}`;
}

export type SejourMission = {
  id: string;
  bienId: string;
  occupant: string;
  arrivee: string;
  depart: string;
  heureArrivee?: string | undefined;
  heureDepart?: string | undefined;
  statut?: string | undefined;
};

function actifs(sejours: readonly SejourMission[], bienId: string) {
  return sejours.filter((s) => s.bienId === bienId && s.statut !== "Annulé");
}

/**
 * Séjours qui recouvrent la période d'intervention. Même règle que le planning
 * (`reservationChevauchePeriode`) : un séjour occupe [arrivée, départ[ — intervenir le jour de
 * son départ, ou finir le jour de son arrivée, ne le recouvre pas.
 */
export function sejoursEnConflit(
  sejours: readonly SejourMission[],
  bienId: string,
  debut: string,
  fin: string,
): SejourMission[] {
  if (!estJourValide(debut) || !estJourValide(fin) || fin < debut) return [];
  return actifs(sejours, bienId).filter((s) => debut < s.depart && fin > s.arrivee);
}

/** Séjours qui touchent la période par leur jour de départ ou d'arrivée (avertissement seulement). */
export function sejoursEnLimite(
  sejours: readonly SejourMission[],
  bienId: string,
  debut: string,
  fin: string,
): Array<{ sejour: SejourMission; cote: "depart" | "arrivee" }> {
  if (!estJourValide(debut) || !estJourValide(fin) || fin < debut) return [];
  const sortie: Array<{ sejour: SejourMission; cote: "depart" | "arrivee" }> = [];
  for (const s of actifs(sejours, bienId)) {
    if (debut === s.depart) sortie.push({ sejour: s, cote: "depart" });
    else if (fin === s.arrivee) sortie.push({ sejour: s, cote: "arrivee" });
  }
  return sortie;
}

export type FenetreLibre = {
  /** Début conseillé : jour de départ du séjour précédent (ou le début de la sélection). */
  debut: string;
  /** Fin conseillée : jour d'arrivée du séjour suivant (ou la fin de la sélection). */
  fin: string;
  precedent: SejourMission | null;
  suivant: SejourMission | null;
};

/**
 * « Entre les deux réservations » : la fenêtre libre qui contient la sélection, du jour de départ
 * du séjour précédent au jour d'arrivée du séjour suivant. `null` si la sélection recouvre déjà
 * un séjour (aucune fenêtre libre à proposer). La fenêtre est plafonnée à
 * `JOURS_MAX_PRESTATION` jours à partir du début.
 */
export function fenetreEntreReservations(
  sejours: readonly SejourMission[],
  bienId: string,
  debut: string,
  fin: string,
): FenetreLibre | null {
  if (!estJourValide(debut) || !estJourValide(fin) || fin < debut) return null;
  if (sejoursEnConflit(sejours, bienId, debut, fin).length > 0) return null;
  let precedent: SejourMission | null = null;
  let suivant: SejourMission | null = null;
  for (const s of actifs(sejours, bienId)) {
    if (s.depart <= debut && (!precedent || s.depart > precedent.depart)) precedent = s;
    if (s.arrivee >= fin && (!suivant || s.arrivee < suivant.arrivee)) suivant = s;
  }
  let debutLibre = precedent ? precedent.depart : debut;
  let finLibre = suivant ? suivant.arrivee : fin;
  if (nbJoursPeriode(debutLibre, finLibre) > JOURS_MAX_PRESTATION) {
    // Grand vide : on garde la sélection comme point de départ, plafonnée à 31 jours.
    debutLibre = debut;
    const plafond = decalerJour(debut, JOURS_MAX_PRESTATION - 1);
    finLibre = finLibre < plafond ? finLibre : plafond;
    if (finLibre < fin) finLibre = fin;
  }
  return { debut: debutLibre, fin: finLibre, precedent, suivant };
}

/** Séjours du logement qui couvrent la période (proposés comme « réservation liée »). */
export function sejoursLiables(
  sejours: readonly SejourMission[],
  bienId: string,
  debut: string,
  fin: string,
): SejourMission[] {
  return actifs(sejours, bienId).filter((s) => s.arrivee <= fin && s.depart >= debut);
}

export type PaiementAssistant = "" | AttributionPrestation;

export type SaisieAssistantMission = {
  bienId: string;
  type: TypeAssistantMission;
  /** Sous-type (liste ou texte libre) ; seule une maintenance en a un. */
  sousType: string;
  description: string;
  debut: string;
  fin: string;
  heureDebut: string;
  heureFin: string;
  /** Même codage que la fenêtre « Créer une Mission » : "", "proprio", "presta:<nom>", "team:<nom>", "ouvert". */
  assigne: string;
  attribution: PaiementAssistant;
  /** Euros, texte saisi. Vide : pas de tarif imposé, le prestataire propose le sien. */
  tarif: string;
  reservationId: string;
  consignes: string;
  /** « Proposer sur le marketplace » : la mission est ouverte à tous les prestataires. */
  marketplace: boolean;
};

export type EtapeMission = 1 | 2 | 3 | 4;

export function tarifSaisi(texte: string): number | null | "invalide" {
  const t = texte.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > TARIF_MAX) return "invalide";
  return Math.round(n * 100) / 100;
}

export function nbJoursPeriode(debut: string, fin: string) {
  if (!estJourValide(debut) || !estJourValide(fin) || fin < debut) return 0;
  return ecartJours(debut, fin) + 1;
}

/** Erreur bloquante d'une étape, ou `null`. Les étapes sont validées dans l'ordre. */
export function erreurEtape(
  etape: EtapeMission,
  s: SaisieAssistantMission,
  contexte: { sejours: readonly SejourMission[]; logementsValides: readonly string[] },
): string | null {
  if (etape === 1) {
    if (!s.bienId || !contexte.logementsValides.includes(s.bienId))
      return "Choisissez un logement.";
    if (!TYPES_ASSISTANT_MISSION.some((t) => t.id === s.type))
      return "Choisissez le type de prestation.";
    if (s.sousType.trim().length > SOUS_TYPE_MAX) {
      return `Le sous-type ne dépasse pas ${SOUS_TYPE_MAX} caractères.`;
    }
    if (s.description.trim().length > DESCRIPTION_MAX) {
      return `La description ne dépasse pas ${DESCRIPTION_MAX} caractères.`;
    }
    return null;
  }
  if (etape === 2) {
    if (!estJourValide(s.debut) || !estJourValide(s.fin))
      return "Indiquez le début et la fin de la période.";
    if (s.fin < s.debut) return "La période doit finir après son début.";
    if (nbJoursPeriode(s.debut, s.fin) > JOURS_MAX_PRESTATION) {
      return `Une mission couvre au plus ${JOURS_MAX_PRESTATION} jours.`;
    }
    if (!plageValide(s.heureDebut, s.heureFin)) {
      return "L'heure de fin doit suivre l'heure de début.";
    }
    const conflits = sejoursEnConflit(contexte.sejours, s.bienId, s.debut, s.fin);
    if (conflits.length > 0) {
      const c = conflits[0] as SejourMission;
      return `Cette période recouvre le séjour de ${c.occupant || "un voyageur"} (${c.arrivee} → ${c.depart}). Choisissez des jours entre deux réservations.`;
    }
    return null;
  }
  if (etape === 3) {
    if (tarifSaisi(s.tarif) === "invalide") return "Le tarif est un montant en euros, positif.";
    if (s.attribution === "locataire" && !s.reservationId) {
      return "Un paiement attribué au résident doit être associé à une réservation (étape 1).";
    }
    return null;
  }
  if (s.consignes.trim().length > CONSIGNES_MAX) {
    return `Les consignes ne dépassent pas ${CONSIGNES_MAX} caractères.`;
  }
  return null;
}

/** Première erreur sur l'ensemble des étapes (garde finale avant l'écriture). */
export function premiereErreur(
  s: SaisieAssistantMission,
  contexte: { sejours: readonly SejourMission[]; logementsValides: readonly string[] },
): { etape: EtapeMission; message: string } | null {
  for (const etape of [1, 2, 3, 4] as const) {
    const message = erreurEtape(etape, s, contexte);
    if (message) return { etape, message };
  }
  return null;
}

/** « Période de 2 jours : du 6 mai au 7 mai, de 10:00 à 14:00 chaque jour. » */
export function resumePeriode(
  s: Pick<SaisieAssistantMission, "debut" | "fin" | "heureDebut" | "heureFin">,
) {
  const n = nbJoursPeriode(s.debut, s.fin);
  if (n === 0) return "";
  const court = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
  const jours =
    n === 1
      ? `Période de 1 jour : le ${court(s.debut)}`
      : `Période de ${n} jours : du ${court(s.debut)} au ${court(s.fin)}`;
  return `${jours}, de ${s.heureDebut} à ${s.heureFin}${n > 1 ? " chaque jour" : ""}.`;
}

export type MissionAssistant = Omit<MissionMo1, "id"> & { id: string };

/**
 * Missions à écrire : une par jour de la période (comme la fenêtre « Créer une Mission »),
 * toutes avec la même méta. Le premier jour garde `baseId`, les suivants `baseId-1`, `baseId-2`…
 * Lève une erreur si la saisie est invalide (la garde finale doit avoir été appelée avant).
 */
export function construireMissions(
  s: SaisieAssistantMission,
  baseId: string,
  contexte: { sejours: readonly SejourMission[]; logementsValides: readonly string[] },
): MissionAssistant[] {
  const erreur = premiereErreur(s, contexte);
  if (erreur) throw new Error(erreur.message);
  const decode = decoderChoixAssigne(s.marketplace ? "ouvert" : s.assigne);
  const sousType = aDesSousTypes(s.type) ? s.sousType.trim() : "";
  const tarif = tarifSaisi(s.tarif);
  const meta: MetaPrestation = fusionnerMetaFenetre(
    {},
    {
      periode: true,
      plageDebut: s.heureDebut,
      plageFin: s.heureFin,
      horairePrecise: "",
      attribution: decode.porteur === "proprietaire" ? "" : s.attribution,
      tarif: typeof tarif === "number" ? tarif : null,
      reservationId: s.reservationId,
      typeLibre: sousType,
      porteur: decode.porteur,
      ouvert: s.marketplace,
      choixInchange: false,
    },
  );
  const libelle = sousType || libelleTypeMission(s.type);
  const visible = [s.description.trim(), s.consignes.trim()].filter(Boolean).join("\n\n");
  const commun = {
    type: s.type,
    titre: libelle,
    emoji: emojiMission(s.type),
    heure: heureAffichee("", meta),
    assigne: decode.assigne,
    description: ecrireDescription(visible || `${libelle} planifié.`, meta),
    bienId: s.bienId,
    statut: "a_faire" as const,
  };
  return joursPrestation(s.debut, s.fin).map((date, index) => ({
    id: index === 0 ? baseId : `${baseId}-${index}`,
    date,
    ...commun,
  }));
}
