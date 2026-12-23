// SOURCE: Hublify V1.0 — Maq V1 Gestionnaire / Analyse, Analyse 2, Analyse 3

import {
  Clock,
  Download,
  FileDown,
  Info,
  Lightbulb,
  Moon,
  MoonStar,
  Sun,
  Users,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ScrollHint } from "@/components/layout/ScrollHint";
import {
  GraphiqueCanaux,
  GraphiqueEncaissements,
  GraphiqueOccupationMaquette,
  GraphiqueProgression,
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
  passerelle,
  onOuvrir,
  onNotes,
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
}: {
  vue: AnalyseVue;
  passerelle: boolean;
  onOuvrir: (vue: "encaissements" | "cautions" | "facture") => void;
  onNotes: () => void;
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
}) {
  const [paiement, setPaiement] = useState<FacturePrestaVue | null>(null);
  const [montantSaisi, setMontantSaisi] = useState("");
  const [erreurPaiement, setErreurPaiement] = useState("");
  const k = vue.kpi;
  const variation = libelleEvolution(k.variationRevenu);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-3">
        <Kpi
          titre="Loyers attendus"
          valeur={euro(k.loyerAttendu)}
          detail="Loyer des nuits de la période (au prorata), hors charges refacturées"
          extra={variation}
        />
        <Kpi
          teinte="menthe"
          titre="Loyers encaissés"
          valeur={euro(k.loyerEncaisse)}
          detail="Montant déjà reçu pour ces nuits, plafonné au loyer dû"
        />
        <Kpi
          teinte="sable"
          titre="Restant en attente"
          valeur={euro(k.loyerRestant)}
          detail="Écart entre le loyer attendu et le loyer encaissé"
        />
      </div>
      <p className="text-xs text-[#646a8a]">
        {passerelle
          ? "Passerelle de paiement activée dans le paramétrage. Les encaissements viennent du dossier : aucune connexion Stripe n'est ouverte."
          : "Aucune passerelle de paiement activée. La connexion Stripe reste à brancher ; rien n'est prélevé depuis cet écran."}
      </p>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.8fr)]">
        <Carte className="min-w-0">
          <h2 className="text-sm font-medium text-[#151a33]">Encaissements hors caution</h2>
          <p className="text-xs text-[#646a8a]">
            Encaissés et restant à encaisser, par mois d'arrivée
          </p>
          <GraphiqueEncaissements mois={vue.mois} />
        </Carte>
        <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
          <Kpi
            titre="Cautions et dépôts"
            valeur={euro(k.cautionEncaissee)}
            detail={`${euro(k.cautionRendue)} rendus`}
            action="Voir les mouvements →"
            onAction={() => onOuvrir("cautions")}
          />
          <Kpi
            titre="Montant retenu"
            valeur={euro(k.cautionRetenue)}
            detail="Sur la période sélectionnée"
          />
          <Kpi
            titre="Upsells et ventes additionnelles"
            valeur={euro(k.upsells)}
            detail="Sur la période sélectionnée"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          titre="Frais de gestion"
          valeur={euro(k.fraisGestionHt)}
          detail="Ménage, linge, consommables, check-in, check-out, travaux"
          extra="Hors net propriétaire"
          action="Détail et facture →"
          onAction={() => onOuvrir("facture")}
        />
        <Kpi
          titre="Commissions OTA et taxes"
          valeur={euro(k.commissionsOta + k.taxes)}
          detail={`OTA ${euro(k.commissionsOta)} · taxes ${euro(k.taxes)}`}
          extra="Déduite du net seulement si paye absent"
        />
        <Kpi
          titre="Commissions de gestion"
          valeur={euro(k.commissionAgenceTtc)}
          detail="Honoraires TTC, par plateforme dans le tableau"
          extra="Hors net propriétaire"
        />
        <Kpi
          teinte="menthe"
          titre="Montant encaissé net"
          valeur={euro(k.net)}
          detail="Payout : paye saisi, sinon montant − OTA"
          action="Tableau des encaissements →"
          onAction={() => onOuvrir("encaissements")}
        />
      </div>

      <Carte className="min-w-0">
        <h2 className="text-sm font-medium text-[#151a33]">Commissions par plateforme</h2>
        <p className="text-xs text-[#646a8a]">
          Taux effectif = commission OTA ÷ prix de référence. Les parts de nuits totalisent 100 %.
        </p>
        <TableauCanaux vue={vue} />
      </Carte>

      <Carte className="min-w-0">
        <h2 className="text-sm font-medium text-[#151a33]">Progression du bénéfice net</h2>
        <p className="text-xs text-[#646a8a]">Net propriétaire et loyer brut, par mois d'arrivée</p>
        <GraphiqueProgression mois={vue.mois} serieA="net" serieB="brut" nomA="Net" nomB="Brut" />
        <button
          type="button"
          onClick={onNotes}
          className="mt-2 inline-flex min-h-11 items-center text-xs font-medium text-[#002fa7]"
        >
          Avis des logements
          {k.noteMoyenne !== null ? ` · ${k.noteMoyenne.toLocaleString("fr-FR")}/5` : ""} →
        </button>
      </Carte>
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

      <Carte className="min-w-0">
        <h2 className="text-sm font-medium text-[#151a33]">Facturation prestataires</h2>
        <p className="text-xs text-[#646a8a]">
          Factures des prestations dont le tarif est posé. Le paiement est enregistré sur la
          mission.
        </p>
        {factures.length === 0 ? (
          <p className="py-6 text-sm text-[#646a8a]">
            Aucune facture prestataire sur cette période.
          </p>
        ) : (
          <ScrollHint className="mt-3">
            <table className="w-full min-w-[760px] text-left text-xs">
              <caption className="sr-only">Factures dues aux prestataires</caption>
              <thead className="border-b border-[#eef0f5] text-[#646a8a]">
                <tr>
                  {["Prestataire", "Logement", "Date", "Facturé", "Restant", "Action"].map((h) => (
                    <th key={h} scope="col" className="px-2 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {factures.map((f) => (
                  <tr key={f.id} className="border-b border-[#eef0f5] last:border-0">
                    <td className="px-2 py-2 text-[#151a33]">
                      {f.prestataire}
                      <span className="block text-[#646a8a]">{f.titre}</span>
                    </td>
                    <td className="px-2 py-2">{f.logement}</td>
                    <td className="px-2 py-2">{dateCourte(f.date)}</td>
                    <td className="px-2 py-2">{euroSaisi(f.du)}</td>
                    <td className="px-2 py-2">{euroSaisi(f.restant)}</td>
                    <td className="px-2 py-2">
                      <div className="flex flex-wrap gap-2">
                        {peutPayer && f.restant > 0 && onPayer && (
                          <button
                            type="button"
                            onClick={() => onPayer(f.id)}
                            className="inline-flex h-8 items-center rounded-full bg-[#002fa7] px-3 text-xs font-semibold text-white hover:bg-[#002382]"
                          >
                            Payer
                          </button>
                        )}
                        {peutPayer && f.restant > 0 && onAjouterPaiement && (
                          <button
                            type="button"
                            onClick={() => {
                              setPaiement(f);
                              setMontantSaisi(String(f.restant));
                              setErreurPaiement("");
                            }}
                            className="inline-flex h-8 items-center rounded-full border border-[#e3e6ef] px-3 text-xs"
                          >
                            Ajouter paiement
                          </button>
                        )}
                        {f.restant === 0 && (
                          <span className="inline-flex h-8 items-center text-[#646a8a]">Payé</span>
                        )}
                        {onFacture && (
                          <button
                            type="button"
                            onClick={() => onFacture(f.id)}
                            aria-label={`Télécharger la facture de ${f.prestataire}`}
                            className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e3e6ef] px-3 text-xs"
                          >
                            <FileDown className="size-3" />
                            Facture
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

function TableauCanaux({ vue }: { vue: AnalyseVue }) {
  if (vue.canaux.length === 0) {
    return <p className="py-6 text-sm text-[#646a8a]">Aucune commission sur cette période.</p>;
  }
  return (
    <ScrollHint className="mt-3">
      <table className="w-full min-w-[640px] text-left text-xs">
        <caption className="sr-only">Commissions OTA par plateforme</caption>
        <thead className="border-b border-[#eef0f5] text-[#646a8a]">
          <tr>
            {[
              "Plateforme",
              "Nuits",
              "Part",
              "Prix de référence",
              "Commission OTA",
              "Taux effectif",
            ].map((h) => (
              <th key={h} scope="col" className="px-2 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {vue.canaux.map((c) => (
            <tr key={c.canal} className="border-b border-[#eef0f5] last:border-0">
              <td className="px-2 py-2 text-[#151a33]">{c.canal}</td>
              <td className="px-2 py-2">{c.nuits}</td>
              <td className="px-2 py-2">{c.partNuits} %</td>
              <td className="px-2 py-2">{euroFixe(c.prix)}</td>
              <td className="px-2 py-2">{euroFixe(c.commissionOta)}</td>
              <td className="px-2 py-2">{formatTaux(c.tauxEffectif)}</td>
            </tr>
          ))}
          <tr className="font-medium text-[#151a33]">
            <td className="px-2 py-2">Total</td>
            <td className="px-2 py-2">{vue.canaux.reduce((n, c) => n + c.nuits, 0)}</td>
            <td className="px-2 py-2">100 %</td>
            <td className="px-2 py-2">{euroFixe(vue.canaux.reduce((n, c) => n + c.prix, 0))}</td>
            <td className="px-2 py-2">{euroFixe(vue.kpi.commissionsOta)}</td>
            <td className="px-2 py-2" />
          </tr>
        </tbody>
      </table>
    </ScrollHint>
  );
}

export function EcranGestionnaires({
  vue,
  onFacture,
}: {
  vue: AnalyseVue;
  onFacture?: () => void;
}) {
  const k = vue.kpi;
  const proprietaires = Math.max(1, vue.proprietaires.length);
  const exporterPortefeuille = () => {
    const lignes = [
      "Propriétaire;Logements;Occupation;Encaissé;Attendu;Net;Commission OTA",
      ...vue.proprietaires.map(
        (p) =>
          `${p.nom};${p.logements};${p.taux};${p.encaisse};${p.attendu};${p.net};${p.commissionOta}`,
      ),
    ];
    telechargerDemo("portefeuille-gestionnaires.csv", lignes.join("\n"));
    toastOk("Portefeuille exporté.");
  };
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
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          titre="Portefeuille moyen"
          valeur={String(Math.round((k.logements / proprietaires) * 10) / 10)}
          detail={`${k.logements} logements répartis entre ${vue.proprietaires.length} propriétaire${vue.proprietaires.length > 1 ? "s" : ""}`}
        />
        <Kpi
          titre="Commissions encaissées nettes"
          valeur={euro(k.commissionAgenceTtc)}
          detail="Honoraires TTC de la période"
        />
        <Kpi
          titre="Frais de gestion"
          valeur={euro(k.fraisGestionHt)}
          detail="Linge, consommables, missions"
        />
        <Kpi
          titre="Bénéfice net des upsells"
          valeur={euro(k.upsells)}
          detail="Sur la période sélectionnée"
        />
      </div>
      <Carte className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-medium text-[#151a33]">Portefeuille en gestion</h2>
            <p className="text-xs text-[#646a8a]">
              Une ligne par propriétaire mandant. Le gestionnaire du compte consolide ces soldes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exporterPortefeuille}
              className="inline-flex h-9 items-center gap-1.5 rounded-2xl border border-[#e3e6ef] px-3 text-xs text-[#151a33]"
            >
              <Download className="size-3" /> Exporter le portefeuille
            </button>
            {onFacture && (
              <button
                type="button"
                onClick={onFacture}
                className="inline-flex h-9 items-center rounded-2xl border border-[#e3e6ef] px-3 text-xs text-[#151a33]"
              >
                Facturation propriétaire
              </button>
            )}
          </div>
        </div>
        {vue.proprietaires.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#646a8a]">
            Aucun propriétaire sur cette période.
          </p>
        ) : (
          <ScrollHint className="mt-3">
            <table className="w-full min-w-[760px] text-left text-xs">
              <caption className="sr-only">Encaissements par propriétaire</caption>
              <thead className="border-b border-[#eef0f5] text-[#646a8a]">
                <tr>
                  {[
                    "Propriétaire",
                    "Logements",
                    "Occupation",
                    "Encaissements",
                    "Net propriétaire",
                    "Commission OTA",
                    "Action",
                  ].map((h) => (
                    <th key={h} scope="col" className="px-2 py-2 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {vue.proprietaires.map((p) => (
                  <tr key={p.id} className="border-b border-[#eef0f5] last:border-0">
                    <td className="px-2 py-3">
                      <span className="inline-flex items-center gap-2 text-[#151a33]">
                        <span className="flex size-7 items-center justify-center rounded-full bg-[#f6f7fb] text-[10px]">
                          {p.initiales}
                        </span>
                        {p.nom}
                      </span>
                    </td>
                    <td className="px-2 py-3">{p.logements}</td>
                    <td className="px-2 py-3">
                      <p>{p.taux} %</p>
                      <span className="mt-1 block h-1.5 w-28 overflow-hidden rounded-full bg-[#f6f7fb]">
                        <span className="block h-full bg-ink" style={{ width: `${p.taux}%` }} />
                      </span>
                      <p className="mt-1 text-[#646a8a]">
                        {p.nuitsReservees} / {p.nuitsDisponibles} nuits
                      </p>
                    </td>
                    <td className="px-2 py-3">
                      <p>{euro(p.encaisse)}</p>
                      <p className="text-[#646a8a]">sur {euro(p.attendu)}</p>
                      <span className="mt-1 block h-1.5 w-28 overflow-hidden rounded-full bg-[#f6f7fb]">
                        <span
                          className="block h-full bg-ink-body"
                          style={{
                            width: `${p.attendu > 0 ? Math.min(100, Math.round((p.encaisse / p.attendu) * 100)) : 0}%`,
                          }}
                        />
                      </span>
                    </td>
                    <td className="px-2 py-3 text-[#151a33]">{euroFixe(p.net)}</td>
                    <td className="px-2 py-3">{euroFixe(p.commissionOta)}</td>
                    <td className="px-2 py-3">
                      <button
                        type="button"
                        onClick={() => relancer(p.nom)}
                        className="inline-flex h-8 items-center rounded-full border border-[#e3e6ef] px-3 text-[11px] text-[#151a33]"
                      >
                        Relancer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollHint>
        )}
      </Carte>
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
