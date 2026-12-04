import { AsyncLocalStorage } from "node:async_hooks";
import { APIError } from "better-auth";
import { envoyerMail, type Mail } from "@/lib/mail";
import { MESSAGE_ECHEC_ENVOI_RESET } from "@/lib/duree-lien-mot-de-passe";

export {
  MESSAGE_ECHEC_ENVOI_RESET,
  RESET_PASSWORD_TOKEN_EXPIRES_IN,
  libelleDureeLien,
  texteLienValable,
} from "@/lib/duree-lien-mot-de-passe";

export type SuiviEnvoiReset = { echoue: boolean };

export const suiviEnvoiReset = new AsyncLocalStorage<SuiviEnvoiReset>();

const requetesEnEchec = new WeakSet<object>();

function sansSecret(texte: string) {
  return texte.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]").replace(/https?:\/\/\S+/gi, "[url]");
}

export function journaliserEchecEnvoiReset(erreur?: unknown) {
  const brut =
    erreur instanceof Error
      ? `${erreur.name}: ${erreur.message}`
      : "envoi refusé par le fournisseur";
  console.error("[auth] échec d'envoi du mail de réinitialisation", sansSecret(brut));
}

/** À appeler au début de `/request-password-reset` pour suivre l'envoi de cette requête. */
export function preparerSuiviEnvoiReset() {
  suiviEnvoiReset.enterWith({ echoue: false });
}

export function declarerEchecEnvoiReset(requete?: object | null, erreur?: unknown) {
  journaliserEchecEnvoiReset(erreur);
  const suivi = suiviEnvoiReset.getStore();
  if (suivi) suivi.echoue = true;
  if (requete) requetesEnEchec.add(requete);
}

export function envoiResetAEchoue(requete?: object | null): boolean {
  if (suiviEnvoiReset.getStore()?.echoue) return true;
  return Boolean(requete && requetesEnEchec.has(requete));
}

/**
 * Better Auth avale l'erreur levée dans `sendResetPassword`.
 * Ce hook `after` remplace alors la réponse succès par l'échec d'envoi.
 * Si `sendResetPassword` n'a pas été appelé (adresse inconnue), rien n'est levé :
 * la réponse neutre de Better Auth est conservée.
 */
export function reponseSiEnvoiResetAEchoue(requete?: object | null) {
  if (!envoiResetAEchoue(requete)) return;
  throw new APIError("INTERNAL_SERVER_ERROR", { message: MESSAGE_ECHEC_ENVOI_RESET });
}

export async function transmettreLienMotDePasse(
  params: {
    mail: Mail;
    invitation?: { envoye: boolean } | undefined;
    requete?: object | null | undefined;
  },
  envoyer: (mail: Mail) => Promise<boolean> = envoyerMail,
): Promise<void> {
  let envoye = false;
  try {
    envoye = await envoyer(params.mail);
  } catch (erreur) {
    if (params.invitation) params.invitation.envoye = false;
    declarerEchecEnvoiReset(params.requete, erreur);
    throw new APIError("INTERNAL_SERVER_ERROR", { message: MESSAGE_ECHEC_ENVOI_RESET });
  }
  if (params.invitation) params.invitation.envoye = envoye;
  if (envoye) return;
  declarerEchecEnvoiReset(params.requete);
  throw new APIError("INTERNAL_SERVER_ERROR", { message: MESSAGE_ECHEC_ENVOI_RESET });
}
