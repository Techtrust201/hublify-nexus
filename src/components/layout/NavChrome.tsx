// Menu repris de hublify-data-DZjknwpu.js (prototype Staywise, fonction Es).
// Les entrées qui affichaient un toast « pas incluse » pointent vers les pages réelles.
// L'équipe affichée est celle du compte, jamais les noms figés du prototype.

import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  BarChart3,
  Folder,
  GraduationCap,
  Home,
  MessageSquare,
  Phone,
  Settings,
  Users,
  Wrench,
} from "lucide-react";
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
    | "/assistance"
    | "/profil";
  icone: typeof Users;
  droit?: DroitId;
};

const NAV: Entree[] = [
  { titre: "Réservations", url: "/reservations", icone: Users, droit: "voir-reservations" },
  { titre: "Gestion", url: "/gestion", icone: Folder, droit: "voir-documents" },
  { titre: "Patrimoine", url: "/patrimoines", icone: Home, droit: "voir-biens" },
  { titre: "Messagerie", url: "/messagerie", icone: MessageSquare, droit: "messagerie" },
  { titre: "Analyse", url: "/analyse", icone: BarChart3, droit: "voir-finances" },
  { titre: "Outils", url: "/outils", icone: Wrench },
];

const FORMATIONS: Entree[] = [
  { titre: "Se former", url: "/formations/se-former", icone: GraduationCap },
  { titre: "Masterclass", url: "/formations/utiliser", icone: GraduationCap },
  { titre: "Parrainage", url: "/parrainage", icone: Users },
];

export function estActif(pathname: string, url: string) {
  return url === "/" ? pathname === "/" : pathname === url || pathname.startsWith(`${url}/`);
}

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
  const equipe = (coequipiers ?? []).filter((m) => m.statut === "actif");

  const item = cn(
    "flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-[0.82rem] text-foreground transition-colors hover:bg-accent",
    mobile && "min-h-11",
  );

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-sidebar px-3 pb-4 pt-4">
      <Link to="/" onClick={onNavigate} className="mb-5 block text-center">
        <span className="font-display text-[1.65rem] font-bold tracking-tight text-primary">
          H<span className="text-brand-rust">Ü</span>blify
        </span>
      </Link>
      <Link
        to="/"
        onClick={onNavigate}
        data-active={pathname === "/" || undefined}
        className="mb-5 block rounded-md border border-primary py-1 text-center text-[0.82rem] text-primary transition-colors hover:bg-accent data-[active=true]:bg-accent"
      >
        Vue générale
      </Link>
      <nav className="space-y-0.5" aria-label="Sections">
        {NAV.filter(visible).map((entree) => (
          <Lien
            key={entree.url}
            entree={entree}
            actif={estActif(pathname, entree.url)}
            className={item}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
      <p className="px-2 pb-1 pt-4 text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        Formations
      </p>
      <nav className="space-y-0.5">
        {FORMATIONS.map((entree) => (
          <Lien
            key={entree.url}
            entree={entree}
            actif={estActif(pathname, entree.url)}
            className={item}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
      {peutEquipe ? (
        <Link
          to="/team"
          onClick={onNavigate}
          className="block px-2 pb-1 pt-4 text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground"
        >
          Team mate
        </Link>
      ) : (
        <p className="px-2 pb-1 pt-4 text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Team mate
        </p>
      )}
      <ul className="space-y-0.5">
        {equipe.length === 0 ? (
          <li className="px-2 py-1.5 text-[0.78rem] text-muted-foreground">
            Aucun membre pour l'instant
          </li>
        ) : (
          equipe.slice(0, 6).map((membre) => (
            <li key={membre.id}>
              <Link to="/team" onClick={onNavigate} className={cn(item, "text-foreground")}>
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-[0.65rem] font-medium text-primary">
                  {(membre.prenom?.[0] ?? membre.nom?.[0] ?? "?").toUpperCase()}
                </span>
                <span className="truncate">
                  {membre.prenom} {membre.nom}
                </span>
              </Link>
            </li>
          ))
        )}
      </ul>
      <p className="px-2 pb-1 pt-4 text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        Assistance
      </p>
      <nav className="space-y-0.5">
        {peutOperer ? (
          <Link to="/outils/debuter" onClick={onNavigate} className={item}>
            <GraduationCap className="size-4 text-primary" />
            Prise en main hüblify
          </Link>
        ) : null}
        <Link to="/assistance" onClick={onNavigate} className={item}>
          <Phone className="size-4 text-primary" />
          Contact 24/24h
        </Link>
        <Link to="/profil" onClick={onNavigate} className={item}>
          <Settings className="size-4 text-primary" />
          Paramètre du compte
        </Link>
      </nav>
    </div>
  );
}

function Lien({
  entree,
  actif,
  className,
  onNavigate,
}: {
  entree: Entree;
  actif: boolean;
  className: string;
  onNavigate?: (() => void) | undefined;
}) {
  const Icone = entree.icone;
  return (
    <Link
      to={entree.url}
      onClick={onNavigate}
      data-active={actif || undefined}
      className={cn(
        className,
        "data-[active=true]:bg-accent data-[active=true]:font-semibold data-[active=true]:text-primary",
      )}
    >
      <Icone className="size-4 shrink-0 text-primary" />
      {entree.titre}
    </Link>
  );
}
