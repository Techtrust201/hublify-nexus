import { createServerFn } from "@tanstack/react-start";
import {
  chargerEntite,
  ecrireCollections,
  enregistrerAcces,
  estPayloadValide,
  insererEntite,
  lireAcces,
  lireApercuTarif,
  lireDisponibiliteGestion,
  lireFacturation,
  lireMissionsOuvertes,
  prendreMission,
  lireEtat,
  modifierEntite,
  type AccesLieu,
  type DepsEtat,
} from "@/data/etat-distant";
import { creerBlocageMotif, modifierBlocageMotif } from "@/data/blocage-serveur";
import { redimensionnerPeriode } from "@/data/periode-serveur";
import {
  appliquerAssistantPeriode,
  lireJoursPreparation,
  retirerPeriode,
} from "@/data/assistant-periode-serveur";
import {
  enregistrerChoixEvenements,
  lireChoixEvenements,
} from "@/data/evenements-speciaux-serveur";
import {
  creerSignalementMaintenance,
  lireMaintenance,
  marquerMaintenanceResolu,
  rouvrirMaintenance,
} from "@/data/maintenance-serveur";
import type { SaisieSignalementMaintenance } from "@/lib/maintenance";
import {
  accepterMissionRecue,
  agirMissionAcceptee,
  archiverMissionRecue,
  archiverMissionsTerminees,
  lireMissionsRecues,
  quitterEquipeExterne,
  refuserMissionRecue,
} from "@/data/missions-recues-serveur";
import { appliquerAjustementTarif, lireAjustementsTarif } from "@/data/ajustements-tarif-serveur";
import { enregistrerPromotionsAuto, lirePromotionsAuto } from "@/data/promotions-auto-serveur";
import {
  enregistrerModeleRegle,
  lireModelesRegles,
  supprimerModeleRegle,
} from "@/data/modeles-regles-serveur";
import { lireLoyersBiens } from "@/data/loyers-biens-serveur";
import { lireHeuresArrivee } from "@/data/heures-arrivee-serveur";
import {
  enregistrerParametrageAnnonce,
  lireParametragesAnnonce,
} from "@/data/parametrage-annonce-serveur";
import { estCollectionMetier, type CollectionMetier, type EtatSession } from "@/data/etat-session";
import type { SaisieBlocage } from "@/lib/blocage-motif";
import type { SaisieRedimension } from "@/lib/poignees-periode";
import type { SaisieAssistant, SaisieRetraitPeriode } from "@/lib/assistant-periode";
import { validerChoix } from "@/lib/evenements-speciaux";
import { chargerCalendrierEtZones } from "@/data/vacances-scolaires-serveur";
import { ZONE_SCOLAIRE_DEFAUT, normaliserZone, finFenetreVacances } from "@/lib/vacances-scolaires";
import { estJourValide } from "@/lib/poignees-periode";
import { validerSaisieParametrage } from "@/lib/parametrage-annonce";
import { validerSaisieAjustement } from "@/lib/ajustement-ponctuel";
import { validerModele } from "@/lib/modeles-regles";
import { validerListePromotions, validerReglagesPromotions } from "@/lib/promotions-auto";
import { sessionDepuisRequete } from "@/lib/session-serveur.server";
import { getSql } from "@/lib/sql";

const deps: DepsEtat = {
  sessionOrg: async () => {
    const s = await sessionDepuisRequete();
    if (!s) return null;
    return {
      orgId: s.orgId,
      orgType: s.orgType,
      roleId: s.roleId,
      droits: s.droits,
      email: s.email,
      prenom: s.prenom,
      nom: s.nom,
    };
  },
  sql: () => getSql(),
  cleChiffrement: () => process.env["APP_CRYPTO_KEY"],
};

export const chargerEtatDistant = createServerFn({ method: "GET" }).handler(() => lireEtat(deps));

export const sauverEtatDistant = createServerFn({ method: "POST" })
  .validator((input: { patch?: Partial<EtatSession>; payload?: EtatSession }) => {
    const source = input.patch ?? input.payload;
    if (!estPayloadValide(source)) throw new Error("État de session invalide");
    return { patch: source };
  })
  .handler(({ data }) => ecrireCollections(deps, data.patch));

