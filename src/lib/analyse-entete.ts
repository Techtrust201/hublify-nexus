import { partsPourcent, type CanalAnalyse } from "@/lib/analyse-finance";

/** Écrans de la page Analyse (mêmes identifiants que l'URL `?vue=` et `?onglet=`). */
export type VueEntete =
  "synthese" | "encaissements" | "cautions" | "facture" | "analyse-2" | "analyse-3";
export type OngletEntete = "occupation" | "revenus" | "gestionnaires";

/**
 * Titre et sous-titre de la maquette : « Analyse - Occupation » + phrase d'aide.
 * Les écrans hors maquette (encaissements, cautions, facture, Analyse 2 et 3)
 * gardent le même gabarit « Analyse - … ».
 */
export function enteteAnalyse(
  vue: VueEntete,
  onglet: OngletEntete,
): { titre: string; sousTitre: string } {
  switch (vue) {
    case "encaissements":
      return {
        titre: "Analyse - Encaissements",
        sousTitre: "Tableau récapitulatif des encaissements sur la période sélectionnée.",
      };
    case "cautions":
      return {
        titre: "Analyse - Cautions",
        sousTitre: "Encaissements et remboursements de caution.",
      };
    case "facture":
      return {
        titre: "Analyse - Facture propriétaire",
        sousTitre: "Facture propriétaire : honoraires, TVA, montant reversé ou dû.",
      };
    case "analyse-2":
      return {
        titre: "Analyse - Revenus détaillés",
        sousTitre: "Suivi détaillé des revenus et des commissions.",
      };
    case "analyse-3":
      return { titre: "Analyse - Historique", sousTitre: "Historique complet des transactions." };
    default:
      break;
  }
  if (onglet === "revenus") {
    return {
      titre: "Analyse - Revenus & paiements",
      sousTitre: "Comprenez vos encaissements et identifiez les paiements à suivre.",
    };
  }
  if (onglet === "gestionnaires") {
    return {
      titre: "Analyse - Gestionnaires",
      sousTitre: "Portefeuille, commissions et frais par propriétaire.",
    };
  }
  return {
    titre: "Analyse - Occupation",
    sousTitre: "Suivez les logements occupés et préparez les prochaines locations.",
  };
}

function anneeIso(iso: string): number | null {
  const m = /^(\d{4})-\d{2}-\d{2}$/.exec(iso);
  return m ? Number(m[1]) : null;
}

/** Plage du 1er janvier au 31 décembre de `annee`. */
export function plageAnnee(annee: number): { debut: string; fin: string } {
  return { debut: `${annee}-01-01`, fin: `${annee}-12-31` };
}

/** Année du sélecteur quand la plage couvre exactement une année civile, sinon `null`. */
export function anneeDePlage(debut: string, fin: string): number | null {
  const annee = anneeIso(debut);
  if (annee === null) return null;
  const plage = plageAnnee(annee);
  return plage.debut === debut && plage.fin === fin ? annee : null;
}

/**
 * Années proposées par le sélecteur : trois ans avant l'année en cours, l'année
 * suivante, et toute année couverte par la plage affichée. Ordre croissant.
 */
export function anneesProposees(aujourdhui: string, debut: string, fin: string): number[] {
  const courante = anneeIso(aujourdhui) ?? 2026;
  const annees = new Set<number>();
  for (let a = courante - 3; a <= courante + 1; a += 1) annees.add(a);
  for (const iso of [debut, fin]) {
    const a = anneeIso(iso);
    if (a !== null) annees.add(a);
  }
  return [...annees].sort((a, b) => a - b);
}

/** « Portefeuille total : 15 logements (15 actifs) ». Un logement en travaux n'est pas actif. */
export function portefeuilleTotal(biens: ReadonlyArray<{ statut?: string | undefined }>): {
  total: number;
  actifs: number;
  libelle: string;
} {
  const total = biens.length;
  const actifs = biens.filter((b) => b.statut !== "en travaux").length;
  const libelle = `Portefeuille total : ${total} logement${total > 1 ? "s" : ""} (${actifs} actif${
    actifs > 1 ? "s" : ""
  })`;
  return { total, actifs, libelle };
}

export type LigneRepartition = {
  id: "airbnb" | "booking" | "direct" | "bail" | "autre-ota" | "ferme";
  libelle: string;
  couleur: string;
  nuits: number;
  part: number;
};

