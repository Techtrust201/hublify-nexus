import { createFileRoute } from "@tanstack/react-router";
import { estRolePortail } from "@/auth/permissions";
import { FormulaireMotDePasse } from "@/components/compte/FormulaireMotDePasse";
import { MonCompte } from "@/components/compte/MonCompte";
import { AppShell } from "@/components/layout/AppShell";
import { ongletDepuisRecherche, type OngletCompte } from "@/lib/mon-compte";

export const Route = createFileRoute("/profil")({
  validateSearch: (search: Record<string, unknown>): { onglet?: OngletCompte } => {
    const onglet = ongletDepuisRecherche(search["onglet"]);
    return onglet === "infos" ? {} : { onglet };
  },
  head: () => ({
    meta: [{ title: "Mon compte — Hublify" }],
  }),
  component: PageProfil,
});

function PageProfil() {
  const { auth } = Route.useRouteContext();
  const { onglet } = Route.useSearch();
  const navigate = Route.useNavigate();
  if (auth && estRolePortail(auth.roleId)) {
    return (
      <AppShell titre="Mon accès" sousTitre="Mot de passe de votre espace">
        <FormulaireMotDePasse />
      </AppShell>
    );
  }
  return (
    <AppShell attendDonnees>
      <MonCompte
        onglet={onglet ?? "infos"}
        onOnglet={(o) =>
          void navigate({ search: o === "infos" ? {} : { onglet: o }, replace: true })
        }
      />
    </AppShell>
  );
}
