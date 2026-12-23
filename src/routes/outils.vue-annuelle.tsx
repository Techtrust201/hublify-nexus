import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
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
      <div className="space-y-4">
        <section className="rounded-2xl border border-[#e3e6ef] bg-white px-4 py-3 sm:px-5">
          <OngletsOutilsNav actif="" />
        </section>
        <VueAnnuelle />
      </div>
    </AppShell>
  );
}
