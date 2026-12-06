import { teteIndexable } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { ChoixOffre } from "@/components/marketing/ChoixOffre";

export const Route = createFileRoute("/choix-du-profil")({
  head: () =>
    teteIndexable({
      chemin: "/choix-du-profil",
      titre: "Choix du profil — Hublify",
      description: "Freemium, Solo, Standard ou professionnel : choisissez votre offre Hublify.",
    }),
  component: ChoixOffre,
});
