import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  redirect,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import * as Sentry from "@sentry/tanstackstart-react";
import { lazy, Suspense, useEffect, type ReactNode } from "react";

import { AuthProvider } from "@/auth/auth-context";
import {
  aLeDroit,
  accueilPourRole,
  droitRequisPourChemin,
  estRolePortail,
  type AuthContexte,
} from "@/auth/permissions";
import { getSession } from "@/lib/auth.functions";
import { CLE_DECONNEXION } from "@/lib/fin-session";
import { requeteAvecCookieSession } from "@/lib/cookie-session";
import {
  CHEMIN_VUE_GENERALE,
  estAccueilPortailPublic,
  estCheminAuth,
  estCheminMarketing,
  estVitrineStatique,
} from "@/lib/routes-publiques";
import { estCheminInconnu, metaCommunes } from "@/lib/seo";
import interLatin400 from "@fontsource/inter/files/inter-latin-400-normal.woff2?url";
import poppinsLatin400 from "@fontsource/poppins/files/poppins-latin-400-normal.woff2?url";
import appCss from "../styles.css?url";

/** Vraie page 404 : servie avec le statut HTTP 404 pour toute URL inconnue (pas de redirection). */
function NotFoundComponent() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <p className="text-7xl font-bold text-foreground" aria-hidden>
          404
        </p>
        <h1 className="mt-4 text-xl font-semibold text-foreground">Page introuvable</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Cette page n'existe pas ou a été déplacée.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <a
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 md:min-h-0"
          >
            Retour à l'accueil
          </a>
          <a
            href="/connexion"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent md:min-h-0"
          >
            Se connecter
          </a>
        </div>
      </div>
    </main>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const message = error instanceof Error ? error.message : String(error ?? "");
  useEffect(() => {
    Sentry.captureException(error);
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Cette page n'a pas pu s'afficher
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Un problème est survenu. Vous pouvez réessayer ou revenir à l'accueil.
        </p>
        {import.meta.env.DEV && message ? (
          <p className="mt-3 max-w-full break-words font-mono text-[11px] text-muted-foreground">
            {message}
          </p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 md:min-h-0"
          >
            Réessayer
          </button>
          <a
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Retour à l'accueil
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
  auth: AuthContexte | null;
}>()({
  beforeLoad: async ({ location }): Promise<{ auth: AuthContexte | null }> => {
    const chemin = location.pathname;
    if (estCheminAuth(chemin) || chemin.startsWith("/api/")) {
      return { auth: null };
    }
    // Vitrine publique : côté serveur, le rendu ne dépend jamais de la session (cache CDN).
    // Seule la présence du cookie de session décide de la redirection de `/` vers le
    // tableau de bord ; c'est `/vue-generale` qui vérifie ensuite la session pour de bon.
    if (estVitrineStatique(chemin) && typeof window === "undefined") {
      if (chemin === "/" && requeteAvecCookieSession()) {
        throw redirect({ to: CHEMIN_VUE_GENERALE });
      }
      return { auth: null };
    }
    // URL inconnue : vraie 404 (notFoundComponent), sans lecture de session ni redirection.
    if (estCheminInconnu(chemin)) {
      return { auth: null };
    }
    const auth = await getSession();
    if (!auth) {
      if (estCheminMarketing(chemin) || estAccueilPortailPublic(chemin)) {
        return { auth: null };
      }
      throw redirect({ to: "/connexion" });
    }
    // Navigation côté navigateur vers `/` alors qu'on est connecté : tableau de bord.
    if (chemin === "/") {
      throw redirect({ to: accueilPourRole(auth.roleId) });
    }
    if (estRolePortail(auth.roleId)) {
      const portail = chemin === "/espace" || chemin.startsWith("/espace/") || chemin === "/profil";
      const marketing = estCheminMarketing(chemin);
      if (!portail && !marketing) {
        throw redirect({ to: "/espace" });
      }
      return { auth };
    }
    if (estCheminMarketing(chemin)) {
      return { auth };
    }
    const besoin = droitRequisPourChemin(chemin);
    if (besoin && !aLeDroit(auth.droits, besoin)) {
      throw redirect({ to: accueilPourRole(auth.roleId) });
    }
    return { auth };
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
      { title: "Hücasa — pilotage des biens et des missions" },
      {
        name: "description",
        content:
          "Hücasa : plateforme de gestion des biens, réservations, prestataires et missions d'intervention.",
      },
      { name: "author", content: "Hücasa" },
      ...metaCommunes(),
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      // Polices du premier écran (texte courant et titres), auto-hébergées.
      {
        rel: "preload",
        href: interLatin400,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: poppinsLatin400,
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      // Icônes officielles Hücasa (dossier Favicon du kit de marque, 14/12/2026).
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", type: "image/png", sizes: "96x96", href: "/hucasa-favicon-96x96.png" },
      { rel: "icon", type: "image/png", sizes: "48x48", href: "/hucasa-favicon-48x48.png" },
      { rel: "icon", href: "/hucasa-icon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/hucasa-apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

// Chargés à la demande : la vitrine statique n'en a pas besoin (ni toasts, ni confirmations),
// ce qui retire leur code et celui de la session (`@/data/session`) du JS chargé sur `/`.
const DialogueConfirmation = lazy(() =>
  import("@/components/ui/dialogue-confirmation").then((m) => ({
    default: m.DialogueConfirmation,
  })),
);
const Toaster = lazy(() => import("@/components/ui/sonner").then((m) => ({ default: m.Toaster })));

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient, auth } = Route.useRouteContext();
  const pathname = useRouterState({ select: (etat) => etat.location.pathname });
  const vitrine = !auth && estVitrineStatique(pathname);
  useEffect(() => {
    // Sur la vitrine anonyme, rien à hydrater : on ne télécharge pas le magasin de session.
    if (vitrine) return;
    let annule = false;
    void import("@/data/session").then(({ hydraterSession }) => {
      if (!annule) hydraterSession(auth?.userId);
    });
    return () => {
      annule = true;
    };
  }, [auth?.userId, vitrine]);
  useEffect(() => {
    const surFocus = (event: FocusEvent) => {
      if (!window.matchMedia("(pointer: coarse)").matches) return;
      const cible = event.target;
      if (
        !(cible instanceof HTMLInputElement) &&
        !(cible instanceof HTMLTextAreaElement) &&
        !(cible instanceof HTMLSelectElement)
      ) {
        return;
      }
      window.setTimeout(() => {
        cible.scrollIntoView({ block: "center", inline: "nearest" });
      }, 280);
    };
    document.addEventListener("focusin", surFocus);
    return () => document.removeEventListener("focusin", surFocus);
  }, []);

  useEffect(() => {
    if (!auth) return;
    const surStorage = (e: StorageEvent) => {
      if (e.key === CLE_DECONNEXION) window.location.assign("/connexion");
    };
    const surVisibilite = () => {
      if (document.visibilityState !== "visible") return;
      void getSession().then((session) => {
        if (!session) window.location.assign("/connexion");
      });
    };
    window.addEventListener("storage", surStorage);
    document.addEventListener("visibilitychange", surVisibilite);
    return () => {
      window.removeEventListener("storage", surStorage);
      document.removeEventListener("visibilitychange", surVisibilite);
    };
  }, [auth]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider valeur={auth ?? null}>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
        {vitrine ? null : (
          <Suspense fallback={null}>
            <DialogueConfirmation />
            <Toaster
              position="bottom-center"
              mobileOffset={{ bottom: "6rem" }}
              richColors
              closeButton
            />
          </Suspense>
        )}
      </AuthProvider>
    </QueryClientProvider>
  );
}
