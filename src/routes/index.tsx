import { createFileRoute } from "@tanstack/react-router";
import { donneesStructureesAccueil, scriptJsonLd, teteIndexable } from "@/lib/seo";
import { LandingPage } from "@/components/marketing/LandingPage";
import { SitePublic } from "@/components/marque/SitePublic";

// Vitrine publique uniquement : aucun code de l'application n'est importé ici, et le rendu
// serveur ne dépend pas de la session (mise en cache CDN). Une personne connectée qui arrive
// sur `/` est redirigée vers `/vue-generale` (racine + règle Vercel sur le cookie de session).
export const Route = createFileRoute("/")({
  head: () => ({
    ...teteIndexable({
      chemin: "/",
      titre: "Hublify — Tous vos biens. Un seul tableau de bord.",
      description: "Hublify centralise calendriers, loyers, quittances, documents et ménages.",
    }),
    scripts: [scriptJsonLd(donneesStructureesAccueil())],
  }),
  component: PageAccueil,
});

function PageAccueil() {
  return (
    <SitePublic>
      <LandingPage />
    </SitePublic>
  );
}
