import {
  calendrierDepuisApi,
  calendrierStatique,
  type CalendrierScolaire,
  type LigneApiScolaire,
  type ZoneScolaire,
} from "@/lib/vacances-scolaires";

/**
 * Écarts lot 3 : calendrier scolaire officiel côté serveur.
 *
 * Interroge une seule fois l'API publique data.education.gouv.fr (jeu « fr-en-calendrier-scolaire »,
 * zones A, B, C et Corse, toutes années publiées), puis garde les lignes en mémoire du
 * serveur : 24 h en cas de succès, 10 min en cas d'échec (on retombe alors sur les données
 * statiques 2026-2027 et 2027-2028 de `@/lib/vacances-scolaires`). Si l'API répond mais couvre
 * moins de dates que les données statiques, le statique est préféré. Aucune donnée personnelle
 * n'est envoyée ; aucune base de données n'est utilisée.
 */

export const URL_API_SCOLAIRE =
  "https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/exports/json";

const TTL_SUCCES_MS = 24 * 60 * 60 * 1000;
const TTL_ECHEC_MS = 10 * 60 * 1000;
const DELAI_MS = 5000;

type Entree = { jusqua: number; lignes: LigneApiScolaire[] | null };
let cache: Entree | null = null;

export type DepsScolaires = {
  fetch?: typeof fetch;
  maintenant?: () => number;
};

/** Pour les tests : vide le cache mémoire. */
export function oublierCalendrierScolaire() {
  cache = null;
}

function urlApi(): string {
  const p = new URLSearchParams({
    // Toutes les années publiées (aucune borne figée) : l'API est la source, le statique un secours.
    where: "population = '-' and zones in ('Zone A','Zone B','Zone C','Corse')",
    select: "description,start_date,end_date,zones,population,annee_scolaire",
  });
  return `${URL_API_SCOLAIRE}?${p.toString()}`;
}

async function lignesApi(deps: DepsScolaires): Promise<LigneApiScolaire[] | null> {
  const maintenant = (deps.maintenant ?? Date.now)();
  if (cache && cache.jusqua > maintenant) return cache.lignes;
  let lignes: LigneApiScolaire[] | null = null;
  try {
    const rep = await (deps.fetch ?? fetch)(urlApi(), {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(DELAI_MS),
    });
    if (rep.ok) {
      const json: unknown = await rep.json();
      if (Array.isArray(json)) lignes = json as LigneApiScolaire[];
    }
  } catch {
    lignes = null;
  }
  cache = { jusqua: maintenant + (lignes ? TTL_SUCCES_MS : TTL_ECHEC_MS), lignes };
  return lignes;
}

export async function chargerCalendrierScolaire(
  zone: ZoneScolaire,
  deps: DepsScolaires = {},
): Promise<CalendrierScolaire> {
  const statique = calendrierStatique(zone);
  const lignes = await lignesApi(deps);
  const api = lignes ? calendrierDepuisApi(zone, lignes) : null;
  return api && api.couvertureFin >= statique.couvertureFin ? api : statique;
}
