import { createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/auth-context";
import type { LoyerBien } from "@/lib/loyer-bail";

/**
 * Écarts lot 7 : vrai tant que la lecture des loyers n'a pas abouti. Les barres « Bail » affichent
 * alors « … » au lieu du loyer, et non un libellé sans loyer qu'on prendrait pour un loyer absent.
 */
export const LoyersEnChargementContexte = createContext(false);

export function useLoyersEnChargement(): boolean {
  return useContext(LoyersEnChargementContexte);
}

type LectureDistante =
  | { ok: true; disponible: boolean; loyers: Record<string, LoyerBien> }
  | { ok: false; message: string };

/**
 * Lot 7 : lecture distante → valeur de la requête. Un échec lève une erreur (relancée par React
 * Query) ; `null` ne sert qu'au cas « droit de lire les fiches absent », définitif et normal.
 */
export function loyersDepuisLecture(r: LectureDistante): Record<string, LoyerBien> | null {
  if (!r.ok) throw new Error(r.message);
  return r.disponible ? r.loyers : null;
}

/**
 * Écarts lot 4 : loyer mensuel des logements (fiche lieu), `bienId → { total }`. `loyers` est
 * `undefined` tant que la lecture n'a pas abouti ou n'est pas permise : la barre « Période bail »
 * reste alors sobre. `enChargement` distingue « pas encore lu » de « jamais lisible ».
 *
 * Lot 7 : un échec de lecture (session pas encore prête, base momentanément injoignable) est une
 * erreur, donc relancée par React Query. Avant, il était rendu comme « non disponible » et gardé
 * 5 minutes en cache : la barre restait sans loyer jusqu'au rechargement.
 */
export function useLoyersBiens(): {
  loyers: Record<string, LoyerBien> | undefined;
  enChargement: boolean;
} {
  const orgId = useAuth()?.orgId ?? null;
  const { data, isPending } = useQuery({
    queryKey: ["loyers-biens", orgId],
    queryFn: async () => {
      return loyersDepuisLecture(
        await (await import("@/data/session-remote")).loyersBiensDistant(),
      );
    },
    enabled: typeof window !== "undefined" && orgId !== null,
    retry: 2,
    staleTime: 5 * 60_000,
  });
  return { loyers: data ?? undefined, enChargement: isPending };
}
