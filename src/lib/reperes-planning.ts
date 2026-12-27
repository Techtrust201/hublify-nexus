import type { EvenementPlanning } from "@/lib/evenements-speciaux";
import type { VacancesPlage } from "@/lib/vacances-scolaires";

export type RepereJour = {
  type: "vac" | "fer" | "loc";
  libelle: string;
  debut: string;
  fin: string;
};

/** Dimanche de Pâques (calendrier grégorien, algorithme de Meeus). */
function paques(annee: number): Date {
  const a = annee % 19;
  const b = Math.floor(annee / 100);
  const c = annee % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31);
  const jour = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(annee, mois - 1, jour));
}

/** Jours fériés légaux de France métropolitaine (article L3133-1 du Code du travail). */
export function jourFerie(jour: string): string | null {
  const annee = Number(jour.slice(0, 4));
  const fixes: Record<string, string> = {
    "01-01": "Jour de l’an",
    "05-01": "Fête du Travail",
    "05-08": "Victoire 1945",
    "07-14": "Fête nationale",
    "08-15": "Assomption",
    "11-01": "Toussaint",
    "11-11": "Armistice",
    "12-25": "Noël",
  };
  const fixe = fixes[jour.slice(5)];
  if (fixe) return fixe;
  const p = paques(annee);
  const mobiles: [number, string][] = [
    [1, "Lundi de Pâques"],
    [39, "Ascension"],
    [50, "Lundi de Pentecôte"],
  ];
  for (const [decalage, nom] of mobiles) {
    const d = new Date(p);
    d.setUTCDate(d.getUTCDate() + decalage);
    if (d.toISOString().slice(0, 10) === jour) return nom;
  }
  return null;
}

/** Repères réels de l'en-tête du planning, dans l'ordre de la maquette : vacances, fériés, locaux. */
export function construireReperesPlanning({
  jours,
  bienIds,
  vacances,
  feries,
  evenements,
}: {
  jours: readonly string[];
  bienIds: readonly string[];
  vacances: readonly VacancesPlage[] | null;
  feries: boolean;
  evenements: readonly EvenementPlanning[];
}): Map<string, RepereJour[]> {
  const resultat = new Map<string, RepereJour[]>();
  const biens = new Set(bienIds);
  for (const jour of jours) {
    const liste: RepereJour[] = [];
    for (const v of vacances ?? []) {
      if (v.debut <= jour && jour <= v.fin) {
        const nom = v.nom.trim();
        const libelle =
          /d[’']été/i.test(nom) || nom.includes("(A, B, C)") ? nom : nom + " (A, B, C)";
        liste.push({ type: "vac", libelle, debut: v.debut, fin: v.fin });
      }
    }
    const ferie = feries ? jourFerie(jour) : null;
    if (ferie) liste.push({ type: "fer", libelle: ferie, debut: jour, fin: jour });
    for (const e of evenements) {
      if (e.debut <= jour && jour <= e.fin && e.bienIds.some((id) => biens.has(id))) {
        liste.push({
          type: "loc",
          libelle: e.estimee ? e.titre + " · date estimée" : e.titre,
          debut: e.debut,
          fin: e.fin,
        });
      }
    }
    if (liste.length) resultat.set(jour, liste);
  }
  return resultat;
}
