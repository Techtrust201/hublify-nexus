import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { PageLieuPatrimoine } from "@/components/patrimoine/PageLieuPatrimoine";

export const Route = createFileRoute("/patrimoines/nouveau")({
  head: () => ({
    meta: [{ title: "Patrimoine - Ajouter un lieu — Hücasa" }],
  }),
  component: PageNouveauLieu,
});

function PageNouveauLieu() {
  return (
    <AppShell attendDonnees>
      <PageLieuPatrimoine />
    </AppShell>
  );
}
