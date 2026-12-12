/**
 * Offres Hublify V1.0.
 *
 * Landing — frame Pricing 163:9264.
 * Onboarding — frame Choix du profil 184:1626.
 *
 * Le nombre d'annonces incluses vit à un seul endroit (`annonces`) : la landing, le choix de
 * profil et l'onglet Abonnement en dérivent leurs textes. Standard = 3 annonces (décision
 * du 10/12/2026 ; le frame du choix de profil disait 5, il est aligné sur la landing).
 * Pour le professionnel, la landing affiche 99,90 € et 10 annonces, le choix « sur devis ».
 *
 * Le commutateur Annuel porte « –20 % ». Les pastilles « XXX.XX €/annuel »
 * du choix de profil sont des placeholders : le montant annuel est calculé
 * avec cette remise, pas inventé.
 */

export type IdOffre = "freemium" | "solo" | "standard" | "professionnel";
export type PeriodeOffre = "mensuel" | "annuel";

export type Offre = {
  id: IdOffre;
  titreLanding: string;
  titreChoix: string;
  /** Centimes TTC mensuels. Null = pas de prix affiché (essai ou devis). */
  prixMoisCentimes: number | null;
  /** Annonces incluses. Null = pas de plafond annoncé (essai, devis). */
  annonces: number | null;
  annoncesLanding: string;
  detailChoix: string;
  pointsLanding: readonly string[];
  devis: boolean;
};

export const REMISE_ANNUELLE = 0.2;

/** « 1 annonce incluse », « 3 annonces incluses ». */
export function libelleAnnoncesIncluses(n: number): string {
  return `${n} annonce${n > 1 ? "s" : ""} incluse${n > 1 ? "s" : ""}`;
}

function libelleAnnonces(n: number): string {
  return `${n} annonce${n > 1 ? "s" : ""}`;
}

const ANNONCES_SOLO = 1;
const ANNONCES_STANDARD = 3;
const ANNONCES_PRO = 10;

export const OFFRES: readonly Offre[] = [
  {
    id: "freemium",
    titreLanding: "Freemium",
    titreChoix: "Freemium",
    prixMoisCentimes: null,
    annonces: null,
    annoncesLanding: "Découverte de la plateforme en version limitée, sans carte bancaire.",
    detailChoix: "Découverte de la plateforme en version limitée, sans carte bancaire.",
    pointsLanding: [],
    devis: false,
  },
  {
    id: "solo",
    titreLanding: "Solo",
    titreChoix: "Offre Solo",
    prixMoisCentimes: 1490,
    annonces: ANNONCES_SOLO,
    annoncesLanding: libelleAnnoncesIncluses(ANNONCES_SOLO),
    detailChoix: `Les outils indispensables pour démarrer, ${libelleAnnonces(ANNONCES_SOLO)}.`,
    pointsLanding: [libelleAnnoncesIncluses(ANNONCES_SOLO), "Accès complet", "Auto-onboarding"],
    devis: false,
  },
  {
    id: "standard",
    titreLanding: "Standard",
    titreChoix: "Offre Standard",
    prixMoisCentimes: 2990,
    annonces: ANNONCES_STANDARD,
    annoncesLanding: libelleAnnoncesIncluses(ANNONCES_STANDARD),
    detailChoix: `La formule complète pour développer votre activité, ${libelleAnnonces(ANNONCES_STANDARD)}.`,
    pointsLanding: [
      libelleAnnoncesIncluses(ANNONCES_STANDARD),
      "Accès complet",
      "Onboarding personnalisé",
    ],
    devis: false,
  },
  {
    id: "professionnel",
    titreLanding: "Professionnel et conciergerie",
    titreChoix: "Professionnel sur devis",
    prixMoisCentimes: 9990,
    annonces: ANNONCES_PRO,
    annoncesLanding: libelleAnnoncesIncluses(ANNONCES_PRO),
    detailChoix: "Une solution personnalisée pour votre organisation.",
    pointsLanding: [
      libelleAnnoncesIncluses(ANNONCES_PRO),
      "Accès complet",
      "Onboarding personnalisé",
      "Tarifs saisis dans Hublify",
      "Photos et fiche de chaque bien",
      "Inventaire consommable",
      "Outil de création de contrat de gestion",
      "Missions proposées aux prestataires liés",
    ],
    devis: false,
  },
];

