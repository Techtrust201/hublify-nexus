import { Link } from "@tanstack/react-router";
import { DetailsMission } from "@/components/dashboard/DetailsMission";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  ClipboardList,
  Eye,
  Home,
  LogIn,
  LogOut,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAuth, useDroit } from "@/auth/auth-context";
import { CreatePrestationDialog } from "@/components/dashboard/CreatePrestationDialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AnneauPaiement, CoquilleDetails } from "@/components/dashboard/CoquilleDetails";
import { DialoguePrecheckin } from "@/components/reservations/DialoguePrecheckin";
import type { MissionMo1 } from "@/data/planning-mo1";
import {
  formatDateLongue,
  formatJourCourt,
  formatJourFr,
  formatMontant,
  nuitsEntre,
  pourcentagePaiement,
} from "@/data/reservations-mo1";
import {
  detailMontantsReservation,
  lignesEncaissement,
  METHODES_PAIEMENT,
  methodeParDefaut,
  paiementViaPlateforme,
} from "@/data/v1-metier";
import {
  ajouterNotif,
  annulerReservation,
  changerStatutMission,
  enregistrerEncaissement,
  modifierMission,
  modifierReservation,
  retirerMission,
  useSession,
} from "@/data/session";
import { confirmer, toastErreur, toastOk } from "@/lib/feedback";
import {
  descriptionVisible,
  ecrireDescription,
  lireMetaPrestation,
} from "@/lib/gestionnaire-planning";
import { emettreAvoir } from "@/data/avoirs";
import {
  telechargerAvoir,
  telechargerFactureReservation,
  type DonneesAvoir,
} from "@/lib/exports-docs";
import { cn, useSessionBool } from "@/lib/utils";

export function PanneauEnDetails({
  reservationId,
  mission,
  onFermer,
}: {
  reservationId?: string | null;
  mission?: MissionMo1 | null;
  onFermer?: () => void;
}) {
  const session = useSession();
  const [onglet, setOnglet] = useState<"prestataire" | "logement" | "statut">("prestataire");
  const contenu = mission ? (
    <DetailsMission mission={mission} {...(onFermer ? { onFermer } : {})} />
  ) : (
    <PanneauReservation reservationId={reservationId} onFermer={onFermer} />
  );
  if (!onFermer) return contenu;
  if (!mission) {
    return <PanneauReservation reservationId={reservationId} onFermer={onFermer} />;
  }
  const bienId =
    mission?.bienId ?? session.reservationsDossier.find((r) => r.id === reservationId)?.bienId;
  const logement = session.biens.find((b) => b.id === bienId)?.nom || "—";
  return (
    <CoquilleDetails
      onFermer={onFermer}
      type={mission ? (mission.type === "Menage" ? "Ménage" : mission.type) : "Séjour"}
      logement={logement}
      prestataire={
        mission?.assigne && mission.assigne !== "Non assigné" ? mission.assigne : "Prestataire"
      }
      statut={mission?.statut === "terminee" ? "Validé" : "À valider"}
      onglet={onglet}
      onOnglet={setOnglet}
    >
      {onglet === "logement" ? (
        <p className="tile mb-3">
          <span className="tile-label">Nom</span>
          <span className="tile-value block">{logement}</span>
        </p>
      ) : null}
      {onglet === "statut" ? (
        <p className="mb-3 text-[0.78rem]">
          {mission?.statut === "terminee" ? "Validé." : "À valider."} Aucun historique horodaté
          n'est enregistré.
        </p>
      ) : null}
      {contenu}
    </CoquilleDetails>
  );
}

