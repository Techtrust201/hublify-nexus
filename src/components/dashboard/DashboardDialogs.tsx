import { decalerJour } from "@/lib/poignees-periode";
import {
  Calendar,
  CheckCircle,
  ClipboardList,
  MapPin,
  Maximize2,
  Plus,
  SlidersHorizontal,
  Tag,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  AUJOURD_HUI_MO1,
  ENSEMBLES_MO1,
  TYPES_REGLE,
  emojiType,
  libelleStatut,
  type EnsembleRegles,
  type EvenementMo1,
  type ImpactEvenement,
  type LoyerMo1,
  type MissionMo1,
  type RegleTarif,
  type StatutPastille,
  type TypeModifTarif,
  type TypeRegle,
} from "@/data/planning-mo1";

function jourLocalIso() {
  return AUJOURD_HUI_MO1;
}
import { useSession } from "@/data/session";
import { nuitsEntre } from "@/data/reservations-mo1";
import { telechargerQuittanceLoyer } from "@/lib/exports-docs";
import { toastOk } from "@/lib/feedback";
import {
  descriptionVisible,
  facturationPrestation,
  lireMetaPrestation,
  lirePortee,
  noterPortee,
} from "@/lib/gestionnaire-planning";
import { cn } from "@/lib/utils";

export function MissionsPlusPopover({
  bienNom,
  dateLabel,
  missions,
  onChoisir,
  onAjouter,
}: {
  bienNom: string;
  dateLabel: string;
  missions: MissionMo1[];
  onChoisir: (m: MissionMo1) => void;
  onAjouter?: (() => void) | undefined;
}) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOuvert(true);
        }}
        className="flex h-11 w-full items-center gap-1 px-1 text-left text-[10px] font-medium text-ink-muted md:h-[19px]"
      >
        <Maximize2 className="size-[9px] shrink-0" />+{missions.length - 1} voir plus
      </button>
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent className="max-w-[400px] gap-0 overflow-hidden rounded-card border border-line bg-white p-0 shadow-lg">
          <div className="flex items-start justify-between border-b border-surface-soft px-4 py-3">
            <div>
              <DialogTitle className="text-sm font-medium text-ink">{bienNom}</DialogTitle>
              <DialogDescription className="text-xs text-ink-muted">
                {dateLabel} · {missions.length} mission{missions.length > 1 ? "s" : ""}
              </DialogDescription>
            </div>
          </div>
          <ul className="max-h-[360px] overflow-y-auto">
            {missions.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => {
                    setOuvert(false);
                    onChoisir(m);
                  }}
                  className="flex w-full items-start gap-3 border-b border-surface-soft px-4 py-3 text-left last:border-b-0 hover:bg-surface"
                >
                  <span className="text-base leading-6">{m.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-ink">{m.titre}</span>
                      <span
                        className={cn(
                          "rounded border px-1.5 py-0.5 text-[10px]",
                          m.statut === "en_cours"
                            ? "border-line-strong text-ink-body"
                            : m.statut === "terminee"
                              ? "border-line text-ink-muted line-through"
                              : "border-line-strong text-ink-body",
                        )}
                      >
                        {libelleStatut(m.statut)}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-muted">
                      {m.heure} · {m.assigne}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2 border-t border-surface-soft px-4 py-3">
            {onAjouter ? (
              <button
                type="button"
                onClick={() => {
                  setOuvert(false);
                  onAjouter();
                }}
                className="inline-flex h-[30px] items-center gap-1 rounded border border-line bg-white px-3 text-xs font-medium text-ink-body"
              >
                <Plus className="size-3" />
                Ajouter une prestation
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => setOuvert(false)}
              className="h-[30px] rounded border border-line-strong px-4 text-xs font-medium text-ink-body"
            >
              Fermer
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function MissionInfoDialog({
  mission,
  bienNom,
  ouvert,
  onFermer,
  onStatut,
  onModifier,
  onSupprimer,
}: {
  mission: MissionMo1 | null;
  bienNom: string;
  ouvert: boolean;
  onFermer: () => void;
  onStatut?: (id: string, statut: StatutPastille) => void;
  onModifier?: (m: MissionMo1) => void;
  onSupprimer?: (m: MissionMo1) => void;
}) {
  const [details, setDetails] = useState(false);

  if (!mission) return null;

  return (
    <Dialog
      open={ouvert}
      onOpenChange={(o) => {
        if (!o) {
          setDetails(false);
          onFermer();
        }
      }}
    >
      <DialogContent
        className={cn(
          "gap-0 overflow-hidden rounded-card border border-line bg-white p-0 shadow-lg",
          details ? "max-h-[90vh] max-w-[448px] overflow-y-auto" : "max-w-[440px]",
        )}
      >
        {details ? (
          <DetailsMissionPanel mission={mission} onFermer={onFermer} />
        ) : (
          <>
            <div className="flex items-center gap-2 border-b border-surface-soft px-5 py-4">
              <ClipboardList className="size-4 text-ink-body" />
              <DialogTitle className="text-sm font-medium text-ink">
                Détail de la mission
              </DialogTitle>
            </div>
            <div className="px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-base text-ink">{mission.titre}</p>
                  <p className="mt-1 text-xs text-ink-subtle">
                    {mission.emoji} {mission.type === "Menage" ? "Ménage" : mission.type}
                  </p>
                </div>
                <span className="rounded border border-line-strong px-2 py-1 text-xs text-ink-body">
                  {libelleStatut(mission.statut)}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-card border border-surface-soft p-2.5">
                  <p className="text-xs text-ink-muted">Bien</p>
                  <p className="mt-1 text-xs text-ink">{bienNom}</p>
                </div>
                <div className="rounded-card border border-surface-soft p-2.5">
                  <p className="text-xs text-ink-muted">Date & heure</p>
                  <p className="mt-1 text-xs text-ink">
                    {new Date(mission.date + "T12:00:00").toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "long",
                    })}{" "}
                    · {mission.heure}
                  </p>
                </div>
                <div className="col-span-2 rounded-card border border-surface-soft p-2.5">
                  <p className="text-xs text-ink-muted">Assigné à</p>
                  <p className="mt-1 text-xs text-ink">{mission.assigne}</p>
                </div>
              </div>
              <div className="mt-2 rounded-card border border-surface-soft p-2.5">
                <p className="text-xs text-ink-muted">Description</p>
                <p className="mt-1 text-xs leading-5 text-ink-body">
                  {descriptionVisible(mission.description) || "Aucune consigne."}
                </p>
                <p className="mt-2 text-xs text-ink-subtle">
                  {facturationPrestation(lireMetaPrestation(mission.description)).libelle}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-surface-soft px-5 py-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setDetails(true)}
                  className="inline-flex h-11 items-center rounded border border-line-strong bg-white px-3 text-xs font-medium text-ink-body md:h-[30px]"
                >
                  Prestations et montants
                </button>
                <Link
                  to="/missions/$missionId"
                  params={{ missionId: mission.id }}
                  onClick={onFermer}
                  className="inline-flex h-11 items-center rounded border border-line-strong bg-white px-3 text-xs font-medium text-ink-body md:h-[30px]"
                >
                  Plus de détails
                </Link>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                {onModifier && (
                  <button
                    type="button"
                    onClick={() => onModifier(mission)}
                    className="h-11 rounded border border-line px-3 text-xs font-medium text-ink-body md:h-[30px]"
                  >
                    Modifier
                  </button>
                )}
                {onSupprimer && (
                  <button
                    type="button"
                    onClick={() => onSupprimer(mission)}
                    className="h-11 rounded border border-line px-3 text-xs font-medium text-ink-body md:h-[30px]"
                  >
                    Supprimer
                  </button>
                )}
                {onStatut && mission.statut !== "terminee" && (
                  <button
                    type="button"
                    onClick={() =>
                      onStatut(mission.id, mission.statut === "a_faire" ? "en_cours" : "terminee")
                    }
                    className="h-11 rounded bg-ink px-3 text-xs font-medium text-white md:h-[30px]"
                  >
                    {mission.statut === "a_faire" ? "Démarrer" : "Terminer"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onFermer}
                  className="h-11 rounded border border-line-strong bg-white px-4 text-xs font-medium text-ink-body md:h-[30px]"
                >
                  Fermer
                </button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function DetailsMissionPanel({ mission, onFermer }: { mission: MissionMo1; onFermer: () => void }) {
  const [ouvert, setOuvert] = useState({ desc: true, periode: true });
  const meta = lireMetaPrestation(mission.description);
  const facture = facturationPrestation(meta);
  const consigne = descriptionVisible(mission.description) || "Aucune consigne.";
  const inclus = [
    meta.menage ? "Ménage" : null,
    meta.linge ? "Linge" : null,
    meta.consommable ? "Consommables" : null,
  ].filter(Boolean);
  const date = new Date(`${mission.date}T12:00:00`).toLocaleDateString("fr-FR");
  return (
    <div>
      <div className="flex items-start justify-between px-4 pt-4">
        <div>
          <DialogTitle className="text-lg font-medium text-ink">{mission.titre}</DialogTitle>
          <p className="text-sm text-ink-muted">{mission.id}</p>
        </div>
        <button type="button" onClick={onFermer} aria-label="Fermer" className="text-ink-muted">
          <X className="size-4" />
        </button>
      </div>
      <DialogDescription className="px-4 pt-2 text-sm text-ink-subtle">
        Prestations, tarif et période de cette mission
      </DialogDescription>
      <div className="mx-auto mt-3 flex h-[29px] w-[305px] items-center justify-center rounded-full bg-surface-soft text-xs text-ink-body">
        {libelleStatut(mission.statut)}
      </div>
      <button
        type="button"
        className="mt-4 flex w-full items-center justify-between border-t border-surface-soft px-4 py-4 text-left"
        onClick={() => setOuvert((o) => ({ ...o, desc: !o.desc }))}
        aria-expanded={ouvert.desc}
      >
        <span className="text-base text-ink">Descriptions</span>
        <span className="text-ink-muted">{ouvert.desc ? "▲" : "▼"}</span>
      </button>
      {ouvert.desc && (
        <div className="space-y-3 px-4 pb-4 text-sm">
          <p className="text-ink">Prestations et services</p>
          <p className="text-xs text-ink-body">{consigne}</p>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-ink-muted">Type</p>
              <p className="text-ink">{meta.typeLibre || mission.type}</p>
            </div>
            <div>
              <p className="text-ink-muted">Tarif facturé</p>
              <p className="text-ink">
                {facture.montant != null ? `${facture.montant.toLocaleString("fr-FR")} €` : "—"}
              </p>
            </div>
            <div>
              <p className="text-ink-muted">Déjà réglé au prestataire</p>
              <p className="text-ink">{(meta.payePrestataire ?? 0).toLocaleString("fr-FR")} €</p>
            </div>
            <div>
              <p className="text-ink-muted">Inclus</p>
              <p className="text-ink">{inclus.length > 0 ? inclus.join(", ") : "Non précisé"}</p>
            </div>
          </div>
          <p className="text-xs text-ink-muted">{facture.libelle}</p>
        </div>
      )}
      <button
        type="button"
        className="flex w-full items-center justify-between border-t border-surface-soft px-4 py-4 text-left"
        onClick={() => setOuvert((o) => ({ ...o, periode: !o.periode }))}
        aria-expanded={ouvert.periode}
      >
        <span className="text-base text-ink">Période de la prestation</span>
        <span className="text-ink-muted">{ouvert.periode ? "▲" : "▼"}</span>
      </button>
      {ouvert.periode && (
        <div className="grid grid-cols-2 gap-3 px-4 pb-6 text-xs">
          <div>
            <p className="text-ink-muted">Réalisée par</p>
            <p className="mt-1 text-ink">{mission.assigne || "Non assigné"}</p>
          </div>
          <div>
            <p className="text-ink-muted">Date</p>
            <p className="mt-1 text-ink">{date}</p>
          </div>
          <div>
            <p className="text-ink-muted">Horaire</p>
            <p className="mt-1 text-ink">
              {meta.plageDebut && meta.plageFin
                ? `${meta.plageDebut} – ${meta.plageFin}`
                : mission.heure}
            </p>
          </div>
          <div>
            <p className="text-ink-muted">Mission</p>
            <p className="mt-1 text-ink">{mission.titre}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function QuittanceDialog({
  loyer,
  ouvert,
  onFermer,
  onConfirmer,
  saisirMontant = false,
  viaPlateforme = false,
}: {
  loyer: LoyerMo1 | null;
  ouvert: boolean;
  onFermer: () => void;
  onConfirmer: (montant: number) => void;
  saisirMontant?: boolean;
  viaPlateforme?: boolean;
}) {
  const [montant, setMontant] = useState(String(loyer?.montant ?? 0));
  useEffect(() => {
    setMontant(String(loyer?.montant ?? 0));
  }, [loyer?.id, loyer?.montant]);
  if (!loyer) return null;
  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="max-w-xl gap-0 rounded-card border border-line bg-white p-0 shadow-lg">
        <div className="flex items-start justify-between gap-3 px-6 pt-6">
          <DialogTitle className="text-base font-medium text-ink">
            Générer un reçu ou une quittance
          </DialogTitle>
          <button type="button" onClick={onFermer} className="text-sm text-ink-muted">
            Annuler
          </button>
        </div>
        <p className="px-6 pt-2 text-xs text-ink-muted">
          Vérifiez les informations puis enregistrez votre document, le destinataire sera informé
          d'un nouveau document disponible dans son espace.
          {viaPlateforme ? " Paiement reçu via la plateforme." : ""}
        </p>
        <div className="grid gap-3 px-6 py-4 sm:grid-cols-2">
          <label className="text-xs text-ink-muted">
            Bailleur — Nom complet
            <input
              readOnly
              value="Hublify"
              className="mt-1 h-10 w-full rounded-xl border border-line px-3 text-sm text-ink"
            />
          </label>
          <label className="text-xs text-ink-muted">
            Bailleur — Adresse
            <input
              readOnly
              value={loyer.bienNom}
              className="mt-1 h-10 w-full rounded-xl border border-line px-3 text-sm text-ink"
            />
          </label>
          <label className="text-xs text-ink-muted">
            Locataire — Nom complet
            <input
              readOnly
              value={loyer.locataire}
              className="mt-1 h-10 w-full rounded-xl border border-line px-3 text-sm text-ink"
            />
          </label>
          <label className="text-xs text-ink-muted">
            Locataire — Adresse du bien
            <input
              readOnly
              value={loyer.bienNom}
              className="mt-1 h-10 w-full rounded-xl border border-line px-3 text-sm text-ink"
            />
          </label>
          <label className="text-xs text-ink-muted">
            Loyer nu (€)
            <input
              value={montant}
              onChange={(e) => setMontant(e.target.value)}
              inputMode="decimal"
              readOnly={!saisirMontant}
              className="mt-1 h-10 w-full rounded-xl border border-line px-3 text-sm text-ink outline-none"
            />
          </label>
          <label className="text-xs text-ink-muted">
            Charges / Provisions (€)
            <input
              readOnly
              value="0"
              className="mt-1 h-10 w-full rounded-xl border border-line px-3 text-sm text-ink"
            />
          </label>
          <label className="text-xs text-ink-muted">
            Mois concerné
            <input
              readOnly
              value={loyer.echeance}
              className="mt-1 h-10 w-full rounded-xl border border-line px-3 text-sm text-ink"
            />
          </label>
          <label className="text-xs text-ink-muted">
            Fait à
            <input
              readOnly
              value="PARIS"
              className="mt-1 h-10 w-full rounded-xl border border-line px-3 text-sm text-ink"
            />
          </label>
        </div>
        <div className="mx-6 rounded-2xl border border-line bg-surface-soft p-4 text-xs text-ink-body">
          <p className="text-[10px] uppercase tracking-wide text-ink-muted">Aperçu</p>
          <p className="mt-3 text-center">Quittance de loyer — {loyer.echeance}</p>
          <p className="mt-2">Loyer nu : {Number(montant.replace(",", ".")) || loyer.montant} €</p>
          <p className="text-right font-medium text-ink">
            Total : {Number(montant.replace(",", ".")) || loyer.montant} €
          </p>
        </div>
        <div className="flex flex-wrap justify-between gap-2 px-6 py-4">
          <button
            type="button"
            onClick={() => {
              const valeur = Number(montant.replace(",", ".")) || loyer.montant;
              void telechargerQuittanceLoyer({ ...loyer, montant: valeur }).then(() =>
                toastOk("Aperçu PDF téléchargé. La quittance n'est pas encore enregistrée."),
              );
            }}
            className="inline-flex h-11 items-center gap-2 rounded-full border border-line px-4 text-sm"
          >
            Aperçu PDF
          </button>
          <button
            type="button"
            onClick={() => onConfirmer(Number(montant.replace(",", ".")) || loyer.montant)}
            className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-white"
          >
            Enregistrer
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CreateEventDialog({
  ouvert,
  onFermer,
  onCreer,
  debutInitial,
  finInitiale,
  bienInitial,
}: {
  ouvert: boolean;
  onFermer: () => void;
  onCreer: (e: EvenementMo1) => void;
  debutInitial?: string | undefined;
  /** Dernier jour d'une plage sélectionnée (inclus). Par défaut, le jour de début. */
  finInitiale?: string | undefined;
  bienInitial?: string | undefined;
}) {
  const session = useSession();
  const [nom, setNom] = useState("");
  const [lieu, setLieu] = useState("");
  const [debut, setDebut] = useState("");
  const [fin, setFin] = useState("");
  const [impact, setImpact] = useState<ImpactEvenement>("Impact modéré");
  const [biens, setBiens] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!ouvert) return;
    if (debutInitial) {
      setDebut(debutInitial);
      setFin(finInitiale && finInitiale >= debutInitial ? finInitiale : debutInitial);
    }
    if (bienInitial) setBiens([bienInitial]);
  }, [ouvert, debutInitial, finInitiale, bienInitial]);

  const reset = () => {
    setNom("");
    setLieu("");
    setDebut("");
    setFin("");
    setImpact("Impact modéré");
    setBiens([]);
    setNotes("");
  };

  return (
    <Dialog
      open={ouvert}
      onOpenChange={(o) => {
        if (!o) {
          reset();
          onFermer();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-[720px] overflow-y-auto rounded-card border border-line bg-white p-6">
        <DialogTitle className="text-sm font-medium text-ink">Créer un événement</DialogTitle>
        <div className="space-y-4">
          <label className="block">
            <span className="text-sm text-ink">Nom de l'événement *</span>
            <input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="Ex: Festival de Jazz, Marathon, Salon professionnel..."
              className="mt-2 h-[42px] w-full rounded-card border border-line px-4 text-sm text-ink outline-none placeholder:text-ink-muted"
            />
          </label>
          <label className="block">
            <span className="flex items-center gap-2 text-sm text-ink">
              <MapPin className="size-4" />
              Localisation
            </span>
            <input
              value={lieu}
              onChange={(e) => setLieu(e.target.value)}
              placeholder="Ex: Paris 15ème, Lyon Centre..."
              className="mt-2 h-[42px] w-full rounded-card border border-line px-4 text-sm text-ink outline-none placeholder:text-ink-muted"
            />
            <p className="mt-2 text-xs text-ink-muted">
              Indiquez où se déroule l'événement pour calculer l'impact sur vos biens.
            </p>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="flex items-center gap-2 text-sm text-ink">
                <Calendar className="size-4" />
                Date de début *
              </span>
              <input
                type="date"
                value={debut}
                onChange={(e) => setDebut(e.target.value)}
                className="mt-2 h-[42px] w-full rounded-card border border-line px-4 text-sm text-ink outline-none"
              />
            </label>
            <label className="block">
              <span className="flex items-center gap-2 text-sm text-ink">
                <Calendar className="size-4" />
                Date de fin
              </span>
              <input
                type="date"
                value={fin}
                onChange={(e) => setFin(e.target.value)}
                className="mt-2 h-[42px] w-full rounded-card border border-line px-4 text-sm text-ink outline-none"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-sm text-ink">Type d'impact</span>
            <select
              value={impact}
              onChange={(e) => setImpact(e.target.value as ImpactEvenement)}
              className="mt-2 h-[41px] w-full rounded-card border border-line bg-white px-4 text-sm text-ink outline-none"
            >
              <option>Fort impact</option>
              <option>Impact modéré</option>
              <option>Opportunité</option>
            </select>
          </label>
          <fieldset>
            <legend className="text-sm text-ink">Propriétés concernées</legend>
            <div className="mt-3 space-y-2 rounded-card border border-line p-4">
              {(session.biens.length
                ? session.biens.map((b) => b.nom)
                : ["Aucun bien pour l'instant"]
              ).map((nomBien) => (
                <label
                  key={nomBien}
                  className="flex min-h-11 items-center gap-2 text-sm text-ink md:min-h-0"
                >
                  <input
                    type="checkbox"
                    checked={biens.includes(nomBien)}
                    onChange={() =>
                      setBiens((l) =>
                        l.includes(nomBien) ? l.filter((x) => x !== nomBien) : [...l, nomBien],
                      )
                    }
                    className="size-4 rounded border-line-strong"
                  />
                  {nomBien}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-muted">
              Sélectionnez les propriétés qui pourraient être impactées.
            </p>
          </fieldset>
          <label className="block">
            <span className="text-sm text-ink">Description / Notes</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Décrivez l'impact potentiel de cet événement sur vos propriétés..."
              className="mt-2 h-[114px] w-full resize-none rounded-card border border-line px-4 py-2 text-sm text-ink outline-none placeholder:text-ink-muted"
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="min-w-0 max-w-[309px] text-xs text-ink-muted">
            💡 Les événements vous aident à anticiper les variations de demande.
          </p>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button
              type="button"
              onClick={onFermer}
              className="h-9 rounded-card border border-line-strong px-4 text-sm text-ink-body"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={!nom.trim() || !debut}
              onClick={() => {
                onCreer({
                  id: `ev-${Date.now()}`,
                  titre: nom.trim(),
                  lieu:
                    [lieu.trim(), biens.length ? biens.join(", ") : ""]
                      .filter(Boolean)
                      .join(" · ") || "Non précisé",
                  dates: fin ? `${debut} – ${fin}` : debut,
                  impact,
                  description: [
                    notes.trim() || "Événement ajouté manuellement.",
                    biens.length ? `Biens concernés : ${biens.join(", ")}` : "",
                  ]
                    .filter(Boolean)
                    .join(" "),
                });
                reset();
                onFermer();
              }}
              className="inline-flex h-9 items-center gap-2 rounded-card bg-ink px-4 text-sm font-medium text-white disabled:opacity-50"
            >
              <Plus className="size-4" />
              Créer l'événement
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CreateRegleDialog({
  ouvert,
  onFermer,
  onCreer,
  ensembles,
  bienIdInitial,
  dateInitiale,
}: {
  ouvert: boolean;
  onFermer: () => void;
  onCreer: (r: RegleTarif, nouvelEnsemble?: string) => void;
  ensembles: EnsembleRegles[];
  bienIdInitial?: string;
  dateInitiale?: string;
}) {
  const session = useSession();
  const [nom, setNom] = useState("");
  const [type, setType] = useState<TypeRegle>("weekend");
  const [debut, setDebut] = useState(() => dateInitiale ?? jourLocalIso());
  const [fin, setFin] = useState(() => dateInitiale ?? jourLocalIso());
  const [bienId, setBienId] = useState(session.biens[0]?.id ?? "");
  const [modif, setModif] = useState<TypeModifTarif>("majoration");
  const [valeur, setValeur] = useState(20);
  const [note, setNote] = useState("");
  const [ensembleId, setEnsembleId] = useState("en1");
  const [nomEnsemble, setNomEnsemble] = useState("");
  const [creerEnsemble, setCreerEnsemble] = useState(false);
  const [periodeSeule, setPeriodeSeule] = useState(true);

  useEffect(() => {
    if (!ouvert) return;
    setNom("");
    setNote("");
    setNomEnsemble("");
    setCreerEnsemble(false);
    setPeriodeSeule(true);
    const jour = dateInitiale ?? jourLocalIso();
    setDebut(jour);
    setFin(jour);
    setBienId(bienIdInitial ?? session.biens[0]?.id ?? "");
  }, [ouvert, dateInitiale, bienIdInitial]);

  const bien = session.biens.find((b) => b.id === bienId) ?? session.biens[0];
  const signe = modif === "reduction" ? -1 : 1;
  const variation = modif === "fixe" ? 0 : valeur * signe;
  const prix = !bien
    ? 0
    : modif === "fixe"
      ? valeur
      : Math.round(bien.baseNuit * (1 + variation / 100));

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="max-h-[90vh] max-w-[520px] overflow-y-auto rounded-card border border-line bg-white p-0">
        <div className="flex items-center justify-between border-b border-surface-soft px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-sm font-medium text-ink">
            <Tag className="size-[15px]" />
            Créer une règle de tarification
          </DialogTitle>
        </div>
        <div className="space-y-4 px-5 py-4">
          <label className="block">
            <span className="text-xs text-ink-body">
              Nom de la règle (ex : Week-end fête de la musique)
            </span>
            <input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="Nommez cette règle…"
              className="mt-2 h-[34px] w-full rounded-card border border-line px-3 text-xs text-ink outline-none placeholder:text-ink-muted"
            />
          </label>
          <div>
            <p className="text-xs text-ink-body">Type d'événement / condition</p>
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {TYPES_REGLE.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={cn(
                    "flex h-[49px] flex-col items-center justify-center rounded-card border text-[10px]",
                    type === t.id ? "border-ink bg-surface text-ink" : "border-line text-ink-body",
                  )}
                >
                  <span>{t.emoji}</span>
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="flex items-center gap-1 text-xs text-ink-body">
                <Calendar className="size-2.5" /> Début
              </span>
              <input
                type="date"
                value={debut}
                onChange={(e) => setDebut(e.target.value)}
                className="mt-2 h-[34px] w-full rounded-card border border-line px-3 text-xs outline-none"
              />
            </label>
            <label className="block">
              <span className="flex items-center gap-1 text-xs text-ink-body">
                <Calendar className="size-2.5" /> Fin
              </span>
              <input
                type="date"
                value={fin}
                onChange={(e) => setFin(e.target.value)}
                className="mt-2 h-[34px] w-full rounded-card border border-line px-3 text-xs outline-none"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs text-ink-body">Bien(s) concerné(s)</span>
            <select
              value={bienId}
              onChange={(e) => setBienId(e.target.value)}
              className="mt-2 h-9 w-full rounded-card border border-line bg-white px-3 text-xs outline-none"
            >
              {session.biens.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nom}
                </option>
              ))}
            </select>
          </label>
          <div>
            <p className="text-xs text-ink-body">Type de modification tarifaire</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  ["majoration", "Majoration %"],
                  ["reduction", "Réduction %"],
                  ["fixe", "Prix fixe"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setModif(id)}
                  className={cn(
                    "h-14 rounded-card border text-xs",
                    modif === id ? "border-ink bg-surface text-ink" : "border-line text-ink-body",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="text-xs text-ink-body">Valeur (%)</span>
            <div className="mt-2 flex items-center gap-3">
              <input
                type="number"
                value={valeur}
                onChange={(e) => setValeur(Number(e.target.value))}
                className="h-[34px] w-[112px] rounded-card border border-line px-3 text-xs outline-none"
              />
              <p className="text-xs text-ink-subtle">
                Base {bien?.baseNuit ?? 0}€ →{" "}
                <span className="text-ink">
                  {prix} €/nuit
                  {modif !== "fixe" ? `(${variation > 0 ? "+" : ""}${variation}%)` : ""}
                </span>
              </p>
            </div>
          </label>
          <label className="block">
            <span className="text-xs text-ink-body">Note / commentaire (optionnel)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex : Marché de Noël, festival local…"
              className="mt-2 h-[50px] w-full resize-none rounded-card border border-line px-3 py-2 text-xs outline-none placeholder:text-ink-muted"
            />
          </label>
          <div className="rounded-card border border-line p-3">
            <p className="text-xs text-ink-body">Ajouter à un ensemble de règles</p>
            <div className="mt-2 space-y-1">
              {ensembles.map((e) => (
                <label
                  key={e.id}
                  className="flex items-center gap-2 rounded-[8px] px-2 py-2 text-xs hover:bg-surface"
                >
                  <input
                    type="radio"
                    name="ensemble"
                    checked={ensembleId === e.id}
                    onChange={() => setEnsembleId(e.id)}
                  />
                  <SlidersHorizontal className="size-3 text-ink-subtle" />
                  <span className="flex-1 text-ink">{e.nom}</span>
                  <span className="text-ink-muted">
                    {ENSEMBLES_MO1.find((x) => x.id === e.id)
                      ? e.id === "en3"
                        ? "1 règle"
                        : "2 règles"
                      : ""}
                  </span>
                </label>
              ))}
              <p
                className="flex min-h-11 cursor-pointer items-center gap-2 px-2 py-2 text-xs text-ink-body md:min-h-0"
                role="button"
                tabIndex={0}
                onClick={() => setCreerEnsemble(true)}
                onKeyDown={(e) => e.key === "Enter" && setCreerEnsemble(true)}
              >
                <Plus className="size-3" />
                Créer un nouvel ensemble
              </p>
              {creerEnsemble && (
                <input
                  value={nomEnsemble}
                  onChange={(e) => setNomEnsemble(e.target.value)}
                  placeholder="Nom de l'ensemble"
                  className="mt-1 h-11 w-full rounded-card border border-line px-3 text-xs outline-none md:h-[34px]"
                />
              )}
            </div>
          </div>
          <label className="flex items-start gap-2 rounded-card border border-ink bg-surface px-3 py-2 text-xs text-ink">
            <input
              type="checkbox"
              checked={periodeSeule}
              onChange={(e) => setPeriodeSeule(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              Enregistrer uniquement pour cette période.
              <span className="mt-1 block text-[11px] text-ink-muted">
                {lirePortee(noterPortee(note, periodeSeule)).periodeSeule
                  ? "La règle ne se répète pas au-delà des dates saisies."
                  : "La règle reste locale : aucune API channel manager n'est connectée en V1."}
              </span>
            </span>
          </label>
          <div className="rounded-card border border-line p-3">
            <p className="flex items-center gap-2 text-xs text-ink">
              <CheckCircle className="size-3" />
              Récapitulatif de la règle
            </p>
            <dl className="mt-2 space-y-1 text-xs">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Type</dt>
                <dd>
                  {emojiType(type)} {TYPES_REGLE.find((t) => t.id === type)?.label}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Période</dt>
                <dd>{debut && fin ? `${debut} → ${fin}` : debut || "Période à préciser"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Bien(s)</dt>
                <dd>{bien?.nom ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">Tarif</dt>
                <dd>
                  {modif === "fixe"
                    ? `${prix} €/nuit (prix fixe)`
                    : `${prix} €/nuit (${variation > 0 ? "+" : ""}${variation}%)`}
                </dd>
              </div>
            </dl>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-surface-soft px-5 py-3">
          <button
            type="button"
            onClick={onFermer}
            className="inline-flex h-11 items-center rounded border border-line-strong px-3 text-xs font-medium text-ink-body md:h-[30px]"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => {
              onCreer(
                {
                  id: `rg-${Date.now()}`,
                  ensembleId,
                  nom: nom.trim() || "Nouvelle règle",
                  type,
                  debut,
                  // Fin exclue : une fin égale au début donnait une règle sans aucune nuit.
                  fin: fin > debut ? fin : decalerJour(debut, 1),
                  nuits: Math.max(1, nuitsEntre(debut, fin)),
                  biens: bienId,
                  variation,
                  // T4 : le prix fixe saisi est enregistré (avant, seule la variation 0 l'était).
                  modif,
                  ...(modif === "fixe" && Number.isInteger(valeur) && valeur >= 1
                    ? { prixFixe: valeur }
                    : {}),
                  ...(note.trim() || periodeSeule
                    ? { note: noterPortee(note.trim(), periodeSeule) }
                    : {}),
                },
                creerEnsemble && nomEnsemble.trim() ? nomEnsemble.trim() : undefined,
              );
              onFermer();
            }}
            className="inline-flex h-11 items-center gap-1 rounded bg-ink px-3 text-xs font-medium text-white md:h-[30px]"
          >
            <Tag className="size-[11px]" />
            Créer la règle
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function GererReglesPanel({
  ouvert,
  onFermer,
  ensembles,
  regles,
  onToggleEnsemble,
  onSupprimerEnsemble,
  onSupprimerRegle,
  onAjouterRegle,
}: {
  ouvert: boolean;
  onFermer: () => void;
  ensembles: EnsembleRegles[];
  regles: RegleTarif[];
  onToggleEnsemble: (id: string) => void;
  onSupprimerEnsemble: (id: string) => void;
  onSupprimerRegle: (id: string) => void;
  onAjouterRegle: (ensembleId: string) => void;
}) {
  const parEnsemble = useMemo(
    () =>
      ensembles.map((e) => ({
        ...e,
        items: regles.filter((r) => r.ensembleId === e.id),
      })),
    [ensembles, regles],
  );

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="max-h-[90vh] max-w-[400px] overflow-y-auto rounded-card border border-line bg-white p-0">
        <div className="flex items-center gap-2 border-b border-surface-soft px-5 py-5">
          <SlidersHorizontal className="size-[15px] text-ink-body" />
          <DialogTitle className="text-sm font-medium text-ink">Ensembles de règles</DialogTitle>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-2 px-5 py-3 text-[10px] text-ink-subtle">
          {TYPES_REGLE.map((t) => (
            <span key={t.id}>
              {t.emoji} {t.label}
            </span>
          ))}
        </div>
        <div className="space-y-3 px-4 pb-6">
          {parEnsemble.map((e) => (
            <div key={e.id} className="overflow-hidden rounded-card border border-line">
              <div className="flex items-start gap-2 px-3 py-3">
                <button
                  type="button"
                  onClick={() => onToggleEnsemble(e.id)}
                  className="flex h-6 w-9 shrink-0 items-center"
                  aria-label={e.actif ? "Désactiver" : "Activer"}
                >
                  <span
                    className={cn(
                      "flex h-5 w-9 items-center rounded-full border",
                      e.actif ? "border-ink bg-ink" : "border-line-strong bg-line",
                    )}
                  >
                    <span
                      className={cn(
                        "block size-4 rounded-full bg-white transition-transform",
                        e.actif ? "translate-x-4" : "translate-x-0.5",
                      )}
                    />
                  </span>
                </button>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-xs text-ink">
                    {e.nom}
                    {!e.actif && (
                      <span className="rounded border border-line px-1.5 text-[10px] text-ink-muted">
                        Inactif
                      </span>
                    )}
                  </p>
                  <p className="text-[10px] text-ink-muted">{e.description}</p>
                </div>
                <span className="text-[10px] text-ink-muted">
                  {e.items.length} règle{e.items.length > 1 ? "s" : ""}
                </span>
                <button
                  type="button"
                  onClick={() => onSupprimerEnsemble(e.id)}
                  aria-label={`Supprimer ${e.nom}`}
                  className="flex size-6 shrink-0 items-center justify-center text-ink-muted"
                >
                  <Trash2 className="size-[13px]" />
                </button>
              </div>
              {
                <div className="border-t border-surface-soft">
                  {e.items.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-start gap-2 border-b border-surface-soft px-3 py-2.5 last:border-b-0"
                    >
                      <span className="mt-1 size-2.5 rounded-full bg-line" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-ink">
                          {r.nom} {emojiType(r.type)}
                        </p>
                        <p className="text-[10px] text-ink-muted">
                          {new Date(r.debut + "T12:00:00").toLocaleDateString("fr-FR", {
                            day: "numeric",
                            month: "short",
                          })}{" "}
                          →{" "}
                          {new Date(r.fin + "T12:00:00").toLocaleDateString("fr-FR", {
                            day: "numeric",
                            month: "short",
                          })}{" "}
                          · {r.nuits} nuit{r.nuits > 1 ? "s" : ""} · Tous les biens
                        </p>
                        {r.note && <p className="text-[10px] text-ink-muted">{r.note}</p>}
                      </div>
                      <span
                        className={cn(
                          "inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10px]",
                          r.variation < 0
                            ? "border-line text-ink-subtle"
                            : "border-line text-ink-body",
                        )}
                      >
                        {r.variation < 0 ? (
                          <TrendingDown className="size-[9px]" />
                        ) : (
                          <TrendingUp className="size-[9px]" />
                        )}
                        {r.variation > 0 ? "+" : ""}
                        {r.variation}%
                      </span>
                      <button
                        type="button"
                        onClick={() => onSupprimerRegle(r.id)}
                        aria-label={`Supprimer ${r.nom}`}
                        className="flex size-6 shrink-0 items-center justify-center text-ink-muted"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => onAjouterRegle(e.id)}
                    className="flex h-8 w-full items-center justify-center gap-1 text-xs text-ink-body"
                  >
                    <Plus className="size-[11px]" />
                    Ajouter une règle
                  </button>
                </div>
              }
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
