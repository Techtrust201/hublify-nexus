import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useDroit } from "@/auth/auth-context";
import {
  PlanningGrid,
  filtresStaywise,
  type FiltreMaquette,
} from "@/components/dashboard/PlanningGrid";
import { PanneauEnDetails } from "@/components/dashboard/PanneauEnDetails";
import { AppShell } from "@/components/layout/AppShell";
import type { MissionMo1, OngletPlanning } from "@/data/planning-mo1";

export const Route = createFileRoute("/planning")({
  head: () => ({ meta: [{ title: "Calendrier — Hücasa" }] }),
  component: PagePlanning,
});

function PagePlanning() {
  const voir = useDroit("voir-calendrier");
  const voirFinances = useDroit("voir-finances");
  const navigate = useNavigate();
  const [onglet, setOnglet] = useState<OngletPlanning>("missions");
  const [filtres, setFiltres] = useState<Set<FiltreMaquette>>(() => filtresStaywise());
  const [mission, setMission] = useState<MissionMo1 | null>(null);
  const [resaId, setResaId] = useState<string | null>(null);

  return (
    <AppShell attendDonnees>
      {voir ? (
        <>
          <PlanningGrid
            maquetteAccueil
            pleinEcran
            libelleMissions="Planning"
            filtres={filtres}
            onFiltres={setFiltres}
            onglet={onglet}
            onOnglet={(v) => {
              if (v === "reservations") navigate({ to: "/reservations" });
              else if (v === "tarifs" && !voirFinances) return;
              else setOnglet(v);
            }}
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
        </>
      ) : (
        <p className="rounded-lg border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
          Le calendrier n'est pas ouvert pour ce rôle.
        </p>
      )}
    </AppShell>
  );
}
