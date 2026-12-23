// SOURCE: Maquette MO1 — grille biens × jours (Missions / Tarifs, 3 jours / 5 jours / mois)

import { Link, useNavigate } from "@tanstack/react-router";
import { estMotifOuverture } from "@/lib/blocage-motif";
import {
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Plus,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { useAuth, useDroit } from "@/auth/auth-context";
import {
  BandMissionsJour,
  BandeauPlanning,
  CadreGrilleCalendrier,
  ChampRechercheCalendrier,
  ColonneBienCalendrier,
  EnteteJoursCalendrier,
  grilleJours,
  type BienCalendrierChrome,
} from "@/components/dashboard/CalendrierLigne";
import { CreatePrestationDialog } from "@/components/dashboard/CreatePrestationDialog";
import { PoigneesPeriode } from "@/components/dashboard/PoigneesPeriode";
import { BloquerDates } from "@/components/staywise/BloquerDates";
import { AssistantMission } from "@/components/staywise/AssistantMission";
import { AssistantPeriode } from "@/components/staywise/AssistantPeriode";
import { nombrePeriodes } from "@/lib/assistant-periode";
import { ConfirmationSombre } from "@/components/staywise/ConfirmationSombre";
import { ParametrageAnnonceBarre } from "@/components/dashboard/ParametrageAnnonceBarre";
import { NouvelleAction } from "@/components/staywise/NouvelleAction";
import {
  CreateEventDialog,
  GererReglesPanel,
  MissionInfoDialog,
} from "@/components/dashboard/DashboardDialogs";
import {
  ANCRE_MO1,
  AUJOURD_HUI_MO1,
  ajouterJours,
  dateCourtIso,
  emojiType,
  isoJour,
  reservationCouvre,
  couloirsSejours,
  styleBarreResa,
  teinteBarreCalendrier,
  type BienMo1,
  type EnsembleRegles,
  type MissionMo1,
  type OngletPlanning,
  type RegleTarif,
  type ReservationMo1,
  type VueAffichagePlanning,
  type VuePlanning,
} from "@/data/planning-mo1";
import type { DateBloqueeMo1 } from "@/data/reservations-mo1";
import {
  ajouterEvenement,
  ajouterNotif,
  modifierSession,
  retirerMission,
  useSession,
} from "@/data/session";
import { actionsDateAutorisees, syntheseBlocagesJour } from "@/lib/gestionnaire-planning";
import {
  indexDepuisPosition,
  jourCourt,
  joursDeLaPlage,
  plageDepuisIndices,
} from "@/lib/selection-plage";
import {
  barresBlocage,
  LIBELLE_SANS_PERIODE,
  ajusterLibelleBlocage,
  avecPeriodes,
  barresSansPeriode,
  type LibelleAjuste,
  libelleBarreBlocage,
  motifSeulBarreBlocage,
  titreBarreBlocage,
} from "@/lib/blocage-barres";
import { confirmer, toastOk } from "@/lib/feedback";
import { afficherConfirmationSombre } from "@/lib/confirmation-sombre";
import { useChoixEvenements } from "@/data/evenements-speciaux-client";
import { useParametragesAnnonce, type EtatParametrage } from "@/data/parametrage-annonce-client";
import {
  formaterMajoration,
  parametrageDuBien,
  resumeParametrage,
} from "@/lib/parametrage-annonce";
import { prixOngletTarifs, type ResumePrixNuit } from "@/lib/tarifs-affichage";
import { periodeDepuisSelection } from "@/lib/regle-periode";
import {
  DEFINITIONS_PROMOTION,
  formaterRemise,
  libelleDuree,
  promotionsDureeDuBien,
  type PromotionStockee,
} from "@/lib/promotions-auto";
import { usePromotionsAuto } from "@/data/promotions-auto-client";
import { useHeuresArrivee } from "@/data/heures-arrivee-client";
import {
  LoyersEnChargementContexte,
  useLoyersBiens,
  useLoyersEnChargement,
} from "@/data/loyers-biens-client";
import { useVacancesAffichees } from "@/data/vacances-affichees-client";
import {
  construireLegendeTarifs,
  estNuitBail,
  joursEnVacances,
  type ElementLegende,
} from "@/lib/legende-tarifs";
import { libelleBarreBailAvecLoyer, type LoyerBien } from "@/lib/loyer-bail";
import type { VacancesPlage } from "@/lib/vacances-scolaires";
import { FenetrePriceLab } from "@/components/tarifs/FenetrePriceLab";
import { ReglePromotionDialog } from "@/components/tarifs/ReglePromotionDialog";
import {
  PanneauRegleTarifaire,
  type InitialRegle,
} from "@/components/tarifs/PanneauRegleTarifaire";
import {
  POURCENTAGE_AJUSTEMENT_DEFAUT,
  caseSelectionnee,
  cliquerCase,
  formaterAjustement,
  libelleSelection,
  messageAjustement,
  plageSelection,
  validerSaisieAjustement,
  type AjustementsParBien,
  type PlageSelection,
  type SaisieAjustement,
  type SelectionTarifs,
} from "@/lib/ajustement-ponctuel";
import { appliquerAjustement, useAjustementsTarif } from "@/data/ajustements-tarif-client";
import {
  AjustementPrixControle,
  BarreSelectionTarifs,
} from "@/components/dashboard/AjustementPrix";
import {
  evenementsDuJour,
  evenementsPourPlanning,
  joursAvecEvenement,
  listeEvenementsSpeciaux,
  traitsEvenements,
  type EvenementPlanning,
} from "@/lib/evenements-speciaux";
import { genreDuMotif } from "@/lib/poignees-periode";
import { idDossierPourCalendrier } from "@/data/v1-metier";
import { maintenantParisIso } from "@/lib/jour-local";
import type { ResolutionPromotions } from "@/lib/moteur-tarifs";
import { cn } from "@/lib/utils";

const JOURS_SEM = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"];
const EMPTY_FILTRES = new Set<FiltreMaquette>();
export function filtresStaywise(): Set<FiltreMaquette> {
  return new Set(["checkin", "checkout", "taches"]);
}
const MOIS_FR = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

export type FiltreMaquette = "checkin" | "checkout" | "taches";

export function PlanningGrid({
  onglet,
  onOnglet,
  vueInitiale = "3jours",
  onReservation,
  onMission,
  selectedResaId = null,
  selectedMissionId = null,
  maquetteAccueil = false,
  pleinEcran = false,
  clePeriode = 0,
  libelleMissions = "Missions",
  filtres = EMPTY_FILTRES,
  onFiltres,
}: {
  onglet: OngletPlanning;
  onOnglet: (v: OngletPlanning) => void;
  vueInitiale?: VuePlanning;
  onReservation?: (id: string) => void;
  onMission?: (m: MissionMo1) => void;
  selectedResaId?: string | null | undefined;
  selectedMissionId?: string | null | undefined;
  /** Chrome de la Vue générale (pilules, recherche, créer une mission). */
  maquetteAccueil?: boolean;
  /** Route /planning : masque le lien vers elle-même. */
  pleinEcran?: boolean;
  /** Incrémenté par la carte Bienvenue pour ouvrir « Définir période ». */
  clePeriode?: number;
  /** Libellé Staywise du premier onglet. La page Missions garde « Missions ». */
  libelleMissions?: string;
  filtres?: ReadonlySet<FiltreMaquette>;
  onFiltres?: (next: Set<FiltreMaquette>) => void;
}) {
  const session = useSession();
  const navigate = useNavigate();
  const auth = useAuth();
  const peutReserver = useDroit("mod-reservations");
  const peutMissions = useDroit("mod-missions") && auth?.roleId !== "prestataire";
  const peutFinances = useDroit("mod-finances");
  const voirTarifs = useDroit("voir-finances");
  const droitsDate = {
    reservations: peutReserver,
    missions: peutMissions,
    finances: peutFinances,
  };
  const peutAgirDate = actionsDateAutorisees(false, droitsDate).length > 0;
  const missions = session.missions;
  const sejoursCal = useMemo(() => {
    const dossiers = session.reservationsDossier;
    const couverts = new Set<string>();
    const visibles = session.reservationsCalendrier.filter((sejour) => {
      const id = idDossierPourCalendrier(sejour, dossiers);
      if (id) couverts.add(id);
      return dossiers.find((d) => d.id === id)?.statut !== "Annulé";
    });
    // Une réservation créée hors calendrier (import, ancienne saisie) doit rester visible.
    const manquants = dossiers
      .filter((d) => d.statut !== "Annulé" && !couverts.has(d.id))
      .map((d) => ({
        id: `cal-${d.id}`,
        bienId: d.bienId,
        voyageur: d.occupant,
        arrivee: d.arrivee,
        depart: d.depart,
      }));
    return [...visibles, ...manquants];
  }, [session.reservationsCalendrier, session.reservationsDossier]);
  const biens: (BienMo1 & BienCalendrierChrome)[] = session.biens.map((b) => ({
    id: b.id,
    nom: b.nom,
    baseNuit: b.baseNuit,
    typologie: b.typologie,
    statut: b.statut,
  }));
  const [vue, setVue] = useState<VuePlanning>(vueInitiale);
  const [ancre, setAncre] = useState(() => new Date(ANCRE_MO1));
  const [affichage, setAffichage] = useState<VueAffichagePlanning>("missions");
  const [rechercheCal, setRechercheCal] = useState("");
  const [triAZ, setTriAZ] = useState(false);
  const [canal, setCanal] = useState<"tous" | "airbnb" | "booking" | "expedia" | "direct">("tous");
  const [missionOuverte, setMissionOuverte] = useState<MissionMo1 | null>(null);
  const [prestation, setPrestation] = useState<{
    bienId: string;
    date: string;
    mission?: MissionMo1;
    type?: MissionMo1["type"];
    titre?: string;
    dateFin?: string;
  } | null>(null);
  /**
   * Fenêtre « Nouvelle action ». `bienId` + plage quand elle vient d'une
   * sélection sur la grille ; sans `bienId`, c'est le bouton « + Nouvelle action ».
   */
  const [nouvelleAction, setNouvelleAction] = useState<{
    bienId?: string;
    debut: string;
    fin: string;
  } | null>(null);
  const [evenementContexte, setEvenementContexte] = useState<{
    bienId: string;
    debut: string;
    fin: string;
  } | null>(null);
  /** Fenêtre « Bloquer des dates » (P2b), ouverte depuis « Nouvelle action ». */
  const [blocageDemande, setBlocageDemande] = useState<{
    bienId: string;
    debut: string;
    fin: string;
    bienIds?: string[];
  } | null>(null);
  /** Assistant « Configurer la mission » (P6), ouvert depuis « Nouvelle action › Autre prestation ». */
  const [missionAssistee, setMissionAssistee] = useState<{
    bienId: string;
    debut: string;
    fin: string;
    type?: MissionMo1["type"] | undefined;
  } | null>(null);
  const [prestationsSeules, setPrestationsSeules] = useState(false);
  const ensembles = session.ensembles;
  const regles = session.regles;
  const setEnsembles = (
    next: EnsembleRegles[] | ((prev: EnsembleRegles[]) => EnsembleRegles[]),
  ) => {
    const resolu = typeof next === "function" ? next(ensembles) : next;
    modifierSession((e) => ({ ...e, ensembles: resolu }));
  };
  const setRegles = (next: RegleTarif[] | ((prev: RegleTarif[]) => RegleTarif[])) => {
    const resolu = typeof next === "function" ? next(regles) : next;
    modifierSession((e) => ({ ...e, regles: resolu }));
  };
  const [gererRegles, setGererRegles] = useState(false);
  // Tarifs T4 : panneau « Règle tarifaire » (préremplissage figé à l'ouverture).
  const [regleTarifaire, setRegleTarifaire] = useState<InitialRegle | null>(null);
  const [ensembleCible, setEnsembleCible] = useState("en1");
  const [filtreBienTarif, setFiltreBienTarif] = useState<string>("tous");
  // Tarifs T2 : logements cochés pour le paramétrage de l'annonce.
  const [biensCoches, setBiensCoches] = useState<string[]>([]);
  const parametrages = useParametragesAnnonce();
  // Tarifs T3 : nuits sélectionnées dans la grille et ajustement −/+ %.
  const ajustements = useAjustementsTarif();
  // Tarifs T5 : règles de promotion automatique du compte.
  const promotionsAuto = usePromotionsAuto();
  const heuresArrivee = useHeuresArrivee();
  const { loyers: loyersBiens, enChargement: loyersEnChargement } = useLoyersBiens();
  const [reglesPromotion, setReglesPromotion] = useState(false);
  // Écarts lot 6 : fenêtre « Tarifs Price Lab » (maquette : bouton de l'onglet Tarifs).
  const [priceLab, setPriceLab] = useState(false);
  const [selectionTarifs, setSelectionTarifs] = useState<SelectionTarifs | null>(null);
  const [pourcentageAjustement, setPourcentageAjustement] = useState(POURCENTAGE_AJUSTEMENT_DEFAUT);
  const cocherBien = (id: string) =>
    setBiensCoches((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const [periode, setPeriode] = useState<{ bienId: string; debut: string } | null>(null);
  const [finPeriode, setFinPeriode] = useState("");
  const [evenementsLocaux, setEvenementsLocaux] = useState(true);
  const { choix: choixEvenements } = useChoixEvenements();
  // P5 : seuls les événements activés dans Outils > Événements spéciaux, rattachés à leurs logements.
  const evenementsActifs = useMemo(
    () =>
      evenementsLocaux
        ? evenementsPourPlanning(
            listeEvenementsSpeciaux(session.evenements),
            choixEvenements,
            session.biens,
            session.immeubles,
          )
        : [],
    [evenementsLocaux, session.evenements, choixEvenements, session.biens, session.immeubles],
  );
  const [vacancesScolaires, setVacancesScolaires] = useState(maquetteAccueil);
  const [joursFeries, setJoursFeries] = useState(maquetteAccueil);
  // Écarts lot 4 : vacances scolaires affichées dans l'onglet Tarifs (et listées dans sa légende).
  const vacancesAffichees = useVacancesAffichees(vacancesScolaires && onglet === "tarifs");

  useEffect(() => {
    if (!clePeriode) return;
    const bien = biens[0];
    if (!bien) return;
    const jour = isoJour(ancre);
    setPeriode({ bienId: bien.id, debut: jour });
    setFinPeriode(jour);
  }, [clePeriode]);

  const nbJours =
    maquetteAccueil && !pleinEcran ? 6 : vue === "3jours" ? 3 : vue === "5jours" ? 5 : 0;
  const jours = useMemo(() => {
    if (!nbJours) return [];
    const depart = maquetteAccueil && !pleinEcran ? ajouterJours(ancre, -1) : ancre;
    return Array.from({ length: nbJours }, (_, i) => ajouterJours(depart, i));
  }, [ancre, nbJours, maquetteAccueil, pleinEcran]);

  /** Frise du mois complet (maquette PC) : du 1er au dernier jour du mois de l'ancre. */
  const joursFriseMois = useMemo(() => {
    const debut = new Date(ancre.getFullYear(), ancre.getMonth(), 1);
    const n = new Date(ancre.getFullYear(), ancre.getMonth() + 1, 0).getDate();
    return Array.from({ length: n }, (_, i) => ajouterJours(debut, i));
  }, [ancre]);

  const biensFiltres = useMemo(() => {
    const q = rechercheCal.trim().toLowerCase();
    const idsLies = new Set<string>();
    if (q && maquetteAccueil) {
      for (const r of session.reservationsDossier) {
        if (r.occupant.toLowerCase().includes(q)) idsLies.add(r.bienId);
      }
      for (const m of missions) {
        if (m.assigne.toLowerCase().includes(q) || m.titre.toLowerCase().includes(q)) {
          idsLies.add(m.bienId);
        }
      }
    }
    const trouves = !q
      ? biens
      : biens.filter(
          (b) =>
            b.nom.toLowerCase().includes(q) ||
            (b.typologie ?? "").toLowerCase().includes(q) ||
            idsLies.has(b.id),
        );
    if (!triAZ) return trouves;
    return [...trouves].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  }, [biens, rechercheCal, triAZ, maquetteAccueil, missions, session.reservationsDossier]);

  const missionsFiltrees = useMemo(() => {
    if (affichage === "ouverture") return [] as MissionMo1[];
    let list = missions;
    if (maquetteAccueil && filtres.size > 0) {
      list = list.filter((m) => {
        if (filtres.has("checkin") && m.type === "Check-in") return true;
        if (filtres.has("checkout") && m.type === "Check-out") return true;
        if (
          filtres.has("taches") &&
          (m.type === "Menage" || m.type === "Inventaire" || m.type === "Maintenance")
        ) {
          return true;
        }
        return false;
      });
    } else {
      if (affichage === "checkin") list = list.filter((m) => m.type === "Check-in");
      if (affichage === "checkout") list = list.filter((m) => m.type === "Check-out");
    }
    // « Prestations seules » masque les séjours (voir montrerResas), pas les
    // missions — y compris les types custom stockés sous Maintenance + typeLibre.
    const q = rechercheCal.trim().toLowerCase();
    if (q) {
      const ids = new Set(biensFiltres.map((b) => b.id));
      list = list.filter(
        (m) =>
          ids.has(m.bienId) ||
          m.titre.toLowerCase().includes(q) ||
          m.assigne.toLowerCase().includes(q),
      );
    }
    return list;
  }, [affichage, missions, rechercheCal, biensFiltres, maquetteAccueil, filtres]);
  const montrerResas =
    !prestationsSeules && (affichage === "missions" || affichage === "ouverture");
  const montrerMissions = affichage !== "ouverture";
  const montrerOuverture = affichage === "ouverture";
  const selectionActive = Boolean(selectedResaId || selectedMissionId);
  const sejoursAffiches = montrerResas
    ? sejoursCal.filter((sejour) => {
        if (canal === "tous") return true;
        const id = idDossierPourCalendrier(sejour, session.reservationsDossier);
        const plateforme = session.reservationsDossier.find((d) => d.id === id)?.plateforme ?? "";
        if (canal === "airbnb") return plateforme === "Airbnb";
        if (canal === "booking") return plateforme === "Booking.com";
        if (canal === "direct") return plateforme === "Direct";
        return /expedia/i.test(plateforme);
      })
    : [];
  const datesBloquees = session.datesBloquees;

  const choisirMission = (m: MissionMo1) => {
    if (onMission) onMission(m);
    else setMissionOuverte(m);
  };

  const ouvrirSelection = (bienId: string, debut: string, fin: string) =>
    setNouvelleAction({ bienId, debut, fin });

  const estBlocage = (d: DateBloqueeMo1) => !estMotifOuverture(d.motif ?? "");

  const plageBloquee = (bienId: string, debut: string, fin: string) => {
    const jours = joursDeLaPlage({ debut, fin });
    return (
      jours.length > 0 &&
      jours.every((jour) =>
        session.datesBloquees.some((d) => d.bienId === bienId && d.date === jour && estBlocage(d)),
      )
    );
  };

  /** Bloque (ou rouvre) chaque jour de la plage sur ce logement, comme l'ancien choix par case. */
  const bloquerPlage = ({
    bienId,
    debut,
    fin,
    debloquer,
  }: {
    bienId: string;
    debut: string;
    fin: string;
    debloquer: boolean;
  }) => {
    const jours = new Set(joursDeLaPlage({ debut, fin }));
    if (jours.size === 0) return;
    modifierSession((e) => {
      const autres = e.datesBloquees.filter(
        (d) => !(d.bienId === bienId && jours.has(d.date) && estBlocage(d)),
      );
      if (debloquer) return { ...e, datesBloquees: autres };
      return {
        ...e,
        datesBloquees: [
          ...autres,
          ...[...jours].map((jour) => ({
            id: `blk-${bienId}-${jour}`,
            bienId,
            date: jour,
            motif: "Bloqué",
          })),
        ],
      };
    });
    const n = jours.size;
    toastOk(
      debloquer
        ? n > 1
          ? `${n} dates rouvertes.`
          : "Date rouverte."
        : n > 1
          ? `${n} dates bloquées.`
          : "Date bloquée.",
    );
  };

  const biensTarif =
    filtreBienTarif === "tous"
      ? biensFiltres
      : biensFiltres.filter((b) => b.id === filtreBienTarif);

  // Écarts lot 2 : la vue Mois montre tous les logements en lignes (maquette v2_94s).
  const ordreTarifs = (vue === "mois" ? biensTarif : biensFiltres).map((b) => b.id);
  const plageTarifs = onglet === "tarifs" ? plageSelection(selectionTarifs, ordreTarifs) : null;
  const nomsBiens = Object.fromEntries(biens.map((b) => [b.id, b.nom]));
  const envoyerAjustement = async (pourcentage: number | null) => {
    if (!plageTarifs) return;
    const saisie: SaisieAjustement = {
      bienIds: plageTarifs.bienIds,
      debut: plageTarifs.debut,
      fin: plageTarifs.fin,
      pourcentage,
    };
    const v = validerSaisieAjustement(saisie);
    if (!v.ok) {
      afficherConfirmationSombre(v.message);
      return;
    }
    const r = await appliquerAjustement(v.valeur);
    afficherConfirmationSombre(r.ok ? messageAjustement(v.valeur) : r.message);
    if (r.ok) setSelectionTarifs(null);
  };
  const selectionAjustee = Boolean(
    plageTarifs?.bienIds.some((id) =>
      Object.keys(ajustements.parBien[id] ?? {}).some(
        (j) => j >= plageTarifs.debut && j <= plageTarifs.fin,
      ),
    ),
  );

  const reglesActives = regles.filter((r) => ensembles.find((e) => e.id === r.ensembleId)?.actif);
  const ensemblesActifs = ensembles.filter((e) => e.actif).length;

  const decaler = (sens: -1 | 1) =>
    setAncre((d) =>
      vue === "mois" || (maquetteAccueil && (pleinEcran || onglet === "tarifs"))
        ? new Date(d.getFullYear(), d.getMonth() + sens, 1)
        : ajouterJours(d, sens * (nbJours || 1)),
    );
  const libellePlageMaquette = useMemo(() => {
    if (pleinEcran || onglet === "tarifs") {
      return `${MOIS_FR[ancre.getMonth()] ?? ""} ${ancre.getFullYear()}`;
    }
    const first = jours[0];
    const last = jours[jours.length - 1];
    if (!first || !last) return "";
    const sameMonth = first.getMonth() === last.getMonth();
    const m1 = (MOIS_FR[first.getMonth()] ?? "").slice(0, 3);
    const m2 = MOIS_FR[last.getMonth()] ?? "";
    return `${first.getDate()}${sameMonth ? "" : ` ${m1}`} — ${last.getDate()} ${m2} ${last.getFullYear()}`;
  }, [ancre, jours, pleinEcran, onglet]);
  const basculerFiltre = (id: FiltreMaquette) => {
    const next = new Set(filtres);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onFiltres?.(next);
  };
  return (
    <LoyersEnChargementContexte.Provider value={loyersEnChargement}>
      {maquetteAccueil && !pleinEcran ? (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <div className="w-full min-w-[220px] sm:w-[460px] sm:max-w-full">
            <ChampRechercheCalendrier
              valeur={rechercheCal}
              onChange={setRechercheCal}
              placeholder="Rechercher par prestataire, voyageur ou appartement…"
              className="h-11 rounded-[12px] border-[#e3e6ef] md:h-11"
            />
          </div>
          {peutMissions ? (
            <button
              type="button"
              onClick={() => setNouvelleAction({ debut: isoJour(ancre), fin: isoJour(ancre) })}
              className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-[10px] bg-[#002fa7] px-4 text-[15px] font-bold text-white hover:bg-[#1d46c4]"
            >
              + Nouvelle action
            </button>
          ) : null}
        </div>
      ) : null}
      <div
        className={cn(
          "overflow-hidden rounded-2xl border border-[#e3e6ef] bg-white",
          maquetteAccueil && !pleinEcran && "mt-3.5",
        )}
      >
        {!maquetteAccueil && biens.length === 0 && (
          <p className="px-4 py-6 text-sm text-ink-muted">
            Aucun logement pour le moment. Le calendrier se remplira dès qu'un bien sera enregistré.
          </p>
        )}
        {!maquetteAccueil && (
          <div className="flex items-center gap-2 border-b border-line bg-[#f7f6f3] px-3">
            <BandeauPlanning
              actif={onglet}
              onChoisir={onOnglet}
              extra={
                <div className="flex items-center gap-2">
                  {onglet === "tarifs" && peutFinances ? (
                    <button
                      type="button"
                      onClick={() => setRegleTarifaire({})}
                      className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded border border-line bg-white px-3 text-xs font-medium text-ink-body md:h-[30px]"
                    >
                      <Tag className="size-3" />
                      Règle tarifaire
                    </button>
                  ) : null}
                  {onglet === "tarifs" && peutFinances ? (
                    <button
                      type="button"
                      onClick={() => setGererRegles(true)}
                      aria-label="Gérer les ensembles de règles"
                      className="inline-flex size-11 shrink-0 items-center justify-center gap-1.5 rounded border border-line bg-white text-xs font-medium text-ink-body md:h-[30px] md:w-auto md:px-3"
                    >
                      <SlidersHorizontal className="size-3" />
                      <span className="hidden md:inline">Gérer les ensembles de règles</span>
                    </button>
                  ) : null}
                  {peutReserver ? (
                    <Link
                      to="/reservations/nouveau"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-[14px] bg-accent-teal px-3 text-xs font-medium text-white md:h-[30px]"
                    >
                      <Plus className="size-3.5" />
                      <span className="sm:hidden">Créer</span>
                      <span className="hidden sm:inline">Créer une réservation</span>
                    </Link>
                  ) : null}
                </div>
              }
            />
          </div>
        )}

        {!maquetteAccueil && (
          <div className="border-b border-surface-soft px-4 py-2">
            <ChampRechercheCalendrier
              valeur={rechercheCal}
              onChange={setRechercheCal}
              {...(onglet === "tarifs"
                ? { placeholder: "Rechercher par prestataire ou appartement…" }
                : {})}
            />
          </div>
        )}

        {maquetteAccueil ? (
          onglet === "tarifs" ? (
            <div data-barre-outils="tarifs" className="border-b border-[#e3e6ef]">
              {/* Ligne 1 (.tz1) : Planning | Tarifs | Ajuster les prix | Règle auto | Tarifs Price Lab | Plein écran / Retour */}
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[#e3e6ef] px-3.5 pb-1.5 pt-2">
                <div role="tablist" aria-label="Planning" className="flex items-end gap-1">
                  {(
                    [
                      ["missions", libelleMissions],
                      ...(voirTarifs ? ([["tarifs", "Tarifs"]] as const) : []),
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={onglet === id}
                      onClick={() => onOnglet(id)}
                      className={
                        onglet === id
                          ? "-mb-[7px] min-h-[44px] border-b-2 border-[#002fa7] px-3 py-2 text-sm font-semibold text-[#151a33]"
                          : "-mb-[7px] min-h-[44px] border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-[#646a8a] hover:text-[#151a33]"
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {peutFinances ? (
                  <div data-testid="ajuster-les-prix">
                    <AjustementPrixControle
                      encadre
                      libelle="Ajuster les prix"
                      pourcentage={pourcentageAjustement}
                      onChanger={setPourcentageAjustement}
                      onAppliquer={() => void envoyerAjustement(pourcentageAjustement)}
                      actif={Boolean(plageTarifs) && ajustements.enregistrable}
                    />
                  </div>
                ) : null}
                {peutFinances ? (
                  <button
                    type="button"
                    onClick={() => setReglesPromotion(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 py-1 text-[13px] font-medium text-[#151a33] hover:border-[#002fa7]"
                  >
                    <Settings className="size-3.5 text-[#646a8a]" />
                    Règle automatique de promotion
                    {promotionsAuto.promotions.length > 0 ? (
                      <span className="rounded-full bg-[#e3e7fb] px-1.5 text-[10px] font-bold text-[#002fa7]">
                        {promotionsAuto.promotions.length}
                      </span>
                    ) : null}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setPriceLab(true)}
                  data-testid="ouvrir-price-lab"
                  className="inline-flex min-h-[40px] items-center gap-1 whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 py-1 text-[13px] font-medium text-[#151a33] hover:border-[#002fa7]"
                >
                  $ Tarifs Price Lab
                </button>
                <span className="ml-auto" />
                {!pleinEcran ? (
                  <Link
                    to="/planning"
                    className="inline-flex min-h-[36px] items-center whitespace-nowrap px-1.5 text-[13px] font-bold text-[#002fa7] hover:underline"
                  >
                    Calendrier Plein écran →
                  </Link>
                ) : (
                  <Link
                    to="/vue-generale"
                    className="inline-flex min-h-[36px] items-center whitespace-nowrap px-1.5 text-[13px] font-bold text-[#002fa7] hover:underline"
                  >
                    ← Retour
                  </Link>
                )}
              </div>

              {/* Ligne 2 (.tz2) : Paramétrage de l'annonce */}
              {peutFinances ? (
                <ParametrageAnnonceBarre
                  maquette
                  biens={biens}
                  coches={biensCoches}
                  parametrages={parametrages}
                  onToutDecocher={() => setBiensCoches([])}
                />
              ) : null}

              {/* Ligne 3 (.tz3) : Navigation mois/année + Aujourd'hui + Filtres colorés + Règle tarifaire */}
              <div className="grid grid-cols-1 items-center gap-2 px-3.5 py-2.5 md:grid-cols-[190px_minmax(0,1fr)]">
                <span className="hidden md:block" />
                <div className="flex flex-wrap items-center gap-1.5 min-[1360px]:flex-nowrap">
                  <span className="inline-flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      aria-label="Mois précédent"
                      onClick={() => decaler(-1)}
                      className="inline-flex min-h-[40px] min-w-[30px] items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-1.5 text-sm text-[#151a33] hover:border-[#002fa7]"
                    >
                      ‹
                    </button>
                    <select
                      aria-label="Mois"
                      value={ancre.getMonth()}
                      onChange={(e) =>
                        setAncre((d) => new Date(d.getFullYear(), Number(e.target.value), 1))
                      }
                      className="min-h-[40px] rounded-[10px] border border-[#e3e6ef] bg-white pl-2 pr-1 text-[13px] text-[#151a33]"
                    >
                      {MOIS_FR.map((nom, i) => (
                        <option key={nom} value={i}>
                          {nom.charAt(0).toUpperCase() + nom.slice(1)}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Année"
                      value={ancre.getFullYear()}
                      onChange={(e) =>
                        setAncre((d) => new Date(Number(e.target.value), d.getMonth(), 1))
                      }
                      className="min-h-[40px] rounded-[10px] border border-[#e3e6ef] bg-white pl-2 pr-1 text-[13px] text-[#151a33]"
                    >
                      {[...new Set([2025, 2026, 2027, 2028, ancre.getFullYear()])]
                        .sort((a, b) => a - b)
                        .map((annee) => (
                          <option key={annee} value={annee}>
                            {annee}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      aria-label="Mois suivant"
                      onClick={() => decaler(1)}
                      className="inline-flex min-h-[40px] min-w-[30px] items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-1.5 text-sm text-[#151a33] hover:border-[#002fa7]"
                    >
                      ›
                    </button>
                  </span>
                  <button
                    type="button"
                    onClick={() => setAncre(new Date())}
                    className="inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 text-[13px] text-[#151a33] hover:border-[#002fa7]"
                  >
                    Aujourd’hui
                  </button>
                  {(
                    [
                      [
                        "locaux",
                        "Événements locaux",
                        "#a0522d",
                        evenementsLocaux,
                        setEvenementsLocaux,
                      ],
                      [
                        "vacances",
                        "Vacances scolaires (A, B, C)",
                        "#3aa54a",
                        vacancesScolaires,
                        setVacancesScolaires,
                      ],
                      ["feries", "Jours fériés", "#f0a92b", joursFeries, setJoursFeries],
                    ] as const
                  ).map(([id, label, couleur, actif, basculer]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={actif}
                      data-testid={id === "vacances" ? "bascule-vacances-tarifs" : undefined}
                      onClick={() => basculer((v) => !v)}
                      className={
                        actif
                          ? "inline-flex min-h-[40px] shrink-0 flex-col justify-center whitespace-nowrap rounded-[8px] bg-[#e3e9f8] px-2 pb-1 pt-1.5 text-[12px] font-medium text-[#1c2140]"
                          : "inline-flex min-h-[40px] shrink-0 flex-col justify-center whitespace-nowrap rounded-[8px] border border-[#e3e6ef] bg-white px-2 pb-1 pt-1.5 text-[12px] font-medium text-[#646a8a]"
                      }
                    >
                      <span>{label}</span>
                      <i
                        aria-hidden="true"
                        className={cn(
                          "mt-[3px] block h-[3px] w-full rounded-[2px]",
                          !actif && "opacity-25",
                        )}
                        style={{ backgroundColor: couleur }}
                      />
                    </button>
                  ))}
                  {peutFinances ? (
                    <button
                      type="button"
                      onClick={() => setRegleTarifaire({})}
                      className="ml-auto inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-3.5 text-[13.5px] font-medium text-[#151a33] hover:border-[#002fa7]"
                    >
                      Règle tarifaire
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Onglet Planning : onglets + Définir période location + Calendrier plein écran / ← Retour (SANS Bloquer / débloquer) */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-[#e3e6ef] px-3.5 pb-1 pt-1.5">
                <div role="tablist" aria-label="Planning" className="flex items-end gap-1">
                  {(
                    [
                      ["missions", libelleMissions],
                      ...(voirTarifs ? ([["tarifs", "Tarifs"]] as const) : []),
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={onglet === id}
                      onClick={() => onOnglet(id)}
                      className={
                        onglet === id
                          ? "-mb-[5px] min-h-[44px] border-b-2 border-[#002fa7] px-3.5 py-2.5 text-sm font-semibold text-[#151a33]"
                          : "-mb-[5px] min-h-[44px] border-b-2 border-transparent px-3.5 py-2.5 text-sm font-semibold text-[#646a8a] hover:text-[#151a33]"
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="ml-auto" />
                <div className="flex flex-wrap items-center gap-2 py-1">
                  <button
                    type="button"
                    onClick={() => {
                      const bien = biens[0];
                      if (!bien) {
                        toastOk(
                          "Ajoutez d'abord un logement dans Patrimoine pour définir sa période de location.",
                        );
                        return;
                      }
                      setPeriode({ bienId: bien.id, debut: AUJOURD_HUI_MO1 });
                      setFinPeriode(AUJOURD_HUI_MO1);
                    }}
                    className="inline-flex min-h-[36px] items-center whitespace-nowrap rounded-[10px] bg-[#002fa7] px-3.5 text-[13px] font-bold text-white hover:bg-[#1d46c4]"
                  >
                    Définir période location
                  </button>
                  {!pleinEcran ? (
                    <Link
                      to="/planning"
                      className="inline-flex min-h-[36px] items-center whitespace-nowrap px-1.5 text-[13px] font-bold text-[#002fa7] hover:underline"
                    >
                      Calendrier plein écran →
                    </Link>
                  ) : (
                    <Link
                      to="/vue-generale"
                      className="inline-flex min-h-[36px] items-center whitespace-nowrap px-1.5 text-[13px] font-bold text-[#002fa7] hover:underline"
                    >
                      ← Retour
                    </Link>
                  )}
                </div>
              </div>

              {/* En plein écran (/planning), barre de recherche + "+ Nouvelle action" à l'intérieur du panneau */}
              {pleinEcran ? (
                <div className="flex flex-wrap items-center justify-end gap-3 px-3.5 pt-3">
                  <div className="w-full min-w-[220px] sm:w-[380px] sm:max-w-full">
                    <ChampRechercheCalendrier
                      valeur={rechercheCal}
                      onChange={setRechercheCal}
                      placeholder="Appartement, locataire ou prestataire"
                      className="h-11 rounded-[12px] border-[#e3e6ef] md:h-11"
                    />
                  </div>
                  {peutMissions ? (
                    <button
                      type="button"
                      onClick={() =>
                        setNouvelleAction({ debut: isoJour(ancre), fin: isoJour(ancre) })
                      }
                      className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-[10px] bg-[#002fa7] px-4 text-[15px] font-bold text-white hover:bg-[#1d46c4]"
                    >
                      + Nouvelle action
                    </button>
                  ) : null}
                </div>
              ) : null}

              {/* Barre de filtres Planning (.ctrls) : exactement la maquette, sans ligne A-Z/Ouverture/3 jours/5 jours/Mois */}
              <div data-barre-outils="planning" className="border-b border-[#e3e6ef]/70">
                <div className="flex flex-wrap items-center gap-2 px-3.5 py-3 text-[14px]">
                  <span className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Précédent"
                      className="inline-flex min-h-[38px] min-w-[34px] items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-2 text-sm text-[#151a33] hover:border-[#002fa7]"
                      onClick={() => decaler(-1)}
                    >
                      ‹
                    </button>
                    <span className="min-w-[10.5em] px-1 text-center text-[14px] font-medium text-[#646a8a]">
                      {libellePlageMaquette}
                    </span>
                    <button
                      type="button"
                      aria-label="Suivant"
                      className="inline-flex min-h-[38px] min-w-[34px] items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-2 text-sm text-[#151a33] hover:border-[#002fa7]"
                      onClick={() => decaler(1)}
                    >
                      ›
                    </button>
                  </span>
                  <button
                    type="button"
                    onClick={() => setAncre(new Date())}
                    className="inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[14px] text-[#151a33] hover:border-[#002fa7]"
                  >
                    Aujourd’hui
                  </button>
                  <select
                    aria-label="Mois"
                    value={ancre.getMonth()}
                    onChange={(e) =>
                      setAncre(
                        (d) => new Date(d.getFullYear(), Number(e.target.value), d.getDate()),
                      )
                    }
                    className="min-h-[38px] shrink-0 whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 text-[14px] text-[#151a33]"
                  >
                    {MOIS_FR.map((nom, i) => (
                      <option key={nom} value={i}>
                        {nom.charAt(0).toUpperCase() + nom.slice(1)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Année"
                    value={ancre.getFullYear()}
                    onChange={(e) =>
                      setAncre((d) => new Date(Number(e.target.value), d.getMonth(), d.getDate()))
                    }
                    className="min-h-[38px] shrink-0 whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 text-[14px] text-[#151a33]"
                  >
                    {[...new Set([2025, 2026, 2027, 2028, ancre.getFullYear()])]
                      .sort((a, b) => a - b)
                      .map((annee) => (
                        <option key={annee} value={annee}>
                          {annee}
                        </option>
                      ))}
                  </select>
                  {(
                    [
                      ["checkin", "Check-in"],
                      ["checkout", "Check-out"],
                      ["taches", "Tâches"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="checkbox"
                      aria-checked={filtres.has(id)}
                      onClick={() => basculerFiltre(id)}
                      className={cn(
                        "inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap rounded-[10px] border px-3 text-[14px] font-semibold",
                        filtres.has(id)
                          ? "border-[#002fa7] bg-[#002fa7] text-white"
                          : "border-[#e3e6ef] bg-white text-[#151a33]",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                  {(
                    [
                      [
                        "locaux",
                        "Événements locaux",
                        "#a0522d",
                        evenementsLocaux,
                        setEvenementsLocaux,
                      ],
                      [
                        "vacances",
                        "Vacances scolaires",
                        "#3aa54a",
                        vacancesScolaires,
                        setVacancesScolaires,
                      ],
                      ["feries", "Jours fériés", "#f0a92b", joursFeries, setJoursFeries],
                    ] as const
                  ).map(([id, label, couleur, actif, basculer]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={actif}
                      onClick={() => basculer((v) => !v)}
                      className={
                        actif
                          ? "inline-flex min-h-[40px] flex-col justify-center whitespace-nowrap rounded-[8px] bg-[#e3e9f8] px-2.5 pb-1 pt-1.5 text-[12px] font-medium text-[#1c2140]"
                          : "inline-flex min-h-[40px] flex-col justify-center whitespace-nowrap rounded-[8px] border border-[#e3e6ef] bg-white px-2.5 pb-1 pt-1.5 text-[12px] font-medium text-[#646a8a]"
                      }
                    >
                      <span>{label}</span>
                      <i
                        aria-hidden="true"
                        className={cn(
                          "mt-[3px] block h-[3px] w-full rounded-[2px]",
                          !actif && "opacity-25",
                        )}
                        style={{ backgroundColor: couleur }}
                      />
                    </button>
                  ))}
                  <select
                    aria-label="Canal"
                    value={canal}
                    onChange={(e) => setCanal(e.target.value as typeof canal)}
                    className="min-h-[38px] shrink-0 whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 text-[14px] text-[#151a33]"
                  >
                    <option value="tous">Canal · Tous</option>
                    <option value="airbnb">Canal · Airbnb</option>
                    <option value="booking">Canal · Booking</option>
                    <option value="expedia">Canal · Expedia</option>
                    <option value="direct">Canal · Site direct</option>
                  </select>
                </div>
              </div>
            </>
          )
        ) : (
          <div className="flex flex-wrap items-center gap-3 border-b border-surface-soft bg-surface/50 px-4 py-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Précédent"
                className="flex size-11 items-center justify-center rounded border border-line text-ink-body"
                onClick={() =>
                  setAncre((d) =>
                    vue === "mois"
                      ? new Date(d.getFullYear(), d.getMonth() - 1, 1)
                      : ajouterJours(d, -nbJours),
                  )
                }
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <span className="min-w-24 text-center text-xs capitalize text-ink-body">
                {ancre.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}
              </span>
              <button
                type="button"
                aria-label="Suivant"
                className="flex size-11 items-center justify-center rounded border border-line text-ink-body"
                onClick={() =>
                  setAncre((d) =>
                    vue === "mois"
                      ? new Date(d.getFullYear(), d.getMonth() + 1, 1)
                      : ajouterJours(d, nbJours),
                  )
                }
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>

            <div className="flex overflow-hidden rounded border border-line">
              {(
                [
                  ["3jours", "3 jours"],
                  ["5jours", "5 jours"],
                  ["mois", "Mois"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setVue(id)}
                  aria-pressed={vue === id}
                  className={cn(
                    "h-11 min-h-11 border-r border-line px-3 text-xs font-medium last:border-r-0",
                    id === "5jours" && "hidden sm:block",
                    vue === id && onglet === "tarifs" && "bg-ink text-white",
                    vue === id && onglet !== "tarifs" && "bg-tab-active text-ink-body",
                    vue !== id && "bg-white text-ink-body",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <span className="hidden h-4 w-px bg-line sm:block" />

            {onglet === "tarifs" ? (
              <div className="flex flex-wrap items-center gap-3">
                {peutFinances ? (
                  <div data-testid="ajuster-les-prix">
                    <AjustementPrixControle
                      libelle="Ajuster les prix"
                      pourcentage={pourcentageAjustement}
                      onChanger={setPourcentageAjustement}
                      onAppliquer={() => void envoyerAjustement(pourcentageAjustement)}
                      actif={Boolean(plageTarifs) && ajustements.enregistrable}
                    />
                  </div>
                ) : null}
                {peutFinances ? (
                  <button
                    type="button"
                    onClick={() => setReglesPromotion(true)}
                    className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink md:h-[30px]"
                  >
                    <Sparkles className="size-3" />
                    Règle automatique de promotion
                    {promotionsAuto.promotions.length > 0 ? (
                      <span className="rounded-full bg-[#e3e7fb] px-1.5 text-[10px] font-bold text-[#1d2fa0]">
                        {promotionsAuto.promotions.length}
                      </span>
                    ) : null}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setPriceLab(true)}
                  data-testid="ouvrir-price-lab"
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-medium text-ink md:h-[30px]"
                >
                  <CircleDollarSign className="size-3" />
                  Tarifs Price Lab
                </button>
                <p className="flex items-center gap-2 text-xs text-ink-muted">
                  <Tag className="size-3" />
                  {reglesActives.length} règles actives sur {ensemblesActifs} ensemble
                  {ensemblesActifs > 1 ? "s" : ""}
                </p>
                <button
                  type="button"
                  aria-pressed={vacancesScolaires}
                  data-testid="bascule-vacances-tarifs"
                  onClick={() => setVacancesScolaires((v) => !v)}
                  className={
                    vacancesScolaires
                      ? "inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full bg-[#eff1f7] px-3 text-xs font-semibold text-[#1d2fa0]"
                      : "inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-[#e3e6ef] bg-white px-3 text-xs text-[#646a8a]"
                  }
                >
                  Vacances scolaires
                </button>
                {vue === "mois" && (
                  <label className="flex items-center gap-2 text-xs text-ink-body">
                    Voir les tarifs de :
                    <select
                      value={filtreBienTarif}
                      onChange={(e) => setFiltreBienTarif(e.target.value)}
                      className="h-11 rounded border border-line bg-white px-2 text-xs outline-none md:h-[26px]"
                    >
                      <option value="tous">Tous les biens</option>
                      {biens.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.nom}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-xs text-ink-muted">
                  Afficher :
                  <select
                    value={affichage}
                    onChange={(e) => setAffichage(e.target.value as VueAffichagePlanning)}
                    className="h-11 rounded border border-line bg-white px-2 text-xs text-ink-body outline-none md:h-[26px]"
                  >
                    <option value="missions">Missions</option>
                    <option value="taches">Tâches</option>
                    <option value="checkout">Check-out</option>
                    <option value="checkin">Check-in</option>
                    <option value="ouverture">Période d'ouverture du bail</option>
                  </select>
                </label>
                {onglet === "missions" ? (
                  <button
                    type="button"
                    aria-pressed={prestationsSeules}
                    onClick={() => setPrestationsSeules((v) => !v)}
                    className={cn(
                      "inline-flex h-11 min-h-11 items-center rounded border px-2.5 text-xs font-medium md:h-[26px] md:min-h-[26px]",
                      prestationsSeules
                        ? "border-ink bg-ink text-white"
                        : "border-line bg-white text-ink-body",
                    )}
                  >
                    Prestations seules
                  </button>
                ) : null}
                {montrerOuverture && peutReserver ? (
                  <button
                    type="button"
                    onClick={() => {
                      const bienId = biens[0]?.id ?? "";
                      const debut = isoJour(ancre);
                      setPeriode({ bienId, debut });
                      setFinPeriode(debut);
                    }}
                    className="inline-flex h-11 min-h-11 items-center rounded border border-line bg-white px-2.5 text-xs font-medium text-ink-body md:h-[26px] md:min-h-[26px]"
                  >
                    Poser une période
                  </button>
                ) : null}
              </div>
            )}
          </div>
        )}

        {!maquetteAccueil && onglet === "tarifs" && voirTarifs && peutFinances ? (
          <ParametrageAnnonceBarre
            biens={biens}
            coches={biensCoches}
            parametrages={parametrages}
            onToutDecocher={() => setBiensCoches([])}
          />
        ) : null}
        {onglet === "tarifs" && voirTarifs ? (
          vue === "mois" || maquetteAccueil ? (
            <TarifsJours
              friseMois
              maquetteAccueil={maquetteAccueil}
              triEntete={
                maquetteAccueil ? { actif: triAZ, basculer: () => setTriAZ((v) => !v) } : undefined
              }
              jours={joursFriseMois}
              biens={biensTarif}
              ensembles={ensembles}
              regles={regles}
              sejours={sejoursCal}
              evenements={evenementsActifs}
              edition={peutFinances}
              parametrages={parametrages}
              coches={biensCoches}
              onCocher={cocherBien}
              ajustements={ajustements.parBien}
              promotions={promotionsAuto.promotions}
              resolution={promotionsAuto.reglages.resolution}
              heuresArrivee={heuresArrivee}
              datesBloquees={datesBloquees}
              loyers={loyersBiens}
              vacances={vacancesAffichees}
              plage={plageTarifs}
              onCase={(bienId, date, etendre) => {
                if (!peutFinances) return;
                setSelectionTarifs((sel) => cliquerCase(sel, { bienId, jour: date }, etendre));
              }}
            />
          ) : (
            <TarifsJours
              jours={jours}
              biens={biensFiltres}
              ensembles={ensembles}
              regles={regles}
              sejours={sejoursCal}
              evenements={evenementsActifs}
              edition={peutFinances}
              parametrages={parametrages}
              coches={biensCoches}
              onCocher={cocherBien}
              ajustements={ajustements.parBien}
              promotions={promotionsAuto.promotions}
              resolution={promotionsAuto.reglages.resolution}
              heuresArrivee={heuresArrivee}
              datesBloquees={datesBloquees}
              loyers={loyersBiens}
              vacances={vacancesAffichees}
              plage={plageTarifs}
              onCase={(bienId, date, etendre) => {
                if (!peutFinances) return;
                setSelectionTarifs((sel) => cliquerCase(sel, { bienId, jour: date }, etendre));
              }}
            />
          )
        ) : vue === "mois" || (maquetteAccueil && pleinEcran) ? (
          <JoursMissions
            jours={joursFriseMois}
            friseMois
            maquetteAccueil={maquetteAccueil}
            triEntete={{ actif: triAZ, basculer: () => setTriAZ((v) => !v) }}
            evenements={evenementsActifs}
            biens={biensFiltres}
            missions={missionsFiltrees}
            sejours={sejoursAffiches}
            datesBloquees={datesBloquees}
            sejoursGardes={sejoursCal}
            poignees={peutReserver}
            loyers={loyersBiens}
            {...(peutReserver
              ? { onPeriodes: (bienId: string) => setPeriode({ bienId, debut: AUJOURD_HUI_MO1 }) }
              : {})}
            onMission={choisirMission}
            selectedMissionId={selectedMissionId}
            selectedResaId={selectedResaId}
            selectionActive={selectionActive}
            onReservation={(sejour) => {
              const id = idDossierPourCalendrier(sejour, session.reservationsDossier);
              if (id) onReservation?.(id);
            }}
            {...(montrerMissions && peutAgirDate ? { onSelectionPlage: ouvrirSelection } : {})}
          />
        ) : (
          <JoursMissions
            jours={jours}
            maquetteAccueil={maquetteAccueil}
            maquetteSemaine={maquetteAccueil}
            triEntete={
              maquetteAccueil ? { actif: triAZ, basculer: () => setTriAZ((v) => !v) } : undefined
            }
            evenements={evenementsActifs}
            biens={biensFiltres}
            missions={missionsFiltrees}
            sejours={sejoursAffiches}
            datesBloquees={datesBloquees}
            onMission={choisirMission}
            selectedMissionId={selectedMissionId}
            selectedResaId={selectedResaId}
            selectionActive={selectionActive}
            onReservation={(sejour) => {
              const id = idDossierPourCalendrier(sejour, session.reservationsDossier);
              if (id) onReservation?.(id);
            }}
            {...(montrerMissions && peutAgirDate
              ? {
                  onSelectionPlage: ouvrirSelection,
                }
              : {})}
          />
        )}

        {onglet === "tarifs" && voirTarifs && (
          <CartesEnsembles
            ensembles={ensembles}
            regles={regles}
            edition={peutFinances}
            onToggle={(id) => {
              if (!peutFinances) return;
              setEnsembles((list) =>
                list.map((e) => (e.id === id ? { ...e, actif: !e.actif } : e)),
              );
            }}
          />
        )}

        <MissionInfoDialog
          mission={onMission ? null : missionOuverte}
          bienNom={biens.find((b) => b.id === missionOuverte?.bienId)?.nom ?? ""}
          ouvert={!onMission && Boolean(missionOuverte)}
          onFermer={() => setMissionOuverte(null)}
          {...(peutMissions
            ? {
                onStatut: (id: string, statut: MissionMo1["statut"]) => {
                  modifierSession((e) => ({
                    ...e,
                    missions: e.missions.map((m) => (m.id === id ? { ...m, statut } : m)),
                  }));
                  setMissionOuverte((m) => (m && m.id === id ? { ...m, statut } : m));
                },
                onModifier: (m: MissionMo1) => {
                  setMissionOuverte(null);
                  setPrestation({ bienId: m.bienId, date: m.date, mission: m });
                },
              }
            : {})}
          {...(peutMissions
            ? {
                onSupprimer: async (m: MissionMo1) => {
                  const ok = await confirmer({
                    titre: "Supprimer cette prestation ?",
                    description: `${m.titre} disparaît du calendrier.`,
                    libelleConfirmer: "Supprimer",
                    danger: true,
                  });
                  if (!ok) return;
                  retirerMission(m.id);
                  setMissionOuverte(null);
                  toastOk("Prestation supprimée.");
                },
              }
            : {})}
        />
        <NouvelleAction
          ouvert={Boolean(nouvelleAction)}
          onFermer={() => setNouvelleAction(null)}
          biens={biens}
          date={nouvelleAction?.debut ?? isoJour(ancre)}
          dateFin={nouvelleAction?.fin}
          bienId={nouvelleAction?.bienId}
          droits={{ reservations: peutReserver, missions: peutMissions }}
          {...(nouvelleAction?.bienId ? { estBloque: plageBloquee, onBloquer: bloquerPlage } : {})}
          onDemanderBlocage={(choix) => setBlocageDemande(choix)}
          onMission={(choix) => setPrestation(choix)}
          onAssistantMission={(choix) => setMissionAssistee(choix)}
          onEvenement={(choix) => setEvenementContexte(choix)}
        />
        <BloquerDates
          ouvert={Boolean(blocageDemande)}
          onFermer={() => setBlocageDemande(null)}
          onEnregistre={() => setSelectionTarifs(null)}
          biens={biens}
          bienId={blocageDemande?.bienId}
          bienIds={blocageDemande?.bienIds}
          debut={blocageDemande?.debut ?? isoJour(ancre)}
          fin={blocageDemande?.fin ?? isoJour(ancre)}
        />
        {plageTarifs && peutFinances ? (
          <BarreSelectionTarifs
            libelle={libelleSelection(plageTarifs, nomsBiens)}
            pourcentage={pourcentageAjustement}
            onChanger={setPourcentageAjustement}
            onAppliquer={() => void envoyerAjustement(pourcentageAjustement)}
            onRetirer={selectionAjustee ? () => void envoyerAjustement(null) : null}
            onRegle={() =>
              setRegleTarifaire({
                bienIds: [...plageTarifs.bienIds],
                ...periodeDepuisSelection(plageTarifs),
              })
            }
            onBloquer={() =>
              setBlocageDemande({
                bienId: plageTarifs.bienIds[0] as string,
                bienIds: [...plageTarifs.bienIds],
                debut: plageTarifs.debut,
                fin: plageTarifs.fin,
              })
            }
            onAnnuler={() => setSelectionTarifs(null)}
          />
        ) : null}
        <ConfirmationSombre />
        <CreateEventDialog
          ouvert={Boolean(evenementContexte)}
          debutInitial={evenementContexte?.debut}
          finInitiale={evenementContexte?.fin}
          bienInitial={biens.find((b) => b.id === evenementContexte?.bienId)?.nom}
          onFermer={() => setEvenementContexte(null)}
          onCreer={(e) => {
            ajouterEvenement(e);
            ajouterNotif({ titre: "Événement ajouté", detail: e.titre, href: "/vue-generale" });
            toastOk("Note ou événement ajouté au calendrier.");
            setEvenementContexte(null);
          }}
        />
        <CreatePrestationDialog
          ouvert={Boolean(prestation)}
          onFermer={() => setPrestation(null)}
          bienId={prestation?.bienId}
          date={prestation?.date}
          mission={prestation?.mission}
          typeInitial={prestation?.type}
          titreInitial={prestation?.titre}
          dateFin={prestation?.dateFin}
        />
        <AssistantMission
          ouvert={Boolean(missionAssistee)}
          onFermer={() => setMissionAssistee(null)}
          biens={biens}
          bienId={missionAssistee?.bienId}
          debut={missionAssistee?.debut ?? isoJour(ancre)}
          fin={missionAssistee?.fin}
          typeInitial={missionAssistee?.type}
        />
        <AssistantPeriode
          ouvert={Boolean(periode)}
          onFermer={() => setPeriode(null)}
          biens={biens}
          bienId={periode?.bienId}
          debut={periode?.debut ?? isoJour(ancre)}
          fin={finPeriode}
          datesBloquees={datesBloquees}
        />
        <ReglePromotionDialog
          ouvert={reglesPromotion}
          onFermer={() => setReglesPromotion(false)}
          biens={biens}
          promotions={promotionsAuto.promotions}
          enregistrable={promotionsAuto.enregistrable}
          majorations={promotionsAuto.majorations}
          conditions={promotionsAuto.conditions}
          reglages={promotionsAuto.reglages}
        />
        <FenetrePriceLab
          ouvert={priceLab}
          onFermer={() => setPriceLab(false)}
          moisInitial={isoJour(ancre).slice(0, 7)}
        />
        <PanneauRegleTarifaire
          ouvert={Boolean(regleTarifaire)}
          onFermer={() => setRegleTarifaire(null)}
          initial={regleTarifaire ?? undefined}
          ensembleId={ensembleCible}
          onGererRegles={() => {
            setRegleTarifaire(null);
            setGererRegles(true);
          }}
        />
        <GererReglesPanel
          ouvert={gererRegles}
          onFermer={() => setGererRegles(false)}
          ensembles={ensembles}
          regles={regles}
          onToggleEnsemble={(id) =>
            setEnsembles((list) => list.map((e) => (e.id === id ? { ...e, actif: !e.actif } : e)))
          }
          onSupprimerEnsemble={(id) => {
            setEnsembles((list) => list.filter((e) => e.id !== id));
            setRegles((list) => list.filter((r) => r.ensembleId !== id));
          }}
          onSupprimerRegle={(id) => setRegles((list) => list.filter((r) => r.id !== id))}
          onAjouterRegle={(id) => {
            // Écarts lot 2 : la fenêtre T4 « Règle tarifaire » remplace l'ancien formulaire.
            setEnsembleCible(id);
            setGererRegles(false);
            setRegleTarifaire({});
          }}
        />
      </div>
    </LoyersEnChargementContexte.Provider>
  );
}

function BarreEvenement({ evenement }: { evenement: EvenementPlanning }) {
  const vert = evenement.impact === "Fort impact";
  return (
    <span
      title={evenement.estimee ? `${evenement.titre} · date estimée` : evenement.titre}
      className={cn(
        "mt-1 flex h-[21px] min-w-0 items-center gap-1 truncate rounded-gest-barre border border-gest-barre-bord px-1 text-[10px] text-gest-item",
        vert ? "bg-gest-barre-verte" : "bg-gest-barre-jaune",
      )}
    >
      <span aria-hidden>🔑</span>
      <span className="truncate">
        {evenement.titre}
        {evenement.estimee ? <span className="italic opacity-70"> · estimée</span> : null}
      </span>
    </span>
  );
}

function JoursMissions({
  jours,
  biens,
  missions,
  sejours,
  datesBloquees,
  onMission,
  onReservation,
  onSelectionPlage,
  selectedResaId,
  selectedMissionId,
  selectionActive,
  evenements = [],
  friseMois = false,
  maquetteAccueil = false,
  maquetteSemaine = false,
  onPeriodes,
  triEntete,
  sejoursGardes,
  poignees = false,
  loyers,
}: {
  /** Écarts lot 4 : loyer mensuel par logement (fiche lieu), pour la barre « Période bail ». */
  loyers?: Record<string, LoyerBien> | undefined;
  onPeriodes?: ((bienId: string) => void) | undefined;
  jours: Date[];
  biens: (BienMo1 & BienCalendrierChrome)[];
  missions: MissionMo1[];
  sejours: ReservationMo1[];
  /**
   * Toutes les réservations non annulées (sans filtre de canal) : une poignée ne peut jamais
   * amener une période sur l'une d'elles (P3).
   */
  sejoursGardes?: ReservationMo1[] | undefined;
  /** Vue Mois : poignées aux bouts des périodes de bail et des blocages (P3). */
  poignees?: boolean;
  datesBloquees: DateBloqueeMo1[];
  evenements?: EvenementPlanning[];
  /** Frise du mois complet de la maquette PC (colonnes de 40 px, en-têtes « L 01 »). */
  friseMois?: boolean;
  maquetteAccueil?: boolean | undefined;
  maquetteSemaine?: boolean | undefined;
  /** Frise du mois : tri A–Z placé dans l'en-tête de la colonne des logements. */
  triEntete?: { actif: boolean; basculer: () => void } | undefined;
  onMission: (m: MissionMo1) => void;
  onReservation?: (r: ReservationMo1) => void;
  /** Glisser (ou clic simple) sur la ligne d'un logement : début et fin inclus, dans l'ordre. */
  onSelectionPlage?: (bienId: string, debut: string, fin: string) => void;
  selectedResaId?: string | null | undefined;
  selectedMissionId?: string | null | undefined;
  selectionActive?: boolean | undefined;
}) {
  // Écarts lot 3 : « Bloqué · aucune période » seulement si l'organisation utilise les périodes.
  const orgAvecPeriodes = useMemo(() => avecPeriodes(datesBloquees), [datesBloquees]);
  return (
    <CadreGrilleCalendrier>
      <div {...grilleJours(jours.length, friseMois)}>
        <EnteteJoursCalendrier
          jours={jours}
          aujourdHui={AUJOURD_HUI_MO1}
          isoJour={isoJour}
          friseMois={friseMois}
          maquetteSemaine={maquetteSemaine}
          nbLieux={biens.length}
          joursEvenement={joursAvecEvenement(evenements, jours.map(isoJour))}
          {...(triEntete ? { tri: triEntete } : {})}
        />
        {biens.map((bien) => (
          <LigneBien
            key={bien.id}
            bien={bien}
            jours={jours}
            missions={missions.filter((m) => m.bienId === bien.id)}
            sejours={sejours.filter((r) => r.bienId === bien.id)}
            datesBloquees={datesBloquees.filter((d) => d.bienId === bien.id)}
            sejoursGardes={(sejoursGardes ?? sejours).filter((r) => r.bienId === bien.id)}
            poignees={poignees && friseMois}
            loyer={loyers?.[bien.id]}
            onPeriodes={onPeriodes}
            organisationAvecPeriodes={orgAvecPeriodes}
            evenements={evenements}
            friseMois={friseMois}
            onMission={onMission}
            selectedResaId={selectedResaId}
            selectedMissionId={selectedMissionId}
            selectionActive={selectionActive}
            {...(onReservation ? { onReservation } : {})}
            {...(onSelectionPlage ? { onSelectionPlage } : {})}
          />
        ))}
      </div>
      {maquetteAccueil && biens.length === 0 ? (
        <p className="border-t border-[#e3e6ef] px-4 py-6 text-center text-sm text-[#646a8a]">
          Aucun logement pour le moment. Le calendrier se remplira dès qu'un bien sera enregistré.
        </p>
      ) : null}
      {maquetteAccueil ? (
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t border-[#e3e6ef] px-3.5 py-2.5 text-[12px] text-[#646a8a]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-grid size-4 shrink-0 place-items-center rounded-[4px] bg-[#ff5a5f] text-white"
              title="Airbnb"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-[11px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
              </svg>
            </span>
            Airbnb
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-grid size-4 shrink-0 place-items-center rounded-[4px] bg-[#003580] text-white"
              title="Booking"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-[11px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 18V8M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6" />
                <circle cx="7" cy="11" r="2" />
              </svg>
            </span>
            Booking
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-grid size-4 shrink-0 place-items-center rounded-[4px] bg-[#ffc72c] text-[#1a2b49]"
              title="Expedia"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-[11px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10 20l2-6-7-2 1-2 8 1 4-6 2 1-2 7 4 4-1 1-5-2-3 5z" />
              </svg>
            </span>
            Expedia
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-grid size-4 shrink-0 place-items-center rounded-[4px] bg-[#002fa7] text-white"
              title="Direct"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-[11px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="8" cy="14" r="4" />
                <path d="M11 11l9-9M16 6l3 3M14 8l2 2" />
              </svg>
            </span>
            Direct
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-[3px] border border-[#1d46c4] bg-[#e3ebff]" />
            Bail
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-[3px] border border-[#e3e6ef] bg-[#fde0da]" />
            Paiement en retard
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-[3px] border border-[#e3e6ef] bg-[#e9e5fb]" />
            Ménage
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-[3px] border border-[#e3e6ef] bg-[#fdedcc]" />
            Maintenance
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-[3px] border border-[#e3e6ef] bg-[#fde0da]" />
            À attribuer
          </span>
          <span>Cliquez une case vide pour créer une réservation</span>
        </div>
      ) : null}
    </CadreGrilleCalendrier>
  );
}

type Glisse = { ancre: number; courant: number; pointeur: number; tactile: boolean };

/** Appui long au doigt avant que la sélection d'une plage démarre (ms). */
const DELAI_APPUI_LONG_MS = 300;
/** Mouvement toléré pendant l'appui long : au-delà, c'est un défilement (px). */
const TOLERANCE_APPUI_LONG_PX = 10;

/**
 * Texte de la barre « Bloqué · <motif> » (P2c) : police 11 px, marges de 4 px (px-1 de la barre).
 * Un ResizeObserver mesure la place disponible : si le libellé complet ne tient pas, on affiche
 * seulement le motif ; s'il ne tient toujours pas, les points de suspension sont acceptés.
 */
let canvasMesureTexte: HTMLCanvasElement | null = null;

/** Largeur d'un texte avec la police de l'élément, à une taille donnée (px). */
function mesureurTexte(el: HTMLElement, taille: number) {
  const style = getComputedStyle(el);
  const canvas = (canvasMesureTexte ??= document.createElement("canvas"));
  const ctx = canvas.getContext("2d");
  return (texte: string) => {
    if (!ctx) return 0;
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${taille}px ${style.fontFamily}`;
    return ctx.measureText(texte).width;
  };
}

/** Remesure à chaque changement de taille et quand la police web est chargée. */
function useMesure(ref: React.RefObject<HTMLElement | null>, mesurer: () => void, cle: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    mesurer();
    let actif = true;
    void document.fonts?.ready.then(() => {
      if (actif) mesurer();
    });
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(el);
    return () => {
      actif = false;
      observateur.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
}

/**
 * Écarts lot 3 : à 1 440 px, une barre de 2 nuits (≈ 60 px, poignées comprises) affiche
 * « Bloqué · » / « Travaux » sur deux lignes, ou « Prépa- » / « ration » : jamais tronquée
 * tant que c'est lisible (`ajusterLibelleBlocage`). L'infobulle de la barre garde le libellé.
 */
function LibelleBarreBlocage({ motif }: { motif: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [libelle, setLibelle] = useState<LibelleAjuste>({
    mode: "complet",
    lignes: [libelleBarreBlocage(motif)],
  });
  useMesure(
    ref,
    () => {
      const el = ref.current;
      if (!el) return;
      const r = ajusterLibelleBlocage(
        motif,
        el.clientWidth,
        mesureurTexte(el, 11),
        mesureurTexte(el, 9.5),
      );
      setLibelle((avant) =>
        avant.mode === r.mode && avant.lignes.join("|") === r.lignes.join("|") ? avant : r,
      );
    },
    motif,
  );
  const deuxLignes = libelle.lignes.length === 2;
  return (
    <span
      ref={ref}
      data-libelle={libelle.mode}
      className={cn(
        "block min-w-0 flex-1 font-semibold text-[#5f6278]",
        deuxLignes ? "text-center text-[9.5px] leading-[10px]" : "truncate text-[11px]",
      )}
    >
      {deuxLignes ? (
        <>
          <span className="block whitespace-nowrap">{libelle.lignes[0]}</span>
          <span className="block whitespace-nowrap">{libelle.lignes[1]}</span>
        </>
      ) : (
        libelle.lignes[0]
      )}
    </span>
  );
}

/** « Bloqué · aucune période », « Aucune période », ou rien si la barre est trop courte. */
function LibelleSansPeriode() {
  const ref = useRef<HTMLSpanElement>(null);
  const [texte, setTexte] = useState(LIBELLE_SANS_PERIODE);
  useMesure(
    ref,
    () => {
      const el = ref.current;
      if (!el) return;
      const m = mesureurTexte(el, 11);
      const choix =
        [LIBELLE_SANS_PERIODE, "Aucune période"].find((t) => m(t) <= el.clientWidth) ?? "";
      setTexte(choix);
    },
    "sans-periode",
  );
  return (
    <span
      ref={ref}
      className="block min-w-0 flex-1 truncate text-[11px] font-medium text-[#7a7e96]"
    >
      {texte}
    </span>
  );
}

function LigneBien({
  bien,
  jours,
  missions,
  sejours,
  datesBloquees,
  onMission,
  onReservation,
  onSelectionPlage,
  selectedResaId,
  selectedMissionId,
  selectionActive = false,
  evenements = [],
  friseMois = false,
  sejoursGardes = [],
  poignees = false,
  loyer,
  onPeriodes,
  organisationAvecPeriodes = false,
}: {
  loyer?: LoyerBien | undefined;
  bien: BienMo1 & BienCalendrierChrome;
  jours: Date[];
  missions: MissionMo1[];
  sejours: ReservationMo1[];
  sejoursGardes?: ReservationMo1[];
  poignees?: boolean;
  datesBloquees: DateBloqueeMo1[];
  evenements?: EvenementPlanning[];
  /** Frise du mois (maquette PC) : colonne des logements horizontale, cases sans bouton « + ». */
  friseMois?: boolean;
  onMission: (m: MissionMo1) => void;
  onReservation?: (r: ReservationMo1) => void;
  onSelectionPlage?: (bienId: string, debut: string, fin: string) => void;
  selectedResaId?: string | null | undefined;
  selectedMissionId?: string | null | undefined;
  selectionActive?: boolean | undefined;
  /** Écarts lot 3 : pastille « Période N » → assistant « Définir période de location ». */
  onPeriodes?: ((bienId: string) => void) | undefined;
  /** Écarts lot 3 : l'organisation a au moins une période (affiche « aucune période »). */
  organisationAvecPeriodes?: boolean;
}) {
  const visibles = sejours.filter((r) => styleBarreResa(r, jours));
  const { couloirs, nombre } = couloirsSejours(visibles);
  const bandeau = 6 + nombre * 44 + 2;
  const cles = jours.map(isoJour);
  // Vue Mois (P2c) : une barre « Bloqué · <motif> » par suite de nuits bloquées de même motif.
  const barresBloquees = friseMois ? barresBlocage(cles, datesBloquees) : [];
  // Écarts lot 3 : « Bloqué · aucune période » sur les nuits hors période (vue Mois).
  const barresHorsPeriode = friseMois
    ? barresSansPeriode(
        cles,
        datesBloquees,
        sejoursGardes.length ? sejoursGardes : sejours,
        organisationAvecPeriodes,
      )
    : [];
  // P5 : traits rouges des événements spéciaux actifs de la ville du logement (vue Mois).
  // P5 / T3 : le trait rouge des événements spéciaux, en vue Mois comme en vues 3 et 5 jours.
  const traitsEvt = traitsEvenements(evenements, bien.id, cles);
  const grille = useRef<HTMLDivElement>(null);
  // P3 : barre de blocage en cours de glisser (masquée, l'aperçu la remplace).
  const [periodeActive, setPeriodeActive] = useState<string | null>(null);
  // Glissement en cours : jour d'appui et jour sous le pointeur. Le ref suit
  // l'état pour que pointerup lise la dernière position même avant le rendu.
  const glisseRef = useRef<Glisse | null>(null);
  const [glisse, setGlisse] = useState<{ ancre: number; courant: number } | null>(null);
  const plage = glisse ? plageDepuisIndices(cles, glisse.ancre, glisse.courant) : null;

  const majGlisse = (next: Glisse | null) => {
    glisseRef.current = next;
    setGlisse(next ? { ancre: next.ancre, courant: next.courant } : null);
  };

  // Au doigt : appui en attente de l'appui long, tant que la sélection n'a pas démarré.
  const attenteRef = useRef<{
    pointeur: number;
    ancre: number;
    x: number;
    y: number;
    minuteur: ReturnType<typeof setTimeout>;
  } | null>(null);
  const annulerAttente = () => {
    if (attenteRef.current) clearTimeout(attenteRef.current.minuteur);
    attenteRef.current = null;
  };
  useEffect(() => () => annulerAttente(), []);

  // Une sélection au doigt vient d'être validée : on neutralise le clic qui suit.
  const ignorerClicRef = useRef(false);
  useEffect(() => {
    const el = grille.current;
    if (!el) return;
    const clic = (e: MouseEvent) => {
      if (!ignorerClicRef.current) return;
      ignorerClicRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    };
    // Une fois la sélection lancée au doigt (appui long sans bouger), le défilement
    // n'a pas encore commencé : bloquer touchmove l'empêche de démarrer. Avant l'appui
    // long, rien n'est bloqué, donc un glissement immédiat fait défiler la grille.
    const toucher = (e: TouchEvent) => {
      if (glisseRef.current?.tactile && e.cancelable) e.preventDefault();
    };
    el.addEventListener("click", clic, true);
    el.addEventListener("touchmove", toucher, { passive: false });
    return () => {
      el.removeEventListener("click", clic, true);
      el.removeEventListener("touchmove", toucher);
    };
  }, []);

  const demarrerAuDoigt = (pointeur: number) => {
    const attente = attenteRef.current;
    if (!attente || attente.pointeur !== pointeur) return;
    attenteRef.current = null;
    grille.current?.setPointerCapture(pointeur);
    majGlisse({ ancre: attente.ancre, courant: attente.ancre, pointeur, tactile: true });
  };

  useEffect(() => {
    if (!glisse) return;
    const annuler = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const en = glisseRef.current;
      if (en && grille.current?.hasPointerCapture(en.pointeur)) {
        grille.current.releasePointerCapture(en.pointeur);
      }
      if (en?.tactile) ignorerClicRef.current = true;
      majGlisse(null);
    };
    window.addEventListener("keydown", annuler);
    return () => window.removeEventListener("keydown", annuler);
  }, [glisse]);

  const indexSous = (x: number) => {
    const r = grille.current?.getBoundingClientRect();
    return r ? indexDepuisPosition(x, r.left, r.width, jours.length) : 0;
  };

  const appui = (e: PointerEvent<HTMLDivElement>) => {
    if (!onSelectionPlage || e.button !== 0) return;
    // Les pastilles de mission, le bouton « + » et les liens gardent leur clic.
    if ((e.target as HTMLElement).closest("button, a, input, select, textarea")) return;
    ignorerClicRef.current = false;
    const i = indexSous(e.clientX);
    if (e.pointerType === "touch" || e.pointerType === "pen") {
      // Au doigt, un glissement immédiat fait défiler la grille ; la sélection
      // ne démarre qu'après un appui long d'environ 300 ms sans bouger.
      annulerAttente();
      const pointeur = e.pointerId;
      attenteRef.current = {
        pointeur,
        ancre: i,
        x: e.clientX,
        y: e.clientY,
        minuteur: setTimeout(() => demarrerAuDoigt(pointeur), DELAI_APPUI_LONG_MS),
      };
      return;
    }
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    majGlisse({ ancre: i, courant: i, pointeur: e.pointerId, tactile: false });
  };

  const deplacement = (e: PointerEvent<HTMLDivElement>) => {
    const attente = attenteRef.current;
    if (attente && attente.pointeur === e.pointerId) {
      if (Math.hypot(e.clientX - attente.x, e.clientY - attente.y) > TOLERANCE_APPUI_LONG_PX) {
        annulerAttente();
      }
      return;
    }
    const en = glisseRef.current;
    if (!en || en.pointeur !== e.pointerId) return;
    const i = indexSous(e.clientX);
    if (i !== en.courant) majGlisse({ ...en, courant: i });
  };

  const relache = (e: PointerEvent<HTMLDivElement>) => {
    if (attenteRef.current?.pointeur === e.pointerId) {
      annulerAttente();
      // Toucher bref au doigt : même effet qu'un clic simple (un seul jour).
      const choix = plageDepuisIndices(cles, indexSous(e.clientX), indexSous(e.clientX));
      if (choix && onSelectionPlage) onSelectionPlage(bien.id, choix.debut, choix.fin);
      return;
    }
    const en = glisseRef.current;
    if (!en || en.pointeur !== e.pointerId) return;
    const choix = plageDepuisIndices(cles, en.ancre, indexSous(e.clientX));
    if (en.tactile) ignorerClicRef.current = true;
    majGlisse(null);
    if (choix && onSelectionPlage) onSelectionPlage(bien.id, choix.debut, choix.fin);
  };

  const abandon = (e: PointerEvent<HTMLDivElement>) => {
    if (attenteRef.current?.pointeur === e.pointerId) annulerAttente();
    if (glisseRef.current?.pointeur === e.pointerId) majGlisse(null);
  };

  return (
    <div className="contents">
      <ColonneBienCalendrier
        bien={bien}
        friseMois={friseMois}
        {...(friseMois
          ? {
              periodes: nombrePeriodes(datesBloquees),
              onPeriodes: onPeriodes ? () => onPeriodes(bien.id) : undefined,
            }
          : {})}
      />
      <div
        className="relative flex flex-col border-b border-line"
        style={{
          gridColumn: `2 / span ${jours.length}`,
          // Frise du mois : lignes d'environ 76 px comme la maquette PC (plus de place
          // réservée au bouton « + »), en gardant la place des séjours empilés.
          minHeight: friseMois ? Math.max(76, bandeau + 24) : Math.max(148, bandeau + 96),
        }}
      >
        <div
          ref={grille}
          data-ligne-planning={bien.id}
          className={cn(
            "relative grid flex-1",
            onSelectionPlage && "select-none [-webkit-touch-callout:none]",
          )}
          style={{ gridTemplateColumns: `repeat(${jours.length}, minmax(0, 1fr))` }}
          onPointerDown={appui}
          onPointerMove={deplacement}
          onPointerUp={relache}
          onPointerCancel={abandon}
          onContextMenu={(e) => {
            // Pas de menu contextuel après un appui long au doigt.
            if (glisseRef.current?.tactile || attenteRef.current) e.preventDefault();
          }}
        >
          {jours.map((d) => {
            const key = isoJour(d);
            const duJour = missions.filter((m) => m.date === key);
            const bloc = datesBloquees.find((b) => b.date === key);
            const ouverture = bloc ? genreDuMotif(bloc.motif) === "ouverture" : false;
            // Vue Mois : blocages et périodes de bail sont dessinés en barres (plus bas), plus
            // case par case. Les cases d'une période de bail gardent seulement leur fond.
            const blocCase = bloc && !friseMois;
            const fondOuverture = friseMois && ouverture;
            const dateLabel = d.toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            });
            return (
              <div
                key={key}
                data-jour={key}
                // Frise du mois : la case est focusable et Entrée ouvre « Nouvelle action »
                // pour ce jour, à la place du bouton « + » retiré.
                {...(friseMois && onSelectionPlage
                  ? {
                      tabIndex: 0,
                      "aria-label": `Nouvelle action — ${bien.nom} — ${dateLabel}`,
                      onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
                        if (e.key !== "Enter" || e.target !== e.currentTarget) return;
                        e.preventDefault();
                        onSelectionPlage(bien.id, key, key);
                      },
                    }
                  : {})}
                className={cn(
                  "flex flex-col border-r border-line",
                  onSelectionPlage && "cursor-cell",
                  friseMois &&
                    onSelectionPlage &&
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1d2fa0]",
                  key === AUJOURD_HUI_MO1 && "bg-[#f8f8f8]",
                  fondOuverture && "bg-[#eef0fc]",
                  blocCase &&
                    (ouverture
                      ? "bg-[color-mix(in_srgb,var(--accent-teal)_12%,white)]"
                      : "bg-[repeating-linear-gradient(-45deg,var(--surface-soft),var(--surface-soft)_4px,var(--surface-elevated)_4px,var(--surface-elevated)_8px)]"),
                )}
              >
                <div className="shrink-0" style={{ height: bandeau }} />
                {blocCase ? (
                  <p className="px-1.5 text-[10px] font-medium text-ink-muted">
                    {ouverture ? "Ouverture" : "Bloqué"}
                  </p>
                ) : null}
                {friseMois
                  ? null
                  : evenementsDuJour(evenements, bien.id, key).map((e) => (
                      <BarreEvenement key={e.id} evenement={e} />
                    ))}
                <BandMissionsJour
                  bienNom={bien.nom}
                  date={key}
                  dateLabel={dateLabel}
                  missions={duJour}
                  onMission={onMission}
                  selectedMissionId={selectedMissionId}
                  selectionActive={selectionActive}
                  clicZone={false}
                  libelleAjout="Nouvelle action"
                  masquerBoutonAjout={friseMois}
                  {...(onSelectionPlage
                    ? { onAjouter: (date: string) => onSelectionPlage(bien.id, date, date) }
                    : {})}
                />
              </div>
            );
          })}
          {barresHorsPeriode.map((barre) => (
            <div
              key={`sans-periode-${barre.debut}`}
              aria-hidden
              data-testid="barre-sans-periode"
              data-debut={barre.debut}
              data-fin={barre.fin}
              title={LIBELLE_SANS_PERIODE}
              className="pointer-events-none absolute z-0 flex h-[26px] items-center overflow-hidden rounded-[6px] bg-[repeating-linear-gradient(-45deg,#eceef4,#eceef4_5px,#f7f8fb_5px,#f7f8fb_10px)] px-1.5"
              style={{
                top: 6,
                left: `${(barre.premier / jours.length) * 100}%`,
                width: `${(barre.nbJours / jours.length) * 100}%`,
              }}
            >
              <LibelleSansPeriode />
            </div>
          ))}
          {barresBloquees
            .filter((barre) => periodeActive !== `blocage-${barre.debut}`)
            .map((barre) => (
              <div
                key={`blocage-${barre.debut}`}
                data-testid="barre-blocage"
                data-debut={barre.debut}
                data-fin={barre.fin}
                data-motif={barre.motif}
                title={titreBarreBlocage(barre)}
                className={cn(
                  "absolute z-[1] flex h-[26px] items-center overflow-hidden rounded-[6px] border border-[#dfe1ea] bg-[repeating-linear-gradient(-45deg,#e6e7ee,#e6e7ee_5px,#f3f4f8_5px,#f3f4f8_10px)]",
                  // Barres courtes : le texte s'écarte des poignées de redimensionnement (P3).
                  barre.nbJours <= 2 ? "px-[7px]" : "px-1",
                )}
                style={{
                  top: 6,
                  // Pas de retrait latéral : la barre va du début de la première nuit bloquée
                  // à la fin de la dernière, collée aux limites des nuits comme la maquette.
                  left: `${(barre.premier / jours.length) * 100}%`,
                  width: `${(barre.nbJours / jours.length) * 100}%`,
                }}
              >
                <LibelleBarreBlocage motif={barre.motif} />
              </div>
            ))}
          {friseMois ? (
            <PoigneesPeriode
              grille={grille}
              jours={cles}
              bienId={bien.id}
              bienNom={bien.nom}
              datesBloquees={datesBloquees}
              reservations={sejoursGardes}
              blocages={barresBloquees}
              editable={poignees}
              loyer={loyer}
              onPeriodeActive={setPeriodeActive}
            />
          ) : null}
          {plage ? (
            <div
              aria-hidden
              data-testid="selection-plage"
              data-debut={plage.debut}
              data-fin={plage.fin}
              className="pointer-events-none absolute inset-y-1 z-[3] rounded-lg border-2 border-[#1d2fa0] bg-[#1d2fa0]/10"
              style={{
                left: `${(plage.premier / jours.length) * 100}%`,
                width: `${(plage.nbJours / jours.length) * 100}%`,
              }}
            >
              <span className="absolute left-1.5 top-1.5 rounded-full bg-[#1d2fa0] px-2 py-0.5 text-[10px] font-bold text-white">
                {plage.nbJours > 1
                  ? `${jourCourt(plage.debut)} → ${jourCourt(plage.fin)} · ${plage.nbJours} jours`
                  : jourCourt(plage.debut)}
              </span>
            </div>
          ) : null}
        </div>

        {traitsEvt.map((t) => (
          <div
            key={`evt-${t.id}-${t.debut}`}
            aria-hidden
            data-testid="trait-evenement"
            data-evenement={t.id}
            title={t.titre}
            className="pointer-events-none absolute bottom-1.5 z-[2] h-0.5 rounded-full bg-[#a63a2f]"
            style={{
              left: `${(t.debut / jours.length) * 100}%`,
              width: `${((t.fin - t.debut + 1) / jours.length) * 100}%`,
            }}
          />
        ))}

        {visibles.map((r) => {
          const barre = styleBarreResa(r, jours);
          if (!barre) return null;
          const teinte = teinteBarreCalendrier(r, jours);
          const large = jours.filter((d) => reservationCouvre(r, isoJour(d))).length >= 2;
          const sel = r.id === selectedResaId;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onReservation?.(r)}
              className={cn(
                "absolute z-[1] flex h-10 items-center gap-2 overflow-hidden rounded-lg border px-2.5 text-left",
                sel && "shadow-[0_0_0_2px_rgba(17,17,17,0.4)]",
                selectionActive && !sel && "opacity-45",
              )}
              style={{
                ...barre,
                top: 6 + (couloirs.get(r.id) ?? 0) * 44,
                backgroundColor: teinte.fond,
                borderColor: sel ? "#111111" : teinte.bord,
                opacity: sel ? 1 : teinte.fade ? 0.6 : undefined,
              }}
            >
              <span className="truncate text-xs text-ink-subtle">
                {large
                  ? `${r.voyageur} — ${dateCourtIso(r.arrivee)}>${dateCourtIso(r.depart)}`
                  : r.voyageur}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TarifsJours({
  jours,
  biens,
  ensembles,
  regles,
  sejours,
  evenements = [],
  edition = true,
  parametrages,
  coches = [],
  onCocher,
  ajustements,
  plage = null,
  promotions = [],
  resolution,
  heuresArrivee,
  datesBloquees = [],
  loyers,
  vacances = null,
  onCase,
  friseMois = false,
  maquetteAccueil = false,
  triEntete,
}: {
  /** Écarts lot 4 : périodes de bail (nuits « Ouverture BAIL ») affichées en teinte et en légende. */
  datesBloquees?: readonly DateBloqueeMo1[];
  /** Écarts lot 4 : loyer mensuel par logement (fiche lieu). */
  loyers?: Record<string, LoyerBien> | undefined;
  /** Écarts lot 4 : vacances scolaires affichées (null = non affichées). */
  vacances?: readonly VacancesPlage[] | null;
  jours: Date[];
  biens: BienMo1[];
  ensembles: EnsembleRegles[];
  regles: RegleTarif[];
  sejours: ReservationMo1[];
  evenements?: EvenementPlanning[];
  edition?: boolean;
  parametrages?: EtatParametrage;
  coches?: string[];
  onCocher?: (bienId: string) => void;
  ajustements?: AjustementsParBien;
  plage?: PlageSelection | null;
  promotions?: readonly PromotionStockee[];
  /** Écarts lot 4 : règle de résolution des promotions du compte. */
  resolution?: ResolutionPromotions;
  /** Écarts lot 4 : heure d'arrivée de chaque logement (fiche lieu), pour les délais en heures. */
  heuresArrivee?: Record<string, string>;
  onCase: (bienId: string, date: string, etendre: boolean) => void;
  /** Écarts lot 2 : un mois entier, tous les logements en lignes (cases resserrées). */
  friseMois?: boolean;
  maquetteAccueil?: boolean;
  triEntete?: { actif: boolean; basculer: () => void } | undefined;
}) {
  const loyersEnChargement = useLoyersEnChargement();
  const cles = jours.map(isoJour);
  const nuitsVacances = joursEnVacances(cles, vacances);
  const legende = construireLegendeTarifs({
    jours: cles,
    bienIds: biens.map((b) => b.id),
    datesBloquees,
    evenements,
    vacances,
    vueMois: friseMois,
  });
  return (
    <CadreGrilleCalendrier>
      {friseMois && !maquetteAccueil ? (
        // Ancienne légende de la vue Mois (TarifsMois), conservée : e2e/pilotage-gestionnaire l'attend.
        <p className="border-b border-surface-soft px-4 py-2 text-xs text-ink-muted">
          Tarifs affichés :{" "}
          {biens.length === 1 && biens[0] ? biens[0].nom : `${biens.length} logements`}.
          {edition
            ? " Cliquez une nuit, puis Maj + clic pour étendre la sélection (plusieurs logements possibles)."
            : " Consultation seule."}
        </p>
      ) : null}
      <div {...grilleJours(jours.length, friseMois)}>
        {maquetteAccueil ? (
          <div className="sticky left-0 top-0 z-[15] flex items-center justify-between gap-2 border-b border-r border-[#e3e6ef] bg-white px-3 py-2">
            <p className="text-[12px] font-bold uppercase tracking-wide text-[#646a8a]">
              LIEUX · {biens.length}
            </p>
            {triEntete ? (
              <button
                type="button"
                aria-pressed={triEntete.actif}
                onClick={triEntete.basculer}
                className="ml-auto rounded-md px-1 text-[12px] font-medium text-[#646a8a] hover:text-[#002fa7]"
              >
                {triEntete.actif ? "Ordre initial" : "A–Z"}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="sticky left-0 z-[5] border-b border-r border-line bg-white px-3 pb-2 pt-8 text-[10px] text-ink-muted">
            Bien
          </div>
        )}
        {jours.map((d) => {
          const key = isoJour(d);
          const auj = key === AUJOURD_HUI_MO1;
          const initJour = ["D", "L", "M", "M", "J", "V", "S"][d.getDay()];
          return (
            <div
              key={key}
              className={cn(
                "relative border-b border-r border-[#e3e6ef] py-1.5 text-center",
                auj && (maquetteAccueil ? "bg-[#e8eeff]" : "bg-surface"),
              )}
            >
              {maquetteAccueil ? (
                <>
                  <p className="text-[10px] uppercase leading-tight text-[#646a8a]">{initJour}</p>
                  <p className="mt-0.5 leading-tight">
                    <span
                      className={cn(
                        "inline-block rounded-[6px] px-1 text-[12px] font-bold",
                        auj ? "bg-[#002fa7] text-white" : "text-[#151a33]",
                      )}
                    >
                      {String(d.getDate()).padStart(2, "0")}
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs uppercase text-ink-muted">
                    {d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "")}
                  </p>
                  <p className="text-sm text-ink-body">{d.getDate()}</p>
                </>
              )}
              {nuitsVacances.has(key) ? (
                <span
                  aria-hidden
                  data-testid="jour-vacances"
                  className="mx-auto mt-0.5 block h-[3px] w-5 rounded-full bg-[#3aa54a]"
                />
              ) : null}
            </div>
          );
        })}
        {biens.map((bien) => {
          const nuitsBail = new Set(
            datesBloquees
              .filter((d) => d.bienId === bien.id && estNuitBail(d.motif))
              .map((d) => d.date),
          );
          const enBail = cles.some((k) => nuitsBail.has(k));
          const stocke = parametrages?.parBien[bien.id];
          const resume = resumeParametrage(parametrageDuBien(bien.baseNuit, stocke));
          return (
            <div key={bien.id} className="contents" data-ligne-tarifs={bien.id}>
              <div className="sticky left-0 z-[5] flex items-start gap-2 border-b border-r border-line bg-white px-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-ink-body">{bien.nom}</p>
                  <p className="text-[10px] text-ink-muted">Base : {bien.baseNuit} €/nuit</p>
                  {resume ? (
                    <p className="text-[10px] text-ink-muted" data-testid="resume-parametrage">
                      {resume}
                    </p>
                  ) : null}
                  {enBail ? (
                    <p className="text-[10px] text-[#3436c9]" data-testid="loyer-bail">
                      {libelleBarreBailAvecLoyer("Bail", loyers?.[bien.id], loyersEnChargement)}
                    </p>
                  ) : null}
                  <IndicateurDuree promotions={promotions} bienId={bien.id} />
                </div>
                {edition && onCocher ? (
                  <CaseLogement
                    nom={bien.nom}
                    coche={coches.includes(bien.id)}
                    onCocher={() => onCocher(bien.id)}
                  />
                ) : null}
              </div>
              {(() => {
                const prixNuits = prixOngletTarifs(
                  {
                    bien,
                    parametrage: stocke,
                    regles,
                    ensembles,
                    ajustements: ajustements?.[bien.id],
                    promotions,
                    reservations: sejours,
                    aujourdhui: AUJOURD_HUI_MO1,
                    maintenant: maintenantParisIso(),
                    resolution,
                    heureArrivee: heuresArrivee?.[bien.id],
                  },
                  cles,
                );
                return cles.map((key, indice) => {
                  const reserve = sejours.some(
                    (r) => r.bienId === bien.id && reservationCouvre(r, key),
                  );
                  // Écarts lot 4 : sur une nuit de bail, une barre pleine « Bail · X €/mois CC »
                  // remplace les prix (maquette) ; elle court sur les nuits de bail qui se suivent.
                  const bail = nuitsBail.has(key);
                  const debutBail = bail && !nuitsBail.has(cles[indice - 1] ?? "");
                  const finBail = bail && !nuitsBail.has(cles[indice + 1] ?? "");
                  let longueurBail = 0;
                  if (debutBail) {
                    while (nuitsBail.has(cles[indice + longueurBail] ?? "")) longueurBail += 1;
                  }
                  const nuit = prixNuits.get(key);
                  const choisie = caseSelectionnee(plage, { bienId: bien.id, jour: key });
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!edition}
                      aria-pressed={edition ? choisie : undefined}
                      data-case-tarif={`${bien.id}|${key}`}
                      onClick={(e) => edition && onCase(bien.id, key, e.shiftKey)}
                      aria-label={
                        bail
                          ? `${bien.nom} le ${key}, période de bail`
                          : `${bien.nom} le ${key}, ${nuit?.prix ?? "sans"} euros${reserve ? ", réservé" : ""}`
                      }
                      data-bail={bail ? "oui" : undefined}
                      className={cn(
                        "relative border-b border-r border-surface-soft text-center",
                        friseMois
                          ? cn("min-h-[64px] px-0 py-1", !bail && "overflow-hidden")
                          : "min-h-[71px] px-1 py-2",
                        choisie && "bg-[#e8ebfb] ring-2 ring-inset ring-[#9aa4e6]",
                      )}
                    >
                      <span className="absolute inset-x-0 top-0 h-2 bg-surface-soft" />
                      {bail ? (
                        <>
                          <span
                            aria-hidden
                            data-testid="barre-bail-tarifs"
                            className={cn(
                              "pointer-events-none absolute inset-y-2 left-0 right-0 border-y border-dashed border-[#6f73df] bg-[#3436c9]/[0.07]",
                              debutBail && "rounded-l-[7px] border-l",
                              finBail && "rounded-r-[7px] border-r",
                            )}
                          />
                          {debutBail ? (
                            <span
                              data-testid="libelle-bail-tarifs"
                              title={libelleBarreBailAvecLoyer(
                                "Période bail",
                                loyers?.[bien.id],
                                loyersEnChargement,
                                true,
                              )}
                              className="pointer-events-none absolute left-2 top-1/2 z-[3] -translate-y-1/2 truncate text-left text-[10px] font-semibold text-[#3436c9]"
                              style={{ width: `calc(${longueurBail} * 100% - 12px)` }}
                            >
                              {libelleBarreBailAvecLoyer(
                                "Période bail",
                                loyers?.[bien.id],
                                loyersEnChargement,
                                true,
                              )}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <span
                            className={cn(
                              "mt-2 block text-[10px] text-ink-muted",
                              friseMois && "mt-1 text-[8px] leading-tight",
                            )}
                          >
                            {reserve ? "Réservé" : ""}
                          </span>
                          <ContenuPrixNuit nuit={nuit} compact={friseMois} />
                        </>
                      )}
                      {/* Vue Mois : une barre d'événement par case (≈ 30 px) déborderait sur les
                          voisines ; le trait rouge de l'en-tête signale l'événement. */}
                      {friseMois
                        ? evenementsDuJour(evenements, bien.id, key).length > 0 && (
                            <span
                              aria-hidden
                              data-testid="trait-evenement-tarifs"
                              className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-[#a63a2f]"
                            />
                          )
                        : evenementsDuJour(evenements, bien.id, key).map((e) => (
                            <BarreEvenement key={e.id} evenement={e} />
                          ))}
                    </button>
                  );
                });
              })()}
            </div>
          );
        })}
      </div>
      {maquetteAccueil && biens.length === 0 ? (
        <p className="border-t border-[#e3e6ef] px-4 py-6 text-center text-sm text-[#646a8a]">
          Aucun logement pour le moment. Le calendrier se remplira dès qu'un bien sera enregistré.
        </p>
      ) : null}
      {maquetteAccueil ? (
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t border-[#e3e6ef] px-3.5 py-2.5 text-[12px] text-[#646a8a]">
          <span>Cliquez un prix pour créer une règle sur cette nuit</span>
          <span>Prix en gras : nuit disponible · en gris : réservée ou passée</span>
          <span className="inline-flex items-center gap-1.5">
            <i
              aria-hidden="true"
              className="inline-block size-3 rounded-[3px] border border-[#002fa7] bg-[#e3ebff]"
            />
            Bail (loyer mensuel)
          </span>
          {legende.map((el) => (
            <ElementLegendeTarifs key={el.id} element={el} />
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-4 border-t border-surface-soft px-4 py-2 text-[10px] text-ink-muted">
          <span className="flex items-center gap-1">
            <span className="size-2 rounded-sm bg-ink" /> Règle active
          </span>
          <span className="flex items-center gap-1">
            <span className="h-0.5 w-4 bg-line-strong" /> Réservé
          </span>
          {legende.map((el) => (
            <ElementLegendeTarifs key={el.id} element={el} />
          ))}
          <span className="ml-auto">
            {edition
              ? "Cliquez une nuit, puis Maj + clic pour étendre la sélection (plusieurs logements possibles)"
              : "Consultation des prix. La modification des règles demande le droit finances."}
          </span>
        </div>
      )}
    </CadreGrilleCalendrier>
  );
}

/** Écarts lot 4 : une ligne de la légende de l'onglet Tarifs (bail, événement ou vacances). */
function ElementLegendeTarifs({ element }: { element: ElementLegende }) {
  const pastille: Record<ElementLegende["teinte"], string> = {
    bail: "h-2 w-4 rounded-sm border border-dashed border-[#6f73df] bg-[#3436c9]/10",
    "evenement-trait": "h-0.5 w-4 bg-[#a63a2f]",
    "evenement-modere": "h-2 w-4 rounded-sm border border-gest-barre-bord bg-gest-barre-jaune",
    "evenement-fort": "h-2 w-4 rounded-sm border border-gest-barre-bord bg-gest-barre-verte",
    vacances: "h-0.5 w-4 bg-[#2e9a4b]",
  };
  return (
    <span
      className="flex items-center gap-1"
      data-testid="legende-tarifs-element"
      data-genre={element.genre}
    >
      <span aria-hidden className={pastille[element.teinte]} /> {element.libelle}
    </span>
  );
}

/**
 * Écarts lot 1 : la promotion « Durée du séjour » dépend de la longueur du séjour, pas de la nuit :
 * elle ne peut pas changer le prix d'une case. On l'indique sur la ligne du logement
 * (« Séjours de 7 nuits ou plus : −10 % »), et elle est appliquée au prix du séjour dans le
 * formulaire de réservation.
 */
function IndicateurDuree({
  promotions,
  bienId,
  enLigne = false,
}: {
  promotions: readonly PromotionStockee[];
  bienId: string;
  enLigne?: boolean;
}) {
  const durees = promotionsDureeDuBien(promotions, bienId);
  if (durees.length === 0) return null;
  return (
    <span
      className={cn("flex flex-wrap gap-1", enLigne ? "inline-flex" : "mt-1")}
      data-testid="promotion-duree"
    >
      {durees.map((d) => (
        <span
          key={`${d.nuitsMin}-${d.pourcentage}`}
          title="S'applique au prix du séjour entier, à partir de ce nombre de nuits"
          className={cn(
            "rounded px-1 text-[10px] font-bold",
            d.pourcentage < 0 ? "bg-[#fde4e4] text-[#b42318]" : "bg-[#dcf3e5] text-[#1a7f37]",
          )}
        >
          {libelleDuree(d)}
        </span>
      ))}
    </span>
  );
}

/**
 * Tarifs T3 : contenu d'une case de prix, calculé par le moteur (`prixOngletTarifs`) : prix,
 * ancien prix barré, puis l'étape qui l'a changé (règle, majoration du jour, ajustement).
 */
function ContenuPrixNuit({
  nuit,
  compact = false,
}: {
  nuit: ResumePrixNuit | undefined;
  compact?: boolean;
}) {
  if (!nuit) return null;
  const change = nuit.prix !== nuit.prixStandard;
  const Bloc = compact ? "p" : "span";
  return (
    <>
      <Bloc
        className={cn(
          "block text-xs font-medium text-ink",
          compact && "whitespace-nowrap text-[10px] leading-tight tracking-tight",
        )}
        data-testid="prix-nuit"
      >
        {nuit.prix === null ? (
          "—"
        ) : (
          <>
            {nuit.prix}
            {/* Vue Mois : le « € » est gardé pour les tests et lecteurs d'écran, masqué à l'écran. */}
            <span className={cn(compact && "sr-only")}>€</span>
          </>
        )}
      </Bloc>
      {change && nuit.prixStandard !== null ? (
        <Bloc className={cn("block text-[9px] text-ink-muted line-through", compact && "sr-only")}>
          {nuit.prixStandard}€
        </Bloc>
      ) : null}
      {nuit.majorationJour !== null ? (
        <Bloc
          className={cn(
            "block text-[10px] text-ink-body",
            compact && "whitespace-nowrap text-[8px] leading-tight",
          )}
          data-testid="majoration-jour"
        >
          {formaterMajoration(nuit.majorationJour)}
        </Bloc>
      ) : null}
      {nuit.ajustement !== null ? (
        <Bloc
          className={cn(
            "mx-auto mt-0.5 block w-fit rounded bg-[#e8ebfb] px-1 text-[10px] font-bold text-[#1d2fa0]",
            compact && "max-w-full overflow-hidden whitespace-nowrap px-0 text-[8px] leading-tight",
          )}
          data-testid="ajustement-nuit"
        >
          {formaterAjustement(nuit.ajustement)}
        </Bloc>
      ) : null}
      {nuit.promotion ? (
        <Bloc
          className={cn(
            "mx-auto mt-0.5 block w-fit rounded px-1 text-[10px] font-bold",
            nuit.promotion.pourcentage < 0
              ? "bg-[#fde4e4] text-[#b42318]"
              : "bg-[#dcf3e5] text-[#1a7f37]",
            compact && "max-w-full overflow-hidden whitespace-nowrap px-0 text-[8px] leading-tight",
          )}
          data-testid="promotion-nuit"
          title={`${nuit.promotion.pourcentage < 0 ? "Promotion" : "Majoration"} automatique : ${DEFINITIONS_PROMOTION[nuit.promotion.type].libelle}`}
        >
          {compact ? "" : `${DEFINITIONS_PROMOTION[nuit.promotion.type].libelle} `}
          {formaterRemise(nuit.promotion.pourcentage)}
        </Bloc>
      ) : null}
      {nuit.regle ? (
        <Bloc
          data-testid="pastille-regle"
          className={cn(
            "mt-1 flex items-center justify-between gap-1 rounded bg-surface px-1 text-[10px] text-ink-body",
            compact &&
              "mt-0.5 justify-center gap-0 overflow-hidden whitespace-nowrap px-0 text-[8px] leading-tight",
          )}
          // T4 : couleur choisie dans le panneau (teinte claire, texte inchangé pour rester lisible).
          {...(nuit.regle.couleur
            ? {
                style: {
                  backgroundColor: `${nuit.regle.couleur}59`,
                  boxShadow: `inset 3px 0 0 ${nuit.regle.couleur}`,
                },
              }
            : {})}
        >
          <span>
            {emojiType(nuit.regle.type)}{" "}
            {compact ? "" : nuit.regle.nom.includes("Week") ? "Week-end" : nuit.regle.nom}
          </span>
          <span>
            {nuit.pourcentageRegle !== null
              ? formaterMajoration(nuit.pourcentageRegle)
              : nuit.regle.modif === "montant" && typeof nuit.regle.montant === "number"
                ? `${nuit.regle.montant > 0 ? "+" : "−"}${Math.abs(nuit.regle.montant)} €`
                : "prix fixe"}
          </span>
        </Bloc>
      ) : null}
    </>
  );
}

/** Tarifs T2 : case à cocher d'un logement pour le paramétrage de l'annonce. */
function CaseLogement({
  nom,
  coche,
  onCocher,
}: {
  nom: string;
  coche: boolean;
  onCocher: () => void;
}) {
  return (
    <label className="-m-3 flex size-11 shrink-0 cursor-pointer items-center justify-center md:m-0 md:size-5">
      <input
        type="checkbox"
        checked={coche}
        onChange={onCocher}
        aria-label={`Cocher ${nom} pour le paramétrage de l'annonce`}
        className="size-4 accent-[#1d2fa0]"
      />
    </label>
  );
}

function CartesEnsembles({
  ensembles,
  regles,
  edition = true,
  onToggle,
}: {
  ensembles: EnsembleRegles[];
  regles: RegleTarif[];
  edition?: boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="grid gap-3 border-t border-surface-soft p-3 md:grid-cols-3">
      {ensembles.map((e) => {
        const items = regles.filter((r) => r.ensembleId === e.id);
        return (
          <div key={e.id} className="rounded-card border border-line p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs text-ink">{e.nom}</p>
              <button
                type="button"
                disabled={!edition}
                onClick={() => edition && onToggle(e.id)}
                className="-mx-2 -my-3.5 flex size-11 shrink-0 items-center justify-center disabled:cursor-default md:m-0 md:h-4 md:w-7"
                aria-label={e.actif ? `Désactiver ${e.nom}` : `Activer ${e.nom}`}
              >
                <span
                  className={cn(
                    "h-4 w-7 rounded-full border",
                    e.actif ? "border-ink bg-ink" : "border-line-strong bg-line",
                  )}
                >
                  <span
                    className={cn(
                      "block size-3 rounded-full bg-white",
                      e.actif ? "translate-x-3" : "translate-x-0.5",
                    )}
                  />
                </span>
              </button>
            </div>
            <p className="mt-1 text-[10px] text-ink-muted">{e.description}</p>
            <ul className="mt-2 space-y-1">
              {items.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between rounded bg-surface px-2 py-1 text-[10px]"
                >
                  <span>
                    {emojiType(r.type)} {r.nom}
                  </span>
                  <span className="text-ink-body">
                    {r.variation > 0 ? "+" : ""}
                    {r.variation}%
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
