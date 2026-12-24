import { useDroit } from "@/auth/auth-context";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CreateEventDialog, QuittanceDialog } from "@/components/dashboard/DashboardDialogs";
import { AppShell } from "@/components/layout/AppShell";
import {
  EvenementsSection,
  LoyersSection,
  MessagesSection,
} from "@/components/dashboard/DashboardSections";
import { KpiReservations } from "@/components/reservations/KpiEtAccordeons";
import { PlanningReservations } from "@/components/reservations/PlanningReservations";
import { ModalNouvelleReservation } from "@/components/reservations/ModalNouvelleReservation";
import { TableauReservations } from "@/components/reservations/TableauReservations";
import { PanneauEnDetails } from "@/components/dashboard/PanneauEnDetails";
import type { LoyerMo1 } from "@/data/planning-mo1";
import {
  ajouterEvenement,
  ajouterNotif,
  marquerQuittance,
  useSession,
  validerLoyer,
} from "@/data/session";
import { toastErreur, toastOk } from "@/lib/feedback";
import { telechargerQuittanceLoyer } from "@/lib/exports-docs";
import { paiementViaPlateforme } from "@/data/v1-metier";

type VuePage = "planning" | "liste";

export const Route = createFileRoute("/reservations/")({
  validateSearch: (search: Record<string, unknown>): { vue?: VuePage; resa?: string } => {
    const v = search["vue"];
    const resa = typeof search["resa"] === "string" ? search["resa"] : undefined;
    const vue = v === "liste" || v === "planning" ? v : undefined;
    return {
      ...(vue ? { vue } : {}),
      ...(resa ? { resa } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Réservations — Hücasa" },
      {
        name: "description",
        content:
          "Tableau des réservations Hücasa : statut, propriété, occupant, dates, montant, filtres et pagination.",
      },
    ],
  }),
  component: PageReservations,
});