export const insererLigneMetier = createServerFn({ method: "POST" })
  .validator((input: { collection: string; item: { id: string } }) => {
    if (!estCollectionMetier(input.collection)) throw new Error("Collection inconnue");
    if (!input.item?.id) throw new Error("Identifiant requis");
    return { collection: input.collection as CollectionMetier, item: input.item };
  })
  .handler(({ data }) => insererEntite(deps, data.collection, data.item));

export const modifierLigneMetier = createServerFn({ method: "POST" })
  .validator((input: { collection: string; id: string; patch: Record<string, unknown> }) => {
    if (!estCollectionMetier(input.collection)) throw new Error("Collection inconnue");
    if (!input.id) throw new Error("Identifiant requis");
    return {
      collection: input.collection as CollectionMetier,
      id: input.id,
      patch: input.patch ?? {},
    };
  })
  .handler(({ data }) => modifierEntite(deps, data.collection, data.id, data.patch));

export const chargerLigneMetier = createServerFn({ method: "POST" })
  .validator((input: { collection: string; id: string }) => {
    if (!estCollectionMetier(input.collection)) throw new Error("Collection inconnue");
    if (!input.id) throw new Error("Identifiant requis");
    return { collection: input.collection as CollectionMetier, id: input.id };
  })
  .handler(async ({ data }) => {
    const res = await chargerEntite(deps, data.collection, data.id);
    if (!res.ok) return res;
    return { ok: true as const, json: JSON.stringify(res.entite) };
  });

export const chargerAccesLieux = createServerFn({ method: "GET" }).handler(() => lireAcces(deps));

export const sauverAccesLieu = createServerFn({ method: "POST" })
  .validator((input: AccesLieu) => {
    if (!input?.bienId) throw new Error("Bien requis");
    return {
      bienId: String(input.bienId),
      wifi: String(input.wifi ?? ""),
      consignes: String(input.consignes ?? ""),
      codeCles: String(input.codeCles ?? ""),
      wifiMdp: String(input.wifiMdp ?? ""),
      alarme: String(input.alarme ?? ""),
    } satisfies AccesLieu;
  })
  .handler(({ data }) => enregistrerAcces(deps, data));

export const apercuTarifMissionDistant = createServerFn({ method: "POST" })
  .validator(
    (input: { type?: unknown; assigne?: unknown; porteur?: unknown; attribution?: unknown }) => ({
      type: typeof input?.type === "string" ? input.type.slice(0, 40) : "",
      assigne: typeof input?.assigne === "string" ? input.assigne.slice(0, 200) : "",
      porteur: typeof input?.porteur === "string" ? input.porteur.slice(0, 20) : null,
      attribution: typeof input?.attribution === "string" ? input.attribution.slice(0, 20) : null,
    }),
  )
  .handler(({ data }) => lireApercuTarif(deps, data));

/** Réglages et colonnes de facturation de l'org pour Analyse (PR 6). Lecture seule. */
export const facturationOrgDistant = createServerFn({ method: "GET" }).handler(() =>
  lireFacturation(deps),
);

/** Ménage / Linge / Consommables Oui-Non affichés seulement si la migration 024 est en base. */
export const gestionReservationDistant = createServerFn({ method: "GET" }).handler(() =>
  lireDisponibiliteGestion(deps),
);

/** Écarts lot 2 : la règle de période en euros (migration 036) est-elle disponible ? */
export const reglesMontantDisponibleDistant = createServerFn({ method: "GET" }).handler(
  async () => {
    const { schemaReglesMontantPret } = await import("@/data/regles-periode-serveur");
    const sql = deps.sql();
    return { disponible: sql ? await schemaReglesMontantPret(sql) : false };
  },
);

/** Marketplace (PR 5) : missions ouvertes, sept champs seulement. */
export const missionsOuvertesDistant = createServerFn({ method: "GET" }).handler(() =>
  lireMissionsOuvertes(deps),
);

/** Marketplace (PR 5) : prendre une mission ouverte. */
export const prendreMissionDistant = createServerFn({ method: "POST" })
  .validator((input: { id?: unknown }) => ({
    id: typeof input?.id === "string" ? input.id.slice(0, 200) : "",
  }))
  .handler(({ data }) => prendreMission(deps, data.id));

