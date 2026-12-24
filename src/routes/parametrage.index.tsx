import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Route héritée (/parametrage) : redirigée proprement vers Mon compte (/profil)
 * pour supprimer l'ancien écran résiduel (Audit clic par clic C5).
 */
export const Route = createFileRoute("/parametrage/")({
  beforeLoad: () => {
    throw redirect({ to: "/profil", replace: true });
  },
  component: () => null,
});
