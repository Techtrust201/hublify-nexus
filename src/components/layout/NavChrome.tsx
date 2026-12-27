import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { useAuth, useDroit } from "@/auth/auth-context";
import { aLeDroit, droitRequisPourChemin, type DroitId } from "@/auth/permissions";
import { LOGO_APP_SERRE, NOM_APP } from "@/components/marque/marque-hucasa";
import { useSession } from "@/data/session";
import { useMissionsRecues } from "@/data/missions-recues-client";
import { compterMissionsRecuesNouvelles } from "@/lib/missions-recues";
import { listerEquipe } from "@/lib/auth.functions";
import { cn } from "@/lib/utils";

type Entree = {
  titre: string;
  url:
    | "/reservations"
    | "/gestion"
    | "/patrimoines"
    | "/messagerie"
    | "/analyse"
    | "/outils"
    | "/formations/se-former"
    | "/formations/utiliser"
    | "/parrainage"
    | "/outils/debuter"
    | "/prise-en-main"
    | "/assistance"
    | "/profil"
    | "/team";
  droit?: DroitId;
  icone: IconeNom;
};

type IconeNom =
  | "accueil"
  | "reservations"
  | "gestion"
  | "patrimoine"
  | "messagerie"
  | "analyse"
  | "outils"
  | "former"
  | "parrainage"
  | "equipe"
  | "aide"
  | "contact"
  | "parametres";

const NAV: Entree[] = [
  {
    titre: "Réservations",
    url: "/reservations",
    icone: "reservations",
    droit: "voir-reservations",
  },
  { titre: "Gestion", url: "/gestion", icone: "gestion", droit: "voir-documents" },
  { titre: "Patrimoine", url: "/patrimoines", icone: "patrimoine", droit: "voir-biens" },
  { titre: "Messagerie", url: "/messagerie", icone: "messagerie", droit: "messagerie" },
  { titre: "Analyse", url: "/analyse", icone: "analyse", droit: "voir-finances" },
  { titre: "Outils", url: "/outils", icone: "outils" },
];

const FORMATIONS: Entree[] = [
  { titre: "Se former", url: "/formations/se-former", icone: "former" },
  { titre: "Masterclass", url: "/formations/utiliser", icone: "former" },
  { titre: "Parrainage", url: "/parrainage", icone: "parrainage" },
];

export function estActif(pathname: string, url: string) {
  if (url === "/vue-generale") return pathname === "/vue-generale";
  if (url === "/outils") {
    return (
      pathname === "/outils" || (pathname.startsWith("/outils/") && pathname !== "/outils/debuter")
    );
  }
  return pathname === url || pathname.startsWith(`${url}/`);
}

/**
 * Menu de la maquette (nav.side) : hauteur d'entrée --nh = clamp(22px, (100vh - 186px) / 17, 46px),
 * texte clamp(12.5px, --nh × 0,37, 15.5px), icônes 19 px, titres de groupe 11,5 px.
 */
const item =
  "flex h-[var(--nh)] w-full min-w-0 flex-none items-center gap-2.5 whitespace-nowrap rounded-[10px] px-2.5 text-[clamp(12.5px,calc(var(--nh)*0.37),15.5px)] font-medium text-[#151a33] transition-colors hover:bg-[#ecf0fa]";
const actif =
  "bg-[#ecf0fa] font-bold text-[#002fa7] shadow-[inset_0_0_0_1px_#002fa7] hover:bg-[#ecf0fa]";
const titreGroupe =
  "mx-3 mb-0.5 mt-[11px] h-[18px] text-[11.5px] font-bold leading-[18px] text-[#646a8a]";