/**
 * Blocage de dates avec motif (P2a) : saisie transmise telle quelle, la validation
 * complète (motif, dates, note) est faite côté serveur par `validerBlocage`.
 */
function saisieBlocage(input: SaisieBlocage | undefined): SaisieBlocage {
  const source = input ?? {};
  return {
    bienId: source.bienId,
    debut: source.debut,
    fin: source.fin,
    motif: source.motif,
    note: source.note,
    debutPrecedent: source.debutPrecedent,
    finPrecedent: source.finPrecedent,
  };
}

/** Planning P2a : créer un blocage de dates avec motif (et note si la 028 est en base). */
export const creerBlocageMotifDistant = createServerFn({ method: "POST" })
  .validator((input: SaisieBlocage) => saisieBlocage(input))
  .handler(({ data }) => creerBlocageMotif(deps, data));

/** Planning P2a : modifier un blocage existant (motif, note, plage). */
export const modifierBlocageMotifDistant = createServerFn({ method: "POST" })
  .validator((input: SaisieBlocage) => saisieBlocage(input))
  .handler(({ data }) => modifierBlocageMotif(deps, data));

/**
 * Planning P3 : allonger ou raccourcir une période (bail, saisonnière, blocage) avec une
 * poignée. Saisie transmise telle quelle, validée côté serveur par `validerRedimension`.
 */
export const redimensionnerPeriodeDistant = createServerFn({ method: "POST" })
  .validator((input: SaisieRedimension) => {
    const s = input ?? {};
    return {
      bienId: s.bienId,
      genre: s.genre,
      motif: s.motif,
      debutPrecedent: s.debutPrecedent,
      finPrecedent: s.finPrecedent,
      debut: s.debut,
      fin: s.fin,
    } satisfies SaisieRedimension;
  })
  .handler(({ data }) => redimensionnerPeriode(deps, data));

/**
 * Planning P4 : appliquer l'assistant « Définir période de location » (logements, période,
 * reste de l'année, temps de préparation). Validé côté serveur par `validerAssistant`.
 */
export const appliquerAssistantPeriodeDistant = createServerFn({ method: "POST" })
  .validator((input: SaisieAssistant) => {
    const s = input ?? {};
    return {
      bienIds: s.bienIds,
      type: s.type,
      debut: s.debut,
      fin: s.fin,
      reste: s.reste,
      preparation: s.preparation,
      modele: s.modele,
      zone: s.zone,
    } satisfies SaisieAssistant;
  })
  .handler(({ data }) => appliquerAssistantPeriode(deps, data));

/**
 * Écarts lot 3 : calendrier des vacances scolaires d'une zone (API officielle data.education.gouv.fr
 * mise en cache sur le serveur, sinon données statiques). Lecture seule, réservé aux sessions
 * connectées ; renvoie la fenêtre couverte et la fin proposée pour deux ans de planning.
 */
export const calendrierScolaireDistant = createServerFn({ method: "GET" })
  .validator((input: { zone?: unknown; debut?: unknown }) => ({
    zone: input?.zone,
    debut: input?.debut,
  }))
  .handler(async ({ data }) => {
    const org = await deps.sessionOrg();
    if (!org) return { ok: false as const, message: "Vous devez être connecté." };
    const zone = normaliserZone(data.zone) ?? ZONE_SCOLAIRE_DEFAUT;
    const charge = await chargerCalendrierEtZones(zone);
    const debut = typeof data.debut === "string" && estJourValide(data.debut) ? data.debut : null;
    if (!charge.ok) {
      return {
        ok: false as const,
        message:
          charge.raison === "zone_inconnue"
            ? "Cette zone de vacances scolaires n'est pas publiée par le calendrier officiel."
            : "Le calendrier scolaire de cette zone est indisponible pour le moment (API officielle injoignable).",
        zones: charge.zones,
      };
    }
    const c = charge.calendrier;
    return {
      ok: true as const,
      zones: charge.zones,
      zone,
      source: c.source,
      motifSecours: c.motifSecours,
      couvertureDebut: c.couvertureDebut,
      couvertureFin: c.couvertureFin,
      fin: debut && debut >= c.couvertureDebut ? finFenetreVacances(c, debut) : null,
    };
  });

