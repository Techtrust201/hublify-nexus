import type { BienSession } from "@/data/etat-session";
import type { DocMo1 } from "@/data/documents-mo1";

const OBLIGATOIRES = [
  { libelle: "DPE", motif: /dpe|performance énergétique/i },
  { libelle: "CREP", motif: /crep|\bplomb\b/i },
  { libelle: "Électricité", motif: /électr|electr/i },
  { libelle: "Gaz", motif: /\bgaz\b/i },
  { libelle: "Risques", motif: /risque/i },
  { libelle: "Bruit", motif: /bruit/i },
] as const;

export type ManqueObligatoire = { logement: string; libelle: string };

/** Documents légaux absents des pièces réellement enregistrées, par logement. */
export function documentsObligatoiresManquants(
  biens: readonly Pick<BienSession, "nom">[],
  documents: readonly Pick<DocMo1, "logement" | "titre" | "type">[],
): ManqueObligatoire[] {
  const manques: ManqueObligatoire[] = [];
  for (const bien of biens) {
    const pieces = documents.filter((doc) => doc.logement === bien.nom);
    for (const obligatoire of OBLIGATOIRES) {
      const present = pieces.some((doc) => obligatoire.motif.test(`${doc.titre} ${doc.type}`));
      if (!present) manques.push({ logement: bien.nom, libelle: obligatoire.libelle });
    }
  }
  return manques;
}
