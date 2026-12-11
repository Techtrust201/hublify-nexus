import { createFileRoute } from "@tanstack/react-router";
import { donneesStructureesAccueil, scriptJsonLd, teteIndexable } from "@/lib/seo";
import { Accueil } from "@/components/vitrine/Accueil";
import vitrineCss from "@/components/vitrine/vitrine.css?url";
import { SitePublic } from "@/components/marque/SitePublic";

// Vitrine publique uniquement : aucun code de l'application n'est importé ici, et le rendu
// serveur ne dépend pas de la session (mise en cache CDN). Une personne connectée qui arrive
// sur `/` est redirigée vers `/vue-generale` (racine + règle Vercel sur le cookie de session).
export const Route = createFileRoute("/")({
  head: () => {
    const tete = teteIndexable({
      chemin: "/",
      titre: "Hublify — Tous vos biens. Un seul tableau de bord.",
      description:
        "Hublify centralise calendriers, loyers, quittances, documents, ménages et prestataires pour la location saisonnière, étudiante et classique.",
    });
    return {
      ...tete,
      links: [...tete.links, { rel: "stylesheet", href: vitrineCss }],
      scripts: [scriptJsonLd(donneesStructureesAccueil())],
    };
  },
  component: PageAccueil,
});

function PageAccueil() {
  return (
    <SitePublic vitrine>
      <Accueil />
    </SitePublic>
  );
}
