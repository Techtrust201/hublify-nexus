import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";

export const Route = createFileRoute("/outils/price-lab")({
  head: () => ({ meta: [{ title: "Price Lab — Hublify" }] }),
  component: PagePriceLab,
});

function PagePriceLab() {
  return (
    <AppShell titre="Price Lab">
      <p className="rounded-lg border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
        Aucune donnée pour l'instant. Aucun outil de prix externe n'est connecté.
      </p>
    </AppShell>
  );
}
