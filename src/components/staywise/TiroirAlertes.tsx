import { useEffect, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";
import { marquerNotifsLues, useSession } from "@/data/session";
import { documentsObligatoiresManquants } from "@/lib/documents-obligatoires";

/**
 * Bouton cloche « Voir les alertes » sur le bandeau bleu (maquette Hücasa, button.bell).
 */
export function BoutonAlertes({
  nombre,
  onClick,
  surBandeau = true,
}: {
  nombre: number;
  onClick: () => void;
  surBandeau?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Voir les alertes"
      title="Voir les alertes"
      data-testid="bouton-alertes"
      className={
        surBandeau
          ? "relative inline-flex size-10 items-center justify-center rounded-full bg-[rgba(14,28,92,0.5)] text-white outline-none backdrop-blur-[2px] [filter:drop-shadow(0_1px_4px_rgba(8,18,70,0.7))]"
          : "relative inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink outline-none hover:bg-white/60"
      }
    >
      <Bell className={surBandeau ? "size-5" : "size-4"} aria-hidden="true" />
      {nombre > 0 ? (
        <span
          aria-label={`${nombre} alerte${nombre > 1 ? "s" : ""}`}
          className="absolute -right-0.5 -top-0.5 grid min-w-[18px] h-[18px] place-items-center rounded-full bg-[#e2412e] px-1 text-[10.5px] font-bold leading-none text-white"
        >
          {nombre}
        </span>
      ) : null}
    </button>
  );
}

/**
 * Tiroir latéral « Alertes » (maquette Hücasa, alertsDrawer).
 * Affiche uniquement les alertes réelles de la session (documents obligatoires manquants/expirés,
 * notifications de la session) — aucune donnée inventée.
 */
export function TiroirAlertes({ ouvert, onFermer }: { ouvert: boolean; onFermer: () => void }) {
  const session = useSession();
  const manques = useMemo(
    () => documentsObligatoiresManquants(session.biens, session.documents),
    [session.biens, session.documents],
  );
  const nonLues = session.notifications.filter((n) => !n.lu).length;

  useEffect(() => {
    if (!ouvert) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFermer();
    };
    window.addEventListener("keydown", surTouche);
    return () => {
      window.removeEventListener("keydown", surTouche);
      if (nonLues > 0) marquerNotifsLues();
    };
  }, [ouvert, onFermer, nonLues]);

  if (!ouvert) return null;

  const aucuneAlerte = manques.length === 0 && session.notifications.length === 0;

  return (
    <div className="fixed inset-0 z-[60]" role="presentation">
      <div
        className="fixed inset-0 bg-[rgb(15_23_42/0.35)]"
        onClick={onFermer}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Alertes"
        data-testid="tiroir-alertes"
        className='fixed inset-y-0 right-0 z-[61] flex w-[min(470px,100%)] flex-col bg-white font-["Plus_Jakarta_Sans",system-ui,sans-serif] text-[15px] leading-[22.5px] text-[#151a33] shadow-[-10px_0_30px_rgb(0_0_0/0.15)]'
      >
        <div className="flex-1 overflow-y-auto px-4 py-[14px]">
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer"
            className="float-right -mr-1 -mt-1 ml-2 grid size-10 place-items-center rounded-[10px] bg-[#ecf0fa] text-[20px] leading-[20px] text-[#151a33]"
          >
            ×
          </button>
          <h2 className="mb-1 mt-0 text-[22px] font-bold leading-[26.4px] text-[#151a33]">
            Alertes
          </h2>

          <div className="mt-3.5 flex flex-col gap-2.5">
            {manques.length > 0 ? (
              <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[#e3e6ef] bg-white px-3.5 py-3">
                <div className="min-w-0 flex-1">
                  <b className="block text-[14px] font-bold text-[#151a33]">
                    {manques.length} document{manques.length > 1 ? "(s)" : ""} obligatoire
                    {manques.length > 1 ? "(s)" : ""}
                  </b>
                  <small className="mt-0.5 block text-[12.5px] text-[#646a8a]">
                    Manquants ou expirés
                  </small>
                </div>
                <Link
                  to="/gestion"
                  onClick={onFermer}
                  className="inline-flex h-8 shrink-0 items-center justify-center rounded-[10px] bg-[#002fa7] px-3.5 text-[13px] font-semibold text-white hover:bg-[#002382]"
                >
                  Voir
                </Link>
              </div>
            ) : null}

            {session.notifications.slice(0, 12).map((n) => (
              <div
                key={n.id}
                className="flex items-center justify-between gap-3 rounded-[14px] border border-[#e3e6ef] bg-white px-3.5 py-3"
              >
                <div className="min-w-0 flex-1">
                  <b className="block text-[14px] font-bold text-[#151a33]">{n.titre}</b>
                  <small className="mt-0.5 block text-[12.5px] text-[#646a8a]">{n.detail}</small>
                </div>
                <a
                  href={n.href}
                  onClick={onFermer}
                  className="inline-flex h-8 shrink-0 items-center justify-center rounded-[10px] bg-[#002fa7] px-3.5 text-[13px] font-semibold text-white hover:bg-[#002382]"
                >
                  Voir
                </a>
              </div>
            ))}

            {aucuneAlerte ? (
              <p className="rounded-[14px] border border-[#e3e6ef] bg-[#f8f9fc] px-4 py-6 text-center text-sm text-[#646a8a]">
                Aucune alerte en cours.
              </p>
            ) : null}
          </div>
        </div>
      </aside>
    </div>
  );
}