/**
 * Écarts lot 4 : plages de vacances scolaires d'une zone, pour le bouton « Vacances scolaires » de
 * l'onglet Tarifs et sa légende. Même source que l'assistant de période (API officielle, sinon
 * données statiques) ; lecture seule, sessions connectées. Rien n'est renvoyé si le calendrier
 * est indisponible : la grille n'affiche alors aucune vacance.
 */
export const vacancesScolairesDistant = createServerFn({ method: "GET" })
  .validator((input: { zone?: unknown }) => ({ zone: input?.zone }))
  .handler(async ({ data }) => {
    const org = await deps.sessionOrg();
    if (!org) return { ok: false as const, message: "Vous devez être connecté." };
    const zone = normaliserZone(data.zone) ?? ZONE_SCOLAIRE_DEFAUT;
    const charge = await chargerCalendrierEtZones(zone);
    if (!charge.ok) {
      return { ok: false as const, message: "Le calendrier scolaire est indisponible." };
    }
    const c = charge.calendrier;
    return {
      ok: true as const,
      zone,
      source: c.source,
      couvertureDebut: c.couvertureDebut,
      couvertureFin: c.couvertureFin,
      vacances: c.vacances,
    };
  });

/** Écarts lot 3 : bouton « Retirer » d'une période dans l'assistant. */
export const retirerPeriodeDistant = createServerFn({ method: "POST" })
  .validator((input: SaisieRetraitPeriode) => {
    const s = input ?? {};
    return {
      bienId: s.bienId,
      type: s.type,
      debut: s.debut,
      fin: s.fin,
      preparation: s.preparation,
    } satisfies SaisieRetraitPeriode;
  })
  .handler(({ data }) => retirerPeriode(deps, data));

/** Planning P4 : temps de préparation mémorisé par logement (migration 029). */
export const lireJoursPreparationDistant = createServerFn({ method: "GET" }).handler(() =>
  lireJoursPreparation(deps),
);

/** Planning P5 : événements spéciaux actifs / inactifs du compte (migration 030). */
export const lireChoixEvenementsDistant = createServerFn({ method: "GET" }).handler(() =>
  lireChoixEvenements(deps),
);

export const enregistrerChoixEvenementsDistant = createServerFn({ method: "POST" })
  .validator((input: { choix?: unknown }) => {
    const choix = validerChoix(input?.choix);
    if (!choix) throw new Error("Choix d'événements invalides");
    return { choix };
  })
  .handler(({ data }) => enregistrerChoixEvenements(deps, data.choix));

/** Tarifs T2 : séjour minimum et majorations par jour des logements (migration 031). */
export const lireParametragesAnnonceDistant = createServerFn({ method: "GET" }).handler(() =>
  lireParametragesAnnonce(deps),
);

/** Tarifs T2 : un changement du paramétrage de l'annonce, pour les logements cochés. */
export const enregistrerParametrageAnnonceDistant = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const v = validerSaisieParametrage(input);
    if (!v.ok) throw new Error(v.message);
    return v.valeur;
  })
  .handler(({ data }) => enregistrerParametrageAnnonce(deps, data));

/** Tarifs T3 : ajustements ponctuels du compte (migration 032). */
export const lireAjustementsTarifDistant = createServerFn({ method: "GET" }).handler(() =>
  lireAjustementsTarif(deps),
);

/** Tarifs T3 : appliquer ou retirer un ajustement sur les nuits et logements sélectionnés. */
export const appliquerAjustementTarifDistant = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const v = validerSaisieAjustement(input);
    if (!v.ok) throw new Error(v.message);
    return v.valeur;
  })
  .handler(({ data }) => appliquerAjustementTarif(deps, data));

/** Tarifs T5 : règles de promotion automatique du compte (migration 034). */
export const lirePromotionsAutoDistant = createServerFn({ method: "GET" }).handler(() =>
  lirePromotionsAuto(deps),
);

/** Tarifs T5 : remplacer la liste des règles de promotion automatique du compte. */
export const enregistrerPromotionsAutoDistant = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    // Écarts lot 4 : `{ liste, reglages }` ; une liste seule (client antérieur) reste acceptée.
    const brut = Array.isArray(input)
      ? { liste: input }
      : ((input ?? {}) as Record<string, unknown>);
    const v = validerListePromotions(brut["liste"]);
    if (!v.ok) throw new Error(v.message);
    const r =
      brut["reglages"] === undefined ? undefined : validerReglagesPromotions(brut["reglages"]);
    if (r && !r.ok) throw new Error(r.message);
    return { liste: v.valeur, reglages: r?.ok ? r.valeur : undefined };
  })
  .handler(({ data }) => enregistrerPromotionsAuto(deps, data.liste, data.reglages));

