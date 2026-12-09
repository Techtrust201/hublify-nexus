import type { DateBloqueeMo1 } from "@/data/reservations-mo1";
import type { EvenementPlanning } from "@/lib/evenements-speciaux";
import { estOuvertureSaisonniere, genreDuMotif } from "@/lib/poignees-periode";
import type { VacancesPlage } from "@/lib/vacances-scolaires";

/**
 * Écarts lot 4 : légende de l'onglet Tarifs, construite à partir de ce que la grille affiche
 * réellement (jours et logements visibles). Rien n'est listé « par défaut » : un élément sans
 * occurrence dans la fenêtre affichée n'apparaît pas, et les noms viennent des données
 * (titre de l'événement, nom des vacances), jamais d'une liste figée.
 */

export type GenreLegende = "bail" | "evenement" | "vacances";

/**
 * Teinte de la pastille : l'événement est un trait rouge en vue Mois, une barre jaune
 * (impact modéré) ou verte (fort impact) en vues 3 et 5 jours, comme dans la grille.
 */
export type TeinteLegende =
  "bail" | "evenement-trait" | "evenement-modere" | "evenement-fort" | "vacances";

export type ElementLegende = {
  id: string;
  genre: GenreLegende;
  libelle: string;
  teinte: TeinteLegende;
};

export type EntreesLegende = {
  /** Jours affichés (AAAA-MM-JJ). */
  jours: readonly string[];
  /** Logements affichés. */
  bienIds: readonly string[];
  datesBloquees: readonly Pick<DateBloqueeMo1, "bienId" | "date" | "motif">[];
  evenements: readonly EvenementPlanning[];
  /** Vacances affichées ; `null` quand elles ne sont pas affichées (bouton éteint, données absentes). */
  vacances: readonly VacancesPlage[] | null;
  vueMois: boolean;
};

export const LIBELLE_LEGENDE_BAIL = "Bail (loyer mensuel CC)";

/** Premier et dernier jour affichés : les jours sont triés, mais on ne le suppose pas. */
function fenetre(jours: readonly string[]): { debut: string; fin: string } | null {
  if (jours.length === 0) return null;
  let debut = jours[0]!;
  let fin = jours[0]!;
  for (const j of jours) {
    if (j < debut) debut = j;
    if (j > fin) fin = j;
  }
  return { debut, fin };
}

/** Une nuit de bail (et non un blocage ni une période saisonnière) ? */
export function estNuitBail(motif: string | null | undefined): boolean {
  return genreDuMotif(motif) === "ouverture" && !estOuvertureSaisonniere(motif);
}

/**
 * Éléments de la légende, dans l'ordre : bail, événements (par date de début), vacances (par
 * date de début). Un élément par nom : deux événements du même titre ne font qu'une ligne.
 */
export function construireLegendeTarifs(e: EntreesLegende): ElementLegende[] {
  const f = fenetre(e.jours);
  if (!f) return [];
  const joursAffiches = new Set(e.jours);
  const biens = new Set(e.bienIds);
  const elements: ElementLegende[] = [];

  if (
    e.datesBloquees.some(
      (d) => biens.has(d.bienId) && joursAffiches.has(d.date) && estNuitBail(d.motif),
    )
  ) {
    elements.push({ id: "bail", genre: "bail", libelle: LIBELLE_LEGENDE_BAIL, teinte: "bail" });
  }

  const vusEvt = new Set<string>();
  const evenements = e.evenements
    .filter(
      (ev) =>
        ev.debut <= f.fin &&
        ev.fin >= f.debut &&
        ev.bienIds.some((id) => biens.has(id)) &&
        e.jours.some((j) => ev.debut <= j && j <= ev.fin),
    )
    .sort((a, b) =>
      a.debut < b.debut ? -1 : a.debut > b.debut ? 1 : a.titre.localeCompare(b.titre, "fr"),
    );
  for (const ev of evenements) {
    const cle = ev.titre.trim().toLowerCase();
    if (!cle || vusEvt.has(cle)) continue;
    vusEvt.add(cle);
    elements.push({
      id: `evenement-${ev.id}`,
      genre: "evenement",
      libelle: ev.titre.trim(),
      teinte: e.vueMois
        ? "evenement-trait"
        : ev.impact === "Fort impact"
          ? "evenement-fort"
          : "evenement-modere",
    });
  }

  if (e.vacances) {
    const vusVac = new Set<string>();
    const plages = e.vacances
      .filter((v) => e.jours.some((j) => v.debut <= j && j <= v.fin))
      .sort((a, b) =>
        a.debut < b.debut ? -1 : a.debut > b.debut ? 1 : a.nom.localeCompare(b.nom, "fr"),
      );
    for (const v of plages) {
      const cle = v.nom.trim().toLowerCase();
      if (!cle || vusVac.has(cle)) continue;
      vusVac.add(cle);
      elements.push({
        id: `vacances-${v.nom}-${v.debut}`,
        genre: "vacances",
        libelle: v.nom.trim(),
        teinte: "vacances",
      });
    }
  }
  return elements;
}

/** Jours affichés qui sont des nuits de vacances (en-tête de colonne souligné en vert). */
export function joursEnVacances(
  jours: readonly string[],
  vacances: readonly VacancesPlage[] | null,
): Set<string> {
  const r = new Set<string>();
  if (!vacances) return r;
  for (const j of jours) if (vacances.some((v) => v.debut <= j && j <= v.fin)) r.add(j);
  return r;
}
