// SOURCE: Hublify V1.0 — Maq V1 Gestionnaire / Analyse, Analyse 2, Analyse 3

import {
  Clock,
  Download,
  FileText,
  Globe,
  Info,
  Lightbulb,
  Lock,
  Moon,
  MoonStar,
  Sun,
  Tag,
  Users,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ScrollHint } from "@/components/layout/ScrollHint";
import {
  GraphiqueCanaux,
  GraphiqueCommissions,
  GraphiqueEncaissements,
  GraphiqueOccupationMaquette,
  GraphiqueProgression,
  GraphiqueProgressionMontant,
  GraphiqueProgressionOccupation,
  GraphiqueRepartition,
} from "@/components/analyse/graphiques";
import {
  dureeEnJours,
  libelleEvolution,
  repartitionOccupation,
  resumeProgression,
} from "@/lib/analyse-entete";
import {
  COULEURS_CANAL,
  dateCourte,
  euro,
  euroFixe,
  tonStatut,
} from "@/components/analyse/presentation";
import { Carte, Kpi, Pastille } from "@/components/analyse/widgets";
import { formatTaux, totauxFacture } from "@/lib/analyse-finance";
import {
  exporterEncaissementsCsv,
  piedsFacture,
  type AnalyseVue,
  type MoisAnalyse,
  type LigneEncaissementAnalyse,
  type LigneHistorique,
} from "@/lib/analyse-vue";
import { ajouterNotif } from "@/data/session";
import { telechargerDemo, toastErreur, toastOk } from "@/lib/feedback";
import { montantDepuisSaisie, type ResultatPaiement } from "@/lib/gestionnaire-planning";
import { cn } from "@/lib/utils";
import {
  BlocCautionsDepots,
  BlocFacturationPrestataires,
  BlocPaiementsOccupants,
  type CautionBlocVue,
  type PaiementOccupantVue,
} from "@/components/analyse/revenus-blocs";

function vide(vue: AnalyseVue) {
  return vue.lignes.length === 0;
}

const CARTE_MAQUETTE = "rounded-2xl border border-[#e3e6ef] bg-white p-4";

function CarteChiffre({
  icone,
  titre,
  valeur,
  detail,
  extra,
}: {
  icone: ReactNode;
  titre: string;
  valeur: string;
  detail: string;
  extra?: string;
}) {
  return (
    <article className={cn(CARTE_MAQUETTE, "flex min-h-[120px] flex-col justify-end")}>
      <span
        aria-hidden
        className="mb-auto flex size-8 items-center justify-center rounded-lg bg-[#f0f3fc] text-[#151a33]"
      >
        {icone}
      </span>
      <h2 className="mt-3 text-[13px] font-bold text-[#151a33]">{titre}</h2>
      <p className="text-2xl font-extrabold leading-tight text-[#151a33]">{valeur}</p>
      <p className="mt-1 flex items-baseline justify-between gap-2 text-xs text-[#646a8a]">
        <span>{detail}</span>
        {extra && <span className="shrink-0">{extra}</span>}
      </p>
    </article>
  );
}

