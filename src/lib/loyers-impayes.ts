import type { LoyerMo1 } from "@/data/planning-mo1";
import { echeanceIso } from "@/lib/rattachement-loyers";
import { loyerDuSejour, type SejourImpaye } from "@/lib/relance-loyer";

/** Loyers impayés enregistrés en base qui ne sont pas déjà représentés par un séjour impayé. */
export function loyersImpayesIndependants(
  loyers: readonly LoyerMo1[],
  lignes: readonly (SejourImpaye & { restant: number; statut: string })[],
  filtre: {
    debut: string;
    fin: string;
    bienId?: string;
    biens: readonly { id: string; nom: string }[];
  },
): LoyerMo1[] {
  const representes = new Set<string>();
  for (const ligne of lignes) {
    if (ligne.restant <= 0 || ligne.statut === "Annulé") continue;
    const l = loyerDuSejour(loyers, ligne);
    if (l) representes.add(l.id);
  }
  const bien =
    filtre.bienId && filtre.bienId !== "tous"
      ? filtre.biens.find((b) => b.id === filtre.bienId)
      : undefined;
  return loyers.filter((l) => {
    if (l.valide || representes.has(l.id)) return false;
    if (filtre.bienId && filtre.bienId !== "tous" && (!bien || bien.nom !== l.bienNom))
      return false;
    const date = echeanceIso(l.echeance);
    if (!date) return true;
    return date >= filtre.debut && date <= filtre.fin;
  });
}
