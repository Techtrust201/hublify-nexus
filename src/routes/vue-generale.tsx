// SOURCE: Maquette MO1 — Dashboard/Calendar/Missions/3days

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useDroit } from "@/auth/auth-context";
import { KpiCards } from "@/components/dashboard/DashboardSections";
import {
  PlanningGrid,
  filtresStaywise,
  type FiltreMaquette,
} from "@/components/dashboard/PlanningGrid";
import { PanneauEnDetails } from "@/components/dashboard/PanneauEnDetails";
import { TiroirKpiAccueil, type TypeTiroirKpi } from "@/components/dashboard/TiroirKpiAccueil";
import { TiroirPaiementsAccueil } from "@/components/dashboard/TiroirPaiementsAccueil";
import { AppShell } from "@/components/layout/AppShell";
import { useSession, useSessionChargee } from "@/data/session";
import type { MissionMo1, OngletPlanning } from "@/data/planning-mo1";
import { CarteBienvenue } from "@/components/staywise/CarteBienvenue";

export const Route = createFileRoute("/vue-generale")({
  // Tableau de bord des gestionnaires, derrière la connexion (noindex par défaut).
  // Il vivait sur `/` : `/` est désormais la seule vitrine publique.
  head: () => ({ meta: [{ title: "Vue générale — Hücasa" }] }),
  component: VueGenerale,
});

function VueGenerale() {
  useEffect(() => {
    document.title = "Vue générale — Hücasa";
  }, []);
  const navigate = useNavigate();
  const session = useSession();
  const chargee = useSessionChargee();
  const compteVide =
    chargee &&
    session.biens.length === 0 &&
    session.reservationsDossier.length === 0 &&
    session.loyers.length === 0 &&
    session.missions.length === 0;
  const voirFinances = useDroit("voir-finances");
  const voirCalendrier = useDroit("voir-calendrier");
  const [onglet, setOnglet] = useState<OngletPlanning>("missions");
  const [resaId, setResaId] = useState<string | null>(null);
  const [mission, setMission] = useState<MissionMo1 | null>(null);
  const [filtres, setFiltres] = useState<Set<FiltreMaquette>>(() => filtresStaywise());
  const [clePeriode, setClePeriode] = useState(0);
  const [tiroirKpi, setTiroirKpi] = useState<TypeTiroirKpi | null>(null);
  const [tiroirPaiements, setTiroirPaiements] = useState(false);
  const fermerPaiements = useCallback(() => setTiroirPaiements(false), []);

  const allerOnglet = (v: OngletPlanning) => {
    if (v === "reservations") navigate({ to: "/reservations" });
    else if (v === "tarifs" && !voirFinances) return;
    else setOnglet(v);
  };

  return (
    <AppShell attendDonnees>
      <div className="relative z-10 mx-[26px] -mt-[100px] mb-6">
        <KpiCards
          onPay={() => setTiroirPaiements(true)}
          onCheck={() => setTiroirKpi("io")}
          onInterventions={() => setTiroirKpi("int")}
        />
      </div>
      <CarteBienvenue
        onDefinirPeriode={() => {
          setClePeriode((n) => n + 1);
          document
            .getElementById("planning")
            ?.scrollIntoView({ behavior: "smooth", block: "start" });
        }}
      />
      {compteVide && (
        <p className="relative z-20 mt-4 rounded-card border border-line bg-white px-4 py-3 text-sm text-ink-muted">
          Cet espace ne contient encore aucun logement, séjour ou loyer. Les indicateurs resteront à
          zéro tant que vous n'aurez rien enregistré.
        </p>
      )}

      {voirCalendrier && (
        <div id="planning" className="mt-4">
          <PlanningGrid
            maquetteAccueil
            libelleMissions="Planning"
            filtres={filtres}
            onFiltres={setFiltres}
            clePeriode={clePeriode}
            onglet={onglet}
            onOnglet={allerOnglet}
            onReservation={(id) => {
              setResaId(id);
              setMission(null);
            }}
            onMission={(m) => {
              setMission(m);
              setResaId(null);
            }}
            selectedResaId={resaId}
            selectedMissionId={mission?.id}
          />
        </div>
      )}

      {(resaId || mission) && (
        <PanneauEnDetails
          reservationId={resaId}
          mission={mission}
          onFermer={() => {
            setResaId(null);
            setMission(null);
          }}
        />
      )}
      {tiroirPaiements && (
        <TiroirPaiementsAccueil
          onFermer={fermerPaiements}
          onOuvrirReservation={(id) => {
            setResaId(id);
            setMission(null);
          }}
        />
      )}
      <TiroirKpiAccueil
        type={tiroirKpi}
        onFermer={() => setTiroirKpi(null)}
        onOuvrirMission={(m) => {
          setMission(m);
          setResaId(null);
        }}
        onOuvrirReservation={(id) => {
          setResaId(id);
          setMission(null);
        }}
        onNouvellePrestation={() => void navigate({ to: "/planning" })}
      />
    </AppShell>
  );
}
