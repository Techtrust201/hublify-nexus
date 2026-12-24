import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { AutomatisationApp } from "@/components/outils/AutomatisationApp";

export const Route = createFileRoute("/outils/automatisation")({
  head: () => ({
    meta: [{ title: "Automatisation des messages — Hücasa" }],
  }),
  component: PageAutomatisation,
});

function PageAutomatisation() {
  return (
    <AppShell attendDonnees>
      <AutomatisationApp />
    </AppShell>
  );
}
