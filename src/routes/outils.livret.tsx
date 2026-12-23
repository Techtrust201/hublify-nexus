import { createFileRoute } from "@tanstack/react-router";
import { LivretApp } from "@/components/outils/LivretApp";
import { AppShell } from "@/components/layout/AppShell";
import { chargerLivretsDistants } from "@/data/outils-remote";

export const Route = createFileRoute("/outils/livret")({
  loader: () => chargerLivretsDistants(),
  head: () => ({
    meta: [{ title: "Fiche d'accès et livret — Hücasa" }],
  }),
  component: PageLivret,
});

function PageLivret() {
  const charge = Route.useLoaderData();
  return (
    <AppShell attendDonnees>
      <LivretApp charge={charge} />
    </AppShell>
  );
}
