import type { PaiementReservation } from "@/data/v1-metier";

function estPaiementValide(entree: unknown): entree is PaiementReservation {
  if (!entree || typeof entree !== "object" || Array.isArray(entree)) return false;
  const p = entree as Record<string, unknown>;
  return typeof p["montant"] === "number" && Number.isFinite(p["montant"]);
}

/**
 * Normalise défensivement le champ `paiements` d'une réservation :
 * accepte un tableau, une chaîne JSON sérialisée, un objet (ex. `{}`), `null` ou `undefined`
 * et renvoie toujours un tableau exploitable sans jamais planter.
 */
export function normaliserPaiementsDossier(valeur: unknown): PaiementReservation[] {
  if (Array.isArray(valeur)) {
    return valeur.filter(estPaiementValide);
  }
  if (typeof valeur === "string") {
    const brut = valeur.trim();
    if (!brut) return [];
    try {
      const parsed: unknown = JSON.parse(brut);
      return Array.isArray(parsed) ? parsed.filter(estPaiementValide) : [];
    } catch {
      return [];
    }
  }
  return [];
}
