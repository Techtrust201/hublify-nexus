import { teteIndexable } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { estRolePortail } from "@/auth/permissions";
import { AppShell } from "@/components/layout/AppShell";
import { ParrainagePage } from "@/components/marketing/ParrainagePage";
import { ParrainageGestionnaire } from "@/components/parrainage/ParrainageGestionnaire";
import { SitePublic } from "@/components/marque/SitePublic";

export const Route = createFileRoute("/parrainage")({
  head: () =>
    teteIndexable({
      chemin: "/parrainage",
      titre: "Parrainage — Hublify",
      description: "Parrainage boosté : un mois offert pour vous et votre filleul.",
    }),
  component: PageParrainage,
});

function PageParrainage() {
  const { auth } = Route.useRouteContext();
  if (auth && !estRolePortail(auth.roleId)) {
    return (
      <AppShell>
        <ParrainageGestionnaire />
      </AppShell>
    );
  }
  return (
    <SitePublic>
      <ParrainagePage />
    </SitePublic>
  );
}
