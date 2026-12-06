import { useCallback, useEffect, useState } from "react";
import { ajouterTermine, CLE_PROGRESSION, lireProgression } from "@/lib/guides-prise-en-main";

/** Guides terminés par le compte connecté, mémorisés sur cet appareil. */
export function useGuidesTermines(userId: string | undefined) {
  const [termines, setTermines] = useState<string[]>([]);
  useEffect(() => {
    if (!userId || typeof localStorage === "undefined") return;
    setTermines(lireProgression(localStorage.getItem(CLE_PROGRESSION(userId))));
  }, [userId]);
  const marquer = useCallback(
    (id: string) => {
      if (!userId) return;
      const liste = ajouterTermine(
        lireProgression(localStorage.getItem(CLE_PROGRESSION(userId))),
        id,
      );
      try {
        localStorage.setItem(CLE_PROGRESSION(userId), JSON.stringify(liste));
      } catch {
        /* quota */
      }
      setTermines(liste);
    },
    [userId],
  );
  return { termines, marquer };
}
