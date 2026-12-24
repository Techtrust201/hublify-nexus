import { Link } from "@tanstack/react-router";
import { useDroit } from "@/auth/auth-context";
import { ScrollHint } from "@/components/layout/ScrollHint";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  History,
  Home,
  KeyRound,
  LayoutGrid,
  LogIn,
  LogOut,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AUJOURD_HUI_MO1,
  CODE_PLATEFORME,
  formatDateLongue,
  formatMontant,
  libelleStatutReservation,
  nuitsEntre,
  pourcentagePaiement,
  type ReservationMo1,
  type StatutReservationMo1,
} from "@/data/reservations-mo1";
import {
  annulerReservation,
  enregistrerEncaissement,
  useSession,
  useStatutSync,
} from "@/data/session";
import { methodeParDefaut } from "@/data/v1-metier";
import {
  comptesReservations,
  finDeMois,
  paginerReservations,
  sejourAvecCle,
  TAILLE_PAGE_RESERVATIONS,
  STATUTS_COMPTEURS,
  trierReservations,
  vuesTableau,
  type ColonneTri,
  type FiltrePeriode,
  type SensTri,
} from "@/components/reservations/tableau-vue";
import { confirmer, telechargerDemo, toastErreur, toastOk } from "@/lib/feedback";
import { telechargerFactureReservation } from "@/lib/exports-docs";
import { cn } from "@/lib/utils";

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

const STATUTS_TABLEAU: StatutReservationMo1[] = [...STATUTS_COMPTEURS];

