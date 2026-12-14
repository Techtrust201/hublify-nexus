// SOURCE: Maquette MO1 — sidebar gestionnaire + en-tête (frame Dashboard/Calendar/Missions/3days)

import { Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { Bell, Menu, X } from "lucide-react";
import {
  estPagePlanningHorsAccueil,
  RetourVueGenerale,
} from "@/components/layout/RetourVueGenerale";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth, useDroit } from "@/auth/auth-context";
import { authClient } from "@/lib/auth-client";
import { signalerDeconnexion } from "@/lib/fin-session";
import { BandeauSync } from "@/components/layout/BandeauSync";
import { BarreOngletsMobile } from "@/components/layout/BarreOngletsMobile";
import { NavChrome } from "@/components/layout/NavChrome";
import { Banniere, EncartAide } from "@/components/staywise/Banniere";
import { GuideOverlay } from "@/components/prise-en-main/GuideOverlay";
import { cleAstuce, sansBandeau } from "@/components/staywise/astuces-cadre";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { CorpsEnAttente } from "@/components/layout/CorpsEnAttente";
import type { NotifMo1 } from "@/data/etat-session";
import {
  marquerNotifsLues,
  oublierEtatsLocaux,
  reessayerSync,
  useLectureEchouee,
  useSession,
  useSessionChargee,
} from "@/data/session";
import { useIconesApp } from "@/components/marque/useIconesApp";
import { LOGO_APP, NOM_APP } from "@/components/marque/marque-hucasa";

