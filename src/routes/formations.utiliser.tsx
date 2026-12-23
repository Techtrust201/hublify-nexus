import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";

const GUIDES = [
  {
    titre: "Vue générale",
    texte: "Les cartes du jour, le planning et le panneau En détails vivent sur l'accueil.",
    vers: "/vue-generale" as const,
    libelle: "Ouvrir la vue générale",
  },
  {
    titre: "Créer une mission",
    texte:
      "Le bouton Créer une Mission ouvre le formulaire complet. La mission reste au calendrier après rechargement.",
    vers: "/vue-generale" as const,
    libelle: "Aller au planning",
  },
  {
    titre: "Messagerie",
    texte: "Les onglets Nouveaux, Occupants, Prestataires et Team mate ouvrent la conversation.",
    vers: "/messagerie" as const,
    libelle: "Ouvrir la messagerie",
  },
  {
    titre: "Patrimoine",
    texte: "Les couchages saisis sur la fiche lieu apparaissent dans En détails.",
    vers: "/patrimoines" as const,
    libelle: "Ouvrir le patrimoine",
  },
] as const;

export const Route = createFileRoute("/formations/utiliser")({
  head: () => ({
    meta: [
      { title: "Utiliser Hücasa — Hücasa" },
      { name: "description", content: "Mode d'emploi court de l'espace gestionnaire." },
    ],
  }),
  component: PageUtiliser,
});

function PageUtiliser() {
  return (
    <AppShell titre="Utiliser Hücasa" sousTitre="Le geste utile, écran par écran">
      <ul className="mx-auto grid max-w-3xl gap-3 sm:grid-cols-2">
        {GUIDES.map((g) => (
          <li
            key={g.titre}
            className="flex flex-col rounded-[14px] border border-[#e3e6ef] bg-white p-5 shadow-[0_1px_2px_rgba(21,26,51,0.04)]"
          >
            <h2 className="text-base font-semibold text-[#151a33]">{g.titre}</h2>
            <p className="mt-1 flex-1 text-sm text-[#646a8a]">{g.texte}</p>
            <Link
              to={g.vers}
              className="mt-3 inline-flex h-9 items-center self-start rounded-full bg-[#002fa7] px-4 text-sm font-medium text-white hover:bg-[#00268a]"
            >
              {g.libelle}
            </Link>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}
