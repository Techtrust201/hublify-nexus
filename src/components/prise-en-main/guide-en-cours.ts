import { useSyncExternalStore } from "react";

/** Guide pas à pas en cours, partagé entre les pages (il survit à la navigation et au rechargement). */
export type GuideEnCours = { id: string; etape: number } | null;

const CLE = "hublify.guide-en-cours.v1";
let courant: GuideEnCours = null;
let lu = false;
const abonnes = new Set<() => void>();

function lire(): GuideEnCours {
  if (!lu && typeof sessionStorage !== "undefined") {
    lu = true;
    try {
      const v = JSON.parse(sessionStorage.getItem(CLE) ?? "null") as GuideEnCours;
      courant = v && typeof v.id === "string" && Number.isInteger(v.etape) ? v : null;
    } catch {
      courant = null;
    }
  }
  return courant;
}

export function definirGuide(suivant: GuideEnCours) {
  courant = suivant;
  lu = true;
  if (typeof sessionStorage !== "undefined") {
    try {
      if (suivant) sessionStorage.setItem(CLE, JSON.stringify(suivant));
      else sessionStorage.removeItem(CLE);
    } catch {
      /* stockage indisponible : le guide reste en mémoire */
    }
  }
  for (const f of abonnes) f();
}

export function useGuideEnCours(): GuideEnCours {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    lire,
    () => null,
  );
}
