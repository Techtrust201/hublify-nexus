// SOURCE: Hublify V1.0 — Maq V1 Gestionnaire / Analyse
// Frames : Dashboard occupation, Revenus et paiements, Gestionnaires,
// Facture propriétaire, Analyse 2 (69:1700), Analyse 3 (69:2651).

import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth, useDroit } from "@/auth/auth-context";
import { facturationOrgDistant } from "@/data/session-remote";
import { tarifPrestataireEuros } from "@/lib/facturation-missions";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import {
  EcranAnalyse2,
  EcranAnalyse3,
  EcranCautions,
  EcranEncaissements,
  EcranFacture,
  EcranGestionnaires,
  EcranOccupation,
  EcranRevenus,
} from "@/components/analyse/ecrans";
import { dateCourte, euroFixe } from "@/components/analyse/presentation";
import { TableauxProprietaires } from "@/components/analyse/TableauxProprietaires";
import { BarreOnglets } from "@/components/analyse/widgets";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { cautionsBlocDe, paiementsOccupantsDe } from "@/components/analyse/revenus-blocs";
import {
  ajouterMessageDash,
  ajouterNotif,
  definirRelanceLoyer,
  idNouveau,
  modifierMission,
  modifierReservation,
  useSession,
} from "@/data/session";
import { copierTexte, telechargerDemo, telechargerPdf, toastErreur, toastOk } from "@/lib/feedback";
import {
  descriptionVisible,
  ecrireDescription,
  facturesPrestataires,
  lireMetaPrestation,
  messageRefusPaiement,
  messageRelancePaiement,
  reglerPrestation,
  type ResultatPaiement,
} from "@/lib/gestionnaire-planning";
import { jourParisIso } from "@/lib/jour-local";
import { loyerDuSejour } from "@/lib/relance-loyer";
import { loyersImpayesIndependants } from "@/lib/loyers-impayes";
import { echeanceIso } from "@/lib/rattachement-loyers";
import { formatTaux, totauxFacture } from "@/lib/analyse-finance";
import {
  anneesProposees,
  enteteAnalyse,
  plageAnnee,
  portefeuilleTotal,
} from "@/lib/analyse-entete";
import {
  construireAnalyse,
  exerciceParDefaut,
  exporterEncaissementsCsv,
  exporterFactureVoyageurCsv,
  fenetreCinqMois,
} from "@/lib/analyse-vue";

export type VueAnalyse =
  "synthese" | "encaissements" | "cautions" | "facture" | "analyse-2" | "analyse-3";

export type OngletSynthese = "occupation" | "revenus" | "gestionnaires";

export type RechercheAnalyse = {
  vue?: VueAnalyse | undefined;
  onglet?: OngletSynthese | undefined;
  logement?: string | undefined;
  debut?: string | undefined;
  fin?: string | undefined;
};

const ONGLETS: Array<{ id: OngletSynthese; label: string }> = [
  { id: "occupation", label: "Occupation" },
  { id: "revenus", label: "Revenus & paiements" },
  { id: "gestionnaires", label: "Gestionnaires" },
];

function situationImpaye(checkIn: string, encaisse: number, aujourdhui: string) {
  if (encaisse > 0) return "Paiement partiel";
  if (checkIn < aujourdhui) {
    const jours = Math.max(
      1,
      Math.round(
        (Date.parse(`${aujourdhui}T12:00:00Z`) - Date.parse(`${checkIn}T12:00:00Z`)) / 86400000,
      ),
    );
    return `${jours} jour${jours > 1 ? "s" : ""} de retard`;
  }
  return "À encaisser";
}

function dateValide(valeur: string | undefined) {
  return Boolean(valeur && /^\d{4}-\d{2}-\d{2}$/.test(valeur));
}

