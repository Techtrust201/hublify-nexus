// SOURCE: Maquette MO1 — Dashboard/Calendar/Missions + Tarifs
// Textes, montants et noms relevés à l'identique dans les frames Figma.

export type VuePlanning = "3jours" | "5jours" | "mois";
export type OngletPlanning = "missions" | "reservations" | "tarifs";
export type VueAffichagePlanning = "missions" | "taches" | "checkout" | "checkin" | "ouverture";
export type StatutPastille = "a_faire" | "en_cours" | "terminee";
export type CanalMo1 = "occupants" | "prestataires" | "team";
export type ImpactEvenement = "Fort impact" | "Impact modéré" | "Opportunité";
export type TypeRegle = "weekend" | "haute" | "basse" | "evenement" | "derniere" | "long" | "perso";
/** « montant » : ajustement en euros par nuit (écarts lot 2, migration 036). */
export type TypeModifTarif = "majoration" | "reduction" | "fixe" | "montant";

export type BienMo1 = {
  id: string;
  nom: string;
  baseNuit: number;
};

export type ReservationMo1 = {
  id: string;
  bienId: string;
  voyageur: string;
  arrivee: string;
  depart: string;
};

export type MissionMo1 = {
  id: string;
  bienId: string;
  date: string;
  titre: string;
  type: "Menage" | "Check-in" | "Check-out" | "Inventaire" | "Maintenance";
  emoji: string;
  heure: string;
  assigne: string;
  statut: StatutPastille;
  description: string;
  pastilleAccentuee?: boolean;
};

export type MessageMo1 = {
  id: string;
  canal: CanalMo1;
  auteur: string;
  initiales: string;
  bienNom?: string;
  texte: string;
  ilYa: string;
};

export type LoyerMo1 = {
  id: string;
  locataire: string;
  initiales: string;
  bienNom: string;
  echeance: string;
  montant: number;
  valide: boolean;
  quittance: boolean;
  methode?: string;
  reference?: string;
  payeLe?: string;
  /** Relance automatique mail / SMS / lien. Persisté en base. */
  relanceAuto?: boolean;
  /** Séjour (id de `reservations_dossier`) réglé par ce loyer, quand le lien est connu. */
  reservationId?: string;
};

export type EvenementMo1 = {
  id: string;
  titre: string;
  lieu: string;
  dates: string;
  impact: ImpactEvenement;
  description: string;
};

export type RegleTarif = {
  id: string;
  ensembleId: string;
  nom: string;
  type: TypeRegle;
  debut: string;
  fin: string;
  nuits: number;
  biens: "tous" | string;
  variation: number;
  note?: string;
  /** T4 (migration 033) : mode choisi ; absent = règle antérieure, `variation` en %. */
  modif?: TypeModifTarif;
  /** T4 : prix par nuit en euros entiers quand `modif` vaut « fixe ». */
  prixFixe?: number | null;
  /** Écarts lot 2 (migration 036) : euros ajoutés par nuit (signé) quand `modif` vaut « montant ». */
  montant?: number | null;
  /** T4 : séjour minimum propre à la période ; absent = celui du logement. */
  sejourMinimum?: number | null;
  /** T4 : couleur d'affichage (#rrggbb). `null` dans une modification : efface la valeur en base. */
  couleur?: string | null;
};

export type EnsembleRegles = {
  id: string;
  nom: string;
  description: string;
  actif: boolean;
};

/** Ancre de la maquette (données de seed) — ne pilote plus l'UI. */
export const ANCRE_SEED_MO1 = new Date(2026, 2, 4);
export const AUJOURD_HUI_SEED_MO1 = "2026-03-05";

function debutJourLocal(ref = new Date()) {
  return new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
}