/** Écarts lot 4 : modèles de règles tarifaires du compte (migration 037). */
export const lireModelesReglesDistant = createServerFn({ method: "GET" }).handler(() =>
  lireModelesRegles(deps),
);

export const enregistrerModeleRegleDistant = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const v = validerModele(input);
    if (!v.ok) throw new Error(v.message);
    return v.valeur;
  })
  .handler(({ data }) => enregistrerModeleRegle(deps, data));

export const supprimerModeleRegleDistant = createServerFn({ method: "POST" })
  .validator((input: { id?: unknown }) => ({
    id: typeof input?.id === "string" ? input.id.slice(0, 80) : "",
  }))
  .handler(({ data }) => supprimerModeleRegle(deps, data.id));

/** Écarts lot 4 : heure d'arrivée des logements (fiche lieu), pour les promotions en heures. */
export const heuresArriveeDistant = createServerFn({ method: "GET" }).handler(() =>
  lireHeuresArrivee(deps),
);

/** Écarts lot 4 : loyer mensuel des logements (fiche lieu), pour la barre « Période bail ». */
export const loyersBiensDistant = createServerFn({ method: "GET" }).handler(() =>
  lireLoyersBiens(deps),
);

/** Tiroir « Maintenance » : lecture des problèmes (signalements, EDL, rapports). */
export const lireMaintenanceDistant = createServerFn({ method: "GET" }).handler(() =>
  lireMaintenance(deps),
);

/** Tiroir « Maintenance » : marquer un problème comme résolu. */
export const marquerMaintenanceResoluDistant = createServerFn({ method: "POST" })
  .validator((input: { itemId: string }) => ({ itemId: String(input?.itemId ?? "") }))
  .handler(({ data }) => marquerMaintenanceResolu(deps, data.itemId));

/** Tiroir « Maintenance » : rouvrir un problème résolu. */
export const rouvrirMaintenanceDistant = createServerFn({ method: "POST" })
  .validator((input: { itemId: string }) => ({ itemId: String(input?.itemId ?? "") }))
  .handler(({ data }) => rouvrirMaintenance(deps, data.itemId));

/** Tiroir « Maintenance » : créer un signalement de maintenance. */
export const creerSignalementMaintenanceDistant = createServerFn({ method: "POST" })
  .validator((input: SaisieSignalementMaintenance) => input)
  .handler(({ data }) => creerSignalementMaintenance(deps, data));

export const lireMissionsRecuesDistant = createServerFn({ method: "GET" }).handler(async () =>
  lireMissionsRecues(deps),
);

export const accepterMissionRecueDistant = createServerFn({ method: "POST" })
  .validator((d: { missionId: string; heure: string }) => d)
  .handler(async ({ data }) => accepterMissionRecue(deps, data.missionId, data.heure));

export const agirMissionAccepteeDistant = createServerFn({ method: "POST" })
  .validator(
    (d: {
      missionId: string;
      action: import("@/lib/missions-recues").ActionMissionAcceptee;
      heure?: string;
    }) => d,
  )
  .handler(async ({ data }) => agirMissionAcceptee(deps, data.missionId, data.action, data.heure));

export const refuserMissionRecueDistant = createServerFn({ method: "POST" })
  .validator((d: { missionId: string }) => d)
  .handler(async ({ data }) => refuserMissionRecue(deps, data.missionId));

export const archiverMissionRecueDistant = createServerFn({ method: "POST" })
  .validator((d: { missionId: string; archivee: boolean }) => d)
  .handler(async ({ data }) => archiverMissionRecue(deps, data.missionId, data.archivee));

export const archiverMissionsTermineesDistant = createServerFn({ method: "POST" }).handler(
  async () => archiverMissionsTerminees(deps),
);

export const quitterEquipeExterneDistant = createServerFn({ method: "POST" })
  .validator((d: { equipeId: string }) => d)
  .handler(async ({ data }) => quitterEquipeExterne(deps, data.equipeId));
