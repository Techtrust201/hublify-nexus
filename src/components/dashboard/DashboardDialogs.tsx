import { decalerJour } from "@/lib/poignees-periode";
import {
  Calendar,
  CheckCircle,
  ClipboardList,
  MapPin,
  Maximize2,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AUJOURD_HUI_MO1,
  libelleStatut,
  type BienMo1,
  type EvenementMo1,
  type ImpactEvenement,
  type LoyerMo1,
  type MissionMo1,
  type RegleTarif,
  type StatutPastille,
} from "@/data/planning-mo1";
import { resumeModele, type ModeleRegle } from "@/lib/modeles-regles";
import { COULEUR_REGLE_DEFAUT } from "@/lib/regle-periode";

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
      <DialogContent className="max-w-xl gap-0 rounded-2xl border border-[#e3e6ef] bg-white p-0 shadow-[0_20px_60px_rgba(0,0,0,0.22)]">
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
              value="Hücasa"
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
            className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-medium text-[#151a33] hover:bg-[#f6f7fb]"
          >
            Aperçu PDF
          </button>
          <button
            type="button"
            onClick={() => onConfirmer(Number(montant.replace(",", ".")) || loyer.montant)}
            className="inline-flex h-11 items-center rounded-[10px] bg-[#002fa7] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#00268a]"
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
      <DialogContent className="max-h-[90vh] max-w-[720px] overflow-y-auto rounded-2xl border border-[#e3e6ef] bg-white p-6 shadow-[0_20px_60px_rgba(0,0,0,0.22)]">
        <DialogTitle className="text-[20px] font-bold text-[#151a33]">
          Créer un événement
        </DialogTitle>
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
            Les événements vous aident à anticiper les variations de demande.
          </p>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <button
              type="button"
              onClick={onFermer}
              className="h-10 rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-medium text-[#151a33] hover:bg-[#f6f7fb]"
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
              className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#00268a] disabled:opacity-50"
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

function formaterDateCourteRegle(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
  });
}

function formaterAjustementRegle(r: RegleTarif) {
  if (r.modif === "fixe" && typeof r.prixFixe === "number") {
    return `${r.prixFixe.toLocaleString("fr-FR")} € / nuit`;
  }
  if (r.modif === "montant" && typeof r.montant === "number") {
    const signe = r.montant > 0 ? "+" : "−";
    return `${signe}${Math.abs(r.montant).toLocaleString("fr-FR")} € / nuit`;
  }
  const signe = r.variation > 0 ? "+" : r.variation < 0 ? "−" : "";
  return `${signe}${Math.abs(r.variation)} %`;
}

function formaterLogementsRegle(r: RegleTarif, biens: BienMo1[]) {
  if (r.biens === "tous") {
    return biens.length > 0
      ? `${biens.length} logement${biens.length > 1 ? "s" : ""}`
      : "Tous les logements";
  }
  const ids = r.biens
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (ids.length > 2) return `${ids.length} logements`;
  return ids.map((id) => biens.find((b) => b.id === id)?.nom ?? id).join(", ");
}

function ChampNomInline({
  valeur,
  ariaLabel,
  onValider,
}: {
  valeur: string;
  ariaLabel: string;
  onValider: (nouveauNom: string) => void;
}) {
  const [texte, setTexte] = useState(valeur);
  useEffect(() => {
    setTexte(valeur);
  }, [valeur]);

  return (
    <input
      type="text"
      value={texte}
      aria-label={ariaLabel}
      onChange={(e) => setTexte(e.target.value)}
      onBlur={() => {
        const nettoye = texte.trim();
        if (!nettoye) {
          setTexte(valeur);
          return;
        }
        if (nettoye !== valeur) onValider(nettoye);
      }}
      className="h-8 w-full min-w-[120px] rounded-[8px] border border-transparent bg-transparent px-2 text-[13.5px] font-medium text-[#151a33] outline-none transition-colors hover:border-[#e3e6ef] focus:border-[#002fa7] focus:bg-white"
    />
  );
}

