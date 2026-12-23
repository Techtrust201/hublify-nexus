import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageLieuPatrimoine } from "@/components/patrimoine/PageLieuPatrimoine";

export const Route = createFileRoute("/patrimoines/$lieuId")({
  head: () => ({
    meta: [{ title: "Patrimoine - Fiche logement — Hücasa" }],
  }),
  component: PageFicheLieu,
});

function PageFicheLieu() {
  const { lieuId } = Route.useParams();
  return (
    <AppShell attendDonnees>
      <PageLieuPatrimoine lieuId={lieuId} />
    </AppShell>
  );
}
