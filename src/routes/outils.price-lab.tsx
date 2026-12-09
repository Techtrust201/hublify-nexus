import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PriceLabApp } from "@/components/outils/PriceLabApp";

export const Route = createFileRoute("/outils/price-lab")({
  head: () => ({ meta: [{ title: "Price Lab — Hublify" }] }),
  component: PagePriceLab,
});

function PagePriceLab() {
  return (
    <AppShell attendDonnees>
      <PriceLabApp />
    </AppShell>
  );
}
