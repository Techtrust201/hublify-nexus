/**
 * Logique de la page « Mon compte » (refonte étape 10, maquette Claude « Mon compte »).
 * Fonctions pures : statut du compte, carte professionnelle, TVA, masque d'IBAN,
 * lecture d'une réponse du registre public des entreprises.
 */
import { siretValide } from "@/data/compte-gestionnaire";

export type OngletCompte = "infos" | "paie" | "fidelite" | "notif" | "abo" | "secu" | "ia";

/** Onglets repris de la maquette PC Vision (« Simulation » omis : outil propre au prototype). */
export const ONGLETS_COMPTE: readonly { id: OngletCompte; libelle: string }[] = [
  { id: "infos", libelle: "Informations" },
  { id: "paie", libelle: "Informations de paiement" },
  { id: "fidelite", libelle: "Fidélité & récompenses" },
  { id: "notif", libelle: "Notifications" },
  { id: "abo", libelle: "Abonnement" },
  { id: "secu", libelle: "Sécurité" },
  { id: "ia", libelle: "IA" },
];

export function ongletDepuisRecherche(valeur: unknown): OngletCompte {
  return ONGLETS_COMPTE.some((o) => o.id === valeur) ? (valeur as OngletCompte) : "infos";
}

export type EtapesCertification = {
  identite: boolean;
  societe: boolean;
  cartePro: boolean;
  /** « Professionnel vérifié » : la section Société (obligatoire) est validée. */
  pro: boolean;
};

/**
 * Statut affiché en tête de l'onglet Informations.
 * - Identité : prénom, nom, téléphone et les deux faces de la pièce déposées.
 * - Société : réponse « Oui », raison sociale et SIRET valide (clé de Luhn).
 * - Carte professionnelle : détenteur coché et numéro au format officiel.
 * Aucune de ces étapes n'est un contrôle d'un registre : ce sont les données du compte.
 */
export function certification(input: {
  prenom: string;
  nom: string;
  telephone: string;
  recto: boolean;
  verso: boolean;
  estSociete: boolean | null;
  raisonSociale: string;
  siret: string;
  detenteurCarteT: boolean;
  numeroAgrement: string;
}): EtapesCertification {
  const identite = Boolean(
    input.prenom.trim() && input.nom.trim() && input.telephone.trim() && input.recto && input.verso,
  );
  const societe =
    input.estSociete !== false && Boolean(input.raisonSociale.trim()) && siretValide(input.siret);
  const cartePro = input.detenteurCarteT && carteProFormatValide(input.numeroAgrement);
  return { identite, societe, cartePro, pro: societe };
}

/**
 * Format officiel : « CPI » suivi de 17 chiffres (code CCI 4, année 4, numéro d'ordre 9),
 * ex. CPI 7501 2016 000 012 345. La maquette écrit « 16 chiffres » mais son propre exemple
 * en compte 17 : on suit le format réel.
 */
export function carteProFormatValide(numero: string): boolean {
  const compact = numero.replace(/\s/g, "").toUpperCase();
  return /^CPI\d{17}$/.test(compact);
}

/** « CPI 0605 2025 000 041 218 » : mise en forme lisible d'un numéro valide. */
export function formaterCartePro(numero: string): string {
  const compact = numero.replace(/\s/g, "").toUpperCase();
  if (!carteProFormatValide(compact)) return numero.trim();
  const c = compact.slice(3);
  return `CPI ${c.slice(0, 4)} ${c.slice(4, 8)} ${c.slice(8, 11)} ${c.slice(11, 14)} ${c.slice(14)}`.replace(
    /\s+$/,
    "",
  );
}

/** Numéro de TVA intracommunautaire français calculé depuis le SIREN (clé = (12 + 3 × (SIREN mod 97)) mod 97). */
export function tvaDepuisSiren(siren: string): string {
  const s = siren.replace(/\D/g, "");
  if (s.length !== 9) return "";
  const cle = (12 + 3 * (Number(s) % 97)) % 97;
  return `FR${String(cle).padStart(2, "0")}${s}`;
}

/** IBAN masqué pour l'affichage : « FR76 •••• •••• 0143 ». */
export function masquerIban(iban: string): string {
  const c = iban.replace(/\s/g, "").toUpperCase();
  if (c.length < 8) return c ? "••••" : "";
  return `${c.slice(0, 4)} •••• •••• ${c.slice(-4)}`;
}

