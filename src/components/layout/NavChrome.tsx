import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useAuth, useDroit } from "@/auth/auth-context";
import { aLeDroit, type DroitId } from "@/auth/permissions";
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

const item =
  "flex h-10 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] font-medium text-[#151a33] transition-colors hover:bg-[#eff1f7]";
const actif =
  "bg-[#eff1f7] font-bold text-[#1d2fa0] shadow-[inset_0_0_0_1px_#1d2fa0] hover:bg-[#eff1f7]";

export function NavChrome({
  pathname,
  densite,
  onNavigate,
}: {
  pathname: string;
  densite: "desktop" | "mobile";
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

  return (
    <div
      className={cn(
        "flex h-full flex-col overflow-y-auto bg-white px-3 pb-4 pt-[22px]",
        mobile && "min-h-0",
      )}
    >
      <div className="mb-3 text-center text-[30px] font-extrabold leading-none tracking-[-0.5px] text-[#1d2fa0]">
        H<span className="text-[#e2412e]">Ü</span>blify
      </div>
      <Link
        to="/vue-generale"
        onClick={onNavigate}
        data-active={pathname === "/vue-generale" || undefined}
        className={cn(item, "mb-0.5", pathname === "/vue-generale" && actif, mobile && "min-h-11")}
      >
        <Icone nom="accueil" />
        Vue générale
      </Link>
      <nav className="space-y-0.5" aria-label="Sections">
        {NAV.filter(visible).map((entree) => (
          <Lien
            key={entree.url}
            entree={entree}
            actif={estActif(pathname, entree.url)}
            mobile={mobile}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
      <p className="mb-1 ml-3 mr-3 mt-4 text-xs font-bold text-[#646a8a]">Formations</p>
      <nav className="space-y-0.5">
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
      <p className="mb-1 ml-3 mr-3 mt-4 text-xs font-bold text-[#646a8a]">Team mate</p>
      <ul className="space-y-0.5">
        {peutEquipe && equipe.length === 0 ? (
          <li className="px-3 py-1.5 text-sm text-[#646a8a]">Aucun membre pour l’instant</li>
        ) : (
          equipe.slice(0, 6).map((membre) => {
            const nom = `${membre.prenom} ${membre.nom}`.trim();
            const lettres =
              `${membre.prenom?.[0] ?? ""}${membre.nom?.[0] ?? ""}`.toUpperCase() || "?";
            return (
              <li key={membre.id}>
                <Link to="/team" onClick={onNavigate} className={cn(item, mobile && "min-h-11")}>
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#eff1f7] text-[11px] font-bold text-[#151a33]">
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
      <p className="mb-1 ml-3 mr-3 mt-4 text-xs font-bold text-[#646a8a]">Assistance</p>
      <nav className="space-y-0.5">
        {peutOperer ? (
          <Link
            to="/prise-en-main"
            onClick={onNavigate}
            data-active={pathname === "/prise-en-main" || undefined}
            className={cn(item, pathname === "/prise-en-main" && actif, mobile && "min-h-11")}
          >
            <Icone nom="aide" />
            Prise en main Hublify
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

function Lien({
  entree,
  actif: est,
  mobile,
  onNavigate,
}: {
  entree: Entree;
  actif: boolean;
  mobile: boolean;
  onNavigate?: (() => void) | undefined;
}) {
  return (
    <Link
      to={entree.url}
      onClick={onNavigate}
      data-active={est || undefined}
      className={cn(item, est && actif, mobile && "min-h-11")}
    >
      <Icone nom={entree.icone} />
      {entree.titre}
    </Link>
  );
}

function Icone({ nom }: { nom: IconeNom }) {
  const commun = {
    viewBox: "0 0 24 24",
    className: "i size-5 shrink-0",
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
        <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5S15 16.4 15.6 20" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M16 14.5c2.8.3 4.6 2 5.2 5.5" />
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
        <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-2.4z" />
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
        <path d="M5 13v8h14v-8M12 8v13M12 8c-2 0-3-2-3-3s2 0 3 3 3-1 3-3-1 3-3 3" />
      </svg>
    );
  }
  if (nom === "aide") {
    return (
      <svg {...commun}>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7V14" />
        <path d="M12 17h.01" />
      </svg>
    );
  }
  if (nom === "contact") {
    return (
      <svg {...commun}>
        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
      </svg>
    );
  }
  return (
    <svg {...commun}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" />
    </svg>
  );
}
