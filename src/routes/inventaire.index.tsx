import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { InventaireApp } from "@/components/outils/InventaireApp";
import { inventaireDepuisSlug, slugInventaire } from "@/lib/outils-maquette";

type RechercheInventaire = { inventaire?: string; ajout?: true };

export const Route = createFileRoute("/inventaire/")({
  validateSearch: (raw: Record<string, unknown>): RechercheInventaire => ({
    ...(inventaireDepuisSlug(raw["inventaire"])
      ? { inventaire: slugInventaire(inventaireDepuisSlug(raw["inventaire"])!) }
      : {}),
    ...(raw["ajout"] === "1" || raw["ajout"] === 1 || raw["ajout"] === true
      ? { ajout: true as const }
      : {}),
  }),
  head: () => ({
    meta: [{ title: "Inventaire — Hublify" }],
  }),
  component: PageInventaire,
});

function PageInventaire() {
  const { inventaire, ajout } = Route.useSearch();
  return (
    <AppShell attendDonnees>
      <InventaireApp
        ongletInitial={inventaireDepuisSlug(inventaire) ?? "1"}
        ajoutInitial={Boolean(ajout)}
      />
    </AppShell>
  );
}
