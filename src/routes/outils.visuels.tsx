import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { LivretApp } from "@/components/outils/LivretApp";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { useDroit } from "@/auth/auth-context";
import { chargerLivretsDistants } from "@/data/outils-remote";

// La maquette regroupe les visuels avec les livrets d'accueil. Cette route conserve
// son adresse et affiche les mêmes documents réels, avec les mêmes droits.
export const Route = createFileRoute("/outils/visuels")({
  loader: () => chargerLivretsDistants(),
  head: () => ({ meta: [{ title: "Livrets d'accueil, visuels — Hücasa" }] }),
  component: PageVisuels,
});

function PageVisuels() {
  const charge = Route.useLoaderData();
  const peutVoir = useDroit("voir-documents");
  return (
    <AppShell attendDonnees>
      {peutVoir ? (
        <LivretApp charge={charge} />
      ) : (
        <div className="space-y-4">
          <header>
            <h1 className="text-[clamp(26px,3vw,34px)] font-bold leading-tight text-[#151a33]">
              Outils - Livrets d&rsquo;accueil, visuels
            </h1>
          </header>
          <section className="rounded-2xl border border-[#e3e6ef] bg-white p-4 sm:p-5">
            <OngletsOutilsNav actif="livrets" />
            <p className="mt-4 text-sm text-[#646a8a]">
              Vous n&rsquo;avez pas accès aux livrets d&rsquo;accueil et aux visuels.
            </p>
          </section>
        </div>
      )}
    </AppShell>
  );
}