export function AppShell({
  titre,
  sousTitre,
  actions,
  attendDonnees = false,
  children,
}: {
  titre?: string;
  sousTitre?: string;
  actions?: ReactNode;
  /**
   * Retient le contenu tant que l'état métier n'est pas arrivé du serveur.
   * Sans cela, une page d'indicateurs affirme « À jour · 0 en attente · 0 € »
   * pendant les secondes qui précèdent l'arrivée des données, puis se contredit
   * avec « Urgent · 2 050 € ». Mieux vaut ne rien annoncer que se dédire.
   */
  attendDonnees?: boolean;
  children: ReactNode;
}) {
  useIconesApp();
  const [mobileOuvert, setMobileOuvert] = useState(false);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const vueReservations = useRouterState({
    select: (r) => {
      const recherche = r.location.search as { vue?: string };
      return recherche?.vue;
    },
  });
  const retourPlanning =
    estPagePlanningHorsAccueil(pathname) &&
    (!(pathname === "/reservations" || pathname === "/reservations/") ||
      vueReservations === "planning");
  const session = useSession();
  const chargee = useSessionChargee();
  const lectureEchouee = useLectureEchouee();
  const auth = useAuth();
  const navigate = useNavigate();
  const router = useRouter();
  const accueil = pathname === "/vue-generale";
  const voirDocs = useDroit("voir-documents");
  const peutParametrer = useDroit("mod-biens");
  const notifsNonLues = session.notifications.filter((n) => !n.lu).length;

  useEffect(() => {
    setMobileOuvert(false);
  }, [pathname]);

  return (
    <div className="staywise flex min-h-dvh w-full overflow-x-hidden bg-background font-sans text-foreground">
      <a
        href="#contenu-principal"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-toast focus:rounded-card focus:bg-ink focus:px-3 focus:py-2 focus:text-sm focus:text-white"
      >
        Aller au contenu
      </a>

      <aside
        className="sticky top-0 hidden h-dvh w-[236px] shrink-0 flex-col overflow-hidden border-r border-[#e3e6ef] bg-white font-sans lg:flex"
        aria-label="Navigation principale"
      >
        <NavChrome pathname={pathname} densite="desktop" />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <BandeauSync />

        <Sheet
          open={mobileOuvert}
          onOpenChange={(open) => {
            setMobileOuvert(open);
            if (!open) {
              requestAnimationFrame(() => hamburgerRef.current?.focus());
            }
          }}
        >
          <SheetContent
            side="left"
            showClose={false}
            id="nav-mobile"
            className="flex w-[min(236px,85vw)] max-w-[236px] flex-col gap-0 border-[#e3e6ef] bg-white p-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] font-sans sm:max-w-[236px]"
          >
            <div className="flex items-center justify-between border-b border-surface-soft px-3 py-2">
              <SheetTitle className="text-sm font-medium text-ink">Menu</SheetTitle>
              <SheetDescription className="sr-only">
                Navigation principale de l’espace {auth?.role ?? "Hücasa"}
              </SheetDescription>
              <button
                type="button"
                className="flex size-11 items-center justify-center rounded-card text-ink-body"
                onClick={() => setMobileOuvert(false)}
                aria-label="Fermer la navigation"
              >
                <X className="size-4" />
              </button>
            </div>
            <NavChrome
              pathname={pathname}
              densite="mobile"
              onNavigate={() => setMobileOuvert(false)}
            />
          </SheetContent>
        </Sheet>

        <main
          id="contenu-principal"
          className="espace-gestionnaire min-w-0 flex-1 p-4 pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:p-6 lg:pb-6"
        >
          {/* Maquette en largeur étroite : le logo Hücasa est centré en tête d'écran. */}
          <div className="mb-3 flex items-center gap-2 lg:hidden">
            <button
              ref={hamburgerRef}
              type="button"
              className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line bg-white text-ink-body"
              onClick={() => setMobileOuvert(true)}
              aria-label={mobileOuvert ? "Fermer la navigation" : "Ouvrir la navigation"}
              aria-expanded={mobileOuvert}
              aria-controls="nav-mobile"
            >
              <Menu className="size-4" />
            </button>
            <img
              src={LOGO_APP}
              alt={NOM_APP}
              width={190}
              height={63}
              className="mx-auto block h-auto w-[min(190px,55vw)]"
            />
            <span aria-hidden className="size-11 shrink-0" />
          </div>
          {sansBandeau(pathname) ? (
            <div className="mb-4 flex items-center justify-end gap-2">
              <Cloche notifications={session.notifications} nonLues={notifsNonLues} />
              <MenuCompte
                align="end"
                initiale={(auth?.prenom?.[0] ?? auth?.nom?.[0] ?? "?").toUpperCase()}
                nom={auth ? `${auth.prenom} ${auth.nom}` : "Compte"}
                peutParametrer={peutParametrer}
                voirDocs={voirDocs}
                surBandeau={false}
                onDeconnecter={() => {
                  signalerDeconnexion();
                  void authClient.signOut().then(async () => {
                    oublierEtatsLocaux(null);
                    await router.invalidate();
                    await navigate({ to: "/connexion" });
                  });
                }}
              />
            </div>
          ) : (
            <>
              <Banniere
                variante={accueil ? "accueil" : "page"}
                {...(accueil && auth?.prenom ? { prenom: auth.prenom } : {})}
                avatar={
                  <MenuCompte
                    align={accueil ? "end" : "start"}
                    initiale={(auth?.prenom?.[0] ?? auth?.nom?.[0] ?? "?").toUpperCase()}
                    nom={auth ? `${auth.prenom} ${auth.nom}` : "Compte"}
                    peutParametrer={peutParametrer}
                    voirDocs={voirDocs}
                    surBandeau
                    taille={accueil ? "accueil" : "page"}
                    onDeconnecter={() => {
                      signalerDeconnexion();
                      void authClient.signOut().then(async () => {
                        oublierEtatsLocaux(null);
                        await router.invalidate();
                        await navigate({ to: "/connexion" });
                      });
                    }}
                  />
                }
                cloche={
                  <Cloche
                    notifications={session.notifications}
                    nonLues={notifsNonLues}
                    surBandeau
                  />
                }
              />
              {cleAstuce(pathname) ? <EncartAide page={cleAstuce(pathname) as string} /> : null}
            </>
          )}
          {!accueil && (titre || sousTitre || retourPlanning || actions) ? (
            <div className="mb-4 mt-5 flex items-end justify-between gap-3">
              <div className="min-w-0">
                {retourPlanning ? <RetourVueGenerale className="mb-2" /> : null}
                {titre ? (
                  <h1 className="truncate text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
                    {titre}
                  </h1>
                ) : null}
                {sousTitre && !(attendDonnees && !chargee) ? (
                  <p className="mt-1 truncate text-sm text-[#646a8a]">{sousTitre}</p>
                ) : null}
              </div>
              {actions ? <div className="flex shrink-0 items-center">{actions}</div> : null}
            </div>
          ) : null}
          {attendDonnees && !chargee ? (
            <CorpsEnAttente />
          ) : attendDonnees && lectureEchouee ? (
            <div role="alert" className="rounded-card border border-line bg-white p-6">
              <h2 className="text-base text-ink">Les données n'ont pas pu être chargées</h2>
              <p className="mt-2 text-sm text-ink-muted">
                Le serveur n'a pas répondu. Les chiffres ne sont pas affichés, pour ne pas les
                confondre avec un compte vide.
              </p>
              <button
                type="button"
                onClick={reessayerSync}
                className="mt-4 inline-flex h-11 items-center rounded-card bg-ink px-4 text-sm font-medium text-white md:h-9"
              >
                Réessayer
              </button>
            </div>
          ) : (
            children
          )}
          <GuideOverlay />
        </main>
        <BarreOngletsMobile pathname={pathname} onMenu={() => setMobileOuvert(true)} />
      </div>
    </div>
  );
}

