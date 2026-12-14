import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { VueAnnuelle } from "@/components/outils/VueAnnuelle";

export const Route = createFileRoute("/outils/vue-annuelle")({
  head: () => ({
    meta: [{ title: "Vue annuelle — Hücasa" }],
  }),
  component: PageVueAnnuelle,
});

function PageVueAnnuelle() {
  return (
    <AppShell attendDonnees titre="Vue annuelle" sousTitre="Disponibilités et blocages 2026">
      <VueAnnuelle />
    </AppShell>
  );
}
