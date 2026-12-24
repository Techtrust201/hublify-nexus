import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { aLeDroit } from "@/auth/permissions";
import {
  PlanningGrid,
  filtresStaywise,
  type FiltreMaquette,
} from "@/components/dashboard/PlanningGrid";
import { AppShell } from "@/components/layout/AppShell";
import type { OngletPlanning } from "@/data/planning-mo1";

export const Route = createFileRoute("/tarifs/")({
  beforeLoad: ({ context }) => {
    if (!context.auth || !aLeDroit(context.auth.droits, "voir-finances")) {
      throw redirect({ to: "/vue-generale" });
    }
  },
  head: () => ({
    meta: [{ title: "Tarifs — Hücasa" }],
  }),
  component: PageTarifs,
});

function PageTarifs() {
  const [onglet, setOnglet] = useState<OngletPlanning>("tarifs");
  const [filtres, setFiltres] = useState<Set<FiltreMaquette>>(() => filtresStaywise());
  const navigate = useNavigate();

  return (
    <AppShell attendDonnees>
      <PlanningGrid
        maquetteAccueil
        pleinEcran
        libelleMissions="Planning"
        filtres={filtres}
        onFiltres={setFiltres}
        onglet={onglet}
        vueInitiale="mois"
        onOnglet={(v) => {
          if (v === "missions") void navigate({ to: "/planning" });
          else if (v === "reservations") void navigate({ to: "/reservations" });
          else setOnglet(v);
        }}
      />
    </AppShell>
  );
}
