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

/** Délai plancher de `/request-password-reset`, pour rapprocher les temps de réponse. */
export const DUREE_MIN_REPONSE_RESET_MS = 400;

/** Réponse client unique (adresse connue, inconnue, ou échec d'envoi). */
export const REPONSE_NEUTRE_RESET = { status: 200, body: { status: true as const } };

export type SuiviEnvoiReset = { echoue: boolean; debut: number };

export const suiviEnvoiReset = new AsyncLocalStorage<SuiviEnvoiReset>();

const requetesEnEchec = new WeakSet<object>();

export function sansSecret(texte: string) {
  return texte.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]").replace(/https?:\/\/\S+/gi, "[url]");
}

export function journaliserEchecEnvoiReset(erreur?: unknown) {
  const brut =
    erreur instanceof Error
      ? `${erreur.name}: ${erreur.message}`
      : "envoi refusé par le fournisseur";
  const detail = sansSecret(brut);
  console.error("[auth] échec d'envoi du mail de réinitialisation", detail);
  signalerSentryEchecReset(detail);
}

/** Journal Sentry sans adresse, URL ni secret (le détail est déjà masqué). */
export function signalerSentryEchecReset(detail: string) {
  void import("@sentry/tanstackstart-react")
    .then((Sentry) => {
      Sentry.captureMessage("échec d'envoi du mail de réinitialisation", {
        level: "error",
        extra: { detail },
      });
    })
    .catch(() => {
      /* SDK absent (tests) ou hors environnement serveur */
    });
}

/** À appeler au début de `/request-password-reset` pour suivre l'envoi de cette requête. */
export function preparerSuiviEnvoiReset() {
  suiviEnvoiReset.enterWith({ echoue: false, debut: Date.now() });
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

export function resteDelaiReponseResetMs(
  debut: number,
  maintenant: number = Date.now(),
  minimum: number = DUREE_MIN_REPONSE_RESET_MS,
) {
  return Math.max(0, minimum - (maintenant - debut));
}

/** Aligne la durée de la réponse publique sur un plancher, connu ou inconnu. */
export async function uniformiserDelaiReponseReset() {
  const debut = suiviEnvoiReset.getStore()?.debut ?? Date.now();
  const reste = resteDelaiReponseResetMs(debut);
  if (reste > 0) await new Promise((resoudre) => setTimeout(resoudre, reste));
}

/**
 * Hook `after` de `/request-password-reset` : on ne change jamais le corps ni
 * le statut renvoyés au client (même réponse neutre qu'une adresse inconnue).
 * Un échec d'envoi a déjà été journalisé. On uniformise seulement le délai.
 */
export async function terminerDemandeReset(_requete?: object | null) {
  await uniformiserDelaiReponseReset();
}

/**
 * Envoie le mail de réinitialisation ou d'invitation.
 * Sur le flux public (pas d'invitation), un échec d'envoi est journalisé
 * mais n'est pas renvoyé au client, pour ne pas révéler si le compte existe.
 * Pour une invitation (administrateur), l'échec reste visible.
 */
export async function transmettreLienMotDePasse(
  params: {
    mail: Mail;
    invitation?: { envoye: boolean } | undefined;
    requete?: object | null | undefined;
  },
  envoyer: (mail: Mail) => Promise<boolean> = envoyerMail,
): Promise<void> {
  const invitation = Boolean(params.invitation);
  let envoye = false;
  try {
    envoye = await envoyer(params.mail);
  } catch (erreur) {
    if (params.invitation) params.invitation.envoye = false;
    declarerEchecEnvoiReset(params.requete, erreur);
    if (invitation) {
      throw new APIError("INTERNAL_SERVER_ERROR", { message: MESSAGE_ECHEC_ENVOI_RESET });
    }
    return;
  }
  if (params.invitation) params.invitation.envoye = envoye;
  if (envoye) return;
  declarerEchecEnvoiReset(params.requete);
  if (invitation) {
    throw new APIError("INTERNAL_SERVER_ERROR", { message: MESSAGE_ECHEC_ENVOI_RESET });
  }
}
