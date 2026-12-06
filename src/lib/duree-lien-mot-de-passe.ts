/** Durée de vie du jeton Better Auth, en secondes. */
export const RESET_PASSWORD_TOKEN_EXPIRES_IN = 3600;

export const MESSAGE_ECHEC_ENVOI_RESET =
  "L'e-mail n'a pas pu être envoyé. Réessaie dans quelques minutes ou contacte contact@tech-trust.fr.";

export function libelleDureeLien(secondes: number = RESET_PASSWORD_TOKEN_EXPIRES_IN): string {
  if (secondes <= 0) return "0 seconde";
  if (secondes % 3600 === 0) {
    const n = secondes / 3600;
    return n === 1 ? "1 heure" : `${n} heures`;
  }
  if (secondes % 60 === 0) {
    const n = secondes / 60;
    return n === 1 ? "1 minute" : `${n} minutes`;
  }
  return secondes === 1 ? "1 seconde" : `${secondes} secondes`;
}

export function texteLienValable(secondes: number = RESET_PASSWORD_TOKEN_EXPIRES_IN): string {
  return `Lien valable ${libelleDureeLien(secondes)}`;
}
