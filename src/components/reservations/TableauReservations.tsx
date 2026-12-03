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
  Hourglass,
  KeyRound,
  LayoutGrid,
  LogIn,
  LogOut,
  ShieldCheck,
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
  filtrerReservations,
  paginerReservations,
  sejourAvecCle,
  TAILLE_PAGE_RESERVATIONS,
  trierReservations,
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

const STATUTS_TABLEAU: StatutReservationMo1[] = ["Confirmé", "En attente", "Annulé"];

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
  const [tri, setTri] = useState<{ colonne: ColonneTri; sens: SensTri } | null>(null);
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<ReservationMo1 | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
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
  const filtrees = useMemo(() => {
    const nomBien = (id: string) => biens.find((b) => b.id === id)?.nom ?? "";
    return filtrerReservations(reservations, {
      recherche: rechercheEffective,
      statut: "tout",
      statuts,
      periode,
      mois: mois === "tous" ? "tous" : `${annee}-${mois}`,
      ...(mois === "tous" ? { annee } : {}),
      calendrier: rechercheEffective.trim() === "",
      aujourdHui: AUJOURD_HUI_MO1,
      nomBien,
    });
  }, [rechercheEffective, statuts, periode, mois, annee, reservations, biens]);
  const pourCompteurs = useMemo(() => {
    const nomBien = (id: string) => biens.find((b) => b.id === id)?.nom ?? "";
    return filtrerReservations(reservations, {
      recherche: rechercheEffective,
      statut: "tout",
      statuts: STATUTS_TABLEAU,
      periode: "tous",
      mois: mois === "tous" ? "tous" : `${annee}-${mois}`,
      ...(mois === "tous" ? { annee } : {}),
      aujourdHui: AUJOURD_HUI_MO1,
      nomBien,
    });
  }, [rechercheEffective, mois, annee, reservations, biens]);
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
  const decalerMois = (sens: -1 | 1) => {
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
    setMois(AUJOURD_HUI_MO1.slice(5, 7));
    setAnnee(AUJOURD_HUI_MO1.slice(0, 4));
    setPage(1);
  };
  const legende =
    mois === "tous"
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
  const idsVisibles = visibles.map((r) => r.id);
  const toutSelectionne =
    idsVisibles.length > 0 && idsVisibles.every((id) => selection.includes(id));
  const aExporter =
    selection.length > 0 ? filtrees.filter((r) => selection.includes(r.id)) : filtrees;

  const basculerSelection = (id: string) => {
    setSelection((liste) => (liste.includes(id) ? liste.filter((x) => x !== id) : [...liste, id]));
  };

  return (
    <div className="flex min-h-0 flex-col gap-0 md:min-h-[640px] md:flex-row">
      <aside className="hidden w-[210px] shrink-0 border-r border-[#e3e6ef] px-2 md:block">
        <p className="px-2 pt-4 text-[11px] font-bold tracking-wide text-[#646a8a]">FILTRES</p>
        <div className="mt-2 space-y-0.5">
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
        <div className="mx-2 my-3 h-px bg-[#e3e6ef]" />
        <p className="px-2 text-[11px] font-bold tracking-wide text-[#646a8a]">STATUTS</p>
        <div className="mt-2 space-y-0.5">
          <FiltreLigne
            icone={ShieldCheck}
            label="Confirmé"
            compte={comptes.confirme}
            actif={statuts.includes("Confirmé")}
            onClick={() => basculerStatut("Confirmé")}
          />
          <FiltreLigne
            icone={Hourglass}
            label="En attente"
            compte={comptes.attente}
            actif={statuts.includes("En attente")}
            onClick={() => basculerStatut("En attente")}
          />
          <FiltreLigne
            icone={X}
            label="Annulé"
            compte={comptes.annule}
            actif={statuts.includes("Annulé")}
            onClick={() => basculerStatut("Annulé")}
          />
        </div>
      </aside>

      <div className="@container min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <button
            type="button"
            aria-label="Mois précédent"
            onClick={() => decalerMois(-1)}
            className="flex size-8 items-center justify-center rounded-full text-[#151a33] hover:bg-[#eff1f7]"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={revenirAujourdhui}
            className="inline-flex h-8 items-center whitespace-nowrap rounded-full border border-[#e3e6ef] px-3 text-xs font-semibold text-[#151a33]"
          >
            Aujourd'hui
          </button>
          <button
            type="button"
            aria-label="Mois suivant"
            onClick={() => decalerMois(1)}
            className="flex size-8 items-center justify-center rounded-full text-[#151a33] hover:bg-[#eff1f7]"
          >
            <ChevronRight className="size-4" />
          </button>
          <select
            aria-label="Mois"
            value={mois}
            onChange={(e) => {
              setMois(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-full border border-[#e3e6ef] bg-white px-3 text-xs text-[#151a33]"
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
              setAnnee(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-full border border-[#e3e6ef] bg-white px-3 text-xs text-[#151a33]"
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
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Statuts affichés">
            {STATUTS_TABLEAU.map((valeur) => (
              <button
                key={valeur}
                type="button"
                aria-pressed={statuts.includes(valeur)}
                onClick={() => basculerStatut(valeur)}
                className={cn(
                  "inline-flex h-8 items-center whitespace-nowrap rounded-full px-3 text-xs font-bold",
                  statuts.includes(valeur)
                    ? "bg-[#1d2fa0] text-white"
                    : "border border-[#e3e6ef] bg-white text-[#646a8a]",
                )}
              >
                {valeur}
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-col items-end gap-1">
            <p className="text-xs text-[#646a8a]">{legende}</p>
            <button
              type="button"
              aria-label={selection.length > 0 ? `Exporter (${selection.length})` : "Exporter"}
              onClick={() => {
                const lignes = [
                  "Occupant;Bien;Arrivee;Depart;Statut;Montant",
                  ...aExporter.map((r) => {
                    const bien = bienParId(r.bienId);
                    return `${r.occupant};${bien?.nom ?? r.bienId};${r.arrivee};${r.depart};${r.statut};${r.montant}`;
                  }),
                ];
                telechargerDemo("reservations-hublify.csv", lignes.join("\n"));
              }}
              className="inline-flex size-8 items-center justify-center rounded-full text-[#646a8a] hover:bg-[#eff1f7]"
            >
              <Download className="size-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 px-4 py-3 md:hidden">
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

        <div className="divide-y divide-surface-soft @min-[900px]:hidden">
          {visibles.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-[#646a8a]">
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
                className="flex w-full flex-col gap-1 px-4 py-4 text-left"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-ink">{r.occupant}</p>
                  <span
                    className={cn(
                      "inline-flex h-7 items-center rounded px-2 text-[11px]",
                      r.statut === "Confirmé"
                        ? "bg-ink text-white"
                        : r.statut === "En attente"
                          ? "bg-surface-soft text-ink-body"
                          : "border border-line text-ink-muted",
                    )}
                  >
                    {libelleStatutReservation(r.statut)}
                  </span>
                </div>
                <p className="text-xs text-ink-muted">
                  {bien?.nom} · {formatDateLongue(r.arrivee)}
                </p>
                <p className="text-sm text-ink">
                  {formatMontant(r.montant)} · {pct}% réglé
                </p>
              </button>
            );
          })}
        </div>

        <ScrollHint className="hidden @min-[900px]:block">
          <table className="w-full min-w-[880px] text-left">
            <thead>
              <tr className="border-y border-surface-soft text-xs text-ink-subtle">
                <th className="w-10 px-3 py-3 font-normal">
                  <label className="flex min-h-11 items-center md:min-h-0">
                    <input
                      type="checkbox"
                      aria-label="Tout sélectionner"
                      className="size-3.5"
                      checked={toutSelectionne}
                      onChange={() => {
                        setSelection((liste) =>
                          toutSelectionne
                            ? liste.filter((id) => !idsVisibles.includes(id))
                            : [...new Set([...liste, ...idsVisibles])],
                        );
                      }}
                    />
                  </label>
                </th>
                <EnteteTri label="Statut" colonne="statut" tri={tri} onTri={basculerTri} />
                <EnteteTri label="Propriété" colonne="propriete" tri={tri} onTri={basculerTri} />
                <th className="px-3 py-3 font-normal">Occupant</th>
                <EnteteTri label="Arrivée" colonne="arrivee" tri={tri} onTri={basculerTri} />
                <th className="px-3 py-3 font-normal tracking-[0.3px]">TYPE</th>
                <th className="px-3 py-3 font-normal">Voyageurs</th>
                <th className="px-3 py-3 font-normal">Montant</th>
                <EnteteTri label="Paiement" colonne="paiement" tri={tri} onTri={basculerTri} />
                <th className="w-10 px-3 py-3 font-normal">
                  <span className="sr-only">Ouvrir</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-[#646a8a]">
                    Aucune réservation ne correspond à ces filtres.
                  </td>
                </tr>
              )}
              {visibles.map((r) => {
                const bien = bienParId(r.bienId);
                const pct = pourcentagePaiement(r);
                return (
                  <tr
                    key={r.id}
                    className={cn(
                      "cursor-pointer border-b border-surface-soft hover:bg-surface",
                      detail?.id === r.id && "bg-surface",
                    )}
                    onClick={() => ouvrir(r)}
                  >
                    <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                      <label className="flex min-h-11 items-center md:min-h-0">
                        <input
                          type="checkbox"
                          aria-label={r.occupant}
                          className="size-3.5"
                          checked={selection.includes(r.id)}
                          onChange={() => basculerSelection(r.id)}
                        />
                      </label>
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-2">
                        {sejourAvecCle(r.type) ? (
                          <KeyRound className="size-3.5 shrink-0 text-ink" aria-hidden />
                        ) : (
                          <Home className="size-3.5 shrink-0 text-ink" aria-hidden />
                        )}
                        <span
                          className={cn(
                            "inline-flex h-[22px] items-center rounded px-2 text-[11px]",
                            r.statut === "Confirmé"
                              ? "bg-ink text-white"
                              : r.statut === "En attente"
                                ? "bg-surface-soft text-ink-body"
                                : "border border-line text-ink-muted",
                          )}
                        >
                          {r.statut}
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <p className="text-xs font-medium text-ink">{bien?.nom}</p>
                      <p className="text-[11px] text-ink-muted">{bien?.adresse}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink">{r.occupant}</td>
                    <td className="px-3 py-3">
                      <p className="text-xs text-ink">{formatDateLongue(r.arrivee)}</p>
                      <p className="text-[11px] text-ink-muted">{r.heureArrivee || "00:00"}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          "inline-flex h-[22px] items-center rounded px-2 text-[11px] font-medium",
                          r.plateforme === "Airbnb"
                            ? "bg-ink text-white"
                            : "bg-surface-soft text-ink-body",
                        )}
                      >
                        {CODE_PLATEFORME[r.plateforme] ?? r.plateforme}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-1 text-xs text-ink-body">
                        <Users className="size-2.5" />
                        {r.voyageurs}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs font-medium text-ink">
                      {formatMontant(r.montant)}
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center gap-1.5 text-xs text-ink-body">
                        <span
                          className={cn(
                            "size-2 rounded-full",
                            pct === 100 && "bg-ink-subtle",
                            pct > 0 &&
                              pct < 100 &&
                              "border border-ink-subtle bg-[linear-gradient(90deg,var(--ink-subtle)_50%,transparent_50%)]",
                            pct === 0 && "border border-ink-muted",
                          )}
                        />
                        {pct}%
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <ChevronRight className="size-3.5 text-ink-muted" aria-hidden />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollHint>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <p role="status" className="text-xs text-ink-muted">
            {tri
              ? `Tri ${tri.colonne === "propriete" ? "Propriété" : tri.colonne === "arrivee" ? "Arrivée" : tri.colonne} ${tri.sens === "asc" ? "croissant" : "décroissant"}`
              : "Sans tri"}
            {" · "}
            Page {pageCourante} sur {pages}
          </p>
          <p className="text-xs text-ink-muted">
            {attendHydrate
              ? "Chargement des réservations…"
              : `Affichage de ${filtrees.length} réservation${filtrees.length > 1 ? "s" : ""}`}
          </p>
          <nav aria-label="Pagination" className="flex items-center gap-1">
            <button
              type="button"
              disabled={pageCourante <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="h-11 rounded border border-line px-3 text-xs text-ink-body disabled:opacity-40 md:h-[30px]"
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
                  "size-11 rounded text-xs md:size-7",
                  n === pageCourante ? "bg-ink text-white" : "text-ink-body",
                )}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              disabled={pageCourante >= pages}
              onClick={() => setPage((p) => p + 1)}
              className="h-11 rounded border border-line px-3 text-xs text-ink-body disabled:opacity-40 md:h-[30px]"
            >
              Suivant
            </button>
          </nav>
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
      className="px-3 py-3 font-normal"
      aria-sort={actif ? (tri.sens === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onTri(colonne)}
        className="inline-flex items-center gap-1 text-xs text-ink-subtle"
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
