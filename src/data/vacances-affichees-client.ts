import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/auth/auth-context";
import type { VacancesPlage } from "@/lib/vacances-scolaires";

/**
 * Écarts lot 4 : plages de vacances scolaires (zones A, B, C par défaut) quand le bouton
 * « Vacances scolaires » de l'onglet Tarifs est allumé. `null` si le bouton est éteint, pendant
 * le chargement ou si le calendrier est indisponible : rien n'est alors affiché ni listé.
 */
export function useVacancesAffichees(actif: boolean): readonly VacancesPlage[] | null {
  const orgId = useAuth()?.orgId ?? null;
  const { data } = useQuery({
    queryKey: ["vacances-affichees", orgId],
    queryFn: async () => {
      const r = await (
        await import("@/data/session-remote")
      ).vacancesScolairesDistant({ data: {} });
      return r.ok ? r.vacances : null;
    },
    enabled: actif && typeof window !== "undefined" && orgId !== null,
    staleTime: 60 * 60_000,
  });
  return actif ? (data ?? null) : null;
}