function PanneauReservation({
  reservationId,
  onFermer,
}: {
  reservationId?: string | null | undefined;
  onFermer?: (() => void) | undefined;
}) {
  const session = useSession();
  const peutMod = useDroit("mod-reservations");
  const fermerPanneau = onFermer;
  const [ouvert, setOuvert] = useSessionBool("hublify.accordeon.en-details", true);
  const [confirmer, setConfirmer] = useState(false);
  const [ajouterUpsell, setAjouterUpsell] = useState(false);
  const [saisiePaye, setSaisiePaye] = useState("");
  const [methodePaiement, setMethodePaiement] = useState<string>("Virement");
  const [referencePaiement, setReferencePaiement] = useState("");
  const [voirPrecheckin, setVoirPrecheckin] = useState(false);
  const [rembourse, setRembourse] = useState(false);
  const [rembMotif, setRembMotif] = useState("");
  const [rembMontant, setRembMontant] = useState("");
  const [rembNote, setRembNote] = useState("");
  const [ongletSejour, setOngletSejour] = useState<"prestataire" | "logement" | "statut">(
    "prestataire",
  );
  const [voirDetail, setVoirDetail] = useState(false);
  const [avoir, setAvoir] = useState<DonneesAvoir | null>(null);
  const auth = useAuth();

  const actives = useMemo(
    () => session.reservationsDossier.filter((r) => r.statut !== "Annulé"),
    [session.reservationsDossier],
  );
  const reservation = reservationId ? actives.find((r) => r.id === reservationId) : undefined;

  const catalogue = session.parametrage.upsells.filter((u) => u.actif);
  const upsellsChoisis = reservation?.upsellIds ?? [];
  const upsells = catalogue.filter((u) => upsellsChoisis.includes(u.id));
  const upsellsMontant = upsells.reduce((s, u) => s + u.prix, 0);
  const enregistrerUpsells = (ids: string[]) => {
    if (!reservation) return;
    modifierReservation(reservation.id, { upsellIds: ids });
  };

  useEffect(() => {
    if (!reservation) return;
    setSaisiePaye(String(reservation.paye));
  }, [reservation?.id, reservation?.paye]);

  useEffect(() => {
    if (!reservation) return;
    setMethodePaiement(methodeParDefaut(reservation.plateforme));
  }, [reservation?.id]);

  useEffect(() => {
    if (reservationId) setOuvert(true);
  }, [reservationId, setOuvert]);

  if (!reservation) return null;
  const bien = session.biens.find((b) => b.id === reservation.bienId);
  const pct = pourcentagePaiement(reservation);
  const nuits = nuitsEntre(reservation.arrivee, reservation.depart);
  const typeLibelle =
    reservation.type === "Location saisonnière" || !reservation.type
      ? "Saisonnière"
      : reservation.type;
  const note =
    reservation.services
      ?.filter((s) => !s.startsWith("Occupant 2 :") && !/ animaux?$/.test(s))
      .join(" · ") || session.parametrage.consignesArrivee;
  const precheckinFait = reservation.precheckinStatut === "fait";
  const viaPlateforme = paiementViaPlateforme(reservation.plateforme);
  const occupantLie = session.occupants.find(
    (o) =>
      o.nom.toLowerCase() === reservation.occupant.toLowerCase() ||
      o.email.toLowerCase() === reservation.email.toLowerCase(),
  );
  const detail = detailMontantsReservation({
    montant: reservation.montant,
    paye: reservation.paye,
    taxeSejour: reservation.taxeSejour,
    commissionMontant: reservation.commissionMontant,
    caution: reservation.caution,
    fraisMenage: reservation.fraisMenage,
    reductionPourcent: reservation.reductionPourcent,
    reductionMontant: reservation.reductionMontant,
    fraisPlateforme: reservation.fraisPlateforme,
    montantVoyageur: reservation.montantVoyageur,
    upsellsMontant,
  });
  const paiementsEnregistres = lignesEncaissement(reservation);
  const auteur = auth ? `${auth.prenom} ${auth.nom}` : "Gestionnaire";
  const encaisser = (total: number) => {
    enregistrerEncaissement(reservation.id, total, {
      methode: methodePaiement,
      reference: referencePaiement.trim(),
      ajoutePar: auteur,
    });
    setReferencePaiement("");
  };

  const reste = Math.max(0, reservation.montant - reservation.paye);
  const boutonPied = "h-8 whitespace-normal rounded-md px-2 text-[0.68rem]";

  if (onFermer) {
    return (
      <>
        <CoquilleDetails
          onFermer={onFermer}
          type={typeLibelle}
          logement={bien?.nom || "—"}
          prestataire="Prestataire"
          statut="À valider"
          onglet={ongletSejour}
          onOnglet={setOngletSejour}
          pied={
            <>
              <ActionsMissionDuSejour reservationId={reservation.id} />
              {peutMod && (
                <button
                  type="button"
                  onClick={() => setRembourse(true)}
                  className={`${boutonPied} bg-secondary`}
                >
                  Remboursement
                </button>
              )}
              {peutMod && (
                <button
                  type="button"
                  onClick={() => setConfirmer(true)}
                  className={`${boutonPied} bg-secondary`}
                >
                  Supprimer
                </button>
              )}
            </>
          }
        >
          <div className="grid grid-cols-2 gap-1.5">
            <div className="tile min-w-0">
              <p className="tile-label">Arrivée</p>
              <p className="tile-value break-normal">{formatJourCourt(reservation.arrivee)}</p>
              <p className="text-[0.68rem] font-normal">{reservation.heureArrivee || "—"}</p>
            </div>
            <div className="tile min-w-0">
              <p className="tile-label">Départ</p>
              <p className="tile-value break-normal">{formatJourCourt(reservation.depart)}</p>
              <p className="text-[0.68rem] font-normal">{reservation.heureDepart || "—"}</p>
            </div>
            <div className="tile min-w-0">
              <p className="tile-label">Réservation associée</p>
              <p className="tile-value break-normal">{reservation.occupant}</p>
            </div>
            <div className="tile min-w-0">
              <p className="tile-label">Horaire d'ouverture de la prestation</p>
              <p className="tile-value break-normal">
                {reservation.heureArrivee || "—"} – {reservation.heureDepart || "—"}
              </p>
            </div>
          </div>
          <p className="tile-label mb-1 mt-3">Occupant</p>
          <div className="inline-flex flex-col items-start">
            <div className="grid w-14 place-items-center rounded-md border border-border bg-card px-2 pb-1.5 pt-1">
              <span className="text-[0.55rem] font-semibold">—</span>
            </div>
            <span className="mt-1 text-[0.62rem] text-muted-foreground">Chambre</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <div className="tile min-w-0">
              <p className="tile-label">Nom</p>
              <p className="tile-value break-normal">{reservation.occupant}</p>
            </div>
            <div className="tile min-w-0">
              <p className="tile-label">Téléphone</p>
              <p className="tile-value break-normal">{reservation.telephone || "—"}</p>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Link to="/messagerie" className="text-[0.75rem] font-medium text-primary">
              Envoyer un message
            </Link>
            {peutMod && (
              <Link
                to="/reservations/nouveau"
                search={{ id: reservation.id }}
                className="text-[0.75rem] font-medium text-primary"
              >
                Modifier
              </Link>
            )}
          </div>
          <p className="mb-1.5 mt-4 text-[0.75rem] text-muted-foreground">Paiement du séjour</p>
          <div className="flex gap-3">
            <AnneauPaiement
              paye={reservation.paye}
              prestation={Math.max(0, reservation.montant - upsellsMontant)}
              upsells={upsellsMontant}
              reste={reste}
              total={reservation.montant}
            />
            <div className="min-w-0 flex-1 space-y-0.5 text-[0.74rem]">
              <p className="break-normal">
                Payé : {formatMontant(reservation.paye)} / {formatMontant(reservation.montant)}
              </p>
              <p className="break-normal">
                Upsells : {formatMontant(upsellsMontant)}
                <span className="italic text-muted-foreground">
                  /{formatMontant(upsellsMontant)}
                </span>
              </p>
              <button
                type="button"
                onClick={() => toastOk("Paiement par le mandataire")}
                className="h-7 rounded-md bg-secondary px-2 text-[0.68rem]"
              >
                Mandataire
              </button>
            </div>
          </div>
          <p className="mb-1.5 mt-4 text-[0.75rem] text-muted-foreground">Note Interne</p>
          <p className="tile break-normal text-[0.75rem]">{note || "—"}</p>
        </CoquilleDetails>
        <Dialog open={confirmer} onOpenChange={(o) => !o && setConfirmer(false)}>
          <DialogContent className="max-w-sm">
            <DialogTitle>Supprimer cette réservation ?</DialogTitle>
            <DialogDescription>
              {reservation.occupant} disparaît du planning et de la liste. Vous la retrouverez
              uniquement dans Supprimées.
            </DialogDescription>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmer(false)}
                className="h-9 rounded-card border border-line px-3 text-xs"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  annulerReservation(reservation.id);
                  setConfirmer(false);
                  onFermer?.();
                  toastOk("Réservation supprimée.");
                }}
                className="h-9 rounded-card bg-ink px-3 text-xs font-medium text-white"
              >
                Supprimer
              </button>
            </div>
          </DialogContent>
        </Dialog>
        <Dialog open={rembourse} onOpenChange={(o) => !o && setRembourse(false)}>
          <DialogContent className="max-w-sm">
            <DialogTitle>Remboursement</DialogTitle>
            <DialogDescription>
              Motif, montant et note. Le montant est déduit de l'encaissé.
            </DialogDescription>
            <div className="mt-3 space-y-2">
              <label className="block text-xs text-ink-muted">
                Motif *
                <input
                  value={rembMotif}
                  onChange={(e) => setRembMotif(e.target.value)}
                  className="mt-1 h-9 w-full rounded-card border border-line px-3 text-sm outline-none"
                />
              </label>
              <label className="block text-xs text-ink-muted">
                Montant *
                <input
                  value={rembMontant}
                  onChange={(e) => setRembMontant(e.target.value)}
                  inputMode="decimal"
                  className="mt-1 h-9 w-full rounded-card border border-line px-3 text-sm outline-none"
                />
              </label>
              <label className="block text-xs text-ink-muted">
                Note
                <textarea
                  value={rembNote}
                  onChange={(e) => setRembNote(e.target.value)}
                  rows={2}
                  className="mt-1 w-full rounded-card border border-line px-3 py-2 text-sm outline-none"
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRembourse(false)}
                className="h-9 rounded-card border border-line px-3 text-xs"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!rembMotif.trim()) {
                    toastErreur("Indiquez le motif du remboursement.");
                    return;
                  }
                  const montant = Number(rembMontant.replace(",", ".")) || 0;
                  if (montant <= 0) {
                    toastErreur("Indiquez un montant positif.");
                    return;
                  }
                  if (!peutMod) return;
                  const donnees = emettreAvoir({
                    reservation,
                    bien,
                    motif: rembMotif.trim(),
                    montant,
                    note: rembNote.trim(),
                    societe: auth?.orgNom,
                    signataire: auteur,
                  });
                  setAvoir(donnees);
                  setRembourse(false);
                  setRembMotif("");
                  setRembMontant("");
                  setRembNote("");
                  toastOk(`Avoir ${donnees.numero} généré.`);
                }}
                className="h-9 rounded-card bg-ink px-3 text-xs font-medium text-white"
              >
                Enregistrer
              </button>
            </div>
          </DialogContent>
        </Dialog>
        <Dialog open={Boolean(avoir)} onOpenChange={(o) => !o && setAvoir(null)}>
          <DialogContent className="max-w-sm">
            <DialogTitle>Avoir</DialogTitle>
            <DialogDescription>
              {avoir ? `Avoir n° ${avoir.numero} pour ${avoir.occupant}.` : ""}
            </DialogDescription>
            {avoir && (
              <button
                type="button"
                onClick={() => void telechargerAvoir(avoir)}
                className="mt-3 h-9 rounded-card bg-ink px-3 text-xs font-medium text-white"
              >
                Télécharger
              </button>
            )}
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <section className="mt-4 overflow-hidden rounded-card border border-line bg-white">
      {onFermer ? null : (
        <button
          type="button"
          className="flex w-full items-center justify-between border-b border-surface-soft px-4 py-3"
          onClick={() => setOuvert((o) => !o)}
        >
          <span className="flex items-center gap-2 text-sm text-ink">
            <Home className="size-4 opacity-50" />
            Détails
          </span>
          {ouvert ? (
            <ChevronUp className="size-4 text-ink-muted" />
          ) : (
            <ChevronDown className="size-4 text-ink-muted" />
          )}
        </button>
      )}
      {(ouvert || onFermer) && (
        <div className="p-4">
          <header className="flex flex-wrap items-center gap-3 border-b border-surface-soft pb-3">
            <span className="flex size-8 items-center justify-center rounded-full border border-line bg-surface-soft text-xs text-ink-body">
              {reservation.initiales}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-ink-deep">{reservation.occupant}</p>
              <p className="text-xs text-ink-muted">{bien?.nom}</p>
            </div>
            <span className="rounded border border-ink-muted bg-surface-soft px-2 py-0.5 text-xs text-ink-status">
              {typeLibelle}
            </span>
            <span className="rounded border border-ink-muted bg-surface-soft px-2 py-0.5 text-xs text-ink-status">
              {reservation.plateforme}
            </span>
            <p className="text-[10px] text-ink">N° de réservation : #{reservation.id.slice(-6)}</p>
            {occupantLie && (
              <Link
                to="/dossiers/$occupantId"
                params={{ occupantId: occupantLie.id }}
                className="inline-flex h-11 items-center rounded-card border border-line px-2 text-[11px] font-medium text-ink-body md:h-[30px]"
              >
                Fiche occupant
              </Link>
            )}
            <button
              type="button"
              onClick={() => setVoirPrecheckin(true)}
              className="inline-flex h-11 items-center gap-1.5 rounded-card border border-ink px-2.5 text-[11px] font-medium text-ink md:h-[30px]"
              aria-label={`Pré-checkin ${precheckinFait ? "fait" : "pas fait"}, voir`}
            >
              {precheckinFait ? (
                <CheckCircle2 className="size-4 text-accent-teal" />
              ) : (
                <Circle className="size-4 text-ink-muted" />
              )}
              <span>Pré-checkin {precheckinFait ? "fait" : "pas fait"}</span>
              <Eye className="size-3.5" />
            </button>
            {peutMod && (
              <button
                type="button"
                onClick={() => setConfirmer(true)}
                className="ml-auto inline-flex h-11 items-center rounded-card border border-ink bg-accent-teal px-3 text-xs font-medium text-white md:h-[30px]"
              >
                Supprimer
              </button>
            )}
          </header>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <MiniCarte
              icone={LogIn}
              label="Arrivée"
              valeur={formatDateLongue(reservation.arrivee)}
              extra={reservation.heureArrivee}
            />
            <MiniCarte label="Durée" extra={`${nuits} nuit${nuits > 1 ? "s" : ""}`} />
            <MiniCarte
              icone={LogOut}
              label="Départ"
              valeur={formatDateLongue(reservation.depart)}
              extra={reservation.heureDepart}
            />
            <MiniCarte
              label="Composition"
              valeur={`${reservation.adultes} adulte${reservation.adultes > 1 ? "s" : ""}`}
              extra={`${reservation.enfants} enfant${reservation.enfants > 1 ? "s" : ""}`}
            />
            <MiniCarte
              label="Chambre"
              extra={reservation.services?.find((s) => /lit|chambre/i.test(s)) ?? "Non renseigné"}
            />
          </div>

          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <MiniCarte
              label="E-mail"
              extra={reservation.email}
              href={`mailto:${reservation.email}`}
            />
            <MiniCarte
              label="Téléphone"
              extra={reservation.telephone}
              href={`tel:${reservation.telephone.replace(/\s+/g, "")}`}
            />
          </div>

          <div className="mt-2 rounded-card border border-surface-soft bg-surface p-3">
            <div className="flex items-center justify-between">
              <p className="text-xs text-ink-subtle">Paiement du séjour</p>
              <button
                type="button"
                onClick={() => setVoirDetail((v) => !v)}
                aria-expanded={voirDetail}
                className="inline-flex h-11 items-center rounded border border-ink-muted bg-line px-3 text-xs text-ink-status md:h-7"
              >
                Détails
              </button>
            </div>
            <p className="mt-2 text-sm text-ink">
              Payé : {formatMontant(reservation.paye)} / {formatMontant(reservation.montant)}
              <span className="ml-2 text-xs text-ink-muted">
                Caution {formatMontant(detail.caution)} · Loyer {formatMontant(detail.loyer)}
              </span>
            </p>
            {voirDetail && (
              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                <div className="rounded-card border border-line bg-white p-3">
                  <p className="text-[11px] uppercase tracking-wide text-ink-muted">
                    Répartition des frais
                  </p>
                  <dl className="mt-2 space-y-1 text-xs text-ink-body">
                    <LigneMontant label="Loyer / séjour" montant={detail.loyer} />
                    {detail.reduction > 0 && (
                      <LigneMontant
                        label={`Réduction${reservation.reductionPourcent ? ` (${reservation.reductionPourcent} %)` : ""}`}
                        montant={-detail.reduction}
                      />
                    )}
                    <LigneMontant label="Frais de ménage" montant={detail.menage} />
                    <LigneMontant
                      label="Taxes et commissions OTA"
                      montant={detail.taxe + detail.frais}
                    />
                    <LigneMontant label="Montant payé par le voyageur" montant={detail.voyageur} />
                    <LigneMontant
                      label={`Commissions gestionnaire${reservation.commissionPourcent ? ` (${reservation.commissionPourcent} %)` : ""}`}
                      montant={detail.comm}
                    />
                    <LigneMontant label="Montant net gagné" montant={detail.net} />
                    {upsells.length > 0 ? (
                      upsells.map((u) => (
                        <LigneMontant key={u.id} label={`Upsell · ${u.nom}`} montant={u.prix} />
                      ))
                    ) : (
                      <LigneMontant label="Upsells" montant={0} />
                    )}
                    <LigneMontant label="Total" montant={detail.total} fort />
                    {detail.caution > 0 && (
                      <LigneMontant label="Caution (restituable)" montant={detail.caution} />
                    )}
                  </dl>
                </div>
                <div className="rounded-card border border-line bg-white p-3">
                  <p className="text-[11px] uppercase tracking-wide text-ink-muted">
                    Paiements enregistrés · {paiementsEnregistres.length}
                  </p>
                  {paiementsEnregistres.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-muted">
                      Aucun encaissement pour l'instant.
                    </p>
                  ) : (
                    <ul className="mt-2 divide-y divide-surface-soft">
                      {paiementsEnregistres.map((p) => (
                        <li key={p.id} className="flex items-center gap-3 py-2 text-xs">
                          <span className="w-16 shrink-0 text-ink-muted">
                            {p.date ? formatJourFr(p.date) : "—"}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block break-words text-ink">{p.libelle}</span>
                            <span className="block break-words text-ink-muted">
                              {p.methode}
                              {p.reference ? ` · ${p.reference}` : ""}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[10px]",
                              p.montant < 0
                                ? "bg-chip-warning text-chip-warning-fg"
                                : "bg-chip-success text-chip-success-fg",
                            )}
                          >
                            {p.montant < 0 ? "Avoir" : "Payé"}
                          </span>
                          <span className="shrink-0 text-right font-medium text-ink">
                            {formatMontant(p.montant)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
            <p className="mt-2 text-[11px] uppercase tracking-wide text-ink-muted">
              Vérifier attribution
              {reservation.attributionCommission
                ? ` · ${reservation.attributionCommission}`
                : viaPlateforme
                  ? " · commission plateforme à ventiler"
                  : " · encaissement direct"}
            </p>
            <div className="mt-2 grid gap-2 md:grid-cols-2">
              <BarrePaiement
                label={`Payé : ${formatMontant(reservation.paye)}`}
                extra={` / ${formatMontant(reservation.montant)}`}
                pct={pct}
                couleur="bg-[#d8f3e3]"
              />
              <BarrePaiement
                label={`Services : ${formatMontant(upsellsMontant)}`}
                extra={upsellsMontant > 0 ? " (catalogue)" : " — aucun"}
                pct={upsellsMontant ? 100 : 0}
                couleur="bg-[#d8f3e3]"
              />
            </div>
            {peutMod && (
              <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,9rem)_minmax(0,9rem)_auto] sm:items-end">
                <label className="block min-w-0 text-xs text-ink-muted">
                  Montant encaissé
                  <input
                    value={saisiePaye}
                    onChange={(e) => setSaisiePaye(e.target.value)}
                    inputMode="decimal"
                    className="mt-1 h-11 w-full rounded-card border border-line bg-white px-3 text-sm text-ink outline-none md:h-9"
                  />
                </label>
                <label className="block min-w-0 text-xs text-ink-muted">
                  Méthode
                  <select
                    value={methodePaiement}
                    onChange={(e) => setMethodePaiement(e.target.value)}
                    className="mt-1 h-11 w-full rounded-card border border-line bg-white px-2 text-sm text-ink outline-none md:h-9"
                  >
                    {METHODES_PAIEMENT.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block min-w-0 text-xs text-ink-muted">
                  Référence
                  <input
                    value={referencePaiement}
                    onChange={(e) => setReferencePaiement(e.target.value)}
                    placeholder="Facultatif"
                    className="mt-1 h-11 w-full rounded-card border border-line bg-white px-3 text-sm text-ink outline-none md:h-9"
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
                      const paye = Math.max(0, Math.min(reservation.montant, Math.round(n)));
                      if (paye === reservation.paye) {
                        toastOk("Montant encaissé inchangé.");
                        return;
                      }
                      encaisser(paye);
                      toastOk(
                        paye >= reservation.montant
                          ? "Réservation soldée."
                          : `Paiement enregistré : ${formatMontant(paye)}.`,
                      );
                    }}
                    className="inline-flex h-11 items-center rounded-card border border-line px-3 text-xs font-medium text-ink-body md:h-9"
                  >
                    Enregistrer
                  </button>
                  {pct < 100 && (
                    <button
                      type="button"
                      onClick={() => {
                        encaisser(reservation.montant);
                        toastOk("Réservation soldée.");
                      }}
                      className="inline-flex h-11 items-center rounded-card bg-ink px-3 text-xs font-medium text-white md:h-9"
                    >
                      Marquer soldé
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="mt-2 rounded-card border border-surface-soft bg-surface p-3">
            <p className="text-xs text-ink-muted">Note</p>
            <p className="mt-1 text-xs text-ink-body">{note}</p>
          </div>

          <div className="mt-2 rounded-card border border-surface-soft bg-surface p-3">
            <p className="text-xs text-ink">Upsells</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {upsells.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  className="inline-flex h-11 items-center gap-1 rounded-card bg-surface-soft px-2.5 text-xs text-ink-body md:h-6"
                  onClick={() => {
                    enregistrerUpsells(upsellsChoisis.filter((id) => id !== u.id));
                    toastOk(`${u.nom} retiré.`);
                  }}
                  aria-label={`Retirer ${u.nom}`}
                >
                  {u.nom}
                  <X className="size-2.5" />
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAjouterUpsell(true)}
                className="inline-flex h-11 items-center rounded-card bg-surface-soft px-2.5 text-xs text-ink-body md:h-6"
              >
                Ajouter Upsells
              </button>
            </div>
          </div>

          <footer className="mt-3 flex flex-col gap-2 border-t border-surface-soft pt-3 sm:flex-row sm:flex-wrap sm:justify-end">
            <button
              type="button"
              onClick={() => void telechargerFactureReservation(reservation, bien?.nom)}
              className="inline-flex h-11 items-center justify-center rounded-card border border-ink bg-accent-teal px-3 text-xs font-medium text-white md:h-[30px]"
            >
              Télécharger la facture
            </button>
            {session.parametrage.afficherEdl && (
              <Link
                to="/outils/etats-des-lieux"
                className="inline-flex h-11 items-center justify-center rounded-card border border-line px-3 text-xs font-medium text-ink-body md:h-[30px]"
              >
                État des lieux
              </Link>
            )}
            {session.parametrage.afficherFichesAcces && (
              <Link
                to="/documents"
                search={{ vue: "fiches" }}
                className="inline-flex h-11 items-center justify-center rounded-card border border-line px-3 text-xs font-medium text-ink-body md:h-[30px]"
              >
                Fiche d'accès
              </Link>
            )}
            <Link
              to="/messagerie"
              className="inline-flex h-11 items-center justify-center rounded-card border border-line px-3 text-xs font-medium text-ink-body md:h-[30px]"
            >
              Envoyer un message
            </Link>
            {peutMod && (
              <button
                type="button"
                onClick={() => setRembourse(true)}
                className="inline-flex h-11 items-center justify-center rounded-card border border-line px-3 text-xs font-medium text-ink-body md:h-[30px]"
              >
                Remboursement
              </button>
            )}
            <ActionsMissionDuSejour reservationId={reservation.id} />
            {peutMod && (
              <Link
                to="/reservations/nouveau"
                search={{ id: reservation.id }}
                className="inline-flex h-11 items-center justify-center rounded-card border border-ink bg-accent-teal px-3 text-xs font-medium text-white md:h-[30px]"
              >
                Modifier la réservation
              </Link>
            )}
          </footer>
        </div>
      )}

      <Dialog open={confirmer} onOpenChange={(o) => !o && setConfirmer(false)}>
        <DialogContent className="max-w-sm">
          <DialogTitle>Supprimer cette réservation ?</DialogTitle>
          <DialogDescription>
            {reservation.occupant} disparaît du planning et de la liste. Vous la retrouverez
            uniquement dans Supprimées.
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
                fermerPanneau?.();
                toastOk("Réservation supprimée.");
              }}
              className="h-9 rounded-card bg-accent-teal px-3 text-xs font-medium text-white"
            >
              Supprimer
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={ajouterUpsell} onOpenChange={(o) => !o && setAjouterUpsell(false)}>
        <DialogContent className="max-w-sm">
          <DialogTitle>Ajouter un upsell</DialogTitle>
          <DialogDescription>Services actifs du paramétrage.</DialogDescription>
          <ul className="mt-3 space-y-2">
            {catalogue.map((u) => {
              const actif = upsellsChoisis.includes(u.id);
              return (
                <li key={u.id}>
                  <button
                    type="button"
                    disabled={actif}
                    onClick={() => {
                      enregistrerUpsells([...upsellsChoisis, u.id]);
                      setAjouterUpsell(false);
                      toastOk(`${u.nom} ajouté.`);
                    }}
                    className="flex w-full items-center justify-between rounded-card border border-line px-3 py-2 text-left text-sm disabled:opacity-40"
                  >
                    <span>{u.nom}</span>
                    <span className="text-xs text-ink-muted">{formatMontant(u.prix)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {catalogue.length === 0 && (
            <p className="mt-2 text-xs text-ink-muted">
              Aucun upsell actif. Activez-en dans Paramétrage.
            </p>
          )}
          {peutMod && (
            <Link
              to="/parametrage"
              className="mt-3 inline-block text-xs font-medium text-accent-teal"
              onClick={() => setAjouterUpsell(false)}
            >
              Gérer le catalogue
            </Link>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={rembourse} onOpenChange={(o) => !o && setRembourse(false)}>
        <DialogContent className="max-w-sm">
          <DialogTitle>Remboursement</DialogTitle>
          <DialogDescription>
            Motif, montant et note. Le montant est déduit de l'encaissé.
          </DialogDescription>
          <div className="mt-3 space-y-2">
            <label className="block text-xs text-ink-muted">
              Motif *
              <input
                value={rembMotif}
                onChange={(e) => setRembMotif(e.target.value)}
                className="mt-1 h-9 w-full rounded-card border border-line px-3 text-sm outline-none"
              />
            </label>
            <label className="block text-xs text-ink-muted">
              Montant *
              <input
                value={rembMontant}
                onChange={(e) => setRembMontant(e.target.value)}
                inputMode="decimal"
                className="mt-1 h-9 w-full rounded-card border border-line px-3 text-sm outline-none"
              />
            </label>
            <label className="block text-xs text-ink-muted">
              Note
              <textarea
                value={rembNote}
                onChange={(e) => setRembNote(e.target.value)}
                rows={2}
                className="mt-1 w-full rounded-card border border-line px-3 py-2 text-sm outline-none"
              />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRembourse(false)}
              className="h-9 rounded-card border border-line px-3 text-xs"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                if (!rembMotif.trim()) {
                  toastErreur("Indiquez le motif du remboursement.");
                  return;
                }
                const montant = Number(rembMontant.replace(",", ".")) || 0;
                if (montant <= 0) {
                  toastErreur("Indiquez un montant positif.");
                  return;
                }
                const donnees = emettreAvoir({
                  reservation,
                  bien,
                  motif: rembMotif.trim(),
                  montant,
                  note: rembNote.trim(),
                  societe: auth?.orgNom,
                  signataire: auth ? `${auth.prenom} ${auth.nom}` : undefined,
                });
                setAvoir(donnees);
                setRembourse(false);
                setRembMotif("");
                setRembMontant("");
                setRembNote("");
                toastOk(`Avoir ${donnees.numero} généré.`);
              }}
              className="h-9 rounded-card bg-ink px-3 text-xs font-medium text-white"
            >
              Confirmer
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(avoir)} onOpenChange={(o) => !o && setAvoir(null)}>
        <DialogContent className="max-w-lg">
          <DialogTitle>Avoir</DialogTitle>
          <DialogDescription>Document de remboursement à remettre au client.</DialogDescription>
          {avoir && (
            <div className="mt-3 rounded-card border border-line bg-white p-4 text-sm text-ink">
              <p className="text-center text-lg font-semibold tracking-wide">AVOIR</p>
              <div className="mt-3 flex flex-col gap-3 text-xs sm:flex-row sm:justify-between">
                <div>
                  <p className="font-medium">Client</p>
                  <p>{avoir.occupant}</p>
                  <p className="break-all">{avoir.email}</p>
                </div>
                <div className="sm:text-right">
                  <p className="font-medium">Avoir n° {avoir.numero}</p>
                  <p>Date d'émission : {formatJourFr(avoir.date)}</p>
                  <p>
                    Réf. réservation {avoir.plateforme} : {avoir.reservationId}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs">
                <span className="font-medium">Objet :</span> {avoir.motif}
              </p>
              <p className="text-xs">
                <span className="font-medium">Logement :</span> {avoir.logement}
              </p>
              <p className="text-xs">
                <span className="font-medium">Séjour :</span> du {formatDateLongue(avoir.arrivee)}{" "}
                au {formatDateLongue(avoir.depart)} ({nuits} nuit{nuits > 1 ? "s" : ""})
              </p>
              <table className="mt-3 w-full text-xs">
                <thead>
                  <tr className="bg-ink text-left text-white">
                    <th className="px-2 py-1 font-medium">Désignation</th>
                    <th className="px-2 py-1 text-center font-medium">Qté</th>
                    <th className="px-2 py-1 text-right font-medium">Montant TTC</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border border-line">
                    <td className="px-2 py-1">
                      Remboursement
                      <span className="block italic text-ink-muted">Motif : {avoir.motif}</span>
                    </td>
                    <td className="px-2 py-1 text-center">1</td>
                    <td className="px-2 py-1 text-right">{formatMontant(avoir.montant)}</td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-3 text-right font-medium">
                TOTAL AVOIR TTC {formatMontant(avoir.montant)}
              </p>
              {avoir.note && <p className="mt-3 text-xs">{avoir.note}</p>}
              <p className="mt-3 text-xs">
                Ce montant sera restitué au client via le même moyen de paiement que celui utilisé
                lors du règlement de la réservation.
              </p>
              <p className="mt-3 text-xs">
                {avoir.ville ? `Fait à ${avoir.ville}, le ` : "Fait le "}
                {new Date(`${avoir.date}T12:00:00`).toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
              <p className="mt-2 text-xs">
                Pour {avoir.societe || "Hublify"},
                {avoir.signataire && <span className="block">{avoir.signataire}</span>}
              </p>
            </div>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAvoir(null)}
              className="h-9 rounded-card border border-line px-3 text-xs"
            >
              Fermer
            </button>
            <button
              type="button"
              onClick={() => {
                if (!avoir) return;
                void telechargerAvoir(avoir);
              }}
              className="h-9 rounded-card bg-ink px-3 text-xs font-medium text-white"
            >
              Télécharger
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <DialoguePrecheckin
        reservation={reservation}
        ouvert={voirPrecheckin}
        onFermer={() => setVoirPrecheckin(false)}
      />
    </section>
  );
}

function MiniCarte({
  icone: Icone,
  label,
  valeur,
  extra,
  href,
}: {
  icone?: typeof LogIn;
  label: string;
  valeur?: string;
  extra?: string;
  href?: string;
}) {
  return (
    <div className="rounded-card border border-surface-soft bg-surface p-2.5">
      <p className="flex items-center gap-1 text-xs text-ink-muted">
        {Icone && <Icone className="size-2.5" />}
        {label}
      </p>
      {valeur && <p className="mt-1 text-xs text-ink">{valeur}</p>}
      {extra &&
        (href ? (
          <a
            href={href}
            className={cn(
              "text-xs text-accent-teal underline-offset-2 hover:underline",
              !valeur && "mt-1 block",
            )}
          >
            {extra}
          </a>
        ) : (
          <p className={cn("text-xs text-ink-subtle", !valeur && "mt-1")}>{extra}</p>
        ))}
    </div>
  );
}

function LigneMontant({
  label,
  montant,
  fort = false,
}: {
  label: string;
  montant: number;
  fort?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex justify-between gap-3",
        fort && "mt-1 border-t border-surface-soft pt-1.5 font-medium text-ink",
      )}
    >
      <dt className="min-w-0">{label}</dt>
      <dd className="shrink-0">
        {montant < 0 ? `−${formatMontant(-montant)}` : formatMontant(montant)}
      </dd>
    </div>
  );
}

function BarrePaiement({
  label,
  extra,
  pct,
  couleur,
}: {
  label: string;
  extra: string;
  pct: number;
  couleur: string;
}) {
  return (
    <div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line">
        <div
          className={cn("h-full rounded-full", couleur)}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-ink-subtle">
        {label}
        <span className="italic">{extra}</span>
      </p>
    </div>
  );
}

function ActionsMissionDuSejour({
  reservationId,
  dansCorps = false,
}: {
  reservationId: string;
  dansCorps?: boolean;
}) {
  const session = useSession();
  const missions = session.missions.filter(
    (item) => lireMetaPrestation(item.description).reservationId === reservationId,
  );
  const [choixId, setChoixId] = useState(missions[0]?.id ?? "");
  const mission = missions.find((item) => item.id === choixId) ?? missions[0];
  const poser = (patch: { marketplace?: boolean; signifiee?: boolean; envoi?: "envoyee" }) => {
    if (!mission) {
      toastOk("Aucune mission n'est associée à ce séjour.");
      return false;
    }
    const meta = lireMetaPrestation(mission.description);
    modifierMission(mission.id, {
      description: ecrireDescription(descriptionVisible(mission.description), {
        ...meta,
        ...patch,
      }),
      ...(patch.signifiee ? { statut: "en_cours" as const } : {}),
    });
    return true;
  };
  const assigneeActuel =
    mission && mission.assigne && mission.assigne !== "Non assigné" ? mission.assigne : "";
  return (
    <>
      {missions.length > 0 && (
        <label className="text-xs text-ink-muted">
          Mission concernée
          <select
            aria-label="Mission concernée"
            value={mission?.id ?? ""}
            onChange={(e) => setChoixId(e.target.value)}
            className="mt-1 h-9 rounded-card border border-line bg-white px-2 text-xs text-ink"
          >
            {missions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.titre}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="text-xs text-ink-muted">
        Modifier le prestataire
        <select
          aria-label="Modifier le prestataire"
          value={assigneeActuel}
          onChange={(e) => {
            if (!mission) {
              toastOk("Aucune mission n'est associée à ce séjour.");
              return;
            }
            const nom = e.target.value;
            const meta = lireMetaPrestation(mission.description);
            const connu = session.prestataires.some((p) => p.nom === nom);
            modifierMission(mission.id, {
              assigne: nom || "Non assigné",
              ...(connu
                ? {
                    description: ecrireDescription(descriptionVisible(mission.description), {
                      ...meta,
                      porteur: "prestataire",
                    }),
                  }
                : {}),
            });
            toastOk(nom ? `Prestataire modifié pour ${mission.titre}.` : "Prestataire retiré.");
          }}
          className="mt-1 h-9 rounded-card border border-line bg-white px-2 text-xs text-ink"
        >
          <option value="">Choisir</option>
          {assigneeActuel && !session.prestataires.some((p) => p.nom === assigneeActuel) && (
            <option value={assigneeActuel}>{assigneeActuel}</option>
          )}
          {session.prestataires.map((p) => (
            <option key={p.id} value={p.nom}>
              {p.nom}
            </option>
          ))}
        </select>
      </label>
      {!dansCorps && (
        <>
          <button
            type="button"
            onClick={() => {
              if (!mission) {
                toastOk("Aucune mission n'est associée à ce séjour.");
                return;
              }
              if (!mission.assigne || mission.assigne === "Non assigné") {
                toastErreur("Choisissez un prestataire");
                return;
              }
              if (!poser({ signifiee: true, envoi: "envoyee" })) return;
              ajouterNotif({
                titre: "Mission signifiée au prestataire",
                detail: `${mission.titre} · ${mission.assigne}`,
                href: `/missions/${mission.id}`,
              });
              toastOk(`Mission signifiée à ${mission.assigne}`);
            }}
            className="inline-flex h-11 items-center justify-center rounded-card border border-line px-3 text-xs font-medium text-ink-body md:h-[30px]"
          >
            Signifier la mission au prestataire
          </button>
          <button
            type="button"
            onClick={() => {
              poser({ marketplace: true });
              if (mission) {
                ajouterNotif({
                  titre: "Mission proposée sur la marketplace",
                  detail: mission.titre,
                  href: `/missions/${mission.id}`,
                });
                toastOk("Mission proposée sur la marketplace.");
              }
            }}
            className="inline-flex h-11 items-center justify-center rounded-card border border-line px-3 text-xs font-medium text-ink-body md:h-[30px]"
          >
            Proposer sur le Market Place
          </button>
          <button
            type="button"
            onClick={() => toastOk("Aucun rapport d'intervention n'est déposé pour cette mission.")}
            className="inline-flex h-11 items-center justify-center rounded-card border border-line px-3 text-xs font-medium text-ink-body md:h-[30px]"
          >
            Voir rapport d'intervention
          </button>
        </>
      )}
    </>
  );
}
