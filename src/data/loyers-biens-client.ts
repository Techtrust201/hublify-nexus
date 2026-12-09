import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/auth-context";
import type { LoyerBien } from "@/lib/loyer-bail";

/**
 * Écarts lot 4 : loyer mensuel des logements (fiche lieu), `bienId → { total }`. `undefined` tant
 * que la lecture n'a pas abouti ou n'est pas permise : la barre « Période bail » reste alors sobre.
 */
export function useLoyersBiens(): Record<string, LoyerBien> | undefined {
  const orgId = useAuth()?.orgId ?? null;
  const { data } = useQuery({
    queryKey: ["loyers-biens", orgId],
    queryFn: async () => {
      const r = await (await import("@/data/session-remote")).loyersBiensDistant();
      return r.ok && r.disponible ? r.loyers : null;
    },
    enabled: typeof window !== "undefined" && orgId !== null,
    staleTime: 5 * 60_000,
  });
  return data ?? undefined;
}
