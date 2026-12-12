/**
 * Parrainage (maquette Claude, vue `parrainage`) : logique pure, testée.
 * Aucun compteur n'est inventé : les mois offerts ne sont crédités qu'après un premier
 * paiement de filleul, et le paiement en ligne n'est pas encore ouvert dans Hublify.
 */

export const MOIS_MAX = 4;
export const SEUIL_AMBASSADEUR = 10;
export const CLE_CODE_EN_ATTENTE = "hublify.parrainage.code-en-attente.v1";

const FORMAT_CODE = /^[a-z0-9-]{4,40}$/;

/** Code personnel lisible : nom de la société en minuscules + 4 chiffres (ex. « techtrust-4821 »). */
export function genererCode(orgNom: string, alea: number): string {
  const base =
    orgNom
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 24) || "hublify";
  const n = 1000 + (Math.abs(Math.floor(alea)) % 9000);
  return `${base}-${n}`;
}

export function codeValide(code: string): boolean {
  return FORMAT_CODE.test(code);
}

/** Accepte un code nu ou un lien de parrainage (…?code=xxx ou …/parrainage/xxx). */
export function extraireCode(saisie: string): string | null {
  const t = saisie.trim();
  if (!t) return null;
  let candidat = t;
  try {
    const url = new URL(t);
    candidat = url.searchParams.get("code") ?? url.pathname.split("/").filter(Boolean).pop() ?? "";
  } catch {
    /* pas une URL : code nu */
  }
  const code = candidat.trim().toLowerCase();
  return codeValide(code) ? code : null;
}

export function lienPersonnel(origine: string, code: string | null): string {
  const url = new URL("/inscription", origine);
  url.searchParams.set("parrainage", "1");
  if (code) url.searchParams.set("code", code);
  return url.toString();
}

export type ResumeParrainage = {
  filleulsInscrits: number;
  filleulsAbonnes: number;
  moisGagnes: number;
  invitations: number;
  ambassadeurRestant: number;
};

/** Compteurs affichés : uniquement des données réelles ; abonnés = 0 tant que rien n'est payé. */
export function resumer(
  filleulsInscrits: number,
  filleulsAbonnes: number,
  invitations: number,
): ResumeParrainage {
  const abonnes = Math.max(0, Math.floor(filleulsAbonnes));
  return {
    filleulsInscrits: Math.max(0, Math.floor(filleulsInscrits)),
    filleulsAbonnes: abonnes,
    moisGagnes: Math.min(MOIS_MAX, abonnes),
    invitations: Math.max(0, Math.floor(invitations)),
    ambassadeurRestant: Math.max(0, SEUIL_AMBASSADEUR - abonnes),
  };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validerInvitation(nom: string, email: string): string | null {
  if (!nom.trim()) return "Indiquez le prénom et le nom de votre filleul.";
  if (nom.trim().length > 120) return "Le nom est trop long (120 caractères au plus).";
  if (!EMAIL.test(email.trim()) || email.trim().length > 254) return "Adresse e-mail invalide.";
  return null;
}

export function messageInvitationParDefaut(lien: string): string {
  return `Bonjour, j’utilise Hublify pour gérer mes locations et je te le recommande. Inscris-toi avec mon lien de parrainage : ${lien}`;
}

/** Lien mailto : l'invitation part de la messagerie de l'utilisateur, pas d'un serveur Hublify. */
export function mailtoInvitation(email: string, message: string): string {
  const sujet = "Je te recommande Hublify";
  return `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(message)}`;
}

export function initiales(nom: string): string {
  return (
    nom
      .split(/\s+/)
      .filter(Boolean)
      .map((m) => m[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?"
  );
}
