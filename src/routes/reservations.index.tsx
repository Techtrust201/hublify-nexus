import { useDroit } from "@/auth/auth-context";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";
import { CreateEventDialog, QuittanceDialog } from "@/components/dashboard/DashboardDialogs";
import { AppShell } from "@/components/layout/AppShell";
import {
  EvenementsSection,
  LoyersSection,
  MessagesSection,
} from "@/components/dashboard/DashboardSections";
import { KpiReservations } from "@/components/reservations/KpiEtAccordeons";
import { PlanningReservations } from "@/components/reservations/PlanningReservations";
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
      { title: "Réservations — Hublify" },
      {
        name: "description",
        content:
          "Tableau des réservations Hublify : statut, propriété, occupant, dates, montant, filtres et pagination.",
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

  if (vue === "liste") {
    return (
      <AppShell attendDonnees>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
              Réservations
            </h1>
            <p className="mt-1 text-sm text-[#646a8a]">
              Toutes les réservations de vos logements, classées par catégorie
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setVue("planning")}
              className="inline-flex h-10 items-center whitespace-nowrap rounded-[10px] border border-[#e3e6ef] px-3 text-sm text-[#151a33]"
            >
              Planning
            </button>
            <Link
              to="/precheckin"
              className="inline-flex h-10 items-center whitespace-nowrap rounded-[10px] border border-[#e3e6ef] px-3 text-sm text-[#151a33]"
            >
              Pré-checkin
            </Link>
            <label className="flex h-10 min-w-[240px] items-center gap-2 rounded-[10px] border border-[#e3e6ef] bg-white px-3">
              <Search className="size-4 shrink-0 text-[#646a8a]" />
              <input
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Appartement, locataire ou prestataire"
                aria-label="Appartement, locataire ou prestataire"
                className="h-full w-full bg-transparent text-sm text-[#151a33] outline-none placeholder:text-[#646a8a]"
              />
            </label>
            {peutReserver && (
              <Link
                to="/reservations/nouveau"
                className="inline-flex h-10 items-center whitespace-nowrap rounded-[10px] bg-[#1d2fa0] px-4 text-sm font-bold text-white hover:bg-[#2c45d1]"
              >
                + Ajouter une réservation
              </Link>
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
          className="inline-flex h-11 items-center rounded-card border border-line px-4 text-sm font-medium text-ink-body"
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