/**
 * Modale PC Vision « Gérer les règles tarifaires » (référence maquette app.js rmHTML()).
 * Affiche les règles appliquées au calendrier et les modèles enregistrés depuis la BDD.
 */
export function GererReglesPanel({
  ouvert,
  onFermer,
  regles,
  biens,
  onRenommerRegle,
  onModifierRegle,
  onSupprimerRegle,
}: {
  ouvert: boolean;
  onFermer: () => void;
  regles: RegleTarif[];
  biens: BienMo1[];
  onRenommerRegle: (id: string, nom: string) => void;
  onModifierRegle: (id: string) => void;
  onSupprimerRegle: (id: string) => void;
}) {
  const client = useQueryClient();
  const [erreurModele, setErreurModele] = useState<string | null>(null);

  const { data: lectureModeles } = useQuery({
    queryKey: ["modeles-regles"],
    queryFn: async () => (await import("@/data/session-remote")).lireModelesReglesDistant(),
    enabled: ouvert,
    staleTime: 60_000,
  });

  const modeles: ModeleRegle[] = lectureModeles?.ok ? lectureModeles.modeles : [];
  const reglesTriees = useMemo(
    () => [...regles].sort((a, b) => (a.debut < b.debut ? -1 : a.debut > b.debut ? 1 : 0)),
    [regles],
  );

  const renommerModele = async (m: ModeleRegle, nom: string) => {
    setErreurModele(null);
    const r = await (
      await import("@/data/session-remote")
    ).enregistrerModeleRegleDistant({ data: { ...m, nom } });
    if (!r.ok) {
      setErreurModele(r.message);
      return;
    }
    await client.invalidateQueries({ queryKey: ["modeles-regles"] });
    toastOk(`Modèle renommé en « ${nom} ».`);
  };

  const supprimerModele = async (m: ModeleRegle) => {
    setErreurModele(null);
    const r = await (
      await import("@/data/session-remote")
    ).supprimerModeleRegleDistant({ data: { id: m.id } });
    if (!r.ok) {
      setErreurModele(r.message);
      return;
    }
    await client.invalidateQueries({ queryKey: ["modeles-regles"] });
    toastOk(`Modèle « ${m.nom} » supprimé.`);
  };

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent
        masquerFermeture
        data-testid="gerer-regles-modal"
        className="max-h-[90vh] max-w-[740px] gap-0 overflow-y-auto rounded-[18px] border-0 bg-white p-[22px] shadow-[0_20px_60px_rgba(0,0,0,0.3)]"
      >
        <DialogClose
          aria-label="Fermer"
          className="absolute right-3 top-3 grid size-10 place-items-center rounded-[10px] bg-[#eff1f7] text-[20px] leading-none text-[#151a33] transition-colors hover:bg-[#e3e6ef]"
        >
          ×
        </DialogClose>

        <DialogTitle className="pr-12 text-[22px] font-bold leading-[28px] text-[#151a33]">
          Gérer les règles tarifaires
        </DialogTitle>
        <DialogDescription className="mt-1 pr-10 text-[13.5px] leading-[1.45] text-[#646a8a]">
          Renommez, modifiez ou supprimez les règles appliquées au calendrier et les règles
          enregistrées.
        </DialogDescription>

        {/* Section 1 : Règles appliquées */}
        <div className="mt-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#646a8a]">
            Règles appliquées · {reglesTriees.length}
          </p>
          {reglesTriees.length === 0 ? (
            <p className="mt-2 text-[13.5px] text-[#646a8a]">Aucune règle appliquée.</p>
          ) : (
            <div className="mt-2 overflow-x-auto rounded-[12px] border border-[#e3e6ef]">
              <table className="w-full border-collapse text-left text-[13px] text-[#151a33]">
                <thead>
                  <tr className="border-b border-[#e3e6ef] bg-[#f7f8fc] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#646a8a]">
                    <th className="w-8 px-2.5 py-2" aria-label="Couleur" />
                    <th className="px-2 py-2">Nom</th>
                    <th className="whitespace-nowrap px-2.5 py-2">Ajustement</th>
                    <th className="whitespace-nowrap px-2.5 py-2">Période</th>
                    <th className="px-2.5 py-2">Logements</th>
                    <th className="px-2.5 py-2 text-right" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef0f6]">
                  {reglesTriees.map((r) => (
                    <tr key={r.id} className="hover:bg-[#fafbfe]">
                      <td className="px-2.5 py-2">
                        <span
                          aria-hidden="true"
                          className="inline-block size-2.5 rounded-full"
                          style={{ backgroundColor: r.couleur || COULEUR_REGLE_DEFAUT }}
                        />
                      </td>
                      <td className="px-1 py-1.5">
                        <ChampNomInline
                          valeur={r.nom}
                          ariaLabel="Nom de la règle"
                          onValider={(nouveauNom) => onRenommerRegle(r.id, nouveauNom)}
                        />
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2 font-medium text-[#151a33]">
                        {formaterAjustementRegle(r)}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2 text-[#646a8a]">
                        {formaterDateCourteRegle(r.debut)} → {formaterDateCourteRegle(r.fin)}
                      </td>
                      <td className="px-2.5 py-2 text-[12px] text-[#646a8a]">
                        {formaterLogementsRegle(r, biens)}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onModifierRegle(r.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-[#e3e6ef] bg-white px-2.5 text-[12px] font-semibold text-[#151a33] transition-colors hover:bg-[#f6f7fb]"
                          >
                            <Pencil className="size-3" />
                            Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => onSupprimerRegle(r.id)}
                            className="inline-flex h-8 items-center rounded-[8px] border border-[#e3e6ef] bg-white px-2.5 text-[12px] font-semibold text-[#c22c12] transition-colors hover:border-[#f3c6be] hover:bg-[#fef4f2]"
                          >
                            Supprimer
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Section 2 : Règles enregistrées (modèles) */}
        <div className="mt-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#646a8a]">
            Règles enregistrées (modèles) · {modeles.length}
          </p>
          {erreurModele ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-[#c22c12]">
              {erreurModele}
            </p>
          ) : null}
          {modeles.length === 0 ? (
            <p className="mt-2 text-[13.5px] text-[#646a8a]">Aucun modèle enregistré.</p>
          ) : (
            <div className="mt-2 overflow-x-auto rounded-[12px] border border-[#e3e6ef]">
              <table className="w-full border-collapse text-left text-[13px] text-[#151a33]">
                <tbody className="divide-y divide-[#eef0f6]">
                  {modeles.map((m) => (
                    <tr key={m.id} className="hover:bg-[#fafbfe]">
                      <td className="w-8 px-2.5 py-2">
                        <span
                          aria-hidden="true"
                          className="inline-block size-2.5 rounded-full"
                          style={{ backgroundColor: m.contenu.couleur || COULEUR_REGLE_DEFAUT }}
                        />
                      </td>
                      <td className="px-1 py-1.5">
                        <ChampNomInline
                          valeur={m.nom}
                          ariaLabel="Nom du modèle"
                          onValider={(nouveauNom) => void renommerModele(m, nouveauNom)}
                        />
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2 text-[#646a8a]">
                        {resumeModele(m.contenu)}
                        {m.contenu.sejourMinimum
                          ? ` · ${m.contenu.sejourMinimum} nuit${m.contenu.sejourMinimum > 1 ? "s" : ""} min.`
                          : ""}
                      </td>
                      <td className="whitespace-nowrap px-2.5 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => void supprimerModele(m)}
                          className="inline-flex h-8 items-center rounded-[8px] border border-[#e3e6ef] bg-white px-2.5 text-[12px] font-semibold text-[#c22c12] transition-colors hover:border-[#f3c6be] hover:bg-[#fef4f2]"
                        >
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="mt-4 text-[12px] text-[#646a8a]">
          Le nom est enregistré dès que vous quittez le champ.
        </p>

        <div className="mt-3 flex">
          <button
            type="button"
            onClick={onFermer}
            className="h-11 w-full rounded-[10px] bg-[#002fa7] px-4 text-[14px] font-semibold text-white transition-colors hover:bg-[#00268a]"
          >
            Terminé
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
