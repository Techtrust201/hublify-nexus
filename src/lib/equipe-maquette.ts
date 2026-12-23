import { DROITS_PAR_ROLE, roleParLabel, type DroitId } from "@/auth/permissions";
import type { DroitPersonnalise, MembreEquipe } from "@/data/messagerie-mo1";
import { droitsPersonnalises } from "@/lib/gestionnaire-planning";

/** Sous-ensemble d'une mission utile aux compteurs de l'équipe. */
export type MissionEquipe = { date: string; assigne: string; statut: string };

function normaliser(texte: string) {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/** Une mission est à ce membre quand `assigne` porte son e-mail ou son nom complet. */
export function estAssigneeA(assigne: string, membre: MembreEquipe): boolean {
  const cible = normaliser(assigne);
  if (!cible) return false;
  if (membre.email && cible === normaliser(membre.email)) return true;
  return cible === normaliser(`${membre.prenom} ${membre.nom}`);
}

/** Sans personne : champ vide, ou « Non assigné » écrit par le planning et les imports. */
export function estNonAssignee(assigne: string): boolean {
  const cible = normaliser(assigne);
  return cible === "" || cible === "non assigne";
}

/** À venir : aujourd'hui ou plus tard, et pas encore terminée. */
export function estAVenir(m: MissionEquipe, aujourdhui: string): boolean {
  return m.date >= aujourdhui && m.statut !== "terminee";
}

export function missionsDuMembre(
  missions: readonly MissionEquipe[],
  membre: MembreEquipe,
  aujourdhui: string,
): { aVenir: number; realisees: number } {
  const siennes = missions.filter((m) => estAssigneeA(m.assigne, membre));
  return {
    aVenir: siennes.filter((m) => estAVenir(m, aujourdhui)).length,
    realisees: siennes.filter((m) => m.statut === "terminee").length,
  };
}

/** Les trois chiffres du haut de la maquette. */
export function chiffresEquipe(
  membres: readonly MembreEquipe[],
  missions: readonly MissionEquipe[],
  aujourdhui: string,
): { actifs: number; aVenirAttribuees: number; aAttribuer: number } {
  const aVenir = missions.filter((m) => estAVenir(m, aujourdhui));
  return {
    actifs: membres.filter((m) => m.statut === "actif").length,
    aVenirAttribuees: aVenir.filter((m) => membres.some((mb) => estAssigneeA(m.assigne, mb)))
      .length,
    aAttribuer: aVenir.filter((m) => estNonAssignee(m.assigne)).length,
  };
}

/** « 2 team mates · REDRIS » : le nom d'organisation est en majuscules, comme sur la maquette. */
export function sousTitreEquipe(nb: number, orgNom: string | undefined): string {
  const base = `${nb} team mate${nb > 1 ? "s" : ""}`;
  const org = orgNom?.trim();
  return org ? `${base} · ${org.toLocaleUpperCase("fr-FR")}` : base;
}

/**
 * Colonne « Logements » : les accès « Bien · … » posés sur le membre, sinon
 * « Tous les logements » s'il voit les biens, sinon un tiret.
 */
export function logementsDuMembre(
  membre: MembreEquipe,
  droitsPerso: readonly DroitPersonnalise[],
): string {
  const biens = droitsPerso
    .filter((d) => d.nom.startsWith("Bien · ") && d.membresIds.includes(membre.id))
    .map((d) => d.nom.slice("Bien · ".length));
  if (biens.length > 0) return biens.join(", ");
  return membre.droits.includes("voir-biens") ? "Tous les logements" : "—";
}

/** Compare deux listes de droits sans tenir compte de l'ordre ni de la référence. */
export function memesDroits(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(b);
  return a.every((id) => set.has(id));
}

/**
 * Membre ouvert dans le panneau « Modifier » : on relit la liste à jour,
 * pour ne pas réécrire des droits déjà changés dans la matrice.
 * Si les droits n'ont pas changé, on garde l'objet déjà ouvert, pour ne pas
 * réinitialiser les modifications non enregistrées du panneau.
 */
export function membreEditeAJour(
  edition: MembreEquipe | null,
  membres: readonly MembreEquipe[],
): MembreEquipe | null {
  if (!edition) return null;
  const actuel = membres.find((m) => m.id === edition.id);
  if (!actuel) return null;
  return memesDroits(edition.droits, actuel.droits) ? edition : actuel;
}

/** Badge de statut : « Admin » pour les rôles d'administration, sinon le statut du compte. */
export function badgeStatut(membre: MembreEquipe): "Admin" | "Actif" | "En attente" | "En externe" {
  const role = roleParLabel(membre.role);
  if (role === "super-admin" || role === "administrateur") return "Admin";
  if (membre.statut === "attente") return "En attente";
  if (membre.statut === "externe") return "En externe";
  return "Actif";
}

/** Case cochable : pas un compte protégé, et le droit tient dans le plafond du rôle. */
export function droitModifiable(membre: MembreEquipe, droit: DroitId): boolean {
  if (membre.protege) return false;
  return DROITS_PAR_ROLE[roleParLabel(membre.role)].includes(droit);
}

/** Liste à enregistrer après avoir coché ou décoché une case de la matrice. */
export function droitsApresBascule(membre: MembreEquipe, droit: DroitId, coche: boolean): string[] {
  const actuels = membre.droits.filter((id) => id !== droit);
  return droitsPersonnalises(roleParLabel(membre.role), coche ? [...actuels, droit] : actuels);
}

/** Les 7 modules fonctionnels de la matrice « Droits d'accès » (maquette PC Vision). */
export const MODULES_DROITS_EQUIPE = [
  {
    id: "planning",
    label: "Planning et calendrier",
    droits: ["voir-calendrier"] as readonly DroitId[],
  },
  {
    id: "resa",
    label: "Réservations et baux",
    droits: ["voir-reservations", "mod-reservations"] as readonly DroitId[],
  },
  {
    id: "missions",
    label: "Missions et prestataires",
    droits: ["mod-missions"] as readonly DroitId[],
  },
  { id: "msg", label: "Messagerie", droits: ["messagerie"] as readonly DroitId[] },
  {
    id: "gestion",
    label: "Gestion documentaire",
    droits: ["voir-documents"] as readonly DroitId[],
  },
  {
    id: "fin",
    label: "Paiements et facturation",
    droits: ["voir-finances", "mod-finances"] as readonly DroitId[],
  },
  {
    id: "analyse",
    label: "Analyse",
    droits: ["voir-finances", "voir-biens"] as readonly DroitId[],
  },
] as const;

export type ModuleDroitEquipe = (typeof MODULES_DROITS_EQUIPE)[number];

/** Un module est actif si le membre possède au moins un de ses droits associés. */
export function moduleActif(membre: MembreEquipe, mod: ModuleDroitEquipe): boolean {
  return mod.droits.some((d) => membre.droits.includes(d));
}

/** Un module est modifiable si le membre n'est pas protégé et que son rôle autorise au moins un droit du module. */
export function moduleModifiable(membre: MembreEquipe, mod: ModuleDroitEquipe): boolean {
  return mod.droits.some((d) => droitModifiable(membre, d));
}

/** Liste de droits à enregistrer après bascule d'un module fonctionnel. */
export function droitsApresBasculeModule(
  membre: MembreEquipe,
  mod: ModuleDroitEquipe,
  coche: boolean,
): string[] {
  const plafond = DROITS_PAR_ROLE[roleParLabel(membre.role)];
  const droitsModule = mod.droits.filter((d) => plafond.includes(d));
  const sansModule = membre.droits.filter((id) => !droitsModule.includes(id as DroitId));
  return droitsPersonnalises(
    roleParLabel(membre.role),
    coche ? [...sansModule, ...droitsModule] : sansModule,
  );
}
