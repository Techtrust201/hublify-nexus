import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useDroit } from "@/auth/auth-context";
import { PlanningGrid, type FiltreMaquette } from "@/components/dashboard/PlanningGrid";
import { AppShell } from "@/components/layout/AppShell";
import type { MissionMo1, OngletPlanning } from "@/data/planning-mo1";

export const Route = createFileRoute("/planning")({
  head: () => ({ meta: [{ title: "Calendrier — Hublify" }] }),
  component: PagePlanning,
});

function PagePlanning() {
  const voir = useDroit("voir-calendrier");
  const navigate = useNavigate();
  const [onglet, setOnglet] = useState<OngletPlanning>("missions");
  const [filtres, setFiltres] = useState<Set<FiltreMaquette>>(() => new Set());
  const [, setMission] = useState<MissionMo1 | null>(null);

  return (
    <AppShell titre="Calendrier" attendDonnees>
      {voir ? (
        <PlanningGrid
          maquetteAccueil
          pleinEcran
          libelleMissions="Planning"
          filtres={filtres}
          onFiltres={setFiltres}
          onglet={onglet}
          onOnglet={(v) => {
            if (v === "reservations") navigate({ to: "/reservations" });
            else if (v === "tarifs") navigate({ to: "/tarifs" });
            else setOnglet(v);
          }}
          onMission={setMission}
        />
      ) : (
        <p className="rounded-lg border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
          Le calendrier n'est pas ouvert pour ce rôle.
        </p>
      )}
    </AppShell>
  );
}
