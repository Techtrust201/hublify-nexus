import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { EvenementsSpeciauxApp } from "@/components/outils/EvenementsSpeciauxApp";

export const Route = createFileRoute("/outils/evenements")({
  head: () => ({
    meta: [{ title: "Événements spéciaux — Hublify" }],
  }),
  component: PageEvenementsSpeciaux,
});

function PageEvenementsSpeciaux() {
  return (
    <AppShell attendDonnees>
      <EvenementsSpeciauxApp />
    </AppShell>
  );
}