/** Initialisation de la réponse « Êtes-vous une société ? » quand elle n'a jamais été donnée. */
export function estSocieteInitial(
  estSociete: boolean | null,
  raisonSociale: string,
  siret: string,
) {
  if (estSociete !== null) return estSociete;
  return Boolean(raisonSociale.trim() || siret.trim());
}

// ------------------------------------------------------------ Registre des entreprises

export type EntrepriseRegistre = {
  siren: string;
  siret: string;
  nom: string;
  adresse: string;
  naf: string;
  creation: string;
  active: boolean;
  dirigeants: string[];
};

type BrutResultat = {
  siren?: unknown;
  nom_raison_sociale?: unknown;
  nom_complet?: unknown;
  activite_principale?: unknown;
  date_creation?: unknown;
  etat_administratif?: unknown;
  siege?: { siret?: unknown; adresse?: unknown; etat_administratif?: unknown };
  matching_etablissements?: { siret?: unknown; adresse?: unknown; etat_administratif?: unknown }[];
  dirigeants?: { nom?: unknown; prenoms?: unknown; denomination?: unknown }[];
};

const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * Lit la réponse de recherche-entreprises.api.gouv.fr pour un SIRET donné.
 * Retourne null si aucun résultat ne porte ce SIREN.
 */
export function lireReponseRegistre(json: unknown, siret: string): EntrepriseRegistre | null {
  const chiffres = siret.replace(/\D/g, "");
  const siren = chiffres.slice(0, 9);
  const resultats = (json as { results?: BrutResultat[] } | null)?.results;
  if (!Array.isArray(resultats)) return null;
  const r = resultats.find((x) => txt(x.siren) === siren);
  if (!r) return null;
  const etab =
    (r.matching_etablissements ?? []).find((e) => txt(e.siret) === chiffres) ??
    (txt(r.siege?.siret) === chiffres ? r.siege : undefined);
  const dirigeants = (r.dirigeants ?? [])
    .map((d) => txt(d.denomination) || `${txt(d.prenoms)} ${txt(d.nom)}`.trim())
    .filter(Boolean);
  return {
    siren,
    siret: etab ? chiffres : "",
    nom: txt(r.nom_raison_sociale) || txt(r.nom_complet),
    adresse: txt(etab?.adresse) || txt(r.siege?.adresse),
    naf: txt(r.activite_principale),
    creation: txt(r.date_creation),
    active: txt(r.etat_administratif) === "A" && (!etab || txt(etab.etat_administratif) !== "F"),
    dirigeants,
  };
}

const sansAccents = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();

/** Le prénom et le nom du compte figurent-ils parmi les dirigeants déclarés ? */
export function dirigeantConcordant(dirigeants: string[], prenom: string, nom: string): boolean {
  const p = sansAccents(prenom);
  const n = sansAccents(nom);
  if (!n) return false;
  return dirigeants.some((d) => {
    const mots = ` ${sansAccents(d)} `;
    return mots.includes(` ${n} `) && (!p || mots.includes(` ${p.split(" ")[0]} `));
  });
}

/** Libellé court d'une session : navigateur · système, d'après l'en-tête User-Agent. */
export function decrireAppareil(userAgent: string | null | undefined): string {
  const ua = userAgent ?? "";
  const nav = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox\//.test(ua)
      ? "Firefox"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Navigateur";
  const os = /iPhone|iPad/.test(ua)
    ? "iPhone / iPad"
    : /Android/.test(ua)
      ? "Android"
      : /Mac OS X/.test(ua)
        ? "Mac"
        : /Windows/.test(ua)
          ? "Windows"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${nav} · ${os}` : nav;
}

/**
 * Bandeau « Mes autorisations tierces » : l'espace (organisation) réel du compte connecté et
 * son rôle. Remplace l'ancien texte figé « team mate de THIERRY », identique pour tous.
 */
export function descriptionEquipe(auth: {
  roleId: string;
  role: string;
  orgNom: string;
  droits: readonly string[];
}): { texte: string; gereEquipe: boolean } {
  const espace = auth.orgNom.trim() ? `« ${auth.orgNom.trim()} »` : "Hücasa";
  const admin = auth.roleId === "super-admin" || auth.roleId === "administrateur";
  return {
    texte: admin
      ? `Vous administrez l’espace ${espace}.`
      : `Vous faites partie de l’équipe de l’espace ${espace}, en tant que ${auth.role.toLowerCase()}.`,
    gereEquipe: auth.droits.includes("gerer-equipe"),
  };
}
