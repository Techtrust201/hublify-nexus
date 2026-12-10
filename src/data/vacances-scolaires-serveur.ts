import {
  calendrierDepuisApi,
  calendrierStatique,
  normaliserZone,
  zonesDepuisApi,
  type CalendrierScolaire,
  type LigneApiScolaire,
  type ZoneProposee,
  type ZoneScolaire,
} from "@/lib/vacances-scolaires";

/**
 * Écarts lot 3 : calendrier scolaire officiel côté serveur.
 *
 * Interroge une seule fois l'API publique data.education.gouv.fr (jeu « fr-en-calendrier-scolaire »,
 * toutes les zones publiées — A, B, C, Corse et outre-mer — et toutes les années), puis garde les
 * lignes en mémoire du serveur : 24 h en cas de succès, 10 min en cas d'échec. En cas d'échec, on
 * retombe sur les données statiques de secours (zones A, B, C, Corse ; 2026-2027 et 2027-2028) de
 * `@/lib/vacances-scolaires`. Pour une zone sans secours (outre-mer), le calendrier est déclaré
 * indisponible : aucune donnée n'est fabriquée. Aucune donnée personnelle n'est envoyée ; aucune
 * base de données n'est utilisée.
 */

export const URL_API_SCOLAIRE =
  "https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/exports/json";

const TTL_SUCCES_MS = 24 * 60 * 60 * 1000;
const TTL_ECHEC_MS = 10 * 60 * 1000;
const DELAI_MS = 8000;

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
    // Toutes les zones et toutes les années publiées (aucune borne figée).
    where: "population = '-'",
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

export type ResultatCalendrier =
  | { ok: true; calendrier: CalendrierScolaire; zones: ZoneProposee[] }
  | { ok: false; raison: "zone_inconnue" | "indisponible"; zones: ZoneProposee[] };

/**
 * Calendrier d'une zone et liste des zones proposées (lues dans l'API). Une zone absente de l'API
 * est refusée (`zone_inconnue`) ; une zone sans données ni secours est `indisponible`.
 */
export async function chargerCalendrierEtZones(
  zone: ZoneScolaire,
  deps: DepsScolaires = {},
): Promise<ResultatCalendrier> {
  zone = normaliserZone(zone) ?? zone;
  const lignes = await lignesApi(deps);
  const zones = zonesDepuisApi(lignes);
  if (lignes && !zones.some((z) => z.id === zone)) {
    return { ok: false, raison: "zone_inconnue", zones };
  }
  const statique = calendrierStatique(zone);
  const api = lignes ? calendrierDepuisApi(zone, lignes) : null;
  // Le secours n'est préféré que s'il couvre davantage de dates ET contient toutes les vacances de
  // l'API sur sa propre fenêtre (sinon on garderait un secours incomplet et on perdrait l'API).
  const secoursMeilleur =
    !!statique &&
    (!api ||
      (statique.couvertureFin > api.couvertureFin &&
        api.vacances
          .filter((v) => v.fin >= statique.couvertureDebut && v.debut <= statique.couvertureFin)
          .every((v) =>
            statique.vacances.some(
              (w) =>
                w.debut <=
                  (v.debut < statique.couvertureDebut ? statique.couvertureDebut : v.debut) &&
                w.fin >= (v.fin > statique.couvertureFin ? statique.couvertureFin : v.fin),
            ),
          )));
  if (api && !secoursMeilleur) {
    return { ok: true, calendrier: api, zones };
  }
  if (statique) {
    // Secours : panne de l'API (pas de lignes) ou année pas encore publiée pour cette zone.
    const motifSecours = lignes ? ("annee_non_publiee" as const) : ("api_indisponible" as const);
    return { ok: true, calendrier: { ...statique, motifSecours }, zones };
  }
  return { ok: false, raison: "indisponible", zones };
}