const REPARTITION: ReadonlyArray<{
  id: LigneRepartition["id"];
  libelle: string;
  couleur: string;
  canaux: readonly CanalAnalyse[];
}> = [
  { id: "airbnb", libelle: "Airbnb", couleur: "#1d2fa0", canaux: ["Airbnb"] },
  { id: "booking", libelle: "Booking.com", couleur: "#f6c9d6", canaux: ["Booking.com"] },
  { id: "direct", libelle: "Direct", couleur: "#f2b62c", canaux: ["Direct"] },
  { id: "bail", libelle: "Bail", couleur: "#cfe8e4", canaux: ["Bail"] },
  {
    id: "autre-ota",
    libelle: "Autre OTA (Expedia, VRBO…)",
    couleur: "#b8bccb",
    canaux: ["Expedia", "VRBO", "Autre"],
  },
];

/**
 * Lignes « Répartition de l'occupation » de la maquette : toujours les six
 * lignes (même à 0), canaux réservés puis « Fermé » pour les nuits bloquées.
 * Les parts se rapportent au total réservé + fermé et somment à 100 %.
 */
export function repartitionOccupation(
  canaux: ReadonlyArray<{ canal: CanalAnalyse; nuits: number }>,
  nuitsBloquees: number,
): LigneRepartition[] {
  const lignes = REPARTITION.map((r) => ({
    id: r.id,
    libelle: r.libelle,
    couleur: r.couleur,
    nuits: canaux
      .filter((c) => r.canaux.includes(c.canal))
      .reduce((n, c) => n + Math.max(0, c.nuits), 0),
  }));
  lignes.push({
    id: "ferme",
    libelle: "Fermé",
    couleur: "#e8492f",
    nuits: Math.max(0, nuitsBloquees),
  });
  const parts = partsPourcent(lignes.map((l) => l.nuits));
  return lignes.map((l, i) => ({ ...l, part: parts[i] ?? 0 }));
}

/** Note sous le graphique de progression. */
export function resumeProgression(occupes: number, occupesPrecedent: number): string {
  const n = (v: number) => `${v} logement${v > 1 ? "s" : ""} occupé${v > 1 ? "s" : ""}`;
  return `${n(occupes)} sur cette période, ${n(occupesPrecedent)} sur la période précédente.`;
}

/** « 4,5 jours » : une décimale, virgule française, pluriel dès 2,0 affiché. */
export function dureeEnJours(duree: number): string {
  const valeur = Number.isFinite(duree) ? Math.round(duree * 10) / 10 : 0;
  return `${valeur.toLocaleString("fr-FR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} jour${valeur >= 2 ? "s" : ""}`;
}

/**
 * Même date un an plus tôt (année civile, pas 365 jours) : le 1er janvier 2025
 * devient le 1er janvier 2024, même les années bissextiles. Le 29 février
 * devient le 28 février d'une année non bissextile.
 */
export function memeDateAnneePrecedente(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const annee = Number(m[1]) - 1;
  const mois = m[2]!;
  let jour = m[3]!;
  const bissextile = (annee % 4 === 0 && annee % 100 !== 0) || annee % 400 === 0;
  if (mois === "02" && jour === "29" && !bissextile) jour = "28";
  return `${String(annee).padStart(4, "0")}-${mois}-${jour}`;
}

const MOIS_COURTS = [
  "janv",
  "févr",
  "mars",
  "avr",
  "mai",
  "juin",
  "juil",
  "août",
  "sept",
  "oct",
  "nov",
  "déc",
] as const;

/** Étiquette d'axe de la maquette : « 2026-01 » → « janv 26 ». */
export function etiquetteMois(cle: string): string {
  const m = /^(\d{4})-(\d{2})/.exec(cle);
  if (!m) return cle;
  const mois = MOIS_COURTS[Number(m[2]) - 1];
  return mois ? `${mois} ${m[1]!.slice(2)}` : cle;
}

/** Phrase d'évolution affichée sous un montant : même fenêtre, un an plus tôt. */
export function libelleEvolution(variation: number | null): string {
  if (variation === null) return "Pas de période précédente comparable";
  return `${variation > 0 ? "+" : ""}${variation} % par rapport à la même période de l'année précédente`;
}