export function TableauReservations({
  focusId,
  onSelectReservation,
  recherche = "",
  onRecherche,
}: {
  focusId?: string;
  onSelectReservation?: (id: string | null) => void;
  recherche?: string;
  onRecherche?: (valeur: string) => void;
}) {
  const session = useSession();
  const sync = useStatutSync();
  const reservations = session.reservationsDossier;
  const attendHydrate =
    reservations.length === 0 && sync.etat !== "enregistre" && sync.etat !== "echec";
  const bienParId = (id: string) => session.biens.find((b) => b.id === id);
  const [rechercheInterne, setRechercheInterne] = useState("");
  const rechercheEffective = onRecherche ? recherche : rechercheInterne;
  const [statuts, setStatuts] = useState<StatutReservationMo1[]>(STATUTS_TABLEAU);
  const [periode, setPeriode] = useState<FiltrePeriode>("tous");
  const [mois, setMois] = useState(AUJOURD_HUI_MO1.slice(5, 7));
  const [annee, setAnnee] = useState(AUJOURD_HUI_MO1.slice(0, 4));
  const [plageCustom, setPlageCustom] = useState<{ debut: string; fin: string } | null>(null);
  const [tri, setTri] = useState<{ colonne: ColonneTri; sens: SensTri } | null>(null);
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<ReservationMo1 | null>(null);
  const detailLive = useMemo(
    () => (detail ? (reservations.find((r) => r.id === detail.id) ?? null) : null),
    [detail, reservations],
  );

  const focusApplique = useRef<string | null>(null);
  useEffect(() => {
    if (!focusId) {
      focusApplique.current = null;
      return;
    }
    if (focusApplique.current === focusId) return;
    const cible = reservations.find((x) => x.id === focusId);
    if (!cible) return;
    focusApplique.current = focusId;
    setRechercheInterne("");
    onRecherche?.("");
    setStatuts(cible.statut === "Annulé" ? ["Annulé"] : STATUTS_TABLEAU);
    setPeriode("tous");
    setMois(cible.arrivee.slice(5, 7));
    setAnnee(cible.arrivee.slice(0, 4));
  }, [focusId, onRecherche, reservations]);

  useEffect(() => {
    if (!focusId) return;
    const index = reservations.findIndex((x) => x.id === focusId);
    if (index < 0) return;
    const r = reservations[index]!;
    setDetail((actuel) => (actuel?.id === r.id ? actuel : r));
    setPage(Math.floor(index / TAILLE_PAGE_RESERVATIONS) + 1);
    onSelectReservation?.(r.id);
  }, [focusId, reservations, onSelectReservation]);

  const recherchePrecedente = useRef(rechercheEffective);
  useEffect(() => {
    if (recherchePrecedente.current === rechercheEffective) return;
    recherchePrecedente.current = rechercheEffective;
    setPage(1);
  }, [rechercheEffective]);

  const ouvrir = (r: ReservationMo1) => {
    setDetail(r);
    onSelectReservation?.(r.id);
  };

  const biens = session.biens;
  const { filtrees, pourCompteurs } = useMemo(() => {
    const nomBien = (id: string) => biens.find((b) => b.id === id)?.nom ?? "";
    const vues = vuesTableau(reservations, {
      recherche: rechercheEffective,
      statut: "tout",
      statuts,
      periode,
      mois: mois === "tous" ? "tous" : `${annee}-${mois}`,
      ...(mois === "tous" ? { annee } : {}),
      ...(plageCustom ? { periodeDebut: plageCustom.debut, periodeFin: plageCustom.fin } : {}),
      aujourdHui: AUJOURD_HUI_MO1,
      nomBien,
    });
    return { filtrees: vues.lignes, pourCompteurs: vues.pourCompteurs };
  }, [rechercheEffective, statuts, periode, mois, annee, plageCustom, reservations, biens]);
  const triees = useMemo(() => {
    const nomBien = (id: string) => biens.find((b) => b.id === id)?.nom ?? "";
    return trierReservations(filtrees, tri, nomBien);
  }, [filtrees, tri, biens]);
  const comptes = useMemo(
    () => comptesReservations(pourCompteurs, AUJOURD_HUI_MO1),
    [pourCompteurs],
  );

  const { page: pageCourante, pages, visibles } = paginerReservations(triees, page);

  const basculerStatut = (valeur: StatutReservationMo1) => {
    setStatuts((liste) =>
      liste.includes(valeur) ? liste.filter((s) => s !== valeur) : [...liste, valeur],
    );
    setPage(1);
  };
  const filtrerStatutUnique = (valeur: StatutReservationMo1) => {
    setStatuts((liste) => (liste.length === 1 && liste[0] === valeur ? STATUTS_TABLEAU : [valeur]));
    setPage(1);
  };
  const debutParDefaut = mois === "tous" ? `${annee}-01-01` : `${annee}-${mois}-01`;
  const finParDefaut = mois === "tous" ? `${annee}-12-31` : finDeMois(`${annee}-${mois}`);
  const decalerMois = (sens: -1 | 1) => {
    setPlageCustom(null);
    setPage(1);
    if (mois === "tous") {
      setAnnee(String(Number(annee) + sens));
      return;
    }
    let numero = Number(mois) + sens;
    let an = Number(annee);
    if (numero < 1) {
      numero = 12;
      an -= 1;
    }
    if (numero > 12) {
      numero = 1;
      an += 1;
    }
    setMois(String(numero).padStart(2, "0"));
    setAnnee(String(an));
  };
  const revenirAujourdhui = () => {
    setPlageCustom(null);
    setMois(AUJOURD_HUI_MO1.slice(5, 7));
    setAnnee(AUJOURD_HUI_MO1.slice(0, 4));
    setPage(1);
  };
  const LIBELLE_PERIODE: Record<FiltrePeriode, string> = {
    tous: "Toutes",
    en_cours: "En cours",
    a_venir: "À venir",
    departs: "Départs",
    passes: "Passés",
  };
  const legende =
    periode !== "tous"
      ? `Filtre « ${LIBELLE_PERIODE[periode]} » (tous les mois)`
      : plageCustom
        ? `Réservations présentes du ${formatDateLongue(plageCustom.debut)} au ${formatDateLongue(plageCustom.fin)}`
        : mois === "tous"
          ? `Réservations présentes en ${annee}`
          : `Réservations présentes en ${MOIS_FR[Number(mois) - 1]} ${annee}`;
  const basculerTri = (colonne: ColonneTri) => {
    setTri((actuel) => {
      if (actuel?.colonne !== colonne) return { colonne, sens: "asc" };
      if (actuel.sens === "asc") return { colonne, sens: "desc" };
      return null;
    });
    setPage(1);
  };

  return (
    <div className="grid min-h-0 grid-cols-1 overflow-hidden rounded-[14px] border border-[#e3e7f0] bg-white md:min-h-[560px] md:grid-cols-[190px_minmax(0,1fr)]">
      <aside className="hidden border-r border-[#e3e7f0] px-3 py-4 md:block">
        <p className="mb-2 ml-1.5 text-[11px] font-semibold tracking-[0.02em] text-[#667085]">
          FILTRES
        </p>
        <div className="space-y-0.5">
          <FiltreLigne
            icone={LayoutGrid}
            label="Toutes"
            compte={pourCompteurs.length}
            actif={periode === "tous"}
            onClick={() => setPeriode("tous")}
          />
          <FiltreLigne
            icone={Clock}
            label="En cours"
            compte={comptes.en_cours}
            actif={periode === "en_cours"}
            onClick={() => setPeriode("en_cours")}
          />
          <FiltreLigne
            icone={LogIn}
            label="À venir"
            compte={comptes.a_venir}
            actif={periode === "a_venir"}
            onClick={() => setPeriode("a_venir")}
          />
          <FiltreLigne
            icone={LogOut}
            label="Départs"
            compte={comptes.departs}
            actif={periode === "departs"}
            onClick={() => setPeriode("departs")}
          />
          <FiltreLigne
            icone={History}
            label="Passés"
            compte={comptes.passes}
            actif={periode === "passes"}
            onClick={() => setPeriode("passes")}
          />
        </div>
        <hr className="my-3 border-0 border-t border-[#e3e7f0]" />
        <p className="mb-2 ml-1.5 text-[11px] font-semibold tracking-[0.02em] text-[#667085]">
          STATUTS
        </p>
        <div className="space-y-0.5">
          {STATUTS_TABLEAU.map((st) => {
            const actifUnique = statuts.length === 1 && statuts[0] === st;
            const c =
              st === "Confirmé"
                ? comptes.confirme
                : st === "En attente"
                  ? comptes.attente
                  : comptes.annule;
            return (
              <button
                key={st}
                type="button"
                onClick={() => filtrerStatutUnique(st)}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-2 py-2 text-left text-[14px] text-[#0f172a] hover:bg-[#f4f6fb]",
                  actifUnique && "bg-[#f4f6fb] font-bold",
                )}
              >
                <span className="truncate">{st}</span>
                <span
                  className={cn(
                    "ml-auto rounded-[6px] px-[7px] py-[1px] text-[11px] text-[#667085]",
                    actifUnique ? "bg-white" : "bg-[#f4f6fb]",
                  )}
                >
                  {c}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="@container min-w-0 px-3.5 py-3">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[14px]">
          <button
            type="button"
            aria-label="Mois précédent"
            onClick={() => decalerMois(-1)}
            className="inline-flex h-[36px] w-[32px] cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e7f0] bg-white text-[#0f172a] hover:bg-[#f6f8fd]"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={revenirAujourdhui}
            className="inline-flex h-[36px] cursor-pointer items-center whitespace-nowrap rounded-[10px] border border-[#e3e7f0] bg-white px-3 text-[13.5px] font-medium text-[#0f172a] hover:bg-[#f6f8fd]"
          >
            Aujourd’hui
          </button>
          <button
            type="button"
            aria-label="Mois suivant"
            onClick={() => decalerMois(1)}
            className="inline-flex h-[36px] w-[32px] cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e7f0] bg-white text-[#0f172a] hover:bg-[#f6f8fd]"
          >
            <ChevronRight className="size-4" />
          </button>
          <select
            aria-label="Mois"
            value={mois}
            onChange={(e) => {
              setPlageCustom(null);
              setMois(e.target.value);
              setPage(1);
            }}
            className="h-[36px] rounded-[10px] border border-[#e3e7f0] bg-white px-2.5 text-[13.5px] text-[#0f172a]"
          >
            <option value="tous">Tous les mois</option>
            {MOIS_FR.map((nom, index) => (
              <option key={nom} value={String(index + 1).padStart(2, "0")}>
                {nom.charAt(0).toUpperCase() + nom.slice(1)}
              </option>
            ))}
          </select>
          <select
            aria-label="Année"
            value={annee}
            onChange={(e) => {
              setPlageCustom(null);
              setAnnee(e.target.value);
              setPage(1);
            }}
            className="h-[36px] rounded-[10px] border border-[#e3e7f0] bg-white px-2.5 text-[13.5px] text-[#0f172a]"
          >
            {[
              ...new Set([
                ...reservations.map((r) => Number(r.arrivee.slice(0, 4))),
                Number(AUJOURD_HUI_MO1.slice(0, 4)) - 1,
                Number(AUJOURD_HUI_MO1.slice(0, 4)),
                Number(AUJOURD_HUI_MO1.slice(0, 4)) + 1,
                Number(annee),
              ]),
            ]
              .filter((valeur) => Number.isFinite(valeur))
              .sort((a, b) => a - b)
              .map((valeur) => (
                <option key={valeur} value={String(valeur)}>
                  {valeur}
                </option>
              ))}
          </select>

          <span className="ml-1 text-[13px] text-[#667085]">Période du</span>
          <input
            type="date"
            aria-label="Début de période"
            value={plageCustom ? plageCustom.debut : debutParDefaut}
            onChange={(e) => {
              const debut = e.target.value;
              if (!debut) return;
              setPlageCustom((prev) => ({ debut, fin: prev?.fin ?? finParDefaut }));
              setPage(1);
            }}
            className="h-[36px] max-w-full rounded-[10px] border border-[#e3e7f0] bg-white px-2.5 text-[13px] text-[#0f172a]"
          />
          <span className="text-[13px] text-[#667085]">au</span>
          <input
            type="date"
            aria-label="Fin de période"
            value={plageCustom ? plageCustom.fin : finParDefaut}
            onChange={(e) => {
              const fin = e.target.value;
              if (!fin) return;
              setPlageCustom((prev) => ({ debut: prev?.debut ?? debutParDefaut, fin }));
              setPage(1);
            }}
            className="h-[36px] max-w-full rounded-[10px] border border-[#e3e7f0] bg-white px-2.5 text-[13px] text-[#0f172a]"
          />
          {plageCustom ? (
            <button
              type="button"
              title="Revenir au mois"
              aria-label="Revenir au mois"
              onClick={() => {
                setPlageCustom(null);
                setPage(1);
              }}
              className="inline-flex h-[36px] w-[32px] cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e7f0] bg-white text-[13px] text-[#0f172a] hover:bg-[#f6f8fd]"
            >
              ✕
            </button>
          ) : null}

          <div
            role="group"
            aria-label="Statuts affichés"
            className="inline-flex flex-wrap items-center gap-2"
          >
            {STATUTS_TABLEAU.map((valeur) => (
              <button
                key={valeur}
                type="button"
                aria-pressed={statuts.includes(valeur)}
                onClick={() => basculerStatut(valeur)}
                className={cn(
                  "inline-flex min-h-[38px] cursor-pointer items-center whitespace-nowrap rounded-[10px] border px-3 py-1.5 text-[14px] font-semibold transition-colors",
                  statuts.includes(valeur)
                    ? "border-[#002fa7] bg-[#002fa7] text-white"
                    : "border-[#e3e7f0] bg-white text-[#0f172a] hover:bg-[#f6f8fd]",
                )}
              >
                {valeur}
              </button>
            ))}
          </div>

          <span className="flex-1" />
          <p className="m-0 text-[12.5px] text-[#667085]">{legende}</p>
        </div>

        <div className="mb-2 flex flex-wrap gap-1.5 md:hidden">
          <FiltreLigne
            className="w-auto shrink-0"
            icone={LayoutGrid}
            label="Toutes"
            compte={pourCompteurs.length}
            actif={periode === "tous"}
            onClick={() => setPeriode("tous")}
          />
          <FiltreLigne
            className="w-auto shrink-0"
            icone={Clock}
            label="En cours"
            compte={comptes.en_cours}
            actif={periode === "en_cours"}
            onClick={() => setPeriode("en_cours")}
          />
          <FiltreLigne
            className="w-auto shrink-0"
            icone={LogIn}
            label="À venir"
            compte={comptes.a_venir}
            actif={periode === "a_venir"}
            onClick={() => setPeriode("a_venir")}
          />
          <FiltreLigne
            className="w-auto shrink-0"
            icone={LogOut}
            label="Départs"
            compte={comptes.departs}
            actif={periode === "departs"}
            onClick={() => setPeriode("departs")}
          />
          <FiltreLigne
            className="w-auto shrink-0"
            icone={History}
            label="Passés"
            compte={comptes.passes}
            actif={periode === "passes"}
            onClick={() => setPeriode("passes")}
          />
        </div>

        <div className="divide-y divide-[#eef1f8] @min-[900px]:hidden">
          {visibles.length === 0 ? (
            <p className="px-4 py-10 text-center text-[14px] text-[#667085]">
              Aucune réservation ne correspond à ces filtres.
            </p>
          ) : null}
          {visibles.map((r) => {
            const bien = bienParId(r.bienId);
            const pct = pourcentagePaiement(r);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => ouvrir(r)}
                className="flex w-full cursor-pointer flex-col gap-1 px-2 py-3.5 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[14px] font-semibold text-[#0f172a]">{r.occupant}</p>
                  <span
                    className={cn(
                      "inline-flex h-6 items-center rounded-[6px] px-2 text-[11.5px] font-semibold",
                      r.statut === "Confirmé"
                        ? "bg-[#151a33] text-white"
                        : r.statut === "En attente"
                          ? "bg-[#f4f6fb] text-[#0f172a]"
                          : "border border-[#e3e7f0] text-[#667085]",
                    )}
                  >
                    {libelleStatutReservation(r.statut)}
                  </span>
                </div>
                <p className="text-[12.5px] text-[#667085]">
                  {bien?.nom} · {formatDateLongue(r.arrivee)}
                </p>
                <p className="text-[13.5px] font-medium text-[#0f172a]">
                  {formatMontant(r.montant)} · {pct} % réglé
                </p>
              </button>
            );
          })}
        </div>

        <ScrollHint className="hidden px-2 @min-[900px]:block">
          <table className="w-full min-w-[820px] text-left">
            <thead>
              <tr className="border-b border-[#e3e6ef] bg-transparent text-[12.5px] font-bold text-[#383e5c]">
                <th className="w-9 px-2 py-3 font-bold text-[#383e5c]" aria-label="Nature" />
                <EnteteTri label="Statut" colonne="statut" tri={tri} onTri={basculerTri} />
                <EnteteTri label="Propriété" colonne="propriete" tri={tri} onTri={basculerTri} />
                <th className="px-3 py-3 font-bold text-[#383e5c]">Occupant</th>
                <EnteteTri label="Arrivée" colonne="arrivee" tri={tri} onTri={basculerTri} />
                <th className="px-3 py-3 font-bold text-[#383e5c]">Type</th>
                <th className="px-3 py-3 font-bold text-[#383e5c]">Voyageurs</th>
                <th className="px-3 py-3 text-right font-bold text-[#383e5c]">Montant</th>
                <EnteteTri label="Paiement" colonne="paiement" tri={tri} onTri={basculerTri} />
              </tr>
            </thead>
            <tbody>
              {visibles.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-3 py-8 text-left text-[14px] text-[#646a8a]">
                    {attendHydrate
                      ? "Chargement des réservations…"
                      : "Aucune réservation ne correspond à ces filtres."}
                  </td>
                </tr>
              ) : (
                visibles.map((r) => {
                  const bien = bienParId(r.bienId);
                  const pct = pourcentagePaiement(r);
                  return (
                    <tr
                      key={r.id}
                      className={cn(
                        "cursor-pointer border-b border-[#eef1f8] hover:bg-[#f8faff]",
                        detail?.id === r.id && "bg-[#f4f7ff]",
                      )}
                      onClick={() => ouvrir(r)}
                    >
                      <td
                        className="px-2 py-3 text-[#0f172a]"
                        title={sejourAvecCle(r.type) ? "Location saisonnière" : "Bail"}
                      >
                        {sejourAvecCle(r.type) ? (
                          <KeyRound className="size-4 shrink-0 text-[#475467]" aria-hidden />
                        ) : (
                          <Home className="size-4 shrink-0 text-[#475467]" aria-hidden />
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={cn(
                            "inline-flex h-[24px] items-center rounded-[6px] px-2.5 text-[11.5px] font-semibold",
                            r.statut === "Confirmé"
                              ? "bg-[#151a33] text-white"
                              : r.statut === "En attente"
                                ? "bg-[#f4f6fb] text-[#0f172a]"
                                : "border border-[#e3e7f0] text-[#667085]",
                          )}
                        >
                          {r.statut}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-[13.5px] font-semibold text-[#0f172a]">{bien?.nom}</p>
                        <p className="text-[12px] text-[#667085]">{bien?.adresse}</p>
                      </td>
                      <td className="px-3 py-3 text-[13.5px] text-[#0f172a]">{r.occupant}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <p className="text-[13.5px] text-[#0f172a]">
                          {formatDateLongue(r.arrivee)}
                        </p>
                        <p className="text-[12px] text-[#667085]">{r.heureArrivee || "00:00"}</p>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={cn(
                            "inline-flex min-h-[24px] items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold",
                            r.plateforme === "Airbnb"
                              ? "border-[#151a33] bg-[#151a33] text-white"
                              : "border-[#d8dce8] bg-white text-[#151a33]",
                          )}
                        >
                          {CODE_PLATEFORME[r.plateforme] ?? r.plateforme}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 text-[13.5px] text-[#0f172a]">
                          <Users className="size-3.5 text-[#667085]" />
                          {r.voyageurs}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right text-[13.5px] font-semibold text-[#0f172a]">
                        {formatMontant(r.montant)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 text-[13.5px] text-[#0f172a]">
                          <span
                            className="size-2 rounded-full"
                            style={{
                              backgroundColor:
                                pct >= 100 ? "#1f2433" : pct > 0 ? "#8a90a8" : "#d8dbe6",
                            }}
                          />
                          {pct} %
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </ScrollHint>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          {pages > 1 ? (
            <nav aria-label="Pagination" className="flex items-center gap-1">
              <button
                type="button"
                disabled={pageCourante <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="h-9 rounded-[8px] border border-[#e3e7f0] px-3 text-xs text-[#0f172a] disabled:opacity-40"
              >
                Précédent
              </button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-current={n === pageCourante ? "page" : undefined}
                  aria-label={`Page ${n}`}
                  onClick={() => setPage(n)}
                  className={cn(
                    "size-9 rounded-[8px] text-xs",
                    n === pageCourante ? "bg-[#002fa7] text-white" : "text-[#0f172a]",
                  )}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                disabled={pageCourante >= pages}
                onClick={() => setPage((p) => p + 1)}
                className="h-9 rounded-[8px] border border-[#e3e7f0] px-3 text-xs text-[#0f172a] disabled:opacity-40"
              >
                Suivant
              </button>
            </nav>
          ) : (
            <span />
          )}

          <button
            type="button"
            title="Exporter en CSV"
            aria-label="Exporter en CSV"
            onClick={() => {
              const lignes = [
                "Occupant;Bien;Arrivee;Depart;Statut;Montant",
                ...filtrees.map((r) => {
                  const bien = bienParId(r.bienId);
                  return `${r.occupant};${bien?.nom ?? r.bienId};${r.arrivee};${r.depart};${r.statut};${r.montant}`;
                }),
              ];
              telechargerDemo("reservations-hucasa.csv", lignes.join("\n"));
            }}
            className="inline-grid size-9 cursor-pointer place-items-center rounded-[10px] border border-[#e3e7f0] bg-white text-[#667085] hover:bg-[#f6f8fd] hover:text-[#0f172a]"
          >
            <Download className="size-4" />
          </button>
        </div>
      </div>

      {detailLive && !onSelectReservation && (
        <PanneauDetail reservation={detailLive} onFermer={() => setDetail(null)} />
      )}
    </div>
  );
}

function EnteteTri({
  label,
  colonne,
  tri,
  onTri,
}: {
  label: string;
  colonne: ColonneTri;
  tri: { colonne: ColonneTri; sens: SensTri } | null;
  onTri: (colonne: ColonneTri) => void;
}) {
  const actif = tri?.colonne === colonne;
  return (
    <th
      className="px-3 py-3 font-bold text-[#383e5c]"
      aria-sort={actif ? (tri.sens === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onTri(colonne)}
        className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#383e5c] hover:text-[#002fa7]"
      >
        {label}
        <span className="inline-flex flex-col leading-none" aria-hidden>
          <ArrowUp
            className={cn("size-2.5", actif && tri.sens === "asc" ? "text-ink" : "text-ink-muted")}
          />
          <ArrowDown
            className={cn(
              "-mt-1 size-2.5",
              actif && tri.sens === "desc" ? "text-ink" : "text-ink-muted",
            )}
          />
        </span>
      </button>
    </th>
  );
}

function FiltreLigne({
  icone: Icone,
  label,
  compte,
  actif,
  onClick,
  className,
}: {
  icone: typeof Clock;
  label: string;
  compte: number;
  actif: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={actif}
      className={cn(
        "flex h-9 w-full items-center gap-2 whitespace-nowrap rounded-[8px] px-2 text-sm",
        actif ? "bg-[#eff1f7] font-semibold text-[#151a33]" : "text-[#151a33] hover:bg-[#f7f8fc]",
        className,
      )}
    >
      <Icone className="size-3.5" />
      <span className="flex-1 text-left">{label}</span>
      <span className="ml-auto rounded-full bg-[#eff1f7] px-1.5 py-0.5 text-[11px] font-semibold text-[#646a8a]">
        {compte}
      </span>
    </button>
  );
}

function enregistrerPaiement(reservation: ReservationMo1, brut: number) {
  const paye = Math.max(0, Math.min(reservation.montant, Math.round(brut)));
  enregistrerEncaissement(reservation.id, paye, {
    methode: methodeParDefaut(reservation.plateforme),
    ajoutePar: "Gestionnaire",
  });
  toastOk(
    paye >= reservation.montant
      ? "Réservation soldée."
      : `Paiement enregistré : ${formatMontant(paye)}.`,
  );
}

function PanneauDetail({
  reservation,
  onFermer,
}: {
  reservation: ReservationMo1;
  onFermer: () => void;
}) {
  const session = useSession();
  const peutMod = useDroit("mod-reservations");
  const bien = session.biens.find((b) => b.id === reservation.bienId);
  const pct = pourcentagePaiement(reservation);
  const nuits = nuitsEntre(reservation.arrivee, reservation.depart);
  const [saisiePaye, setSaisiePaye] = useState(String(reservation.paye));
  const [confirmer, setConfirmer] = useState(false);

  useEffect(() => {
    setSaisiePaye(String(reservation.paye));
  }, [reservation.id, reservation.paye]);

  return (
    <aside className="fixed inset-y-0 right-0 z-30 flex w-full max-w-[400px] flex-col border-l border-line bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-xl">
      <header className="flex items-center justify-between border-b border-surface-soft px-5 py-4">
        <p className="text-sm text-ink">Détail réservation</p>
        <button
          type="button"
          onClick={onFermer}
          aria-label="Fermer"
          className="flex size-11 items-center justify-center md:size-8"
        >
          <X className="size-4 text-ink-muted" />
        </button>
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-5">
        <div className="flex flex-wrap gap-2">
          <span
            className={cn(
              "inline-flex h-6 items-center rounded px-2.5 text-xs",
              reservation.statut === "Confirmé"
                ? "bg-ink text-white"
                : reservation.statut === "Annulé"
                  ? "border border-line text-ink-muted"
                  : "bg-surface-soft text-ink-body",
            )}
          >
            {libelleStatutReservation(reservation.statut)}
          </span>
          {reservation.type && (
            <span className="inline-flex h-6 items-center rounded border border-line px-2 text-[11px] text-ink-body">
              {reservation.type}
            </span>
          )}
          <span className="inline-flex h-6 items-center rounded bg-ink px-2 text-[11px] text-white">
            {CODE_PLATEFORME[reservation.plateforme] ?? reservation.plateforme}
          </span>
        </div>
        <div className="rounded-card border border-surface-soft p-3">
          <p className="text-xs text-ink-muted">Logement</p>
          <p className="mt-1 text-sm text-ink">{bien?.nom}</p>
          <p className="text-xs text-ink-subtle">{bien?.adresse}</p>
        </div>
        <div className="rounded-card border border-surface-soft p-3">
          <p className="text-xs text-ink-muted">Occupant</p>
          <p className="mt-1 text-sm text-ink">{reservation.occupant}</p>
          <a
            href={`mailto:${reservation.email}`}
            className="mt-1 block text-xs text-accent-teal underline-offset-2 hover:underline"
          >
            {reservation.email}
          </a>
          <a
            href={`tel:${reservation.telephone.replace(/\s+/g, "")}`}
            className="mt-0.5 block text-xs text-accent-teal underline-offset-2 hover:underline"
          >
            {reservation.telephone}
          </a>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-card border border-surface-soft p-3">
            <p className="text-xs text-ink-muted">Check-in</p>
            <p className="mt-1 text-xs text-ink">{formatDateLongue(reservation.arrivee)}</p>
            <p className="text-[11px] text-ink-muted">{reservation.heureArrivee}</p>
          </div>
          <div className="rounded-card border border-surface-soft p-3">
            <p className="text-xs text-ink-muted">Check-out</p>
            <p className="mt-1 text-xs text-ink">{formatDateLongue(reservation.depart)}</p>
            <p className="text-[11px] text-ink-muted">{reservation.heureDepart}</p>
          </div>
        </div>
        <div className="flex gap-6 rounded-card border border-surface-soft p-3 text-xs">
          <div>
            <p className="text-ink-muted">Adultes</p>
            <p className="mt-1 text-ink">{reservation.adultes}</p>
          </div>
          <div>
            <p className="text-ink-muted">Enfants</p>
            <p className="mt-1 text-ink">{reservation.enfants}</p>
          </div>
          <div>
            <p className="text-ink-muted">Nuits</p>
            <p className="mt-1 text-ink">{nuits}</p>
          </div>
        </div>
        <div className="rounded-card border border-surface-soft p-3">
          <p className="text-xs text-ink-muted">Paiement</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-sm text-ink">{formatMontant(reservation.montant)}</span>
            <span className="text-xs text-ink-subtle">{pct}% réglé</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-soft">
            <div className="h-full rounded-full bg-ink" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-xs text-ink-subtle">
            <span>Réglé : {formatMontant(reservation.paye)}</span>
            <span>Reste : {formatMontant(reservation.montant - reservation.paye)}</span>
          </div>
          {peutMod && reservation.statut !== "Annulé" && (
            <div className="mt-3 space-y-2">
              <label className="block text-xs text-ink-muted">
                Montant encaissé
                <input
                  value={saisiePaye}
                  onChange={(e) => setSaisiePaye(e.target.value)}
                  inputMode="decimal"
                  className="mt-1 h-11 w-full rounded-card border border-line px-3 text-sm text-ink outline-none md:h-9"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const n = Number(saisiePaye.replace(",", "."));
                    if (Number.isNaN(n)) {
                      toastErreur("Indiquez un montant valide.");
                      return;
                    }
                    enregistrerPaiement(reservation, n);
                  }}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-card border border-line px-3 text-xs font-medium text-ink-body md:h-9"
                >
                  Enregistrer
                </button>
                {pct < 100 && (
                  <button
                    type="button"
                    onClick={() => enregistrerPaiement(reservation, reservation.montant)}
                    className="inline-flex h-11 flex-1 items-center justify-center rounded-card bg-ink px-3 text-xs font-medium text-white md:h-9"
                  >
                    Marquer soldé
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      <footer className="flex flex-col gap-2 border-t border-surface-soft px-5 py-4 sm:flex-row sm:flex-wrap">
        {peutMod && (
          <Link
            to="/reservations/nouveau"
            search={{ id: reservation.id }}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-card border border-ink bg-accent-teal px-3 text-sm font-medium text-white md:h-[34px]"
          >
            Modifier
          </Link>
        )}
        <button
          type="button"
          onClick={() => void telechargerFactureReservation(reservation, bien?.nom)}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-card bg-accent-teal px-3 text-sm font-medium text-white md:h-[34px]"
        >
          Télécharger la facture
        </button>
        {session.parametrage.afficherEdl && (
          <Link
            to="/outils/etats-des-lieux"
            className="inline-flex h-11 flex-1 items-center justify-center rounded-card border border-line px-3 text-sm font-medium text-ink-body md:h-[34px]"
          >
            État des lieux
          </Link>
        )}
        {session.parametrage.afficherFichesAcces && (
          <Link
            to="/documents"
            search={{ vue: "fiches" }}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-card border border-line px-3 text-sm font-medium text-ink-body md:h-[34px]"
          >
            Fiche d'accès
          </Link>
        )}
        {peutMod && reservation.statut !== "Annulé" && (
          <button
            type="button"
            onClick={() => setConfirmer(true)}
            className="inline-flex h-11 flex-1 items-center justify-center rounded-card border border-line px-3 text-sm font-medium text-ink-body md:h-[34px]"
          >
            Supprimer
          </button>
        )}
      </footer>
      <Dialog open={confirmer} onOpenChange={(o) => !o && setConfirmer(false)}>
        <DialogContent className="max-w-sm">
          <DialogTitle>Supprimer cette réservation ?</DialogTitle>
          <DialogDescription>
            {reservation.occupant} disparaît du planning et de la liste. Vous la retrouverez
            uniquement dans Annulé.
          </DialogDescription>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmer(false)}
              className="h-9 rounded-card border border-line px-3 text-xs text-ink-body"
            >
              Garder
            </button>
            <button
              type="button"
              onClick={() => {
                annulerReservation(reservation.id);
                setConfirmer(false);
                onFermer();
                toastOk("Réservation supprimée.");
              }}
              className="h-9 rounded-card bg-accent-teal px-3 text-xs font-medium text-white"
            >
              Supprimer
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </aside>
  );
}