export function EcranOccupation({
  vue,
  moisAnnee,
  moisProgression,
}: {
  vue: AnalyseVue;
  moisAnnee?: MoisAnalyse[];
  moisProgression?: MoisAnalyse[];
}) {
  const k = vue.kpi;
  const repartition = repartitionOccupation(vue.canaux, k.nuitsBloquees);
  const aideTaux = `${k.nuitsReservees} nuits réservées sur ${k.nuitsDisponibles} disponibles (nuits bloquées exclues).`;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <article
          aria-label="Taux d'occupation"
          className="min-w-0 rounded-2xl border border-[#c9d3f6] bg-[#e8ecfb] p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[13px] font-bold text-[#151a33]">Taux d'occupation</h2>
              <p className="mt-2 text-4xl font-extrabold tracking-tight text-[#002fa7]">
                {k.tauxOccupation} %
              </p>
            </div>
            <div className="flex flex-col items-end gap-3">
              <span title={aideTaux} className="text-[#646a8a]">
                <Info aria-hidden className="size-4" />
                <span className="sr-only">{aideTaux}</span>
              </span>
              <p className="max-w-[14rem] text-right text-xs text-[#646a8a]">
                {k.logementsOccupes} occupé{k.logementsOccupes > 1 ? "s" : ""} sur {k.logements}{" "}
                logement{k.logements > 1 ? "s" : ""}.
              </p>
            </div>
          </div>
          <GraphiqueOccupationMaquette mois={moisAnnee ?? vue.mois} />
        </article>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <CarteChiffre
            icone={<Sun className="size-4" />}
            titre="Nuits disponibles"
            valeur={String(k.nuitsDisponibles)}
            detail="Sur la période sélectionnée"
          />
          <CarteChiffre
            icone={<Moon className="size-4" />}
            titre="Total de nuits réservées"
            valeur={String(k.nuitsReservees)}
            detail="sur la période sélectionnée"
            extra={`${k.sejours} séjour${k.sejours > 1 ? "s" : ""}`}
          />
          <CarteChiffre
            icone={<Users className="size-4" />}
            titre="Nombre de voyageurs"
            valeur={String(k.voyageurs)}
            detail="voyageurs accueillis (séjours de la période)"
          />
          <CarteChiffre
            icone={<MoonStar className="size-4" />}
            titre="Nuits bloquées"
            valeur={String(k.nuitsBloquees)}
            detail="maintenance & privées"
          />
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <article className={CARTE_MAQUETTE}>
          <h2 className="text-[15px] font-bold text-[#151a33]">Répartition de l'occupation</h2>
          <p className="text-xs text-[#646a8a]">Distribution des nuits réservées</p>
          <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row">
            <GraphiqueRepartition lignes={repartition} />
            <ul aria-label="Répartition de l'occupation" className="w-full space-y-1.5">
              {repartition.map((l) => (
                <li
                  key={l.id}
                  className="flex items-center justify-between gap-3 rounded-lg bg-[#f4f5f9] px-3 py-1.5"
                >
                  <span className="flex min-w-0 items-center gap-2 text-xs text-[#151a33]">
                    <span
                      aria-hidden
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: l.couleur }}
                    />
                    {l.libelle}
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-xs font-bold text-[#151a33]">{l.part} %</span>
                    <span className="block text-[10px] text-[#646a8a]">
                      {l.nuits} nuit{l.nuits > 1 ? "s" : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </article>
        <div className="flex min-w-0 flex-col gap-3">
          <article className={cn(CARTE_MAQUETTE, "min-w-0 flex-1")}>
            <h2 className="text-[15px] font-bold text-[#151a33]">Progression de l'occupation</h2>
            <p className="text-xs text-[#646a8a]">
              Comparaison du taux d'occupation de la période sélectionnée par rapport à celle de
              l'année précédente.
            </p>
            <GraphiqueProgressionOccupation mois={moisProgression ?? vue.mois} />
            <p className="mt-2 flex items-center gap-2 rounded-lg bg-[#f4f5f9] px-3 py-2 text-xs text-[#646a8a]">
              <Lightbulb aria-hidden className="size-3.5 shrink-0" />
              {resumeProgression(k.logementsOccupes, k.logementsOccupesPrecedent)}
              {k.variationEncaisse !== null
                ? ` Encaissements ${k.variationEncaisse > 0 ? "+" : ""}${k.variationEncaisse} % sur un an.`
                : ""}
            </p>
          </article>
          <p
            className={cn(
              CARTE_MAQUETTE,
              "flex flex-wrap items-center gap-2 text-sm text-[#151a33]",
            )}
          >
            <Clock aria-hidden className="size-4 text-[#646a8a]" />
            Durée moyenne de séjour saisonnier :
            <strong className="text-2xl font-extrabold text-[#002fa7]">
              {dureeEnJours(k.dureeMoyenne)}
            </strong>
            <span className="text-xs text-[#646a8a]">(hors bail)</span>
          </p>
        </div>
      </div>
    </div>
  );
}

export type ImpayeAnalyse = {
  id: string;
  occupant: string;
  logement: string;
  du: number;
  encaisse: number;
  restant: number;
  situation: string;
  relance: boolean;
};

export type FacturePrestaVue = {
  id: string;
  titre: string;
  prestataire: string;
  logement: string;
  date: string;
  du: number;
  paye: number;
  restant: number;
};

function euroSaisi(montant: number) {
  return `${montant.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €`;
}

export function EcranRevenus({
  vue,
  moisAnnee,
  moisProgression,
  onOuvrir,
  impayes = [],
  factures = [],
  peutRelancer = false,
  peutPayer = false,
  peutDossier = true,
  onRelancer,
  onDossier,
  onPayer,
  onAjouterPaiement,
  onFacture,
  paiementsOccupants = [],
  cautionsBloc = [],
}: {
  vue: AnalyseVue;
  moisAnnee?: MoisAnalyse[];
  moisProgression?: MoisAnalyse[];
  passerelle?: boolean;
  onOuvrir: (vue: "encaissements" | "cautions" | "facture") => void;
  onNotes?: () => void;
  impayes?: ImpayeAnalyse[];
  factures?: FacturePrestaVue[];
  peutRelancer?: boolean;
  peutPayer?: boolean;
  peutDossier?: boolean;
  onRelancer?: (id: string) => void;
  onDossier?: (id: string) => void;
  onPayer?: (id: string) => void;
  /** Renvoie `ok: false` (avec le message) pour laisser le dialogue ouvert. */
  onAjouterPaiement?: (id: string, montant: number) => ResultatPaiement;
  onFacture?: (id: string) => void;
  paiementsOccupants?: PaiementOccupantVue[];
  cautionsBloc?: CautionBlocVue[];
}) {
  const [paiement, setPaiement] = useState<FacturePrestaVue | null>(null);
  const [montantSaisi, setMontantSaisi] = useState("");
  const [erreurPaiement, setErreurPaiement] = useState("");
  const [aideEnc, setAideEnc] = useState(false);
  const k = vue.kpi;
  const variation = libelleEvolution(k.variationRevenu);
  const pctAttendu = k.loyerAttendu > 0 ? Math.round((k.loyerEncaisse / k.loyerAttendu) * 100) : 0;
  return (
    <div className="space-y-4">
      {/* Ligne 1 (.ang4) : 3 cartes Loyers et paiements */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Carte className="flex flex-col gap-1">
          <div className="text-[13px] font-semibold text-[#151a33]">
            Loyers et paiements attendus
            <span className="block text-[10px] font-medium text-[#646a8a]">
              Hors cautions et dépôts de garanties
            </span>
          </div>
          <p className="mt-1 text-[26px] font-extrabold leading-tight text-[#151a33]">
            {euro(k.loyerAttendu)} <span className="text-xs font-medium text-[#646a8a]">Brut</span>
          </p>
          <p className="text-xs text-[#646a8a]">
            Total des paiements à devoir pour la période, charges comprises.
          </p>
          {variation && (
            <p
              className={cn(
                "text-xs font-medium",
                (k.variationRevenu ?? 0) >= 0 ? "text-[#1f7a55]" : "text-[#c0392b]",
              )}
            >
              {variation}
            </p>
          )}
        </Carte>

        <Carte className="flex flex-col gap-1 border-[#c9d8ff] bg-[#e6edff]">
          <div className="text-[13px] font-semibold text-[#151a33]">
            Loyers et paiements encaissés
            <span className="block text-[10px] font-medium text-[#646a8a]">
              Hors cautions et dépôts de garanties
            </span>
          </div>
          <p className="mt-1 text-[26px] font-extrabold leading-tight text-[#002fa7]">
            {euro(k.loyerEncaisse)} <span className="text-xs font-medium text-[#646a8a]">Brut</span>
          </p>
          <p className="text-xs text-[#646a8a]">Total reçu des paiements, charges comprises.</p>
          <p className="text-xs text-[#646a8a]">{pctAttendu} % de l’attendu</p>
        </Carte>

        <Carte className="flex flex-col gap-1">
          <div className="text-[13px] font-semibold text-[#151a33]">
            Restant en attente
            <span className="block text-[10px] font-medium text-[#646a8a]">
              Hors cautions et dépôts de garanties
            </span>
          </div>
          <p className="mt-1 text-[26px] font-extrabold leading-tight text-[#151a33]">
            {euro(k.loyerRestant)} <span className="text-xs font-medium text-[#646a8a]">Brut</span>
          </p>
          <p className="text-xs text-[#646a8a]">
            Loyers à devoir pour le mois en cours et les périodes passées.
          </p>
          <p className="text-xs font-medium text-[#b45309]">
            {impayes.length} paiement{impayes.length > 1 ? "s" : ""} nécessite
            {impayes.length > 1 ? "nt" : ""} un suivi
          </p>
          <p className="text-[11px] leading-snug text-[#d9442f]">
            Attention : suivant le paramétrage des OTA, la réception des paiements voyageurs peut
            être différée et intervenir hors de la période.
          </p>
        </Carte>
      </div>

      {/* Ligne 2 (.ang5) : Barres Encaissements hors caution + 3 cartes Cautions / Upsells */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Carte className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[17px] font-bold text-[#151a33]">
              Encaissements des paiements, hors caution
            </h2>
            <button
              type="button"
              aria-label="Comment est-ce calculé ?"
              onClick={() => setAideEnc((v) => !v)}
              className="grid size-7 place-items-center rounded-full text-[#646a8a] hover:bg-[#f6f7fb] hover:text-[#151a33]"
            >
              <Info className="size-4" aria-hidden />
            </button>
          </div>
          {aideEnc && (
            <p className="mt-1.5 rounded-lg bg-[#f6f7fb] px-2.5 py-1.5 text-xs text-[#646a8a]">
              Encaissé = part payée de chaque réservation, au prorata des nuits de la période.
              Restant = part non payée. Les cautions sont exclues.
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-[#646a8a]">
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-2 w-3.5 rounded-[2px] bg-[#002fa7]" aria-hidden />
              Encaissés
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-2 w-3.5 rounded-[2px] bg-[#f0d27a]" aria-hidden />
              Restant à encaisser
            </span>
          </div>
          <div className="mt-2">
            <GraphiqueEncaissements mois={moisAnnee ?? vue.mois} />
          </div>
        </Carte>

        <div className="grid content-start gap-3 sm:grid-cols-2">
          <Carte className="flex flex-col gap-1">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[#151a33]">
              <Lock className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">
              Montant des cautions et dépôts de garantie
            </p>
            <p className="text-[24px] font-extrabold leading-tight text-[#151a33]">
              {euro(k.cautionEncaissee)}{" "}
              <small className="text-xs font-medium text-[#646a8a]">encaissés</small>{" "}
              {euro(k.cautionRendue)}{" "}
              <small className="text-xs font-medium text-[#646a8a]">rendus</small>
            </p>
            <p className="text-xs text-[#646a8a]">Sur la période sélectionnée</p>
          </Carte>

          <Carte className="flex flex-col gap-1">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[#151a33]">
              <Tag className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">Montant retenu</p>
            <p className="text-[24px] font-extrabold leading-tight text-[#151a33]">
              {euro(k.cautionRetenue)}
            </p>
            <p className="text-xs text-[#646a8a]">sur la période sélectionnée</p>
          </Carte>

          <Carte className="flex flex-col gap-1">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[#151a33]">
              <Tag className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">
              Upsells, ventes additionnelles
            </p>
            <p className="text-[24px] font-extrabold leading-tight text-[#151a33]">
              {euro(k.upsells)}
            </p>
            <p className="text-xs text-[#646a8a]">sur la période sélectionnée</p>
          </Carte>
        </div>
      </div>

      {/* Ligne 3 (.ang7) : Frais / OTA / Commissions / NET + Progression bénéfices nets */}
      <div className="grid gap-3 rounded-[14px] bg-[#f6f7fb] p-3 lg:grid-cols-2">
        <div className="grid content-start gap-3 sm:grid-cols-2">
          <Carte className="relative flex flex-col gap-1">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[#151a33]">
              <Users className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">Frais de gestion</p>
            <p className="text-[24px] font-extrabold leading-tight text-[#151a33]">
              {euro(k.fraisGestionHt)}
            </p>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-[#646a8a]">Ménage, linge, consommables…</p>
              <button
                type="button"
                onClick={() => onOuvrir("facture")}
                className="text-xs font-semibold text-[#002fa7] hover:underline"
              >
                Détails
              </button>
            </div>
          </Carte>

          <Carte className="flex flex-col gap-1">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[#151a33]">
              <Globe className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">Commissions OTA et taxes</p>
            <p className="text-[24px] font-extrabold leading-tight text-[#151a33]">
              {euro(k.commissionsOta + k.taxes)}
            </p>
            <p className="text-xs text-[#646a8a]">Taxe de séjour, Airbnb, Booking…</p>
          </Carte>

          <Carte className="flex flex-col gap-1">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[#151a33]">
              <Users className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">Commissions de gestion</p>
            <p className="text-[24px] font-extrabold leading-tight text-[#151a33]">
              {euro(k.commissionAgenceTtc)}
            </p>
            <p className="text-xs text-[#646a8a]">Commissions pour services (20 %)</p>
          </Carte>

          <Carte className="flex flex-col gap-1 border-[#c9d8ff] bg-[#e6edff]">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-white/80 text-[#002fa7]">
              <Globe className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">Montant encaissé NET</p>
            <p className="text-[24px] font-extrabold leading-tight text-[#002fa7]">{euro(k.net)}</p>
            <p className="text-xs text-[#646a8a]">Sur la période sélectionnée</p>
          </Carte>
        </div>

        <div className="grid gap-3">
          <Carte className="min-w-0">
            <h2 className="text-[17px] font-bold text-[#151a33]">Progression des bénéfices nets</h2>
            <p className="mt-0.5 text-xs text-[#646a8a]">
              Comparaison des bénéfices nets de la période sélectionnée par rapport à celle de
              l’année précédente.
            </p>
            <div className="mt-2">
              <GraphiqueProgressionMontant mois={moisProgression ?? vue.mois} />
            </div>
          </Carte>
          <button
            type="button"
            onClick={() => onOuvrir("encaissements")}
            className="flex items-center gap-3.5 rounded-[14px] border border-[#e3e6ef] bg-white px-[18px] py-4 text-left transition hover:border-[#002fa7]"
          >
            <FileText className="size-9 shrink-0 text-[#151a33]" aria-hidden />
            <span className="text-sm font-semibold text-[#151a33]">
              Tableau récapitulatif
              <small className="block text-xs font-normal text-[#646a8a]">
                Encaissements et frais sur la période sélectionnée
              </small>
            </span>
          </button>
        </div>
      </div>

      <Carte id="paiements-attente" className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium text-[#151a33]">Paiements en attente</h2>
            <p className="text-xs text-[#646a8a]">
              {impayes.length} paiement{impayes.length > 1 ? "s" : ""} à suivre sur la période
            </p>
          </div>
          <a href="/vue-generale#paiements" className="text-xs font-medium text-[#002fa7]">
            Suivre les relances
          </a>
        </div>
        {impayes.length === 0 ? (
          <p className="py-6 text-sm text-[#646a8a]">
            Aucun paiement en attente sur cette période.
          </p>
        ) : (
          <ScrollHint className="mt-3">
            <table className="w-full min-w-[720px] text-left text-xs">
              <caption className="sr-only">Paiements de loyers encore dus</caption>
              <thead className="border-b border-[#eef0f5] text-[#646a8a]">
                <tr>
                  {[
                    "Locataire / logement",
                    "Loyer dû",
                    "Encaissé",
                    "Restant",
                    "Situation",
                    "Action",
                  ].map((h) => (
                    <th key={h} scope="col" className="px-2 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {impayes.map((l) => (
                  <tr key={l.id} className="border-b border-[#eef0f5] last:border-0">
                    <td className="px-2 py-2 text-[#151a33]">
                      {l.occupant}
                      <span className="block text-[#646a8a]">{l.logement}</span>
                    </td>
                    <td className="px-2 py-2">{euro(l.du)}</td>
                    <td className="px-2 py-2">{euro(l.encaisse)}</td>
                    <td className="px-2 py-2">{euro(l.restant)}</td>
                    <td className="px-2 py-2">
                      {l.situation}
                      {l.relance ? " · relance armée" : ""}
                    </td>
                    <td className="px-2 py-2">
                      <div className="flex flex-wrap gap-2">
                        {peutRelancer && onRelancer && (
                          <button
                            type="button"
                            onClick={() => onRelancer(l.id)}
                            className="inline-flex h-8 items-center rounded-full bg-[#002fa7] px-3 text-xs font-semibold text-white hover:bg-[#002382]"
                          >
                            Relancer
                          </button>
                        )}
                        {peutDossier && onDossier && (
                          <button
                            type="button"
                            onClick={() => onDossier(l.id)}
                            className="inline-flex h-8 items-center rounded-full border border-[#e3e6ef] px-3 text-xs"
                          >
                            Voir le dossier
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollHint>
        )}
      </Carte>

      <BlocFacturationPrestataires
        factures={factures}
        debut={vue.filtre.debut}
        fin={vue.filtre.fin}
        peutPayer={peutPayer}
        {...(onPayer ? { onPayer } : {})}
        onAjouterPaiement={(f) => {
          setPaiement(f);
          setMontantSaisi(String(f.restant));
          setErreurPaiement("");
        }}
        {...(onFacture ? { onFacture } : {})}
      />

      <BlocPaiementsOccupants paiements={paiementsOccupants} />

      <BlocCautionsDepots cautions={cautionsBloc} />

      <Dialog
        open={Boolean(paiement)}
        onOpenChange={(ouvert) => {
          if (ouvert) return;
          setPaiement(null);
          setErreurPaiement("");
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogTitle>Ajouter un paiement prestataire</DialogTitle>
          <DialogDescription>
            {paiement ? `${paiement.prestataire} · restant ${euroSaisi(paiement.restant)}` : ""}
          </DialogDescription>
          <form
            className="mt-3 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!paiement || !onAjouterPaiement) return;
              const resultat = onAjouterPaiement(paiement.id, montantDepuisSaisie(montantSaisi));
              // Le dialogue ne se ferme qu'après succès : sinon on garde la saisie et l'erreur.
              if (!resultat.ok) {
                setErreurPaiement(resultat.message);
                return;
              }
              setErreurPaiement("");
              setPaiement(null);
            }}
          >
            <label className="block text-xs text-[#646a8a]">
              Montant (€)
              <input
                value={montantSaisi}
                onChange={(e) => {
                  setMontantSaisi(e.target.value);
                  setErreurPaiement("");
                }}
                inputMode="decimal"
                aria-invalid={erreurPaiement ? true : undefined}
                className="mt-1 h-10 w-full rounded-2xl border border-[#e3e6ef] px-3 text-sm text-[#151a33] outline-none"
              />
            </label>
            {erreurPaiement && (
              <p role="alert" className="text-xs text-red-600">
                {erreurPaiement}
              </p>
            )}
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-full bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
            >
              Enregistrer
            </button>
          </form>
        </DialogContent>
      </Dialog>

      {vide(vue) && <p className="text-sm text-[#646a8a]">Aucune réservation sur cette période.</p>}
    </div>
  );
}

export function EcranGestionnaires({
  vue,
  moisAnnee,
  moisProgression,
  onFacture,
  onOuvrir,
  tableauxProprietaires,
}: {
  tableauxProprietaires?: ReactNode;
  vue: AnalyseVue;
  moisAnnee?: MoisAnalyse[];
  moisProgression?: MoisAnalyse[];
  onFacture?: () => void;
  onOuvrir?: (vue: "encaissements" | "cautions" | "facture") => void;
}) {
  const k = vue.kpi;
  const nbProprietaires = vue.proprietaires.length;
  const portefeuilleMoyen =
    nbProprietaires > 0
      ? (k.logements / nbProprietaires).toFixed(1).replace(".0", "").replace(".", ",")
      : "0";
  const tauxComm = k.loyerAttendu > 0 ? k.commissionAgenceTtc / k.loyerAttendu : 0.2;
  const commAttendues = k.commissionAgenceTtc;
  const commPercues = Math.round(k.loyerEncaisse * tauxComm);
  const commRestantes = Math.max(0, commAttendues - commPercues);
  const nbPaiementsSuivi = vue.proprietaires.filter((p) => p.attendu > p.encaisse).length;
  const beneficeUpsells = Math.round(k.upsells * 0.3);
  const commNettes = Math.max(
    0,
    commPercues + beneficeUpsells - Math.round(k.fraisGestionHt * 0.1),
  );

  const relancer = (nom: string) => {
    void ajouterNotif({
      titre: `Relance — ${nom}`,
      detail: "Relance de facturation propriétaire enregistrée depuis le tableau gestionnaires.",
      href: "/analyse?onglet=gestionnaires",
    }).then((ok) => {
      if (!ok) toastErreur("La relance n'a pas été enregistrée.");
      else toastOk(`Relance enregistrée pour ${nom}.`);
    });
  };

  return (
    <div className="space-y-4">
      {/* Ligne 1 (.ang4) : 3 indicateurs de commissions */}
      <div className="grid gap-3 lg:grid-cols-3">
        <Carte className="flex flex-col gap-1">
          <div className="text-[13px] font-semibold text-[#151a33]">
            Montant commissions attendues
          </div>
          <p className="mt-1 text-[26px] font-extrabold leading-tight text-[#151a33]">
            {euro(commAttendues)} <span className="text-xs font-medium text-[#646a8a]">Brut</span>
          </p>
          <p className="text-xs text-[#646a8a]">Total des commissions à devoir pour la période.</p>
        </Carte>

        <Carte className="flex flex-col gap-1 border-[#c9d8ff] bg-[#e6edff]">
          <div className="text-[13px] font-semibold text-[#151a33]">
            Montant commissions perçues
          </div>
          <p className="mt-1 text-[26px] font-extrabold leading-tight text-[#002fa7]">
            {euro(commPercues)} <span className="text-xs font-medium text-[#646a8a]">Brut</span>
          </p>
          <p className="text-xs text-[#646a8a]">Total reçu des commissions.</p>
        </Carte>

        <Carte className="flex flex-col gap-1">
          <div className="text-[13px] font-semibold text-[#151a33]">
            Restant en attente
            <span className="block text-[10px] font-medium text-[#646a8a]">
              Hors cautions et dépôts de garanties
            </span>
          </div>
          <p className="mt-1 text-[26px] font-extrabold leading-tight text-[#151a33]">
            {euro(commRestantes)} <span className="text-xs font-medium text-[#646a8a]">Brut</span>
          </p>
          <p className="text-xs font-medium text-[#b45309]">
            {nbPaiementsSuivi} paiement{nbPaiementsSuivi > 1 ? "s" : ""} nécessite
            {nbPaiementsSuivi > 1 ? "nt" : ""} un suivi
          </p>
        </Carte>
      </div>

      {/* Ligne 2 (.ang5) : Graphique Encaissements des commissions + 3 cartes */}
      <div className="grid gap-3 lg:grid-cols-2">
        <Carte className="min-w-0 border-[#bfe6cf]">
          <h2 className="text-[17px] font-bold text-[#151a33]">Encaissements des commissions</h2>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-[#646a8a]">
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-2 w-3.5 rounded-[2px] bg-[#002fa7]" aria-hidden />
              Encaissés
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-2 w-3.5 rounded-[2px] bg-[#f0d27a]" aria-hidden />
              Restant à encaisser
            </span>
          </div>
          <div className="mt-2">
            <GraphiqueCommissions mois={moisAnnee ?? vue.mois} taux={tauxComm} />
          </div>
        </Carte>

        <div className="grid content-start gap-3 sm:grid-cols-2">
          <Carte className="flex flex-col gap-1">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[#151a33]">
              <Users className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">Portefeuille en gestion</p>
            <p className="text-[26px] font-extrabold leading-tight text-[#151a33]">{k.logements}</p>
            <p className="text-xs text-[#646a8a]">logements sous mandat</p>
          </Carte>

          <Carte className="flex flex-col gap-1">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[#151a33]">
              <Globe className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">Annonces actives</p>
            <p className="text-[26px] font-extrabold leading-tight text-[#151a33]">{k.logements}</p>
            <p className="text-xs text-[#646a8a]">Airbnb, Booking…</p>
          </Carte>

          <Carte className="flex flex-col gap-1 sm:col-span-2">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[#151a33]">
              <Tag className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">Portefeuille moyen</p>
            <p className="text-[26px] font-extrabold leading-tight text-[#151a33]">
              {portefeuilleMoyen} logements
            </p>
            <p className="text-xs text-[#646a8a]">
              {k.logements} logement{k.logements > 1 ? "s" : ""} sous mandat réparti
              {k.logements > 1 ? "s" : ""} entre {nbProprietaires} propriétaire
              {nbProprietaires > 1 ? "s" : ""}.
            </p>
          </Carte>
        </div>
      </div>

      {/* Ligne 3 (.ang7) : 3 cartes commissions/frais + Progression + 2 boutons récapitulatifs */}
      <div className="grid gap-3 rounded-[14px] bg-[#f6f7fb] p-3 lg:grid-cols-2">
        <div className="grid content-start gap-3 sm:grid-cols-2">
          <Carte className="flex flex-col gap-1">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[#151a33]">
              <Tag className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">
              Bénéfice net des upsells, ventes additionnelles
            </p>
            <p className="text-[24px] font-extrabold leading-tight text-[#151a33]">
              {euro(beneficeUpsells)}
            </p>
            <p className="text-xs text-[#646a8a]">sur la période sélectionnée (marge 30 %)</p>
          </Carte>

          <Carte className="flex flex-col gap-1">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[#151a33]">
              <Users className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">Frais de gestion</p>
            <p className="text-[24px] font-extrabold leading-tight text-[#151a33]">
              {euro(k.fraisGestionHt)}
            </p>
            <p className="text-xs text-[#646a8a]">Linge, consommables…</p>
          </Carte>

          <Carte className="flex flex-col gap-1 border-[#c9d8ff] bg-[#e6edff] sm:col-span-2">
            <span className="mb-1 grid size-10 place-items-center rounded-[10px] bg-white/80 text-[#002fa7]">
              <Tag className="size-5" aria-hidden />
            </span>
            <p className="text-[13px] font-semibold text-[#151a33]">
              Commissions encaissées nettes
            </p>
            <p className="text-[24px] font-extrabold leading-tight text-[#002fa7]">
              {euro(commNettes)}
            </p>
            <p className="text-xs text-[#646a8a]">sur la période sélectionnée</p>
          </Carte>
        </div>

        <div className="grid gap-3">
          <Carte className="min-w-0">
            <h2 className="text-[17px] font-bold text-[#151a33]">
              Progression des commissions et honoraires nets
            </h2>
            <p className="mt-0.5 text-xs text-[#646a8a]">
              Comparaison avec la même période de l’année précédente.
            </p>
            <div className="mt-2">
              <GraphiqueProgressionMontant mois={moisProgression ?? vue.mois} facteur={tauxComm} />
            </div>
          </Carte>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onOuvrir?.("encaissements")}
              className="flex items-center gap-3 rounded-[14px] border border-[#e3e6ef] bg-white px-4 py-3.5 text-left transition hover:border-[#002fa7]"
            >
              <FileText className="size-8 shrink-0 text-[#151a33]" aria-hidden />
              <span className="text-[13px] font-semibold text-[#151a33]">
                Tableau récapitulatif
                <small className="block text-[11.5px] font-normal text-[#646a8a]">
                  Commissions et upsells sur la période
                </small>
              </span>
            </button>
            <button
              type="button"
              onClick={() => onFacture?.()}
              className="flex items-center gap-3 rounded-[14px] border border-[#e3e6ef] bg-white px-4 py-3.5 text-left transition hover:border-[#002fa7]"
            >
              <FileText className="size-8 shrink-0 text-[#151a33]" aria-hidden />
              <span className="text-[13px] font-semibold text-[#151a33]">
                Tableau récapitulatif
                <small className="block text-[11.5px] font-normal text-[#646a8a]">
                  Frais de gestion sur la période
                </small>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Tableau L'activité par gestionnaire (sans boutons d'export) */}
      <Carte className="min-w-0">
        <h2 className="text-[17px] font-bold text-[#151a33]">L’activité par gestionnaire</h2>
        <p className="text-xs text-[#646a8a]">Sur la période sélectionnée</p>
        {vue.proprietaires.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#646a8a]">
            Aucun propriétaire sur cette période.
          </p>
        ) : (
          <ScrollHint className="mt-3">
            <table className="w-full min-w-[700px] text-left text-xs">
              <caption className="sr-only">Activité par gestionnaire et propriétaire</caption>
              <thead className="border-b border-[#eef0f5] text-[#151a33]">
                <tr>
                  {[
                    "Gestionnaire / Propriétaire",
                    "Portefeuille",
                    "Occupation",
                    "Loyers encaissés",
                    "Restant à encaisser",
                    "Détail",
                  ].map((h) => (
                    <th key={h} scope="col" className="px-2 py-2 font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {vue.proprietaires.map((p) => {
                  const restant = Math.max(0, p.attendu - p.encaisse);
                  const pctEnc =
                    p.attendu > 0 ? Math.min(100, Math.round((p.encaisse / p.attendu) * 100)) : 100;
                  return (
                    <tr key={p.id} className="border-b border-[#eef0f5] last:border-0">
                      <td className="px-2 py-3">
                        <span className="inline-flex items-center gap-2 font-semibold text-[#151a33]">
                          <span className="grid size-[30px] place-items-center rounded-full bg-[#dff1e7] text-[11px] font-bold text-[#1f7a55]">
                            {p.initiales}
                          </span>
                          {p.nom}
                        </span>
                      </td>
                      <td className="px-2 py-3">
                        <b className="text-[#151a33]">
                          {p.logements} logement{p.logements > 1 ? "s" : ""}
                        </b>
                      </td>
                      <td className="px-2 py-3">
                        <b className="text-[#151a33]">{p.taux} %</b>
                        <span className="mt-1 block h-1.5 w-28 overflow-hidden rounded-full bg-[#f6f7fb]">
                          <span
                            className="block h-full bg-[#1f7a55]"
                            style={{ width: `${p.taux}%` }}
                          />
                        </span>
                        <small className="text-[#646a8a]">
                          {p.nuitsReservees} / {p.nuitsDisponibles} nuits
                        </small>
                      </td>
                      <td className="px-2 py-3">
                        <b className="text-[#1f7a55]">
                          {euro(p.encaisse)} · {pctEnc} %
                        </b>
                        <span className="mt-1 block h-1.5 w-28 overflow-hidden rounded-full bg-[#f6f7fb]">
                          <span
                            className="block h-full bg-[#1f7a55]"
                            style={{ width: `${pctEnc}%` }}
                          />
                        </span>
                        <small className="text-[#646a8a]">sur {euro(p.attendu)} attendus</small>
                      </td>
                      <td className="px-2 py-3 font-semibold text-[#151a33]">{euro(restant)}</td>
                      <td className="px-2 py-3">
                        <button
                          type="button"
                          onClick={() => relancer(p.nom)}
                          className="inline-flex h-8 items-center rounded-[8px] border border-[#e3e6ef] bg-white px-3 text-[11.5px] font-semibold text-[#151a33] hover:border-[#002fa7]"
                        >
                          Relancer
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ScrollHint>
        )}
      </Carte>
      {tableauxProprietaires}
    </div>
  );
}

const COLONNES_TRI = [
  { id: "logement", label: "Logement" },
  { id: "reference", label: "Référence" },
  { id: "checkIn", label: "Check-in" },
  { id: "checkOut", label: "Check-out" },
  { id: "prix", label: "Prix" },
  { id: "ajustements", label: "Ajustements" },
  { id: "menage", label: "Ménage" },
  { id: "autres", label: "Autres services" },
  { id: "taxe", label: "Taxe de séjour" },
  { id: "ota", label: "Commission OTA" },
  { id: "agence", label: "Commission agence TTC" },
  { id: "net", label: "Net propriétaire" },
] as const;

type CleTri = (typeof COLONNES_TRI)[number]["id"];

function valeurTri(l: LigneEncaissementAnalyse, cle: CleTri) {
  switch (cle) {
    case "logement":
      return l.logement;
    case "reference":
      return l.reference;
    case "checkIn":
      return l.checkIn;
    case "checkOut":
      return l.checkOut;
    case "prix":
      return l.ventilation.prixReference;
    case "ajustements":
      return l.ventilation.ajustements;
    case "menage":
      return l.ventilation.menageLocataire;
    case "autres":
      return l.ventilation.autresServices;
    case "taxe":
      return l.ventilation.taxeSejour;
    case "ota":
      return l.ventilation.commissionOta;
    case "agence":
      return l.ventilation.commissionAgenceTtc;
    case "net":
      return l.net;
  }
}

export function EcranEncaissements({ vue }: { vue: AnalyseVue }) {
  const [tri, setTri] = useState<{ cle: CleTri; sens: 1 | -1 }>({ cle: "checkIn", sens: 1 });
  const lignes = useMemo(() => {
    return [...vue.lignes].sort((a, b) => {
      const va = valeurTri(a, tri.cle);
      const vb = valeurTri(b, tri.cle);
      const cmp =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb));
      return cmp * tri.sens;
    });
  }, [tri, vue.lignes]);
  const total = vue.lignes.reduce(
    (s, l) => ({
      prix: s.prix + l.ventilation.prixReference,
      ajustements: s.ajustements + l.ventilation.ajustements,
      menage: s.menage + l.ventilation.menageLocataire,
      autres: s.autres + l.ventilation.autresServices,
      taxe: s.taxe + l.ventilation.taxeSejour,
      ota: s.ota + l.ventilation.commissionOta,
      agence: s.agence + l.ventilation.commissionAgenceTtc,
      net: s.net + l.net,
    }),
    { prix: 0, ajustements: 0, menage: 0, autres: 0, taxe: 0, ota: 0, agence: 0, net: 0 },
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-[#e3e6ef] bg-white">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eef0f5] px-4 py-3">
        <div>
          <h2 className="text-sm font-medium text-[#151a33]">
            Tableau récapitulatif des encaissements
          </h2>
          <p className="text-xs text-[#646a8a]">
            Sur la période sélectionnée · {lignes.length} réservations
          </p>
        </div>
        <button
          type="button"
          onClick={() => telechargerDemo("encaissements-hucasa.csv", exporterEncaissementsCsv(vue))}
          className="inline-flex min-h-11 items-center gap-1 rounded-2xl border border-[#e3e6ef] px-3 text-xs text-[#151a33]"
        >
          <Download className="size-3.5" /> Exporter
        </button>
      </header>
      {lignes.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-[#646a8a]">
          Aucune réservation sur cette période.
        </p>
      ) : (
        <ScrollHint>
          <table className="w-full table-fixed text-left text-[11px] leading-snug [&_td]:px-1.5 [&_th]:px-1.5">
            <caption className="sr-only">Encaissements, commissions et net propriétaire</caption>
            <thead className="border-b border-[#eef0f5] bg-[#f7f8fa] text-[#646a8a]">
              <tr>
                {COLONNES_TRI.map((c) => (
                  <th key={c.id} scope="col" className="px-2 py-2 font-medium">
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center gap-1 sm:min-h-0"
                      onClick={() =>
                        setTri((t) => ({
                          cle: c.id,
                          sens: t.cle === c.id && t.sens === 1 ? -1 : 1,
                        }))
                      }
                    >
                      {c.label}
                      <span aria-hidden>
                        {tri.cle === c.id ? (tri.sens === 1 ? "↑" : "↓") : "↕"}
                      </span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.id} className="border-b border-[#eef0f5]">
                  <td className="px-2 py-2 text-[#151a33]">{l.logement}</td>
                  <td className="px-2 py-2">{l.reference}</td>
                  <td className="px-2 py-2">{dateCourte(l.checkIn)}</td>
                  <td className="px-2 py-2">{dateCourte(l.checkOut)}</td>
                  <td className="px-2 py-2">{euroFixe(l.ventilation.prixReference)}</td>
                  <td className="px-2 py-2">{euroFixe(l.ventilation.ajustements)}</td>
                  <td className="px-2 py-2">{euroFixe(l.ventilation.menageLocataire)}</td>
                  <td className="px-2 py-2">{euroFixe(l.ventilation.autresServices)}</td>
                  <td className="px-2 py-2">
                    {l.taxeGereeParPlateforme
                      ? "Taxe gérée par la plateforme"
                      : euroFixe(l.ventilation.taxeSejour)}
                  </td>
                  <td className="px-2 py-2">{euroFixe(l.ventilation.commissionOta)}</td>
                  <td className="px-2 py-2">{euroFixe(l.ventilation.commissionAgenceTtc)}</td>
                  <td className="px-2 py-2 font-medium text-[#151a33]">{euroFixe(l.net)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#f7f8fa] font-medium text-[#151a33]">
                <td className="px-2 py-2" colSpan={4}>
                  Total
                </td>
                <td className="px-2 py-2">{euroFixe(total.prix)}</td>
                <td className="px-2 py-2">{euroFixe(total.ajustements)}</td>
                <td className="px-2 py-2">{euroFixe(total.menage)}</td>
                <td className="px-2 py-2">{euroFixe(total.autres)}</td>
                <td className="px-2 py-2">{euroFixe(total.taxe)}</td>
                <td className="px-2 py-2">{euroFixe(total.ota)}</td>
                <td className="px-2 py-2">{euroFixe(total.agence)}</td>
                <td className="px-2 py-2">{euroFixe(total.net)}</td>
              </tr>
            </tfoot>
          </table>
        </ScrollHint>
      )}
      <p className="px-4 py-3 text-xs text-[#646a8a]">
        Net propriétaire = montant payé (paye) s'il est renseigné, sinon prix de référence −
        commission OTA. Ménage locataire, commission agence, autres services et taxe de séjour sont
        affichés à titre informatif et ne sont pas déduits. La colonne Ajustements reprend les
        remboursements voyageur.
      </p>
    </section>
  );
}

export function EcranCautions({ vue }: { vue: AnalyseVue }) {
  const total = vue.cautions.reduce(
    (s, c) => ({
      du: s.du + c.du,
      encaisse: s.encaisse + c.encaisse,
      rembourse: s.rembourse + c.rembourse,
      retenu: s.retenu + c.retenu,
      solde: s.solde + c.solde,
    }),
    { du: 0, encaisse: 0, rembourse: 0, retenu: 0, solde: 0 },
  );
  return (
    <section className="overflow-hidden rounded-2xl border border-[#e3e6ef] bg-white">
      <header className="border-b border-[#eef0f5] px-4 py-3">
        <h2 className="text-sm font-medium text-[#151a33]">
          Encaissements et remboursements de caution
        </h2>
        <p className="text-xs text-[#646a8a]">
          Encaissée à l'arrivée, restituée au départ, diminuée d'une retenue explicitement motivée.
        </p>
      </header>
      {vue.cautions.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-[#646a8a]">
          Aucune caution sur cette période.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-surface-soft md:hidden">
            {vue.cautions.map((c) => (
              <li key={c.id} className="space-y-1 px-4 py-3 text-sm">
                <p className="font-medium text-[#151a33]">
                  {c.logement} · {c.occupant}
                </p>
                <p className="text-xs text-[#646a8a]">
                  {c.reference} · {dateCourte(c.checkIn)} → {dateCourte(c.checkOut)}
                </p>
                <p>Encaissé {euroFixe(c.encaisse)}</p>
                <p>Remboursé {euroFixe(c.rembourse)}</p>
                <p>Retenu {euroFixe(c.retenu)}</p>
                <p className="text-[#151a33]">Solde détenu {euroFixe(c.solde)}</p>
              </li>
            ))}
          </ul>
          <ScrollHint className="hidden md:block">
            <table className="w-full min-w-[860px] text-left text-xs">
              <caption className="sr-only">Cautions encaissées, remboursées et retenues</caption>
              <thead className="border-b border-[#eef0f5] bg-[#f7f8fa] text-[#646a8a]">
                <tr>
                  {[
                    "Logement",
                    "Référence",
                    "Voyageur",
                    "Arrivée",
                    "Départ",
                    "Due",
                    "Encaissée",
                    "Remboursée",
                    "Retenue",
                    "Solde détenu",
                  ].map((h) => (
                    <th key={h} scope="col" className="px-2 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {vue.cautions.map((c) => (
                  <tr key={c.id} className="border-b border-[#eef0f5]">
                    <td className="px-2 py-2 text-[#151a33]">{c.logement}</td>
                    <td className="px-2 py-2">{c.reference}</td>
                    <td className="px-2 py-2">{c.occupant}</td>
                    <td className="px-2 py-2">{dateCourte(c.dateEncaissement ?? c.checkIn)}</td>
                    <td className="px-2 py-2">{dateCourte(c.checkOut)}</td>
                    <td className="px-2 py-2">{euroFixe(c.du)}</td>
                    <td className="px-2 py-2">{euroFixe(c.encaisse)}</td>
                    <td className="px-2 py-2">{euroFixe(c.rembourse)}</td>
                    <td className="px-2 py-2">{euroFixe(c.retenu)}</td>
                    <td className="px-2 py-2 font-medium">{euroFixe(c.solde)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#f7f8fa] font-medium">
                  <td className="px-2 py-2" colSpan={5}>
                    Total
                  </td>
                  <td className="px-2 py-2">{euroFixe(total.du)}</td>
                  <td className="px-2 py-2">{euroFixe(total.encaisse)}</td>
                  <td className="px-2 py-2">{euroFixe(total.rembourse)}</td>
                  <td className="px-2 py-2">{euroFixe(total.retenu)}</td>
                  <td className="px-2 py-2">{euroFixe(total.solde)}</td>
                </tr>
              </tfoot>
            </table>
          </ScrollHint>
        </>
      )}
    </section>
  );
}

export function EcranFacture({
  vue,
  onVoyageur,
}: {
  vue: AnalyseVue;
  onVoyageur: (id: string) => void;
}) {
  const totaux = totauxFacture(vue.factureProprietaire);
  const pieds = piedsFacture(vue);
  return (
    <div className="space-y-4">
      <article className="rounded-2xl border border-[#e3e6ef] bg-white p-4 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e3e6ef] pb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#646a8a]">
              Mandat de gestion
            </p>
            <h2 className="mt-1 text-xl text-[#151a33]">Facture propriétaire</h2>
            <p className="text-sm text-[#646a8a]">
              {dateCourte(vue.filtre.debut)} → {dateCourte(vue.filtre.fin)}
            </p>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-[#151a33]">
            Inclut les honoraires de mise en location et l'état des lieux lorsqu'ils sont prévus au
            mandat.
          </p>
        </header>

        <p className="mt-4 text-sm leading-relaxed text-[#151a33]">
          Prestation facturée : nature précise, période concernée, quantité si elle s'applique, prix
          unitaire HT et taux de TVA. Les montants donnent le total HT, la TVA par taux et le total
          TTC.
        </p>
        <p className="mt-2 text-xs text-[#646a8a]">
          Quand les honoraires sont un pourcentage du loyer, le taux TTC et la base figurent sur la
          ligne. Les frais correspondent à ce qui est prévu contractuellement.
        </p>

        {vue.factureProprietaire.length === 0 ? (
          <p className="py-8 text-sm text-[#646a8a]">
            Aucune prestation à facturer sur cette période.
          </p>
        ) : (
          <ScrollHint className="mt-4">
            <table className="w-full min-w-[760px] text-left text-xs">
              <caption className="sr-only">Lignes de la facture propriétaire</caption>
              <thead className="border-b border-[#eef0f5] text-[#646a8a]">
                <tr>
                  {["Nature", "Période", "Qté", "PU HT", "TVA", "Total HT", "TVA", "TTC"].map(
                    (h, i) => (
                      <th key={`${h}-${i}`} scope="col" className="px-2 py-2 font-medium">
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {vue.factureProprietaire.map((l) => {
                  const m = {
                    ht: l.quantite * l.prixUnitaireHt,
                    tva: l.tvaForcee ?? Math.round(l.quantite * l.prixUnitaireHt * l.tauxTva),
                  };
                  return (
                    <tr key={l.id} className="border-b border-[#eef0f5] align-top">
                      <td className="px-2 py-2 text-[#151a33]">{l.nature}</td>
                      <td className="px-2 py-2">{l.periode}</td>
                      <td className="px-2 py-2">{l.quantite}</td>
                      <td className="px-2 py-2">{euroFixe(l.prixUnitaireHt)}</td>
                      <td className="px-2 py-2">{formatTaux(l.tauxTva)}</td>
                      <td className="px-2 py-2">{euroFixe(m.ht)}</td>
                      <td className="px-2 py-2">{euroFixe(m.tva)}</td>
                      <td className="px-2 py-2">{euroFixe(m.ht + m.tva)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ScrollHint>
        )}

        <dl className="mt-4 grid gap-2 text-sm sm:max-w-sm sm:ml-auto">
          <div className="flex justify-between gap-4">
            <dt className="text-[#646a8a]">Total HT</dt>
            <dd>{euroFixe(totaux.totalHt)}</dd>
          </div>
          {totaux.tvaParTaux.map((t) => (
            <div key={t.taux} className="flex justify-between gap-4">
              <dt className="text-[#646a8a]">TVA {formatTaux(t.taux)}</dt>
              <dd>{euroFixe(t.tva)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 border-t border-[#e3e6ef] pt-2 font-medium text-[#151a33]">
            <dt>Total TTC</dt>
            <dd>{euroFixe(totaux.totalTtc)}</dd>
          </div>
        </dl>

        <div className="mt-6 grid gap-3 border-t border-[#e3e6ef] pt-4 md:grid-cols-2">
          <Carte teinte="menthe">
            <p className="text-xs text-[#151a33]">
              Montant reversé dans le cas où le mandataire perçoit les loyers
            </p>
            <p className="mt-2 text-2xl text-[#0f7a45]">{euroFixe(pieds.reverse)}</p>
            <p className="mt-1 text-xs text-[#646a8a]">
              Somme des nets des séjours encaissés par le mandataire.
            </p>
          </Carte>
          <Carte teinte="sable">
            <p className="text-xs text-[#151a33]">
              Montant dû au titre des commissions et honoraires dans le cas où le mandataire ne
              perçoit pas les loyers
            </p>
            <p className="mt-2 text-2xl text-[#8a5a00]">{euroFixe(pieds.du)}</p>
            <p className="mt-1 text-xs text-[#646a8a]">
              Honoraires TTC des séjours encaissés par le propriétaire, plus les frais de gestion
              avancés.
            </p>
          </Carte>
        </div>
      </article>

      <section className="rounded-2xl border border-[#e3e6ef] bg-white p-4">
        <h2 className="text-sm font-medium text-[#151a33]">Factures voyageurs</h2>
        <p className="text-xs text-[#646a8a]">
          Une facture par séjour : loyer exonéré, services à 20 % et taxe de séjour hors TVA.
        </p>
        {vue.facturesVoyageurs.length === 0 ? (
          <p className="py-6 text-sm text-[#646a8a]">Aucun séjour à facturer.</p>
        ) : (
          <ul className="mt-3 divide-y divide-surface-soft">
            {vue.facturesVoyageurs.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="text-sm text-[#151a33]">{f.occupant}</p>
                  <p className="text-xs text-[#646a8a]">
                    {f.logement} · {f.reference} · {f.periode}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-[#151a33]">{euroFixe(f.totalTtc)}</span>
                  <button
                    type="button"
                    onClick={() => onVoyageur(f.id)}
                    className="inline-flex min-h-11 items-center text-xs font-medium text-[#002fa7]"
                  >
                    Voir
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {vue.fraisGestion.length > 0 && (
        <section className="rounded-2xl border border-[#e3e6ef] bg-white p-4">
          <h2 className="text-sm font-medium text-[#151a33]">Détail des frais de gestion</h2>
          <p className="text-xs text-[#646a8a]">
            Ménage, linge, consommables, check-in, check-out, commission exceptionnelle (travaux).
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {vue.fraisGestion.map((f) => (
              <li key={`${f.nature}-${f.prixUnitaireHt}`} className="flex justify-between gap-3">
                <span>
                  {f.nature} · {f.quantite} × {euroFixe(f.prixUnitaireHt)}
                </span>
                <span>{euroFixe(f.totalHt)} HT</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(vue.reglesFacturation.mention || vue.reglesFacturation.chargeMandataireHt > 0) && (
        <section
          className="rounded-2xl border border-[#e3e6ef] bg-white p-4 text-sm"
          data-testid="regles-facturation"
        >
          {vue.reglesFacturation.mention && (
            <p className="text-[#151a33]">{vue.reglesFacturation.mention}.</p>
          )}
          {vue.reglesFacturation.chargeMandataireHt > 0 && (
            <p className="mt-1 flex justify-between gap-3 text-[#151a33]">
              <span>Prestations à la charge du mandataire (hors facture propriétaire)</span>
              <span>{euroFixe(vue.reglesFacturation.chargeMandataireHt)} HT</span>
            </p>
          )}
        </section>
      )}
    </div>
  );
}

export function EcranAnalyse2({
  vue,
  onNotes,
  onVoir,
}: {
  vue: AnalyseVue;
  onNotes: () => void;
  onVoir: (id: string) => void;
}) {
  const k = vue.kpi;
  // Tout est au prorata des nuits de la période : un séjour à cheval sur deux années, ou un
  // bail d'un an, ne pèse que pour ses nuits comprises dans la fenêtre choisie.
  const nuits = k.nuitsCourteDuree;
  const revenuNuit = nuits > 0 ? Math.round(k.revenuCourteDuree / nuits) : 0;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Kpi
          titre="Revenu total"
          valeur={euro(k.revenuTotal)}
          detail={libelleEvolution(k.variationRevenu)}
        />
        <Kpi
          titre="Revenu moyen par nuit"
          valeur={euro(revenuNuit)}
          detail="Courte durée, toutes plateformes"
          extra={`${nuits} nuits`}
        />
        <Kpi
          titre="Frais de ménage"
          valeur={euro(k.fraisMenageHt)}
          detail="Missions de ménage de la période, au barème HT"
          extra={`${k.nbMenages} ménage${k.nbMenages > 1 ? "s" : ""}`}
        />
        <Kpi
          titre="Commissions"
          valeur={euro(k.commissionsOtaPeriode)}
          detail="Plateformes OTA"
          extra={
            k.revenuTotal
              ? formatTaux(k.commissionsOtaPeriode / k.revenuTotal) + " moy."
              : undefined
          }
        />
        <Kpi titre="Autres revenus" valeur={euro(k.upsells)} detail="Services additionnels" />
        <Kpi
          titre="Avis, notes et commentaires"
          valeur={k.noteMoyenne !== null ? `${k.noteMoyenne.toLocaleString("fr-FR")}/5` : "—"}
          detail={
            k.nbNotes
              ? `Basé sur ${k.nbNotes} logement${k.nbNotes > 1 ? "s" : ""}`
              : "Aucune note enregistrée"
          }
          extra="La note des plateformes n'est pas importée"
          action="Voir le détail →"
          onAction={onNotes}
        />
      </div>
      <Carte className="min-w-0">
        <h2 className="text-sm font-medium text-[#151a33]">Évolution des revenus</h2>
        <p className="text-xs text-[#646a8a]">
          Revenus bruts et nets, après commissions, répartis par mois sur les nuits du séjour
        </p>
        <GraphiqueProgression
          mois={vue.mois}
          serieA="revenuNet"
          serieB="revenuBrut"
          nomA="Net"
          nomB="Brut"
        />
      </Carte>
      <TableauHistorique
        titre="Liste des réservations"
        sousTitre={`${vue.historique.length} réservations`}
        lignes={vue.historique}
        variante="reservations"
        onVoir={onVoir}
      />
    </div>
  );
}

export function EcranAnalyse3({ vue, onVoir }: { vue: AnalyseVue; onVoir: (id: string) => void }) {
  const k = vue.kpi;
  const [selection, setSelection] = useState<string[]>([]);
  const toggle = (id: string) =>
    setSelection((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const exporterFiche = () => {
    const source =
      selection.length > 0
        ? vue.historique.filter((h) => selection.includes(h.id))
        : vue.historique;
    const lignes = [
      "Nom;Logement;Arrivée;Départ;Référence;Montant;Commission OTA;Canal;Statut",
      ...source.map(
        (h) =>
          `${h.nom};${h.logement};${dateCourte(h.arrivee)};${dateCourte(h.depart)};${h.reference};${(h.montant / 100).toFixed(2)};${(h.commission / 100).toFixed(2)};${h.canal};${h.statutPaiement}`,
      ),
    ];
    telechargerDemo("fiche-paiement-hucasa.csv", lignes.join("\n"));
  };
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg text-[#151a33]">Historique des paiements</h2>
        <p className="text-sm text-[#151a33]">
          Historique complet des transactions · logements et gestionnaires
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi
          titre="Revenu total"
          valeur={euro(k.revenuTotal)}
          detail="Propriétaires et gestionnaires"
        />
        <Kpi
          titre="Revenus validés"
          valeur={euro(k.revenusValides)}
          detail="Montant net des séjours soldés"
          extra={k.net > 0 ? `${formatTaux(k.revenusValides / k.net)} du net encaissé` : undefined}
        />
        <Kpi
          titre="Commissions totales"
          valeur={euro(k.commissionsOtaPeriode)}
          detail="Frais et commissions OTA"
          extra={k.revenuTotal ? formatTaux(k.commissionsOtaPeriode / k.revenuTotal) : undefined}
        />
      </div>
      <TableauHistorique
        titre="Historique des paiements"
        sousTitre={`Solde par propriétaire : ${vue.historique.length} transactions · ${selection.length} sélectionnées`}
        lignes={vue.historique}
        variante="paiements"
        selection={selection}
        onToggle={toggle}
        onVoir={onVoir}
        action={
          <button
            type="button"
            onClick={exporterFiche}
            className="inline-flex min-h-11 items-center gap-1 rounded-2xl bg-ink px-3 text-xs font-medium text-white"
          >
            Créer une fiche de paiement
          </button>
        }
      />
    </div>
  );
}

function TableauHistorique({
  titre,
  sousTitre,
  lignes,
  variante,
  selection,
  onToggle,
  onVoir,
  action,
}: {
  titre: string;
  sousTitre: string;
  lignes: LigneHistorique[];
  variante: "reservations" | "paiements";
  selection?: string[];
  onToggle?: (id: string) => void;
  onVoir: (id: string) => void;
  action?: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#e3e6ef] bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef0f5] px-4 py-3">
        <div>
          <h2 className="text-sm font-medium text-[#151a33]">{titre}</h2>
          <p className="text-xs text-[#646a8a]">{sousTitre}</p>
        </div>
        {action}
      </header>
      {lignes.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-[#646a8a]">
          Aucune réservation sur cette période.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-surface-soft lg:hidden">
            {lignes.map((h) => (
              <li key={h.id} className="space-y-1 px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-[#151a33]">{h.nom}</p>
                  <Pastille ton={tonStatut(h.statutPaiement)}>{h.statutPaiement}</Pastille>
                </div>
                <p className="text-xs text-[#646a8a]">
                  {h.logement} · {h.localisation} · {h.canal}
                </p>
                <p className="text-xs text-[#151a33]">
                  {dateCourte(h.arrivee)} → {dateCourte(h.depart)} · {h.nuits} nuits
                </p>
                <p className="text-sm text-[#151a33]">
                  {euro(h.montant)}
                  {variante === "paiements" && (
                    <span className="text-danger-loyer"> −{euro(h.commission)}</span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => onVoir(h.id)}
                  className="inline-flex min-h-11 items-center text-xs font-medium text-[#002fa7]"
                >
                  Voir
                </button>
              </li>
            ))}
          </ul>
          <ScrollHint className="hidden lg:block">
            <table className="w-full min-w-[920px] text-left text-xs">
              <caption className="sr-only">{titre}</caption>
              <thead className="border-b border-[#eef0f5] text-[#646a8a]">
                <tr>
                  {variante === "paiements" && <th className="w-10 px-3 py-2" />}
                  {(variante === "paiements"
                    ? [
                        "Nom",
                        "Logement",
                        "Arrivée",
                        "Départ",
                        "Référence",
                        "Montant",
                        "Commission",
                        "Canal",
                        "Statut",
                        "",
                      ]
                    : [
                        "Logement",
                        "Localisation",
                        "Référence",
                        "Arrivée",
                        "Départ",
                        "Nuits",
                        "Canal",
                        "Montant",
                        "Statut",
                        "",
                      ]
                  ).map((h) => (
                    <th key={h || "actions"} scope="col" className="px-2 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lignes.map((h) => (
                  <tr key={h.id} className="border-b border-[#eef0f5] last:border-0">
                    {variante === "paiements" && (
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={selection?.includes(h.id) ?? false}
                          onChange={() => onToggle?.(h.id)}
                          aria-label={`Sélectionner ${h.nom}`}
                        />
                      </td>
                    )}
                    {variante === "paiements" ? (
                      <td className="px-2 py-2">
                        <span className="inline-flex items-center gap-2 text-[#151a33]">
                          <span className="flex size-6 items-center justify-center rounded-full bg-[#f6f7fb] text-[10px]">
                            {h.initiales}
                          </span>
                          {h.nom}
                        </span>
                      </td>
                    ) : (
                      <td className="px-2 py-2 text-[#151a33]">{h.logement}</td>
                    )}
                    <td className="px-2 py-2">
                      {variante === "paiements" ? h.logement : h.localisation}
                    </td>
                    {variante === "reservations" && <td className="px-2 py-2">{h.reference}</td>}
                    <td className="px-2 py-2">{dateCourte(h.arrivee)}</td>
                    <td className="px-2 py-2">{dateCourte(h.depart)}</td>
                    {variante === "paiements" ? (
                      <td className="px-2 py-2">{h.reference}</td>
                    ) : (
                      <td className="px-2 py-2">{h.nuits}</td>
                    )}
                    {variante === "reservations" && <td className="px-2 py-2">{h.canal}</td>}
                    <td className="px-2 py-2">{euro(h.montant)}</td>
                    {variante === "paiements" && (
                      <td className={cn("px-2 py-2", h.commission > 0 && "text-danger-loyer")}>
                        −{euro(h.commission)}
                      </td>
                    )}
                    {variante === "paiements" && <td className="px-2 py-2">{h.canal}</td>}
                    <td className="px-2 py-2">
                      <Pastille
                        ton={tonStatut(
                          variante === "reservations" ? h.statutSejour : h.statutPaiement,
                        )}
                      >
                        {variante === "reservations" ? h.statutSejour : h.statutPaiement}
                      </Pastille>
                    </td>
                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onVoir(h.id)}
                        className="font-medium text-[#002fa7]"
                      >
                        Voir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollHint>
        </>
      )}
    </section>
  );
}
