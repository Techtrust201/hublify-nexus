import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/auth-context";

/**
 * Écarts lot 4 : heures d'arrivée des logements (fiche lieu), `bienId → "HH:MM"`. Vide tant que la
 * lecture n'a pas abouti ou si le logement n'a pas de fiche : le moteur prend alors son secours.
 */
const VIDE: Record<string, string> = {};

export function useHeuresArrivee(): Record<string, string> {
  const orgId = useAuth()?.orgId ?? null;
  const { data } = useQuery({
    queryKey: ["heures-arrivee", orgId],
    queryFn: async () => {
      const r = await (await import("@/data/session-remote")).heuresArriveeDistant();
      return r.ok ? r.heures : VIDE;
    },
    enabled: typeof window !== "undefined" && orgId !== null,
    staleTime: 5 * 60_000,
  });
  return data ?? VIDE;
}
