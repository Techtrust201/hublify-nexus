import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";

export const Route = createFileRoute("/outils/visuels")({
  head: () => ({ meta: [{ title: "Visuels — Hücasa" }] }),
  component: PageVisuels,
});

function PageVisuels() {
  return (
    <AppShell attendDonnees>
      <div className="space-y-4">
        <header>
          <h1 className="text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
            Outils - Visuels
          </h1>
          <p className="mt-1 text-sm text-[#646a8a]">
            Création et gestion de vos visuels voyageurs.
          </p>
        </header>
        <section className="rounded-2xl border border-[#e3e6ef] bg-white p-4 sm:p-5">
          <OngletsOutilsNav actif="livrets" />
          <p className="mt-4 rounded-xl bg-[#f7f8fc] px-4 py-6 text-sm text-[#646a8a]">
            Aucune donnée pour l&rsquo;instant. La création de visuels n&rsquo;est pas branchée :
            aucun catalogue ni tarif n&rsquo;est inventé ici.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