export const AU_DELA: Offre = {
  id: "professionnel",
  titreLanding: `Au-delà de ${ANNONCES_PRO} annonces`,
  titreChoix: "Professionnel sur devis",
  prixMoisCentimes: null,
  annonces: null,
  annoncesLanding: "Sur devis",
  detailChoix: "Une solution personnalisée pour votre organisation.",
  pointsLanding: [
    "Accès complet",
    "Onboarding personnalisé",
    "Tarifs saisis dans Hublify",
    "Photos et fiche de chaque bien",
    "Inventaire consommable",
    "Outil de création de contrat de gestion",
    "Missions proposées aux prestataires liés",
  ],
  devis: true,
};

export const INCLUS_TOUTES_OFFRES = [
  "Suivi des biens, des séjours et de l'équipe",
  "Messagerie interne",
  "Calendrier ménage et prestations",
  "Assignation des prestataires",
  "Étude des documents des candidats",
  "Consultation des documents locataire",
  "Suivi des loyers et paiements",
  "Quittances automatiques illimitées",
  "Relances personnalisables",
  "Documents centralisés et préparation des baux",
  "Assistance téléphonique",
] as const;

export const QUESTIONS_FAQ: readonly { question: string; reponse: string }[] = [
  {
    question: "Puis-je importer mes biens et locataires existants ?",
    reponse:
      "Oui. Un import guidé depuis Excel ou votre ancien logiciel reprend biens, baux, locataires et historiques. Notre équipe peut aussi s'en charger avec vous.",
  },
  {
    question: "Hublify remplace-t-il mon expert-comptable ?",
    reponse:
      "Non. Hublify suit les loyers, les quittances, les frais de gestion et les factures propriétaire, mais il ne tient pas la comptabilité légale ni les déclarations fiscales. Vous exportez les pièces pour votre expert-comptable.",
  },
  {
    question: "Les quittances et les documents sont-ils conformes à la réglementation ?",
    reponse:
      "Les quittances et les avis d'échéance reprennent le bailleur, le locataire, la période et les montants. Les pièces d'identité se déposent en recto et en verso, en photo ou en fichier. Hublify ne se substitue pas à un conseil juridique : relisez chaque modèle avant signature.",
  },
  {
    question: "Comment mes données sont-elles protégées ?",
    reponse:
      "Chaque accès est authentifié et limité par le profil : gestionnaire, propriétaire, locataire, voyageur, prestataire ou lecture. Les fichiers déposés sont enregistrés côté serveur, rattachés à votre organisation, et les codes d'accès des logements sont chiffrés.",
  },
  {
    question: "Puis-je gérer plusieurs propriétaires ou SCI ?",
    reponse:
      "Oui. Chaque bien porte son propriétaire, son mandat de gestion et des accès distincts (financier, calendrier, messagerie, documents). Une même organisation peut suivre plusieurs immeubles, SCI ou propriétaires.",
  },
  {
    question: "Que se passe-t-il si je résilie ?",
    reponse:
      "Vous exportez vos annonces, documents et historiques pendant la clôture du compte. Les accès du portail locataire et prestataire s'arrêtent avec l'organisation. La V1 ne déclenche aucun prélèvement Stripe.",
  },
];

const IDS: readonly IdOffre[] = ["freemium", "solo", "standard", "professionnel"];

export type RechercheInscription = {
  offre?: IdOffre;
  periode?: PeriodeOffre;
  devis?: "1";
  parrainage?: "1";
  /** Code personnel du parrain (lien « …/inscription?parrainage=1&code=… »). */
  code?: string;
};

export function lireRechercheInscription(search: Record<string, unknown>): RechercheInscription {
  const periodeBrute = search["periode"];
  const offreBrute = search["offre"];
  const periode =
    periodeBrute === "annuel" || periodeBrute === "mensuel" ? periodeBrute : undefined;
  return {
    ...(estIdOffre(offreBrute) ? { offre: offreBrute } : {}),
    ...(periode ? { periode } : {}),
    ...(search["devis"] === "1" ? { devis: "1" as const } : {}),
    ...(search["parrainage"] === "1" ? { parrainage: "1" as const } : {}),
    ...(typeof search["code"] === "string" && /^[a-z0-9-]{4,40}$/.test(search["code"])
      ? { code: search["code"] }
      : {}),
  };
}

export function estIdOffre(valeur: unknown): valeur is IdOffre {
  return typeof valeur === "string" && (IDS as readonly string[]).includes(valeur);
}

export function offreParId(id: IdOffre): Offre {
  const offre = OFFRES.find((o) => o.id === id);
  if (!offre) throw new Error(`Offre inconnue : ${id}`);
  return offre;
}

