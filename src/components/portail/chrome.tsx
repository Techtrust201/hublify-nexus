import { Link } from "@tanstack/react-router";
import { ArrowLeft, Bell, Home } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";
import { useAuth } from "@/auth/auth-context";
import type { ModePortail } from "@/lib/portail-mobile";
import { cn } from "@/lib/utils";

export type PortailUi = {
  mode: ModePortail;
  definirMode: (mode: ModePortail) => void;
  demarre: boolean;
  demarrer: () => void;
  masquerNav: (valeur: boolean) => void;
  ouvrirNotifs: () => void;
  alertes: number;
};

const Ctx = createContext<PortailUi | null>(null);

export function PortailUiProvider({
  valeur,
  children,
}: {
  valeur: PortailUi;
  children: ReactNode;
}) {
  return <Ctx.Provider value={valeur}>{children}</Ctx.Provider>;
}

export function usePortailUi() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("Portail hors du shell");
  return ctx;
}

export function Ecran({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("flex w-full min-w-0 flex-col gap-4 px-4 pb-6 pt-0", className)}>
      {children}
    </div>
  );
}

export function Cloche({ className, clair = false }: { className?: string; clair?: boolean }) {
  const ui = usePortailUi();
  return (
    <button
      type="button"
      onClick={ui.ouvrirNotifs}
      aria-label="Notifications"
      className={cn(
        "relative grid size-10 shrink-0 place-items-center rounded-full transition",
        clair ? "text-white hover:bg-white/15" : "text-[var(--portail-encre)]",
        className,
      )}
    >
      <Bell className="size-5" strokeWidth={2} />
      {ui.alertes > 0 && (
        <span
          className={cn(
            "absolute right-2 top-2 size-2 rounded-full",
            clair ? "bg-white ring-2 ring-[var(--portail-bandeau)]" : "bg-[#dc2626]",
          )}
          aria-hidden
        />
      )}
    </button>
  );
}

function initialesUtilisateur(auth: { prenom?: string; nom?: string } | null): string {
  const p = auth?.prenom?.trim() ?? "";
  const n = auth?.nom?.trim() ?? "";
  const res = `${p[0] ?? ""}${n[0] ?? ""}`.toUpperCase();
  return res || "HU";
}

export function Entete({
  titre,
  sousTitre,
  surRetour,
  actionDroite,
}: {
  titre?: string | undefined;
  sousTitre?: string | undefined;
  surRetour?: (() => void) | undefined;
  actionDroite?: ReactNode;
}) {
  const auth = useAuth();
  const initiales = initialesUtilisateur(auth);
  return (
    <header className="-mx-4 rounded-b-[24px] bg-[var(--portail-bandeau)] px-4 pb-4 pt-3 text-white shadow-sm">
      <div className="flex items-center justify-between gap-2">
        {surRetour ? (
          <button
            type="button"
            onClick={surRetour}
            aria-label="Retour"
            className="grid size-10 shrink-0 place-items-center rounded-full text-white hover:bg-white/15"
          >
            <ArrowLeft className="size-5" strokeWidth={2.2} />
          </button>
        ) : (
          <Link
            to="/espace"
            aria-label="Accueil"
            className="grid size-10 shrink-0 place-items-center rounded-full text-white hover:bg-white/15"
          >
            <Home className="size-5" strokeWidth={2} />
          </Link>
        )}
        <div className="min-w-0 flex-1 text-center">
          {titre && (
            <h1 className="truncate font-display text-[18px] font-semibold leading-tight text-white">
              {titre}
            </h1>
          )}
          {sousTitre && <p className="mt-0.5 truncate text-xs text-white/80">{sousTitre}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {actionDroite}
          <Cloche clair />
          <Link
            to="/espace/dossier"
            aria-label="Mon profil"
            className="grid size-9 place-items-center rounded-full bg-white/20 text-xs font-semibold text-white hover:bg-white/30"
          >
            {initiales}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function Carte({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        "rounded-[var(--portail-rayon)] border border-[#e8ebf2] bg-[var(--portail-carte)] p-4 shadow-[var(--portail-ombre)]",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function Bouton({
  children,
  onClick,
  type = "button",
  variante = "plein",
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  variante?: "plein" | "ghost" | "ligne";
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex h-[48px] w-full items-center justify-center rounded-full px-4 text-[15px] font-semibold transition disabled:opacity-50",
        variante === "plein" && "bg-[var(--portail-sarcelle)] text-white hover:bg-[#002585]",
        variante === "ghost" && "text-[var(--portail-sarcelle)]",
        variante === "ligne" && "border border-[#d8dee9] bg-white text-[#101828]",
      )}
    >
      {children}
    </button>
  );
}

export function Champ({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-medium text-[#667085]">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}

export const champClasse =
  "h-11 w-full scroll-mb-[45vh] scroll-mt-24 rounded-2xl border border-[#e5e7eb] bg-[#f8f9fc] px-3 text-sm text-[#101828] outline-none focus:border-[#002fa7]";

export function Marque({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid size-[72px] place-items-center rounded-full bg-[#e8eefb] text-[32px] font-semibold text-[#002fa7]",
        className,
      )}
    >
      Ü
    </span>
  );
}

export function LienInterne({
  to,
  hash,
  children,
  className,
}: {
  to:
    | "/espace"
    | "/espace/calendrier"
    | "/espace/documents"
    | "/espace/messages"
    | "/espace/logement"
    | "/espace/dossier"
    | "/espace/missions"
    | "/espace/precheckin"
    | "/espace/candidature"
    | "/espace/contacts";
  hash?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      to={to}
      {...(hash ? { hash } : {})}
      className={cn("text-sm font-medium text-[#002fa7]", className)}
    >
      {children}
    </Link>
  );
}

export function BandeauSimulation() {
  return (
    <p className="rounded-2xl border border-dashed border-[#b54708] bg-[#fffaeb] px-3 py-2 text-xs leading-relaxed text-[#93370d]">
      Simulation — aucun paiement réel. Hücasa n'appelle ni Stripe ni un autre prestataire.
    </p>
  );
}

export function PastillesVerif({
  professionnel,
  annonce,
}: {
  professionnel?: boolean;
  annonce?: boolean;
}) {
  if (!professionnel && !annonce) return null;
  return (
    <p className="flex flex-wrap gap-1 text-[10px] font-medium">
      {professionnel && (
        <span className="rounded-full bg-[#e7f6ee] px-2 py-0.5 text-[#027a48]">
          Professionnel vérifié
        </span>
      )}
      {annonce && (
        <span className="rounded-full bg-[#e8f3f8] px-2 py-0.5 text-[#175cd3]">
          Annonce vérifiée
        </span>
      )}
    </p>
  );
}