function MenuCompte({
  align,
  initiale,
  nom,
  peutParametrer,
  voirDocs,
  surBandeau,
  taille = "page",
  onDeconnecter,
}: {
  align: "start" | "end";
  initiale: string;
  nom: string;
  peutParametrer: boolean;
  voirDocs: boolean;
  surBandeau: boolean;
  taille?: "accueil" | "page";
  onDeconnecter: () => void;
}) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label="Compte gestionnaire"
        className={
          surBandeau
            ? taille === "accueil"
              ? "grid size-[30px] place-items-center rounded-full bg-white text-[15px] font-extrabold text-[#002fa7] outline-none"
              : "grid size-[34px] place-items-center rounded-full bg-white text-[16px] font-extrabold text-[#002fa7] outline-none"
            : "grid size-[34px] place-items-center rounded-full bg-[#eff1f7] text-[16px] font-extrabold text-[#1d2fa0] outline-none"
        }
      >
        {initiale}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-56">
        <DropdownMenuLabel className="text-xs font-normal text-[#646a8a]">
          Compte gestionnaire
          <span className="mt-0.5 block truncate text-sm font-semibold text-[#151a33]">{nom}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profil">Profil</Link>
        </DropdownMenuItem>
        {peutParametrer && (
          <DropdownMenuItem asChild>
            <Link to="/parametrage">Paramétrage</Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={onDeconnecter}>Se déconnecter</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-normal text-[#646a8a]">Outils</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link to="/outils">Tous les outils</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/outils/debuter">Je débute</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/outils/modeles">Modèles de documents</Link>
        </DropdownMenuItem>
        {voirDocs && (
          <DropdownMenuItem asChild>
            <Link to="/outils/baux">Baux</Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link to="/outils/vue-annuelle">Vue annuelle</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/inventaire">Inventaire</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/prestataires">Prestataires</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/occupants">Occupants</Link>
        </DropdownMenuItem>
        {voirDocs && (
          <DropdownMenuItem asChild>
            <Link to="/outils/etats-des-lieux">États des lieux</Link>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Cloche({
  notifications,
  nonLues,
  surBandeau = false,
}: {
  notifications: NotifMo1[];
  nonLues: number;
  surBandeau?: boolean;
}) {
  return (
    <DropdownMenu
      modal={false}
      onOpenChange={(ouvert) => {
        if (!ouvert && nonLues > 0) marquerNotifsLues();
      }}
    >
      <DropdownMenuTrigger
        className={
          surBandeau
            ? "relative inline-flex size-10 items-center justify-center rounded-full bg-[rgba(14,28,92,0.5)] text-white outline-none backdrop-blur-[2px] [filter:drop-shadow(0_1px_4px_rgba(8,18,70,0.7))]"
            : "relative inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink outline-none hover:bg-white/60"
        }
        aria-label="Notifications"
      >
        <Bell className={surBandeau ? "size-5" : "size-4"} />
        {nonLues > 0 && (
          <span className="absolute right-1 top-1 size-2 rounded-full bg-chip-urgent" />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-[min(20rem,calc(100vw-1.5rem))] p-0"
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <p className="border-b border-surface-soft px-3 py-2 text-xs font-medium text-ink">
          Notifications
        </p>
        {notifications.length === 0 ? (
          <p className="px-3 py-4 text-xs text-ink-subtle">Aucune notification.</p>
        ) : (
          notifications.slice(0, 8).map((n) => (
            <DropdownMenuItem key={n.id} asChild className="cursor-pointer items-start gap-2 py-2">
              <a href={n.href}>
                <span>
                  <span className="block text-xs text-ink">{n.titre}</span>
                  <span className="block text-[11px] text-ink-muted">{n.detail}</span>
                </span>
              </a>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
