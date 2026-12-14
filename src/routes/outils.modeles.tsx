import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { ModelesApp } from "@/components/outils/ModelesApp";

export const Route = createFileRoute("/outils/modeles")({
  head: () => ({
    meta: [{ title: "Modèles de documents — Hücasa" }],
  }),
  component: PageModeles,
});

function PageModeles() {
  return (
    <AppShell attendDonnees>
      <ModelesApp />
    </AppShell>
  );
}
