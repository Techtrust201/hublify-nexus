import { useEffect } from "react";
import { CalendarCheck, Plus, Wrench, X } from "lucide-react";
import { useSession } from "@/data/session";
import { AUJOURD_HUI_MO1, type MissionMo1 } from "@/data/planning-mo1";
import { jourLocalIso } from "@/lib/jour-local";

export type TypeTiroirKpi = "io" | "int";

function formaterDateLongue(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function TiroirKpiAccueil({
  type,
  onFermer,
  onOuvrirMission,
  onOuvrirReservation,
  onNouvellePrestation,
}: {
  type: TypeTiroirKpi | null;
  onFermer: () => void;
  onOuvrirMission: (mission: MissionMo1) => void;
  onOuvrirReservation: (reservationId: string) => void;
  onNouvellePrestation?: () => void;
}) {
  const session = useSession();

  useEffect(() => {
    if (!type) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFermer();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [type, onFermer]);

  if (!type) return null;

  const aujourdhui = jourLocalIso();
  const dateRef =
    session.missions.some((m) => m.date === aujourdhui) ||
    session.reservationsDossier.some((r) => r.arrivee === aujourdhui || r.depart === aujourdhui)
      ? aujourdhui
      : AUJOURD_HUI_MO1;

  const bienParId = (id: string) => session.biens.find((b) => b.id === id)?.nom ?? id;

  const mouvementsMissions = session.missions.filter(
    (m) => m.date === dateRef && (m.type === "Check-in" || m.type === "Check-out"),
  );
  const mouvementsResas = session.reservationsDossier.filter(
    (r) => r.statut !== "Annulé" && (r.arrivee === dateRef || r.depart === dateRef),
  );

  const interventionsJour = session.missions.filter((m) => m.date === dateRef);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0f172a]/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={type === "io" ? "Check-in / Check-out" : "Interventions du jour"}
      onClick={onFermer}
    >
      <aside
        className="relative flex h-full w-full max-w-[460px] flex-col border-l border-[#e3e6ef] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onFermer}
          aria-label="Fermer le tiroir"
          className="absolute right-4 top-4 inline-flex size-9 items-center justify-center rounded-lg border border-[#e3e6ef] bg-white text-[#646a8a] hover:bg-[#f6f7fb] hover:text-[#151a33]"
        >
          <X className="size-4" aria-hidden />
        </button>

        {type === "io" ? (
          <>
            <h2 className="pr-10 text-[22px] font-extrabold leading-tight text-[#151a33]">
              Check-in / Check-out
            </h2>
            <p className="mt-1 text-[14px] capitalize text-[#646a8a]">
              {formaterDateLongue(dateRef)}
            </p>

            <div className="mt-5 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {mouvementsMissions.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onFermer();
                    onOuvrirMission(m);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-[#e3e6ef] bg-white px-4 py-3 text-left transition-colors hover:border-[#002fa7] hover:bg-[#f6f8fd]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#ecf0fa] text-[#002fa7]">
                      <CalendarCheck className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-[#151a33]">
                        {m.type} · {bienParId(m.bienId)}
                      </p>
                      <p className="truncate text-[13px] text-[#646a8a]">
                        {m.titre}
                        {m.assigne ? ` · ${m.assigne}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#e3e6ef] bg-[#f8f9fc] px-2.5 py-0.5 text-[12px] font-semibold text-[#383e5c]">
                    {m.statut}
                  </span>
                </button>
              ))}

              {mouvementsResas.map((r) => {
                const sens = r.arrivee === dateRef ? "Check-in" : "Check-out";
                const heure = sens === "Check-in" ? r.heureArrivee : r.heureDepart;
                return (
                  <button
                    key={`res-${r.id}-${sens}`}
                    type="button"
                    onClick={() => {
                      onFermer();
                      onOuvrirReservation(r.id);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-[#e3e6ef] bg-white px-4 py-3 text-left transition-colors hover:border-[#002fa7] hover:bg-[#f6f8fd]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#ecf0fa] text-[#002fa7]">
                        <CalendarCheck className="size-4" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold text-[#151a33]">
                          {sens} · {bienParId(r.bienId)}
                        </p>
                        <p className="truncate text-[13px] text-[#646a8a]">
                          {r.occupant}
                          {heure ? ` · ${heure}` : ""}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-[#e3e6ef] bg-[#f8f9fc] px-2.5 py-0.5 text-[12px] font-semibold text-[#383e5c]">
                      {r.plateforme}
                    </span>
                  </button>
                );
              })}

              {mouvementsMissions.length === 0 && mouvementsResas.length === 0 ? (
                <p className="rounded-[12px] border border-dashed border-[#e3e6ef] px-4 py-8 text-center text-[14px] text-[#646a8a]">
                  Aucun mouvement aujourd&rsquo;hui.
                </p>
              ) : null}
            </div>
          </>
        ) : (
          <>
            <h2 className="pr-10 text-[22px] font-extrabold leading-tight text-[#151a33]">
              Interventions du jour
            </h2>
            <p className="mt-1 text-[14px] capitalize text-[#646a8a]">
              {formaterDateLongue(dateRef)}
            </p>

            {onNouvellePrestation ? (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => {
                    onFermer();
                    onNouvellePrestation();
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] bg-[#002fa7] px-3.5 text-[13px] font-bold text-white hover:bg-[#002382]"
                >
                  <Plus className="size-4" aria-hidden />
                  Nouvelle prestation
                </button>
              </div>
            ) : null}

            <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {interventionsJour.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onFermer();
                    onOuvrirMission(m);
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-[12px] border border-[#e3e6ef] bg-white px-4 py-3 text-left transition-colors hover:border-[#002fa7] hover:bg-[#f6f8fd]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#ecf0fa] text-[#002fa7]">
                      <Wrench className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-[#151a33]">
                        {m.type} · {bienParId(m.bienId)}
                      </p>
                      <p className="truncate text-[13px] text-[#646a8a]">
                        {m.titre}
                        {m.assigne ? ` · ${m.assigne}` : " · Non attribuée"}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#e3e6ef] bg-[#f8f9fc] px-2.5 py-0.5 text-[12px] font-semibold text-[#383e5c]">
                    {m.statut}
                  </span>
                </button>
              ))}

              {interventionsJour.length === 0 ? (
                <p className="rounded-[12px] border border-dashed border-[#e3e6ef] px-4 py-8 text-center text-[14px] text-[#646a8a]">
                  Aucune intervention aujourd&rsquo;hui.
                </p>
              ) : null}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
