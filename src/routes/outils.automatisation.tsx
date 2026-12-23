import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PanneauMessagesAuto } from "@/components/messagerie/PanneauMessagesAuto";
import { useReglagesMessagerie } from "@/components/messagerie/useReglagesMessagerie";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { ajouterParcours } from "@/data/messagerie-auto";

export const Route = createFileRoute("/outils/automatisation")({
  head: () => ({
    meta: [{ title: "Automatisation des messages — Hücasa" }],
  }),
  component: PageAutomatisation,
});

function PageAutomatisation() {
  const [reglages, mettreAJourReglages] = useReglagesMessagerie();

  return (
    <AppShell attendDonnees>
      <div className="space-y-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
              Outils - Automatisation des messages
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#646a8a]">
              Créez et gérez vos parcours de messages automatiques. Les messages envoyés
              apparaissent également dans votre messagerie.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              mettreAJourReglages((r) => ({ ...r, parcours: ajouterParcours(r.parcours) }))
            }
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
          >
            <Plus className="size-4" />
            Créer un nouveau parcours
          </button>
        </header>

        <section className="rounded-2xl border border-[#e3e6ef] bg-white p-4 sm:p-5">
          <OngletsOutilsNav actif="automatisation" />
          <div className="mt-4">
            <PanneauMessagesAuto
              dansOutils
              parcours={reglages.parcours}
              onChange={(parcours) => mettreAJourReglages((r) => ({ ...r, parcours }))}
              onRetour={() => {}}
            />
          </div>
        </section>
      </div>
    </AppShell>
  );
}
