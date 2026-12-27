import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays } from "lucide-react";
import { periodesDuLogement } from "@/lib/assistant-periode";
import { cn } from "@/lib/utils";

const jour = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;

/** Sélecteur « Période N ▾ » sous le logement (maquette : .perd). */
export function SelecteurPeriodesLogement({
  nom,
  nuits,
  onDefinir,
}: {
  nom: string;
  nuits: readonly { date: string; motif: string }[];
  onDefinir?: (() => void) | undefined;
}) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const panneau = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = panneau.current;
    if (!position || !el) return;
    const r = el.getBoundingClientRect();
    const top = Math.max(8, Math.min(position.top, window.innerHeight - r.height - 8));
    const left = Math.max(8, Math.min(position.left, window.innerWidth - r.width - 8));
    if (top !== position.top || left !== position.left) setPosition({ top, left });
  }, [position]);

  const periodes = periodesDuLogement(nuits.map((n) => ({ jour: n.date, motif: n.motif })));
  const n = periodes.length;
  const courant = periodes[0];

  useEffect(() => {
    if (!position) return;
    const fermer = (e: Event) => {
      const t = e.target as Node;
      if (bouton.current?.contains(t) || panneau.current?.contains(t)) return;
      setPosition(null);
    };
    const clavier = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPosition(null);
        bouton.current?.focus();
      }
    };
    const defiler = (e: Event) => {
      if (panneau.current?.contains(e.target as Node)) return;
      setPosition(null);
    };
    document.addEventListener("pointerdown", fermer);
    document.addEventListener("keydown", clavier);
    window.addEventListener("scroll", defiler, true);
    window.addEventListener("resize", defiler);
    return () => {
      document.removeEventListener("pointerdown", fermer);
      document.removeEventListener("keydown", clavier);
      window.removeEventListener("scroll", defiler, true);
      window.removeEventListener("resize", defiler);
    };
  }, [position]);

  return (
    <div className="mt-1">
      <button
        ref={bouton}
        type="button"
        data-testid="pastille-periodes"
        aria-expanded={Boolean(position)}
        aria-haspopup="dialog"
        aria-label={`${n} période${n > 1 ? "s" : ""} définie${n > 1 ? "s" : ""} pour ${nom}`}
        onClick={(e) => {
          e.stopPropagation();
          if (position) {
            setPosition(null);
            return;
          }
          const r = e.currentTarget.getBoundingClientRect();
          setPosition({
            top: Math.max(8, Math.min(r.bottom + 4, window.innerHeight - 240)),
            left: Math.max(8, Math.min(r.left, window.innerWidth - 278)),
          });
        }}
        className={cn(
          "inline-flex items-center gap-[5px] whitespace-nowrap rounded-full border py-[4px] pl-[9px] pr-[7px] text-[11px] font-semibold leading-none max-sm:gap-1 max-sm:px-1.5 max-sm:text-[10px]",
          courant?.type === "bail"
            ? "border-[#c9d8ff] bg-[#e3ebff] text-[#002fa7]"
            : "border-[#dde0ec] bg-[#ecf0f9] text-[#4a5170]",
        )}
      >
        Période
        <span className="inline-grid h-4 min-w-4 place-items-center rounded-full bg-[rgb(0_47_167/0.14)] px-1 text-[10px] font-bold">
          {n}
        </span>
        <span aria-hidden className="text-[9px] opacity-70">
          ▾
        </span>
      </button>
      {position
        ? createPortal(
            <div
              ref={panneau}
              role="dialog"
              aria-label={`Périodes de location de ${nom}`}
              className="fixed z-[9000] grid max-h-[60vh] w-[270px] gap-1.5 overflow-y-auto rounded-xl border border-[#e3e6ef] bg-white px-3 py-2.5 text-left text-[12.5px] text-[#151a33] shadow-[0_12px_30px_rgb(0_0_0/0.16)]"
              style={{ top: position.top, left: position.left }}
              onClick={(e) => e.stopPropagation()}
            >
              <p className="m-0 text-xs font-semibold text-[#646a8a]">
                Périodes de location{onDefinir ? " · cliquez pour modifier" : ""}
              </p>
              {periodes.map((p) => (
                <button
                  key={`${p.debut}-${p.type}`}
                  type="button"
                  disabled={!onDefinir}
                  onClick={() => {
                    setPosition(null);
                    onDefinir?.();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-[#f6f7fb] disabled:cursor-default"
                >
                  <i
                    aria-hidden
                    className={cn(
                      "size-2.5 shrink-0 rounded-[3px]",
                      p.type === "bail" ? "bg-[#002fa7]" : "bg-[#9aa3c7]",
                    )}
                  />
                  <span className="flex-1">
                    <b className="mr-1">{p.type === "bail" ? "Bail" : "Saisonnier"}</b>
                    {jour(p.debut)} → {jour(p.fin)}
                    {p.preparation ? ` · prép. ${p.preparation} j` : ""}
                  </span>
                </button>
              ))}
              {n === 0 ? (
                <p className="m-0 text-[#646a8a]">Aucune période de location définie.</p>
              ) : null}
              {onDefinir ? (
                <button
                  type="button"
                  onClick={() => {
                    setPosition(null);
                    onDefinir();
                  }}
                  className="inline-flex min-h-9 w-fit items-center gap-1.5 rounded-[10px] bg-[#002fa7] px-3 py-1.5 text-[13px] font-bold text-white"
                >
                  <CalendarDays className="size-3.5" aria-hidden />
                  Ajouter ou redéfinir
                </button>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
