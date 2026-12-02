import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";

export const Route = createFileRoute("/outils/visuels")({
  head: () => ({ meta: [{ title: "Visuels — Hublify" }] }),
  component: PageVisuels,
});

function PageVisuels() {
  return (
    <AppShell titre="Visuels">
      <p className="rounded-lg border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
        Aucune donnée pour l'instant. La création de visuels n'est pas branchée : aucun catalogue ni
        tarif n'est inventé ici.
      </p>
    </AppShell>
  );
}