/** Prix mensuel après remise annuelle, en centimes. Null si l'offre n'a pas de prix. */
export function prixMoisRemise(centimes: number | null, periode: PeriodeOffre): number | null {
  if (centimes == null) return null;
  if (periode === "mensuel") return centimes;
  return Math.round(centimes * (1 - REMISE_ANNUELLE));
}

/** Total annuel facturé, en centimes. */
export function prixAnnuelCentimes(centimesMois: number): number {
  return Math.round(centimesMois * 12 * (1 - REMISE_ANNUELLE));
}

export function formaterEuros(centimes: number): string {
  const negatif = centimes < 0;
  const abs = Math.abs(centimes);
  const euros = Math.floor(abs / 100);
  const cts = String(abs % 100).padStart(2, "0");
  return `${negatif ? "-" : ""}${euros},${cts} €`;
}

/**
 * Freemium : pas de carte (mention « Sans carte bancaire » du hero).
 * Les offres payantes attendent Stripe — le commentaire maquette « si connection stripes »
 * et l'écran Paiement ne montrent qu'une capture et une question ouverte.
 */
export function demandeCarte(_id: IdOffre): boolean {
  return false;
}

export function lienParrainage(origine: string): string {
  const url = new URL("/inscription", origine);
  url.searchParams.set("parrainage", "1");
  return url.toString();
}

/**
 * Grille de la vitrine (gabarit « tarifs » du zip hublify-landing) : chaque point réel d'une
 * offre (`pointsLanding`) et de `INCLUS_TOUTES_OFFRES` est rangé dans l'une des 6 catégories
 * de la maquette. Rien n'est ajouté : seuls les points déjà déclarés ci-dessus sont affichés.
 * Statuts : « i » inclus, « l » inclus avec limite (le nombre d'annonces incluses).
 */
export type IdCategorieTarif =
  "calendrier" | "documents" | "prestataires" | "finances" | "automatisation" | "support";

export type PointTarif = { libelle: string; statut: "i" | "l" };
export type CategorieTarif = { id: IdCategorieTarif; titre: string; points: PointTarif[] };

export const CATEGORIES_TARIF: readonly { id: IdCategorieTarif; titre: string }[] = [
  { id: "calendrier", titre: "Calendrier et gestion" },
  { id: "documents", titre: "Location et documents" },
  { id: "prestataires", titre: "Prestataires et communication" },
  { id: "finances", titre: "Pilotage et finances" },
  { id: "automatisation", titre: "Automatisation et services" },
  { id: "support", titre: "Support" },
];

export const CATEGORIE_PAR_POINT: Readonly<Record<string, IdCategorieTarif>> = {
  "Suivi des biens, des séjours et de l'équipe": "calendrier",
  "Calendrier ménage et prestations": "calendrier",
  "Tarifs saisis dans Hublify": "calendrier",
  "Photos et fiche de chaque bien": "calendrier",
  "Étude des documents des candidats": "documents",
  "Consultation des documents locataire": "documents",
  "Documents centralisés et préparation des baux": "documents",
  "Outil de création de contrat de gestion": "documents",
  "Messagerie interne": "prestataires",
  "Assignation des prestataires": "prestataires",
  "Missions proposées aux prestataires liés": "prestataires",
  "Inventaire consommable": "prestataires",
  "Suivi des loyers et paiements": "finances",
  "Relances personnalisables": "finances",
  "Quittances automatiques illimitées": "automatisation",
  "Accès complet": "automatisation",
  "Assistance téléphonique": "support",
  "Auto-onboarding": "support",
  "Onboarding personnalisé": "support",
};

const RE_ANNONCES_INCLUSES = /^\d+ annonces? incluses?$/;

/** Catégorie d'un point (les « N annonces incluses » vont dans Calendrier et gestion). */
export function categorieDuPoint(libelle: string): IdCategorieTarif | null {
  if (RE_ANNONCES_INCLUSES.test(libelle)) return "calendrier";
  return CATEGORIE_PAR_POINT[libelle] ?? null;
}

/** Les 6 catégories de la grille pour une offre, avec ses points réels. */
export function categoriesTarif(offre: Offre): CategorieTarif[] {
  const points = [...offre.pointsLanding, ...INCLUS_TOUTES_OFFRES];
  return CATEGORIES_TARIF.map(({ id, titre }) => ({
    id,
    titre,
    points: points
      .filter((p) => (categorieDuPoint(p) ?? "automatisation") === id)
      .map((libelle) => ({
        libelle,
        statut: RE_ANNONCES_INCLUSES.test(libelle) ? ("l" as const) : ("i" as const),
      })),
  }));
}