export function NavChrome({
  pathname,
  densite,
  compact = false,
  onNavigate,
}: {
  pathname: string;
  densite: "desktop" | "mobile";
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const auth = useAuth();
  const peutEquipe = useDroit("gerer-equipe");
  const peutOperer = useDroit("mod-reservations");
  const droits = auth?.droits ?? [];
  const visible = (entree: Entree) => !entree.droit || aLeDroit(droits, entree.droit);
  const mobile = densite === "mobile";
  const { data: coequipiers } = useQuery({
    queryKey: ["equipe-navigation", auth?.orgId],
    queryFn: () => listerEquipe(),
    enabled: peutEquipe && Boolean(auth?.orgId),
    staleTime: 5 * 60_000,
  });
  const equipe = (coequipiers ?? []).filter((m) => m.statut === "actif" && m.id !== auth?.userId);
  const session = useSession();
  const messagesNonLus = session.conversations.filter((c) => !c.archivee && c.nonLu).length;
  const { missions: missionsRecues } = useMissionsRecues();
  const nouvellesMissionsRecues = compterMissionsRecuesNouvelles(missionsRecues);

  if (compact && !mobile) {
    return (
      <div
        data-testid="nav-compact"
        className="flex h-full flex-col items-center overflow-y-auto bg-white px-[10px] py-[18px]"
      >
        <Link
          to="/planning"
          title="Calendrier plein écran"
          aria-label="Calendrier plein écran"
          className="mb-[22px] grid size-[46px] shrink-0 place-items-center rounded-[12px] bg-[#002fa7] text-white"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="17" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        </Link>
        <Link
          to="/vue-generale"
          onClick={onNavigate}
          title="Vue générale"
          aria-label="Vue générale"
          className={cn(
            "relative flex size-[48px] shrink-0 items-center justify-center rounded-[10px] text-[#002fa7] transition-colors hover:bg-[#ecf0fa]",
            pathname === "/vue-generale" && "bg-[#ecf0fa] shadow-[inset_0_0_0_1px_#002fa7]",
          )}
        >
          <Icone nom="accueil" />
        </Link>
        <nav aria-label="Sections" className="flex flex-col items-center gap-0.5">
          {NAV.filter(visible).map((entree) => {
            const on = estActif(pathname, entree.url);
            const hasDot = entree.url === "/messagerie" && messagesNonLus > 0;
            return (
              <Link
                key={entree.url}
                to={entree.url}
                onClick={onNavigate}
                title={entree.titre}
                aria-label={entree.titre}
                data-active={on || undefined}
                className={cn(
                  "relative flex size-[48px] shrink-0 items-center justify-center rounded-[10px] text-[#002fa7] transition-colors hover:bg-[#ecf0fa]",
                  on && "bg-[#ecf0fa] shadow-[inset_0_0_0_1px_#002fa7]",
                )}
              >
                <Icone nom={entree.icone} />
                {hasDot ? (
                  <i
                    aria-hidden="true"
                    className="absolute right-1 top-1 size-[9px] rounded-full bg-[#d93829]"
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex h-full flex-col overflow-y-auto bg-white px-3 pb-2.5 pt-3.5 [--nh:clamp(22px,calc((100vh-186px)/17),46px)]",
        mobile && "min-h-0",
      )}
    >
      <div className="mb-1.5 flex-none">
        <img
          src={LOGO_APP_SERRE}
          alt={NOM_APP}
          width={190}
          height={51}
          className="mx-auto mt-0.5 block h-auto w-[min(190px,100%)]"
        />
      </div>
      <Link
        to="/vue-generale"
        onClick={onNavigate}
        data-active={pathname === "/vue-generale" || undefined}
        className={cn(item, pathname === "/vue-generale" && actif, mobile && "min-h-11")}
      >
        <Icone nom="accueil" />
        Vue générale
      </Link>
      <nav aria-label="Sections">
        {NAV.filter(visible).map((entree) => (
          <Lien
            key={entree.url}
            entree={entree}
            actif={estActif(pathname, entree.url)}
            mobile={mobile}
            onNavigate={onNavigate}
            {...(entree.url === "/messagerie" && messagesNonLus > 0
              ? { compteur: messagesNonLus }
              : {})}
          />
        ))}
      </nav>
      <p className={titreGroupe}>Formations</p>
      <nav>
        {FORMATIONS.map((entree) => (
          <Lien
            key={entree.url}
            entree={entree}
            actif={estActif(pathname, entree.url)}
            mobile={mobile}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
      <p className={titreGroupe}>
        Team mate
        {coequipiers ? (
          <small
            data-testid="compteur-team-mate"
            className="ml-1 rounded-lg bg-[#e5ebf8] px-1.5 text-[10px] text-[#4a5170]"
          >
            {equipe.length}
          </small>
        ) : null}
      </p>
      <ul
        className={cn(
          "flex-none",
          equipe.length > 2 &&
            "max-h-[calc(2*var(--nh)+4px)] overflow-y-auto pb-1.5 [mask-image:linear-gradient(#000_78%,transparent)] [scrollbar-width:thin] hover:[mask-image:none]",
        )}
        data-testid="team-mates-menu"
      >
        {peutEquipe && equipe.length === 0 ? (
          <li className="px-3 py-1.5 text-sm text-[#646a8a]">Aucun membre pour l’instant</li>
        ) : (
          equipe.map((membre) => {
            const nom = `${membre.prenom} ${membre.nom}`.trim();
            const lettres =
              `${membre.prenom?.[0] ?? ""}${membre.nom?.[0] ?? ""}`.toUpperCase() || "?";
            return (
              <li key={membre.id}>
                <Link
                  to="/team"
                  hash={`membre-${encodeURIComponent(membre.id)}`}
                  onClick={onNavigate}
                  className={cn(item, mobile && "min-h-11")}
                >
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#ecf0fa] text-[10px] font-bold text-[#151a33]">
                    {lettres}
                  </span>
                  <span className="truncate">{nom}</span>
                </Link>
              </li>
            );
          })
        )}
      </ul>
      {peutEquipe ? (
        <Link
          to="/team"
          onClick={onNavigate}
          data-active={estActif(pathname, "/team") || undefined}
          className={cn(item, estActif(pathname, "/team") && actif, mobile && "min-h-11")}
        >
          <Icone nom="equipe" />
          Gérer l’équipe
        </Link>
      ) : null}
      {peutOperer ? (
        <Link
          to="/missions-recues"
          onClick={onNavigate}
          data-active={pathname === "/missions-recues" || undefined}
          className={cn(item, pathname === "/missions-recues" && actif, mobile && "min-h-11")}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="shrink-0"
          >
            <path d="M6 3h8l4 4v14H6zM9 14l2 2 4-4" />
          </svg>
          <span className="truncate">Missions reçues</span>
          {nouvellesMissionsRecues > 0 ? (
            <span className="ml-auto inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#e53935] px-[6px] py-[1px] text-[10px] font-bold leading-[14px] text-white">
              {nouvellesMissionsRecues}
            </span>
          ) : null}
        </Link>
      ) : null}
      <p className={titreGroupe}>Assistance</p>
      <nav>
        {peutOperer ? (
          <Link
            to="/prise-en-main"
            onClick={onNavigate}
            data-active={pathname === "/prise-en-main" || undefined}
            className={cn(item, pathname === "/prise-en-main" && actif, mobile && "min-h-11")}
          >
            <Icone nom="aide" />
            <span className="truncate">Prise en main {NOM_APP}</span>
          </Link>
        ) : null}
        <Link
          to="/assistance"
          onClick={onNavigate}
          data-active={estActif(pathname, "/assistance") || undefined}
          className={cn(item, estActif(pathname, "/assistance") && actif, mobile && "min-h-11")}
        >
          <Icone nom="contact" />
          Contact 24/24h
        </Link>
        <Link
          to="/profil"
          onClick={onNavigate}
          data-active={estActif(pathname, "/profil") || undefined}
          className={cn(item, estActif(pathname, "/profil") && actif, mobile && "min-h-11")}
        >
          <Icone nom="parametres" />
          Mon compte
        </Link>
      </nav>
    </div>
  );
}

/**
 * Menu en largeur étroite (≤ 900 px) : bandeau blanc collé en haut, les entrées principales
 * (Vue générale jusqu'à Outils) qui défilent à l'horizontale, visibles dès l'ouverture sans
 * le bloc logo de 436 px (décision de Hugo du 24/12/2026 : onglets en haut sur mobile).
 * Chaque onglet n'est affiché que si l'utilisateur a le droit requis par la route
 * (droitRequisPourChemin), comme la garde de navigation de __root.
 * Les groupes Formations, Team mate et Assistance sont masqués (.xtra), comme sur la maquette (décision de Hugo du 18/12/2026).
 */
export function BarreNavMobile({ pathname }: { pathname: string }) {
  const auth = useAuth();
  const droits = auth?.droits ?? [];
  const visible = (entree: Entree) => {
    if (entree.droit && !aLeDroit(droits, entree.droit)) return false;
    const besoin = droitRequisPourChemin(entree.url);
    return !besoin || aLeDroit(droits, besoin);
  };
  const session = useSession();
  const messagesNonLus = session.conversations.filter((c) => !c.archivee && c.nonLu).length;
  const enLigne = "w-auto flex-none";
  const barre = useRef<HTMLElement>(null);
  // Garde l'onglet de la page courante visible dans la bande qui défile (ex. Patrimoine à 360/390 px).
  useEffect(() => {
    const nav = barre.current;
    const courant = nav?.querySelector<HTMLElement>("[data-active]");
    if (!nav || !courant) return;
    const gauche = courant.offsetLeft - nav.offsetLeft;
    const droite = gauche + courant.offsetWidth;
    if (gauche < nav.scrollLeft) nav.scrollLeft = Math.max(0, gauche - 12);
    else if (droite > nav.scrollLeft + nav.clientWidth)
      nav.scrollLeft = droite - nav.clientWidth + 20;
  }, [pathname]);
  return (
    <div className="sticky top-0 z-sticky flex-none border-b border-[#e3e6ef] bg-white min-[901px]:hidden">
      <Link
        to="/vue-generale"
        aria-label="Hücasa — Vue générale"
        className="flex justify-center px-3 pt-2.5"
      >
        <img
          src={LOGO_APP_SERRE}
          alt={NOM_APP}
          width={190}
          height={51}
          className="block h-auto w-[150px]"
        />
      </Link>
      <nav
        ref={barre}
        aria-label="Navigation principale"
        data-testid="barre-nav-mobile"
        className="relative flex flex-none flex-row overflow-x-auto bg-white px-3 pb-2.5 pt-2 [--nh:clamp(22px,calc((100vh-186px)/17),46px)] [scrollbar-width:none] min-[901px]:hidden"
      >
        <Link
          to="/vue-generale"
          data-active={pathname === "/vue-generale" || undefined}
          className={cn(item, enLigne, pathname === "/vue-generale" && actif)}
        >
          <Icone nom="accueil" />
          Vue générale
        </Link>
        {NAV.filter(visible).map((entree) => (
          <Lien
            key={entree.url}
            entree={entree}
            actif={estActif(pathname, entree.url)}
            mobile={false}
            enLigne
            {...(entree.url === "/messagerie" && messagesNonLus > 0
              ? { compteur: messagesNonLus }
              : {})}
          />
        ))}
      </nav>
    </div>
  );
}

function Lien({
  entree,
  actif: est,
  mobile,
  onNavigate,
  compteur,
  enLigne = false,
}: {
  entree: Entree;
  actif: boolean;
  mobile: boolean;
  onNavigate?: (() => void) | undefined;
  compteur?: number;
  enLigne?: boolean;
}) {
  return (
    <Link
      to={entree.url}
      onClick={onNavigate}
      data-active={est || undefined}
      className={cn(item, enLigne && "w-auto flex-none", est && actif, mobile && "min-h-11")}
    >
      <Icone nom={entree.icone} />
      <span className="truncate">{entree.titre}</span>
      {compteur ? (
        <span
          className="ml-auto rounded-full bg-[#e2412e] px-[7px] text-[11px] font-bold leading-[16.5px] text-white"
          aria-label={compteur + " non lus"}
        >
          {compteur}
        </span>
      ) : null}
    </Link>
  );
}

function Icone({ nom }: { nom: IconeNom }) {
  const commun = {
    viewBox: "0 0 24 24",
    className: "i size-[19px] shrink-0",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    "aria-hidden": true as const,
  };
  if (nom === "accueil") {
    return (
      <svg {...commun}>
        <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </svg>
    );
  }
  if (nom === "reservations" || nom === "equipe") {
    return (
      <svg {...commun}>
        <circle cx="9" cy="8" r="3.5" />
        <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.8 3.1 2.6 3.5 5.2" />
      </svg>
    );
  }
  if (nom === "gestion") {
    return (
      <svg {...commun}>
        <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" />
      </svg>
    );
  }
  if (nom === "patrimoine") {
    return (
      <svg {...commun}>
        <path d="M4 21V6l8-3 8 3v15M3 21h18M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4" />
      </svg>
    );
  }
  if (nom === "messagerie") {
    return (
      <svg {...commun}>
        <path d="M4 5h16v11H9l-5 4z" />
      </svg>
    );
  }
  if (nom === "analyse") {
    return (
      <svg {...commun}>
        <path d="M4 4v16h16M8 16v-5M12 16V8M16 16v-3" />
      </svg>
    );
  }
  if (nom === "outils") {
    return (
      <svg {...commun}>
        <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />
      </svg>
    );
  }
  if (nom === "former") {
    return (
      <svg {...commun}>
        <rect x="3" y="5" width="18" height="13" rx="2" />
        <path d="M10 9l5 2.5-5 2.5z" />
      </svg>
    );
  }
  if (nom === "parrainage") {
    return (
      <svg {...commun}>
        <rect x="3" y="8" width="18" height="5" rx="1" />
        <path d="M5 13v8h14v-8M12 8v13M12 8c-2-4-6-4-6-1.5S9 8 12 8zm0 0c2-4 6-4 6-1.5S15 8 12 8z" />
      </svg>
    );
  }
  if (nom === "aide") {
    return (
      <svg {...commun}>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01" />
      </svg>
    );
  }
  if (nom === "contact") {
    return (
      <svg {...commun}>
        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
      </svg>
    );
  }
  return (
    <svg {...commun}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
    </svg>
  );
}