function PageReservations() {
  const { vue: vueUrl, resa } = Route.useSearch();
  const navigate = useNavigate({ from: "/reservations/" });
  const vue: VuePage = vueUrl ?? "liste";
  const setVue = (v: VuePage) => {
    void navigate({ search: { vue: v } });
  };
  const session = useSession();
  const peutReserver = useDroit("mod-reservations");
  const [loyerQuittance, setLoyerQuittance] = useState<LoyerMo1 | null>(null);
  const [creerEvent, setCreerEvent] = useState(false);
  const [resaId, setResaId] = useState<string | null>(resa ?? null);
  const [recherche, setRecherche] = useState("");
  const [gardeFouLogement, setGardeFouLogement] = useState(false);
  const [modalNouvelleResa, setModalNouvelleResa] = useState(false);
  const aDesLogements = session.biens.length > 0;

  if (vue === "liste") {
    return (
      <AppShell attendDonnees>
        <div className="mb-4 flex flex-col items-start gap-3">
          <div>
            <h1 className="text-[clamp(26px,3vw,34px)] font-bold leading-tight text-[#151a33]">
              Réservations
            </h1>
            <p className="mt-1 text-[15px] text-[#646a8a]">
              Toutes les réservations de vos logements, classées par catégorie
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-3">
            <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-[12px] border border-[#e3e7f0] bg-white px-3 sm:w-[511px]">
              <Search className="size-4 shrink-0 text-[#667085]" />
              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Appartement, locataire ou prestataire"
                aria-label="Rechercher une réservation"
                className="h-full w-full bg-transparent text-[16px] text-[#0f172a] outline-none placeholder:text-[#667085]"
              />
            </label>
            {peutReserver && (
              <button
                type="button"
                onClick={() => {
                  if (aDesLogements) setModalNouvelleResa(true);
                  else setGardeFouLogement(true);
                }}
                className="inline-flex h-11 items-center whitespace-nowrap rounded-[10px] bg-[#002fa7] px-4 text-[15px] font-bold text-white hover:bg-[#002382]"
              >
                + Ajouter une réservation
              </button>
            )}
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-[#e3e6ef] bg-white">
          <TableauReservations
            {...(resa ? { focusId: resa } : {})}
            recherche={recherche}
            onRecherche={setRecherche}
            onSelectReservation={setResaId}
          />
        </div>
        {resaId ? (
          <PanneauEnDetails reservationId={resaId} onFermer={() => setResaId(null)} />
        ) : null}

        <ModalNouvelleReservation
          ouvert={modalNouvelleResa}
          onOpenChange={setModalNouvelleResa}
          onCree={(id) => setResaId(id)}
        />

        <Dialog open={gardeFouLogement} onOpenChange={setGardeFouLogement}>
          <DialogContent className="max-w-md rounded-2xl border-[#e3e6ef] bg-white p-6 sm:rounded-2xl">
            <DialogTitle className="text-lg font-bold text-[#151a33]">
              Ajoutez d'abord un logement
            </DialogTitle>
            <DialogDescription className="mt-2 text-sm leading-relaxed text-[#646a8a]">
              Ajoutez d'abord un logement dans Patrimoine avant de créer une réservation. Une
              réservation doit toujours être rattachée à un bien de votre parc.
            </DialogDescription>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setGardeFouLogement(false)}
                className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
              >
                Plus tard
              </button>
              <Link
                to="/patrimoines"
                onClick={() => setGardeFouLogement(false)}
                className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
              >
                + Ajouter un logement
              </Link>
            </div>
          </DialogContent>
        </Dialog>
      </AppShell>
    );
  }

  return (
    <AppShell
      attendDonnees
      titre="Réservations"
      sousTitre="Séjours planifiés, loyers et événements"
    >
      <KpiReservations />

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={() => setVue("liste")}
          className="inline-flex h-10 items-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
        >
          Liste
        </button>
      </div>

      <div className="mt-4">
        <PlanningReservations
          onVoirListe={() => setVue("liste")}
          onSelectReservation={setResaId}
          selectedResaId={resaId}
        />
      </div>

      {resaId ? <PanneauEnDetails reservationId={resaId} onFermer={() => setResaId(null)} /> : null}

      <MessagesSection messages={session.messagesDash} />
      <LoyersSection
        loyers={session.loyers}
        viaPlateforme={(l) =>
          paiementViaPlateforme(
            session.reservationsDossier.find(
              (r) => r.occupant.toLowerCase() === l.locataire.toLowerCase(),
            )?.plateforme,
          )
        }
        onValider={(id, details) => {
          const l = session.loyers.find((x) => x.id === id);
          const plateforme = session.reservationsDossier.find(
            (r) => r.occupant.toLowerCase() === (l?.locataire ?? "").toLowerCase(),
          )?.plateforme;
          const via = paiementViaPlateforme(plateforme);
          validerLoyer(
            id,
            details ?? { methode: `Versement ${plateforme ?? "plateforme"}`, reference: "" },
          );
          if (via && l) {
            void telechargerQuittanceLoyer(l)
              .then(() => {
                marquerQuittance(id);
                toastOk("Paiement plateforme : quittance générée automatiquement.");
              })
              .catch(() => toastErreur("Impossible de générer la quittance."));
            return;
          }
          toastOk("Paiement validé. Saisissez le montant pour la quittance.");
          if (l) setLoyerQuittance(l);
        }}
        onQuittance={(id) => {
          const l = session.loyers.find((x) => x.id === id);
          if (l) setLoyerQuittance(l);
        }}
      />
      <EvenementsSection evenements={session.evenements} onAjouter={() => setCreerEvent(true)} />

      <QuittanceDialog
        loyer={loyerQuittance}
        ouvert={Boolean(loyerQuittance)}
        onFermer={() => setLoyerQuittance(null)}
        saisirMontant
        viaPlateforme={paiementViaPlateforme(
          session.reservationsDossier.find(
            (r) => r.occupant.toLowerCase() === (loyerQuittance?.locataire ?? "").toLowerCase(),
          )?.plateforme,
        )}
        onConfirmer={(montant) => {
          if (!loyerQuittance) return;
          const loyer = { ...loyerQuittance, montant };
          const plateforme = session.reservationsDossier.find(
            (r) => r.occupant.toLowerCase() === loyer.locataire.toLowerCase(),
          )?.plateforme;
          void (async () => {
            try {
              await telechargerQuittanceLoyer(loyer);
              if (!session.loyers.find((x) => x.id === loyer.id)?.valide) {
                validerLoyer(loyer.id, {
                  methode: paiementViaPlateforme(plateforme)
                    ? `Versement ${plateforme}`
                    : "Non précisée",
                  reference: "",
                });
              }
              marquerQuittance(loyer.id);
              setLoyerQuittance(null);
              toastOk("Quittance enregistrée.");
            } catch {
              toastErreur("Impossible de générer la quittance.");
            }
          })();
        }}
      />
      <CreateEventDialog
        ouvert={creerEvent}
        onFermer={() => setCreerEvent(false)}
        onCreer={(e) => {
          ajouterEvenement(e);
          ajouterNotif({ titre: "Événement ajouté", detail: e.titre, href: "/reservations" });
          toastOk("Événement ajouté.");
        }}
      />
    </AppShell>
  );
}
