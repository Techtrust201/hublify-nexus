// SOURCE: Maquette MO1 — sidebar gestionnaire + en-tête (frame Dashboard/Calendar/Missions/3days)

import { Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import {
  estPagePlanningHorsAccueil,
  RetourVueGenerale,
} from "@/components/layout/RetourVueGenerale";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth, useDroit } from "@/auth/auth-context";
import { authClient } from "@/lib/auth-client";
import { signalerDeconnexion } from "@/lib/fin-session";
import { BandeauSync } from "@/components/layout/BandeauSync";
import { BarreNavMobile, NavChrome } from "@/components/layout/NavChrome";
import { Banniere, EncartAide } from "@/components/staywise/Banniere";
import { BoutonAlertes, TiroirAlertes } from "@/components/staywise/TiroirAlertes";
import { BoutonMaintenance, TiroirMaintenance } from "@/components/staywise/TiroirMaintenance";
import { documentsObligatoiresManquants } from "@/lib/documents-obligatoires";
import { useMaintenance } from "@/data/maintenance-client";
import { compterMaintenanceOuverts } from "@/lib/maintenance";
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
import { CorpsEnAttente } from "@/components/layout/CorpsEnAttente";
import {
  oublierEtatsLocaux,
  reessayerSync,
  useLectureEchouee,
  useSession,
  useSessionChargee,
} from "@/data/session";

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
  const { items: itemsMaintenance } = useMaintenance();
  const [maintenanceOuverte, setMaintenanceOuverte] = useState(false);
  const [alertesOuvertes, setAlertesOuvertes] = useState(false);
  const maintenanceOuverts = compterMaintenanceOuverts(itemsMaintenance);
  const chargee = useSessionChargee();
  const lectureEchouee = useLectureEchouee();
  const auth = useAuth();
  const navigate = useNavigate();
  const router = useRouter();
  const accueil = pathname === "/vue-generale";
  const planningPleinEcran = pathname === "/planning";
  // /tarifs : barre latérale normale, mais sans bandeau de date ni « Retour à la vue générale ».
  const tarifsSansBandeau = pathname === "/tarifs" || pathname === "/tarifs/";
  const voirDocs = useDroit("voir-documents");
  const peutParametrer = useDroit("mod-biens");
  const notifsNonLues = session.notifications.filter((n) => !n.lu).length;
  const nbDocsManquants = useMemo(
    () => documentsObligatoiresManquants(session.biens, session.documents).length,
    [session.biens, session.documents],
  );
  const nbAlertes = notifsNonLues + nbDocsManquants;

  return (
    <div className="staywise flex min-h-dvh w-full overflow-x-clip bg-background font-sans text-foreground">
      <a
        href="#contenu-principal"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-toast focus:rounded-card focus:bg-ink focus:px-3 focus:py-2 focus:text-sm focus:text-white"
      >
        Aller au contenu
      </a>

      <aside
        className={
          planningPleinEcran
            ? "sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col overflow-hidden border-r border-[#e3e6ef] bg-white min-[901px]:flex"
            : "sticky top-0 hidden h-dvh w-[236px] shrink-0 flex-col overflow-hidden border-r border-[#e3e6ef] bg-white min-[901px]:flex"
        }
        aria-label="Navigation principale"
      >
        <NavChrome pathname={pathname} densite="desktop" compact={planningPleinEcran} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <BarreNavMobile pathname={pathname} />
        <BandeauSync />

        <main
          id="contenu-principal"
          className="espace-gestionnaire min-w-0 flex-1 px-[clamp(14px,2vw,28px)] pb-[60px] pt-[18px]"
        >
          {planningPleinEcran || tarifsSansBandeau || sansBandeau(pathname) ? null : (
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
                maintenance={
                  <BoutonMaintenance
                    ouverts={maintenanceOuverts}
                    onClick={() => setMaintenanceOuverte(true)}
                  />
                }
                cloche={
                  <BoutonAlertes
                    nombre={nbAlertes}
                    onClick={() => setAlertesOuvertes(true)}
                    surBandeau
                  />
                }
              />
              {cleAstuce(pathname) ? <EncartAide page={cleAstuce(pathname) as string} /> : null}
            </>
          )}
          {!accueil &&
          !planningPleinEcran &&
          !tarifsSansBandeau &&
          (titre || sousTitre || retourPlanning || actions) ? (
            <div
              className={
                sansBandeau(pathname)
                  ? "mb-4 mt-1 flex items-end justify-between gap-3"
                  : "mb-4 mt-5 flex items-end justify-between gap-3"
              }
            >
              <div className="min-w-0">
                {retourPlanning ? <RetourVueGenerale className="mb-2" /> : null}
                {titre ? (
                  <h1 className="truncate text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
                    {titre}
                  </h1>
                ) : null}
                {sousTitre && !(attendDonnees && !chargee) ? (
                  <p className="mt-1 text-[15px] text-[#646a8a]">{sousTitre}</p>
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
      </div>
      <TiroirMaintenance
        ouvert={maintenanceOuverte}
        onFermer={() => setMaintenanceOuverte(false)}
      />
      <TiroirAlertes ouvert={alertesOuvertes} onFermer={() => setAlertesOuvertes(false)} />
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