function isoDepuisDateLocale(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const j = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${j}`;
}

/** Point de départ du planning : jour courant (navigation conservée). */
export const ANCRE_MO1 = debutJourLocal();
/** « Aujourd'hui » pour pastilles et KPI runtime. */
export const AUJOURD_HUI_MO1 = isoDepuisDateLocale(ANCRE_MO1);

export const BIENS_MO1: BienMo1[] = [
  { id: "suzette", nom: "Suzette", baseNuit: 120 },
  { id: "lavandrix", nom: "Villa Lavandrix", baseNuit: 180 },
  { id: "colette", nom: "Appartement Colette", baseNuit: 95 },
  { id: "raclette", nom: "Studio Raclette", baseNuit: 75 },
];

export const RESERVATIONS_MO1: ReservationMo1[] = [
  {
    id: "rs1",
    bienId: "suzette",
    voyageur: "Sophie Martin",
    arrivee: "2026-03-03",
    depart: "2026-03-10",
  },
  {
    id: "rs2",
    bienId: "lavandrix",
    voyageur: "Jean Dupont",
    arrivee: "2026-03-04",
    depart: "2026-03-07",
  },
  {
    id: "rs3",
    bienId: "colette",
    voyageur: "Pierre Bernard",
    arrivee: "2026-03-04",
    depart: "2026-03-06",
  },
  {
    id: "rs4",
    bienId: "colette",
    voyageur: "Anna Schmidt",
    arrivee: "2026-03-06",
    depart: "2026-03-09",
  },
  {
    id: "rs5",
    bienId: "lavandrix",
    voyageur: "Marie Curie",
    arrivee: "2026-03-07",
    depart: "2026-03-09",
  },
  {
    id: "rs6",
    bienId: "raclette",
    voyageur: "Lucas Martin",
    arrivee: "2026-03-07",
    depart: "2026-03-09",
  },
];

function descriptionFacturee(
  texte: string,
  meta: {
    attribution: "mandataire" | "proprietaire" | "locataire";
    tarif: number;
    payePrestataire?: number;
  },
) {
  return `${texte}\u2063${JSON.stringify({ ...meta, porteur: "prestataire" })}`;
}

export const MISSIONS_MO1: MissionMo1[] = [
  {
    id: "ms1",
    bienId: "suzette",
    date: "2026-03-04",
    titre: "Ménage complet",
    type: "Menage",
    emoji: "🧹",
    heure: "13:00",
    assigne: "Amélie Dubois",
    statut: "terminee",
    description: descriptionFacturee("Ménage de fin de séjour, linge changé, photos déposées.", {
      attribution: "proprietaire",
      tarif: 45,
      payePrestataire: 45,
    }),
  },
  {
    id: "ms2",
    bienId: "suzette",
    date: "2026-03-05",
    titre: "Check-in assisté",
    type: "Check-in",
    emoji: "🔑",
    heure: "15:00",
    assigne: "Yannick Rath",
    statut: "a_faire",
    description: "Remise des clés, présentation du logement et du règlement intérieur.",
  },
  {
    id: "ms3",
    bienId: "suzette",
    date: "2026-03-05",
    titre: "Vérif. chaudière",
    type: "Maintenance",
    emoji: "⚙️",
    heure: "09:00",
    assigne: "Électricité Pro",
    statut: "en_cours",
    description: descriptionFacturee("Contrôle annuel de la chaudière avant le week-end.", {
      attribution: "proprietaire",
      tarif: 80,
    }),
  },
  {
    id: "ms4",
    bienId: "lavandrix",
    date: "2026-03-04",
    titre: "État des lieux entrée",
    type: "Inventaire",
    emoji: "📋",
    heure: "14:00",
    assigne: "Sofia Marchetti",
    statut: "terminee",
    description: "Vérifier la vaisselle et le mobilier de jardin.",
  },
  {
    id: "ms5",
    bienId: "lavandrix",
    date: "2026-03-06",
    titre: "Ménage inter-séjour",
    type: "Menage",
    emoji: "🧹",
    heure: "10:00",
    assigne: "Amélie Dubois",
    statut: "a_faire",
    description: "Passage en milieu de séjour.",
  },
  {
    id: "ms6",
    bienId: "lavandrix",
    date: "2026-03-06",
    titre: "Réparation volet roulant",
    type: "Maintenance",
    emoji: "🔧",
    heure: "09:00",
    assigne: "Karim Benali",
    statut: "a_faire",
    description: descriptionFacturee("Volet de la chambre 2 bloqué. Prévoir pièce de rechange.", {
      attribution: "proprietaire",
      tarif: 120,
      payePrestataire: 40,
    }),
  },
  {
    id: "ms7",
    bienId: "colette",
    date: "2026-03-05",
    titre: "Ménage express",
    type: "Menage",
    emoji: "🧹",
    heure: "09:00",
    assigne: "Émilie Moreau",
    statut: "en_cours",
    description: descriptionFacturee(
      "Ménage rapide cuisine et salle de bain. Réapprovisionnement produits.",
      { attribution: "locataire", tarif: 35 },
    ),
    pastilleAccentuee: true,
  },
  {
    id: "ms8",
    bienId: "colette",
    date: "2026-03-05",
    titre: "Livraison de linge",
    type: "Menage",
    emoji: "🧹",
    heure: "08:00",
    assigne: "Laura Mercier",
    statut: "a_faire",
    description: "4 parures complètes + 8 serviettes.",
  },
  {
    id: "ms9",
    bienId: "suzette",
    date: "2026-03-06",
    titre: "Réapprovisionnement",
    type: "Menage",
    emoji: "🛒",
    heure: "11:00",
    assigne: "Amélie Dubois",
    statut: "a_faire",
    description: "Café, savon, papier toilette, produits d'accueil.",
  },
  {
    id: "ms10",
    bienId: "lavandrix",
    date: "2026-03-07",
    titre: "Check-in Marie Curie",
    type: "Check-in",
    emoji: "🔑",
    heure: "16:00",
    assigne: "Yannick Rath",
    statut: "a_faire",
    description: "Accueil Marie Curie, remise des clés villa.",
  },
  {
    id: "ms11",
    bienId: "raclette",
    date: "2026-03-07",
    titre: "Ménage complet",
    type: "Menage",
    emoji: "🧹",
    heure: "10:00",
    assigne: "Amélie Dubois",
    statut: "a_faire",
    description: "Préparation du studio avant l'arrivée de Lucas Martin.",
  },
  {
    id: "ms12",
    bienId: "raclette",
    date: "2026-03-08",
    titre: "Maintenance climatisation",
    type: "Maintenance",
    emoji: "⚙️",
    heure: "09:30",
    assigne: "Karim Benali",
    statut: "a_faire",
    description: "Entretien filtre et contrôle de la clim.",
  },
  {
    id: "ms13",
    bienId: "colette",
    date: "2026-03-08",
    titre: "État des lieux sortie",
    type: "Inventaire",
    emoji: "📋",
    heure: "11:00",
    assigne: "Émilie Moreau",
    statut: "a_faire",
    description: "État des lieux de sortie Anna Schmidt.",
  },
  {
    id: "ms14",
    bienId: "colette",
    date: "2026-03-05",
    titre: "Intervention plomberie",
    type: "Maintenance",
    emoji: "🔧",
    heure: "11:00",
    assigne: "Plomberie Express",
    statut: "a_faire",
    description: "Fuite robinet cuisine signalée par Pierre Bernard.",
  },
];

export const MESSAGES_MO1: MessageMo1[] = [
  {
    id: "msg1",
    canal: "occupants",
    auteur: "Sophie Martin",
    initiales: "SM",
    bienNom: "Appartement Colette",
    texte: "Bonjour, j'arrive demain vers 15h. Est-ce que je peux avoir le code WIFI à l'avance ?",
    ilYa: "Il y a 5 min",
  },
  {
    id: "msg2",
    canal: "occupants",
    auteur: "John Doe",
    initiales: "JD",
    bienNom: "Villa Lavandrix",
    texte:
      "Merci pour votre accueil. Petite question : où puis-je trouver des draps supplémentaires ?",
    ilYa: "Il y a 1h",
  },
  {
    id: "msg3",
    canal: "occupants",
    auteur: "Mike Johnson",
    initiales: "MJ",
    bienNom: "Studio Raclette",
    texte: "Tout est parfait ! Merci beaucoup pour les recommandations de restaurants.",
    ilYa: "Il y a 2h",
  },
  {
    id: "msg4",
    canal: "prestataires",
    auteur: "Amélie Dubois",
    initiales: "AD",
    bienNom: "Appartement Colette",
    texte: "Ménage express terminé. Photos déposées dans le dossier mission.",
    ilYa: "Il y a 20 min",
  },
  {
    id: "msg5",
    canal: "prestataires",
    auteur: "Karim Benali",
    initiales: "KB",
    bienNom: "Villa Lavandrix",
    texte: "Je passe demain matin pour le volet de la chambre 2.",
    ilYa: "Il y a 3h",
  },
  {
    id: "msg6",
    canal: "team",
    auteur: "Éric Durand",
    initiales: "ER",
    texte: "Peux-tu relancer Sophie Martin pour le code Wi-Fi ?",
    ilYa: "Il y a 12 min",
  },
  {
    id: "msg7",
    canal: "team",
    auteur: "Émilie Moreau",
    initiales: "EM",
    texte: "Quittance Lucie Blanc générée, je l'archive dans Documents.",
    ilYa: "Il y a 45 min",
  },
];

export const LOYERS_MO1: LoyerMo1[] = [
  {
    id: "ly1",
    locataire: "Sophie Martin",
    initiales: "SO",
    bienNom: "Suzette",
    echeance: "01 mars 2026",
    montant: 850,
    valide: false,
    quittance: false,
  },
  {
    id: "ly2",
    locataire: "Théo Garnier",
    initiales: "TH",
    bienNom: "Villa Lavandrix",
    echeance: "01 mars 2026",
    montant: 1200,
    valide: false,
    quittance: false,
  },
  {
    id: "ly3",
    locataire: "Lucie Blanc",
    initiales: "LU",
    bienNom: "Studio Raclette",
    echeance: "05 mars 2026",
    montant: 620,
    valide: true,
    quittance: true,
  },
  {
    id: "ly4",
    locataire: "Jean Martin",
    initiales: "JM",
    bienNom: "Appartement Colette",
    echeance: "01 mars 2026",
    montant: 850,
    valide: true,
    quittance: true,
  },
];

export const EVENEMENTS_MO1: EvenementMo1[] = [
  {
    id: "ev1",
    titre: "Festival de Jazz de Paris",
    lieu: "Paris · à 2km de Villa Lavandrix",
    dates: "27 avril – 2 mai 2026",
    impact: "Fort impact",
    description:
      "Grande affluence attendue. Vos propriétés à Paris pourraient bénéficier d'une forte demande.",
  },
  {
    id: "ev2",
    titre: "Marathon de Lyon",
    lieu: "Lyon Centre · à 500m du Studio Raclette",
    dates: "3 mai 2026",
    impact: "Impact modéré",
    description:
      "Circulation perturbée le dimanche. Pensez à informer vos occupants des déviations.",
  },
  {
    id: "ev3",
    titre: "Salon de l'Immobilier",
    lieu: "Paris Expo Porte de Versailles · à 4km",
    dates: "19-20 avril 2026",
    impact: "Opportunité",
    description: "Augmentation des réservations courtes durées, 3 demandes reçues cette semaine.",
  },
];

export const ENSEMBLES_MO1: EnsembleRegles[] = [
  {
    id: "en1",
    nom: "Politique week-ends",
    description: "Majoration automatique les vendredis, samedis et dimanches",
    actif: true,
  },
  {
    id: "en2",
    nom: "Saison 2026",
    description: "Tarifs haute et basse saison sur toute l'année",
    actif: true,
  },
  {
    id: "en3",
    nom: "Événements locaux",
    description: "Fêtes, festivals et événements de la région",
    actif: false,
  },
];

export const REGLES_MO1: RegleTarif[] = [
  {
    id: "rg1",
    ensembleId: "en1",
    nom: "Week-end mars",
    type: "weekend",
    debut: "2026-03-06",
    fin: "2026-03-08",
    nuits: 2,
    biens: "tous",
    variation: 25,
  },
  {
    id: "rg2",
    ensembleId: "en1",
    nom: "Week-end prolongé",
    type: "weekend",
    debut: "2026-03-13",
    fin: "2026-03-15",
    nuits: 2,
    biens: "tous",
    variation: 30,
  },
  {
    id: "rg3",
    ensembleId: "en2",
    nom: "Haute saison été",
    type: "haute",
    debut: "2026-07-01",
    fin: "2026-08-31",
    nuits: 61,
    biens: "tous",
    variation: 40,
  },
  {
    id: "rg4",
    ensembleId: "en2",
    nom: "Basse saison hiver",
    type: "basse",
    debut: "2026-12-01",
    fin: "2026-12-20",
    nuits: 19,
    biens: "tous",
    variation: -20,
  },
  {
    id: "rg5",
    ensembleId: "en3",
    nom: "Festival Jazz",
    type: "evenement",
    debut: "2026-04-10",
    fin: "2026-04-13",
    nuits: 3,
    biens: "tous",
    variation: 50,
    note: "Festival Jazz de la ville, forte demande attendue.",
  },
];

export const TYPES_REGLE: { id: TypeRegle; emoji: string; label: string }[] = [
  { id: "weekend", emoji: "🎉", label: "Week-end" },
  { id: "haute", emoji: "☀️", label: "Haute saison" },
  { id: "basse", emoji: "❄️", label: "Basse saison" },
  { id: "evenement", emoji: "📍", label: "Événement" },
  { id: "derniere", emoji: "⚡", label: "Dernière minute" },
  { id: "long", emoji: "🏠", label: "Long séjour" },
  { id: "perso", emoji: "✏️", label: "Personnalisé" },
];

export function isoJour(d: Date) {
  const c = new Date(d);
  c.setHours(12, 0, 0, 0);
  return c.toISOString().slice(0, 10);
}

export function ajouterJours(d: Date, n: number) {
  const c = new Date(d);
  c.setDate(c.getDate() + n);
  return c;
}

export function reservationCouvre(r: { arrivee: string; depart: string }, jour: string) {
  return r.arrivee <= jour && r.depart > jour;
}

/** Inclut le jour de départ (matin) pour dessiner la barre au milieu du jour. */
export function reservationTouche(r: { arrivee: string; depart: string }, jour: string) {
  return r.arrivee <= jour && r.depart >= jour;
}

export function styleBarreResa(r: { arrivee: string; depart: string }, jours: Date[]) {
  const keys = jours.map(isoJour);
  const start = keys.findIndex((j) => reservationTouche(r, j));
  if (start < 0) return null;
  let span = 0;
  for (let i = start; i < keys.length; i++) {
    if (!reservationTouche(r, keys[i]!)) break;
    span += 1;
  }
  const cell = 100 / jours.length;
  const startKey = keys[start]!;
  const endKey = keys[start + span - 1]!;
  // Turnover : une résa finit le matin, la suivante commence l'après-midi — jointure à midi.
  const leftFrac = start + (startKey === r.arrivee ? 0.5 : 0);
  const endFrac = start + span - (endKey === r.depart ? 0.5 : 0);
  const largeur = Math.max(endFrac - leftFrac, 0.22);
  return {
    left: `${leftFrac * cell}%`,
    width: `${largeur * cell}%`,
  };
}

/** Deux séjours qui se chevauchent sur un même bien prennent chacun leur couloir :
 *  dessinés au même endroit, l'un masquerait l'autre et la double réservation passerait
 *  inaperçue. Un départ et une arrivée le même jour se partagent la journée à midi. */
export function couloirsSejours(sejours: Array<{ id: string; arrivee: string; depart: string }>) {
  const fins: string[] = [];
  const couloirs = new Map<string, number>();
  for (const s of [...sejours].sort((a, b) => a.arrivee.localeCompare(b.arrivee))) {
    let couloir = fins.findIndex((fin) => fin <= s.arrivee);
    if (couloir < 0) couloir = fins.length;
    fins[couloir] = s.depart;
    couloirs.set(s.id, couloir);
  }
  return { couloirs, nombre: Math.max(1, fins.length) };
}

export function libelleStatut(s: StatutPastille) {
  if (s === "terminee") return "Terminée";
  if (s === "en_cours") return "En cours";
  return "À faire";
}

export const PHOTO_BIEN = "/biens/interieur.jpg";

export function nomCourtBien(nom: string) {
  return nom.replace(/^(Villa|Appartement|Studio)\s+/i, "").trim() || nom;
}

/** Aligné sur la maquette 3 jours : Lavandrix hors ligne, travaux = hors ligne. */
export function bienEnLigne(bien: { id: string; statut?: string | undefined }) {
  if (bien.statut === "en travaux") return false;
  return bien.id !== "lavandrix";
}

export function positionPhotoBien(id: string) {
  if (id === "lavandrix") return "20% 35%";
  if (id === "colette") return "80% 40%";
  if (id === "raclette") return "40% 80%";
  return "50% 45%";
}

const DUREE_TYPE: Record<MissionMo1["type"], string> = {
  Menage: "30min",
  "Check-in": "40min",
  "Check-out": "30min",
  Inventaire: "45min",
  Maintenance: "45min",
};

const LIBELLE_TYPE_MISSION: Record<MissionMo1["type"], string> = {
  Menage: "Ménage",
  "Check-in": "Check-in",
  "Check-out": "Check-out",
  Inventaire: "Inventaire",
  Maintenance: "Prestation",
};

export function heurePastille(heure: string) {
  const [h = "00", m = "00"] = heure.split(":");
  return `${h}h${m}`;
}

export function libellePastille(m: MissionMo1) {
  return `${LIBELLE_TYPE_MISSION[m.type]} - ${m.assigne} - ${heurePastille(m.heure)} - ${DUREE_TYPE[m.type]}`;
}

export function dateCourtIso(iso: string) {
  const [, mois = "", jour = ""] = iso.split("-");
  return `${jour}/${mois}`;
}

export function teinteBarreCalendrier(r: { arrivee: string; depart: string }, jours: Date[]) {
  const keys = jours.map(isoJour);
  const arrive = keys.includes(r.arrivee);
  const depart = keys.includes(r.depart);
  if (arrive) return { fond: "#cce8f3", bord: "#7a96c7", fade: false };
  if (depart) return { fond: "#a5c3cf", bord: "#d1d5dc", fade: false };
  return { fond: "#cce8f3", bord: "#d1d5dc", fade: false };
}

export function badgePastille(statut: StatutPastille) {
  if (statut === "terminee") return "Fini";
  if (statut === "en_cours") return "En cours";
  return "À faire";
}

export function stylePastille(m: MissionMo1) {
  const badge = badgePastille(m.statut);
  if (m.statut === "terminee" && m.type === "Menage") {
    return {
      fond: "var(--gest-rouge)",
      barre: true,
      badge,
    };
  }
  if (m.type === "Menage" || m.statut === "en_cours") {
    return { fond: "var(--gest-jaune)", barre: false, badge };
  }
  return { fond: "var(--gest-vert)", barre: false, badge };
}

export function emojiType(type: TypeRegle) {
  return TYPES_REGLE.find((t) => t.id === type)?.emoji ?? "🎉";
}

export function prixDuJour(
  bien: BienMo1,
  jour: string,
  ensembles: EnsembleRegles[],
  regles: RegleTarif[],
) {
  const actives = regles.filter((r) => {
    const ens = ensembles.find((e) => e.id === r.ensembleId);
    return ens?.actif && r.debut <= jour && r.fin > jour;
  });
  const variation = actives.reduce((s, r) => s + r.variation, 0);
  const prix = Math.round(bien.baseNuit * (1 + variation / 100));
  const regle = actives[0];
  return { prix, base: bien.baseNuit, variation, regle };
}
