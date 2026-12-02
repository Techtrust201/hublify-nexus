import { ChevronRight } from "lucide-react";
import { createContext, useEffect, useState, type ReactNode } from "react";

/** Pied du panneau qui enveloppe l'arbre, pas le premier du document. */
export const PiedPanneauContexte = createContext<HTMLElement | null>(null);

/**
 * Panneau latéral Staywise (PlanningPanel, fonction On) : pas d'overlay,
 * largeur 340 px, ombre à gauche, en-tête, onglets, pied.
 */
export function CoquilleDetails({
  onFermer,
  type,
  typeControle,
  logement,
  prestataire,
  statut,
  onglet,
  onOnglet,
  children,
  pied,
}: {
  onFermer: () => void;
  type: string;
  /** Sélecteur à la place de la pastille de type (création de mission). */
  typeControle?: ReactNode;
  logement: string;
  prestataire: string;
  statut: string;
  onglet: "prestataire" | "logement" | "statut";
  onOnglet: (id: "prestataire" | "logement" | "statut") => void;
  children: ReactNode;
  pied?: ReactNode;
}) {
  useEffect(() => {
    const fermer = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const ouverts = document.querySelectorAll("[role='dialog'],[role='alertdialog']").length;
      if (ouverts > 1) return;
      onFermer();
    };
    window.addEventListener("keydown", fermer, true);
    return () => window.removeEventListener("keydown", fermer, true);
  }, [onFermer]);
  const [piedEl, setPiedEl] = useState<HTMLElement | null>(null);
  const onglets = [
    { id: "prestataire" as const, label: prestataire || "Prestataire" },
    { id: "logement" as const, label: logement || "—" },
    { id: "statut" as const, label: statut },
  ];
  return (
    <PiedPanneauContexte.Provider value={piedEl}>
    <div
      role="dialog"
      aria-label="Détails"
      className="fixed inset-y-0 right-0 z-40 flex h-dvh w-full flex-col border-l border-border bg-card shadow-[var(--shadow-panel)] md:w-[340px]"
    >
      <div className="flex items-center gap-3 px-3 pb-2 pt-3">
        <button
          type="button"
          onClick={onFermer}
          aria-label="Fermer la carte"
          className="grid size-7 place-items-center rounded-md border border-border bg-card transition-colors hover:bg-secondary"
        >
          <ChevronRight className="size-4" />
        </button>
        <h3 className="text-lg font-semibold">Détails</h3>
        <div className="ml-auto flex items-center gap-1.5">
          {typeControle ?? (
            <span className="rounded-sm border border-muted-foreground/50 bg-secondary px-2 py-0.5 text-[0.68rem]">
              {type}
            </span>
          )}
          <span className="rounded-sm border border-success bg-success-soft px-2 py-0.5 text-[0.68rem] text-success">
            En Cours
          </span>
        </div>
      </div>
      <div className="grid grid-cols-3 border-b border-border">
        {onglets.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onOnglet(item.id)}
            className={
              onglet === item.id
                ? "flex items-center justify-center gap-1.5 truncate border-r border-border bg-secondary px-2 py-1.5 text-[0.75rem] font-medium last:border-r-0"
                : "flex items-center justify-center gap-1.5 truncate border-r border-border bg-card px-2 py-1.5 text-[0.75rem] last:border-r-0 hover:bg-secondary/60"
            }
          >
            {item.id === "statut" ? (
              <span className="size-2.5 shrink-0 rounded-full bg-success" />
            ) : null}
            {item.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex min-h-full flex-col px-3 pb-2 pt-2">{children}</div>
      </div>
      <div
        ref={setPiedEl}
        data-panneau-pied=""
        className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-border bg-card px-3 py-2.5 empty:hidden"
      >
        {pied}
      </div>
    </div>
    </PiedPanneauContexte.Provider>
  );
}

export function AnneauPaiement({
  paye,
  prestation,
  upsells,
  reste,
  total,
}: {
  paye: number;
  prestation: number;
  upsells: number;
  reste: number;
  total: number;
}) {
  const parts = [
    { value: Math.max(0, Math.min(paye, prestation)), color: "var(--chart-1)" },
    { value: Math.max(0, upsells), color: "var(--chart-2)" },
    { value: Math.max(0, reste), color: "var(--chart-3)" },
  ];
  const somme = parts.reduce((s, p) => s + p.value, 0) || 1;
  const tour = 2 * Math.PI * 34;
  let decalage = 0;
  return (
    <div className="relative size-24 shrink-0">
      <svg viewBox="0 0 100 100" className="size-24 -rotate-90" aria-hidden>
        {parts.map((part, index) => {
          const longueur = (part.value / somme) * tour;
          const cercle = (
            <circle
              key={index}
              cx="50"
              cy="50"
              r="34"
              fill="none"
              strokeWidth="18"
              stroke={part.color}
              strokeDasharray={`${longueur} ${tour - longueur}`}
              strokeDashoffset={-decalage}
            />
          );
          decalage += longueur;
          return cercle;
        })}
        <circle cx="50" cy="50" r="25" className="fill-card" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center text-[0.55rem] leading-tight">
        <span>
          Reste à payer
          <br />
          <b>{reste}€</b>
          <span className="text-muted-foreground">/{total}€</span>
        </span>
      </div>
    </div>
  );
}
