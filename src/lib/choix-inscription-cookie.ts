/**
 * Inscription par Google : le navigateur quitte le site pour Google puis revient, et les choix
 * faits avant (offre, période, devis, code de parrain) ne suivent pas. On les garde dans un
 * cookie court (30 minutes) posé juste avant la redirection, lu une seule fois à la création
 * de l'espace. Le cookie ne contient rien de secret ; le serveur le revalide comme s'il venait
 * du formulaire (`normaliserChoixInscription`).
 */

export const COOKIE_CHOIX_INSCRIPTION = "hublify_choix_inscription";
export const DUREE_COOKIE_CHOIX_SECONDES = 30 * 60;

export type ChoixBrut = { offre?: string; periode?: string; devis?: boolean; code?: string };

export function serialiserCookieChoix(choix: ChoixBrut, secure = false): string | null {
  const utile: ChoixBrut = {
    ...(choix.offre ? { offre: choix.offre } : {}),
    ...(choix.periode ? { periode: choix.periode } : {}),
    ...(choix.devis ? { devis: true } : {}),
    ...(choix.code ? { code: choix.code } : {}),
  };
  if (!utile.offre && !utile.code) return null;
  return (
    `${COOKIE_CHOIX_INSCRIPTION}=${encodeURIComponent(JSON.stringify(utile))}` +
    `; Path=/; Max-Age=${DUREE_COOKIE_CHOIX_SECONDES}; SameSite=Lax${secure ? "; Secure" : ""}`
  );
}

/** Lit l'en-tête `Cookie` ; renvoie un objet brut (à valider ensuite) ou null. */
export function lireCookieChoix(enTeteCookie: string | null | undefined): unknown {
  if (!enTeteCookie) return null;
  for (const morceau of enTeteCookie.split(";")) {
    const [nom, ...reste] = morceau.trim().split("=");
    if (nom !== COOKIE_CHOIX_INSCRIPTION) continue;
    try {
      return JSON.parse(decodeURIComponent(reste.join("="))) as unknown;
    } catch {
      return null;
    }
  }
  return null;
}