export function AnalyseApp({
  recherche,
  onRecherche,
}: {
  recherche: RechercheAnalyse;
  onRecherche: (patch: Partial<RechercheAnalyse>) => void;
}) {
  const navigate = useNavigate();
  const session = useSession();
  const peutFinances = useDroit("mod-finances");
  const peutReserver = useDroit("mod-reservations");
  const peutMissions = useDroit("mod-missions");
  const peutMessages = useDroit("messagerie");
  const peutDossier = useDroit("voir-reservations");
  // Jour courant en Europe/Paris, relu à chaque rendu : pas figé au chargement du module.
  const aujourdhui = jourParisIso();
  const defaut = exerciceParDefaut(aujourdhui);
  const debut = dateValide(recherche.debut) ? recherche.debut! : defaut.debut;
  const fin = dateValide(recherche.fin) ? recherche.fin! : defaut.fin;
  const vue = recherche.vue ?? "synthese";
  const onglet = recherche.onglet ?? (vue === "analyse-2" ? "revenus" : "occupation");
  const logement = recherche.logement ?? "tous";
  const auth = useAuth();
  const peutVoirFinances = useDroit("voir-finances");
  // Réglages de facturation de l'org (PR 6). Sans réponse, ou date d'effet vide :
  // calcul actuel, au centime près.
  const { data: lectureFacturation } = useQuery({
    queryKey: ["facturation-org", auth?.orgId],
    queryFn: () => facturationOrgDistant(),
    enabled: Boolean(auth?.orgId) && peutVoirFinances,
    staleTime: 60_000,
  });
  const facturation = lectureFacturation?.ok ? lectureFacturation.facturation : null;
  const analyse = useMemo(
    () =>
      construireAnalyse(
        session,
        {
          debut,
          fin,
          bienId: logement,
          aujourdhui,
        },
        facturation,
      ),
    [session, debut, fin, logement, aujourdhui, facturation],
  );
  const anneeGraphique = Number(debut.slice(0, 4)) || Number(aujourdhui.slice(0, 4)) || 2026;
  const moisAnnee = useMemo(() => {
    if (analyse.mois.length === 12) return analyse.mois;
    const plage = plageAnnee(anneeGraphique);
    return construireAnalyse(
      session,
      { debut: plage.debut, fin: plage.fin, bienId: logement, aujourdhui },
      facturation,
    ).mois;
  }, [analyse.mois, anneeGraphique, session, logement, aujourdhui, facturation]);
  const moisProgression = useMemo(() => {
    if (analyse.mois.length >= 5) return analyse.mois;
    const fp = fenetreCinqMois(debut);
    return construireAnalyse(
      session,
      { debut: fp.debut, fin: fp.fin, bienId: logement, aujourdhui },
      facturation,
    ).mois;
  }, [analyse.mois, debut, session, logement, aujourdhui, facturation]);
  const [notes, setNotes] = useState(false);
  const [voyageur, setVoyageur] = useState<string | null>(null);
  const [resa, setResa] = useState<string | null>(null);
  const factureVoyageur = analyse.facturesVoyageurs.find((f) => f.id === voyageur) ?? null;
  const ligneResa = analyse.historique.find((h) => h.id === resa) ?? null;
  const periodeInvalide = fin < debut;
  const factures = useMemo(
    () =>
      facturesPrestataires(
        session.missions,
        session.biens,
        {
          debut,
          fin,
          bienId: logement,
        },
        facturation
          ? (m, tarifMeta) => tarifPrestataireEuros(m, tarifMeta, facturation)
          : undefined,
      ),
    [session.missions, session.biens, debut, fin, logement, facturation],
  );
  const paiementsOccupants = useMemo(
    () =>
      paiementsOccupantsDe(
        session.reservationsDossier,
        session.biens,
        { debut, fin, bienId: logement },
        analyse.cautions,
      ),
    [session.reservationsDossier, session.biens, debut, fin, logement, analyse.cautions],
  );
  const cautionsBloc = useMemo(
    () => cautionsBlocDe(analyse.cautions, session.reservationsDossier, { debut, fin }),
    [analyse.cautions, session.reservationsDossier, debut, fin],
  );
  const impayesSejours = analyse.lignes
    .filter((ligne) => ligne.restant > 0 && ligne.statut !== "Annulé")
    .map((ligne) => ({
      id: ligne.id,
      occupant: ligne.occupant,
      logement: ligne.logement,
      du: ligne.encaisse + ligne.restant,
      encaisse: ligne.encaisse,
      restant: ligne.restant,
      situation: situationImpaye(ligne.checkIn, ligne.encaisse, analyse.filtre.aujourdhui),
      relance: Boolean(loyerDuSejour(session.loyers, ligne)?.relanceAuto),
    }));

  const loyersIndependants = peutVoirFinances
    ? loyersImpayesIndependants(session.loyers, analyse.lignes, {
        debut,
        fin,
        bienId: logement,
        biens: session.biens,
      })
    : [];
  const impayes = [
    ...impayesSejours,
    ...loyersIndependants.map((l) => {
      const date = echeanceIso(l.echeance);
      return {
        id: `loyer:${l.id}`,
        occupant: l.locataire,
        logement: l.bienNom,
        du: Math.round(l.montant * 100),
        encaisse: 0,
        restant: Math.round(l.montant * 100),
        situation: date ? situationImpaye(date, 0, aujourdhui) : "À encaisser",
        relance: Boolean(l.relanceAuto),
      };
    }),
  ];

  const relancer = (id: string) => {
    if (id.startsWith("loyer:")) {
      const loyer = loyersIndependants.find((l) => `loyer:${l.id}` === id);
      if (!loyer) return;
      const href = "/analyse?onglet=revenus#paiements-attente";
      const texte = messageRelancePaiement({
        locataire: loyer.locataire,
        montant: loyer.montant,
        bienNom: loyer.bienNom,
        echeance: loyer.echeance,
        lien: `${window.location.origin}${href}`,
      });
      if (peutFinances) definirRelanceLoyer(loyer.id, true);
      if (peutMessages) {
        ajouterMessageDash({
          id: idNouveau("msg"),
          canal: "occupants",
          auteur: "Relance",
          initiales: "RL",
          bienNom: loyer.bienNom,
          texte,
          ilYa: "à l'instant",
        });
        ajouterNotif({
          titre: "Relance de paiement",
          detail: `${loyer.locataire} · ${loyer.bienNom}`,
          href,
        });
      }
      toastOk("Relance enregistrée.");
      void copierTexte(texte, "Message copié pour le mail ou le SMS.");
      return;
    }
    const ligne = analyse.lignes.find((item) => item.id === id);
    if (!ligne) return;
    const jour = jourParisIso();
    const lien = `${window.location.origin}/reservations?vue=liste&resa=${ligne.id}`;
    const texte = messageRelancePaiement({
      locataire: ligne.occupant,
      montant: ligne.restant / 100,
      bienNom: ligne.logement,
      echeance: ligne.checkIn,
      lien,
    });
    if (peutReserver) modifierReservation(ligne.id, { demandePaiementLe: jour });
    const loyer = loyerDuSejour(session.loyers, ligne);
    if (peutFinances && loyer) definirRelanceLoyer(loyer.id, true);
    if (peutMessages) {
      ajouterMessageDash({
        id: idNouveau("msg"),
        canal: "occupants",
        auteur: "Relance",
        initiales: "RL",
        bienNom: ligne.logement,
        texte,
        ilYa: "à l'instant",
      });
      ajouterNotif({
        titre: "Relance de paiement",
        detail: `${ligne.occupant} · ${ligne.logement}`,
        href: `/reservations?vue=liste&resa=${ligne.id}`,
      });
    }
    toastOk("Relance enregistrée.");
    void copierTexte(texte, "Message copié pour le mail ou le SMS.");
  };

  const payerPrestation = (id: string, ajout?: number): ResultatPaiement => {
    const mission = session.missions.find((item) => item.id === id);
    if (!mission || !peutMissions) return { ok: false, message: "Paiement impossible." };
    const meta = lireMetaPrestation(mission.description);
    const resultat = reglerPrestation(
      meta,
      ajout,
      facturation ? tarifPrestataireEuros(mission, meta.tarif, facturation) : undefined,
    );
    if (!resultat.ok) {
      const message = messageRefusPaiement(resultat.raison);
      toastErreur(message);
      return { ok: false, message };
    }
    modifierMission(id, {
      description: ecrireDescription(descriptionVisible(mission.description), {
        ...meta,
        payePrestataire: resultat.paye,
      }),
    });
    if (peutMessages) {
      ajouterNotif({
        titre: "Paiement prestataire",
        detail: `${mission.assigne || "Prestataire"} · ${resultat.paye.toLocaleString("fr-FR")} €`,
        href: "/analyse?onglet=revenus",
      });
    }
    toastOk(
      resultat.restant === 0 ? "Facture prestataire soldée." : "Paiement prestataire enregistré.",
    );
    return { ok: true };
  };

  const telechargerFacturePresta = (id: string) => {
    const ligne = factures.find((item) => item.id === id);
    if (!ligne) return;
    void telechargerPdf(`Facture ${ligne.prestataire}`, [
      `Prestataire : ${ligne.prestataire}`,
      `Logement : ${ligne.logement}`,
      `Date : ${ligne.date}`,
      `Montant facture : ${ligne.du} EUR`,
      `Deja regle : ${ligne.paye} EUR`,
      `Restant du : ${ligne.restant} EUR`,
    ]);
  };

  const entete = enteteAnalyse(vue, onglet);
  const portefeuille = portefeuilleTotal(session.biens);

  return (
    <AppShell attendDonnees>
      <div className="mb-4">
        <h1 className="text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
          {entete.titre}
        </h1>
        <p className="mt-1 text-sm text-[#646a8a]">{entete.sousTitre}</p>
      </div>
      <section
        aria-label="Tableau d'analyse"
        className="space-y-4 rounded-2xl border border-[#e3e6ef] bg-white p-3 sm:p-4"
      >
        {vue === "analyse-2" || vue === "analyse-3" ? (
          <button
            type="button"
            onClick={() => onRecherche({ vue: undefined, onglet: undefined })}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-[#002fa7]"
          >
            ← Retour au tableau de bord
          </button>
        ) : (
          <div className="border-b border-[#e3e6ef]">
            <BarreOnglets
              label="Vues du tableau de bord"
              valeur={vue === "synthese" ? onglet : vue === "facture" ? "gestionnaires" : "revenus"}
              options={ONGLETS}
              onChange={(id) =>
                onRecherche({ vue: undefined, onglet: id === "occupation" ? undefined : id })
              }
              sansBordure
            />
          </div>
        )}

        <Filtres
          debut={debut}
          fin={fin}
          logement={logement}
          logements={analyse.logements}
          nb={analyse.kpi.logements}
          portefeuille={portefeuille.libelle}
          onPeriode={(periode) => onRecherche(periode)}
          onDebut={(v) => onRecherche({ debut: v })}
          onFin={(v) => onRecherche({ fin: v })}
          onLogement={(v) => onRecherche({ logement: v === "tous" ? undefined : v })}
        />

        {periodeInvalide && (
          <p className="rounded-lg border border-[#e3e6ef] bg-white px-3 py-2 text-sm text-[#151a33]">
            La date de fin précède la date de début.
          </p>
        )}

        {(vue === "encaissements" || vue === "cautions" || vue === "facture") && (
          <button
            type="button"
            onClick={() => onRecherche({ vue: undefined, onglet: "revenus" })}
            className="inline-flex min-h-11 items-center text-sm font-medium text-[#002fa7]"
          >
            ← Retour aux revenus
          </button>
        )}

        {vue === "synthese" && onglet === "occupation" && (
          <EcranOccupation vue={analyse} moisAnnee={moisAnnee} moisProgression={moisProgression} />
        )}
        {vue === "synthese" && onglet === "revenus" && (
          <EcranRevenus
            vue={analyse}
            moisAnnee={moisAnnee}
            moisProgression={moisProgression}
            passerelle={session.parametrage.passerellePaiement}
            onOuvrir={(cible) => onRecherche({ vue: cible })}
            onNotes={() => setNotes(true)}
            impayes={impayes}
            factures={factures}
            peutRelancer={peutFinances || peutReserver || peutMessages}
            peutPayer={peutMissions}
            peutDossier={peutDossier}
            onRelancer={relancer}
            onDossier={(id) => {
              if (id.startsWith("loyer:")) {
                void navigate({ to: "/reservations", search: { vue: "liste" } });
                return;
              }
              void navigate({ to: "/reservations", search: { vue: "liste", resa: id } });
            }}
            onPayer={(id) => payerPrestation(id)}
            onAjouterPaiement={(id, montant) => payerPrestation(id, montant)}
            onFacture={telechargerFacturePresta}
            paiementsOccupants={paiementsOccupants}
            cautionsBloc={cautionsBloc}
          />
        )}
        {vue === "synthese" && onglet === "gestionnaires" && (
          <EcranGestionnaires
            vue={analyse}
            moisAnnee={moisAnnee}
            moisProgression={moisProgression}
            onFacture={() => onRecherche({ vue: "facture" })}
            onOuvrir={(cible) => onRecherche({ vue: cible })}
            tableauxProprietaires={<TableauxProprietaires vue={analyse} />}
          />
        )}
        {vue === "encaissements" && <EcranEncaissements vue={analyse} />}
        {vue === "cautions" && <EcranCautions vue={analyse} />}
        {vue === "facture" && <EcranFacture vue={analyse} onVoyageur={setVoyageur} />}
        {vue === "analyse-2" && (
          <div className="space-y-4">
            <BarreOnglets
              label="Analyse 2"
              valeur={onglet === "gestionnaires" ? "revenus" : onglet}
              options={[
                { id: "occupation", label: "Occupation" },
                { id: "revenus", label: "Revenus & Paiements" },
                { id: "gestionnaires", label: "Historique" },
              ]}
              onChange={(id) => {
                if (id === "gestionnaires") onRecherche({ vue: "analyse-3", onglet: undefined });
                else onRecherche({ onglet: id });
              }}
            />
            {onglet === "occupation" && <EcranOccupation vue={analyse} />}
            {onglet !== "occupation" && (
              <EcranAnalyse2 vue={analyse} onNotes={() => setNotes(true)} onVoir={setResa} />
            )}
          </div>
        )}
        {vue === "analyse-3" && (
          <div className="space-y-4">
            <BarreOnglets
              label="Analyse 3"
              valeur="gestionnaires"
              options={[
                { id: "occupation", label: "Occupation" },
                { id: "revenus", label: "Revenus & Paiements" },
                { id: "gestionnaires", label: "Historique" },
              ]}
              onChange={(id) => {
                if (id === "gestionnaires") return;
                onRecherche({
                  vue: "analyse-2",
                  onglet: id === "occupation" ? undefined : "revenus",
                });
              }}
            />
            <EcranAnalyse3 vue={analyse} onVoir={setResa} />
          </div>
        )}

        {vue === "synthese" && onglet === "occupation" ? (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                telechargerDemo("encaissements-hucasa.csv", exporterEncaissementsCsv(analyse))
              }
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
            >
              <Download aria-hidden className="size-4" /> Exporter
            </button>
          </div>
        ) : null}
      </section>

      <Dialog open={notes} onOpenChange={setNotes}>
        <DialogContent className="max-w-md">
          <DialogTitle>Avis des logements</DialogTitle>
          <DialogDescription>
            Notes déjà portées sur les fiches. L'extraction des notes Airbnb ou Booking n'est pas
            branchée.
          </DialogDescription>
          <ul className="mt-3 space-y-2 text-sm">
            {session.biens
              .filter((b) => logement === "tous" || b.id === logement)
              .map((b) => (
                <li key={b.id} className="flex justify-between gap-3">
                  <span>{b.nom}</span>
                  <span>
                    {typeof b.note === "number" ? `${b.note.toLocaleString("fr-FR")}/5` : "—"}
                  </span>
                </li>
              ))}
          </ul>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(factureVoyageur)} onOpenChange={(o) => !o && setVoyageur(null)}>
        <DialogContent className="max-w-lg">
          <DialogTitle>Facture voyageur</DialogTitle>
          <DialogDescription>
            {factureVoyageur ? `${factureVoyageur.occupant} · ${factureVoyageur.logement}` : ""}
          </DialogDescription>
          {factureVoyageur && (
            <FactureVoyageurDetail
              lignes={factureVoyageur.lignes}
              onExporter={() => {
                telechargerDemo(
                  `facture-voyageur-${factureVoyageur.reference}.csv`,
                  exporterFactureVoyageurCsv(factureVoyageur.lignes),
                );
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(ligneResa)} onOpenChange={(o) => !o && setResa(null)}>
        <DialogContent className="max-w-md">
          <DialogTitle>{ligneResa?.nom}</DialogTitle>
          <DialogDescription>
            {ligneResa?.logement} · {ligneResa?.reference}
          </DialogDescription>
          {ligneResa && (
            <div className="mt-3 space-y-2 text-sm text-[#151a33]">
              <p>
                {dateCourte(ligneResa.arrivee)} → {dateCourte(ligneResa.depart)} · {ligneResa.nuits}{" "}
                nuits
              </p>
              <p>Canal : {ligneResa.canal}</p>
              <p>
                Loyer {euroFixe(ligneResa.montant)} · commission OTA{" "}
                {euroFixe(ligneResa.commission)}
              </p>
              <p>Net propriétaire {euroFixe(ligneResa.net)}</p>
              <p>Statut : {ligneResa.statutPaiement}</p>
              <button
                type="button"
                onClick={() =>
                  void navigate({
                    to: "/reservations",
                    search: { vue: "liste", resa: ligneResa.id },
                  })
                }
                className="mt-2 inline-flex min-h-11 items-center rounded-2xl bg-[#002fa7] px-3 text-xs font-medium text-white"
              >
                Ouvrir la réservation
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function Filtres({
  debut,
  fin,
  logement,
  logements,
  nb,
  portefeuille,
  onPeriode,
  onDebut,
  onFin,
  onLogement,
}: {
  debut: string;
  fin: string;
  logement: string;
  logements: Array<{ id: string; nom: string }>;
  nb: number;
  portefeuille: string;
  onPeriode: (periode: { debut: string; fin: string }) => void;
  onDebut: (v: string) => void;
  onFin: (v: string) => void;
  onLogement: (v: string) => void;
}) {
  const anneeReference = Number(debut.slice(0, 4)) || Number(jourParisIso().slice(0, 4));
  const annees = anneesProposees(jourParisIso(), debut, fin);
  const champ = "h-9 rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 text-sm text-[#151a33]";
  const fleche =
    "flex size-9 items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white text-[#151a33] hover:bg-[#f0f3fc]";

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Année précédente"
            onClick={() => onPeriode(plageAnnee(anneeReference - 1))}
            className={fleche}
          >
            <ChevronLeft aria-hidden className="size-4" />
          </button>
          <select
            aria-label="Année"
            value={String(anneeReference)}
            onChange={(e) => {
              const choix = Number(e.target.value);
              if (choix) onPeriode(plageAnnee(choix));
            }}
            className={champ}
          >
            {annees.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="Année suivante"
            onClick={() => onPeriode(plageAnnee(anneeReference + 1))}
            className={fleche}
          >
            <ChevronRight aria-hidden className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            aria-label="Début"
            value={debut}
            onChange={(e) => onDebut(e.target.value)}
            className={champ}
          />
          <span className="text-xs text-[#646a8a]">Au</span>
          <input
            type="date"
            aria-label="Fin"
            value={fin}
            onChange={(e) => onFin(e.target.value)}
            className={champ}
          />
        </div>
        <select
          aria-label="Logements"
          value={logement}
          onChange={(e) => onLogement(e.target.value)}
          className={cn(champ, "max-w-full bg-[#f4f5f9]")}
        >
          <option value="tous">Tous les logements · {nb}</option>
          {logements.map((b) => (
            <option key={b.id} value={b.id}>
              {b.nom}
            </option>
          ))}
        </select>
      </div>
      <p className="text-xs text-[#646a8a]">{portefeuille}</p>
    </div>
  );
}

function FactureVoyageurDetail({
  lignes,
  onExporter,
}: {
  lignes: Array<{
    id: string;
    nature: string;
    periode: string;
    quantite: number;
    prixUnitaireHt: number;
    tauxTva: number;
    tvaForcee?: number;
  }>;
  onExporter: () => void;
}) {
  const totaux = totauxFacture(lignes);
  return (
    <div className="mt-3 space-y-3 text-sm">
      <ul className="space-y-2">
        {lignes.map((l) => (
          <li key={l.id} className="flex justify-between gap-3">
            <span>
              {l.nature}
              <span className="block text-xs text-[#646a8a]">
                {l.periode} · TVA {formatTaux(l.tauxTva)}
              </span>
            </span>
            <span>{euroFixe(l.prixUnitaireHt)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between border-t border-[#e3e6ef] pt-2 font-medium">
        <span>Total TTC</span>
        <span>{euroFixe(totaux.totalTtc)}</span>
      </p>
      <button
        type="button"
        onClick={onExporter}
        className="inline-flex min-h-11 items-center text-xs font-medium text-[#002fa7]"
      >
        Exporter la facture
      </button>
    </div>
  );
}
