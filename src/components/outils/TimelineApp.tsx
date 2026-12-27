import { CheckCircle2, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { AjouterDocumentTimeline } from "@/components/outils/AjouterDocumentTimeline";
import { useSession } from "@/data/session";
import {
  construireTimeline,
  filtrerTimeline,
  formaterQuand,
  grouperTimeline,
} from "@/lib/timeline-evenements";

export function TimelineApp() {
  const session = useSession();
  const [recherche, setRecherche] = useState("");
  const [etendus, setEtendus] = useState<Record<string, boolean>>({});
  const maintenant = useMemo(() => new Date(), []);

  const tous = useMemo(
    () =>
      construireTimeline({
        documents: session.documents,
        reservations: session.reservationsDossier,
        biens: session.biens,
        projeterDemo: false,
        maintenant,
      }),
    [session.documents, session.reservationsDossier, session.biens, maintenant],
  );

  const filtres = useMemo(
    () =>
      filtrerTimeline(tous, {
        recherche,
        type: "tous",
        periode: "tous",
        masquerAnnulees: false,
        maintenant,
      }),
    [tous, recherche, maintenant],
  );

  const groupes = useMemo(() => grouperTimeline(filtres, maintenant), [filtres, maintenant]);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] font-bold leading-tight text-[#151a33]">
            Outils - Time Line
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#646a8a]">
            Historique de tous les événements et actions effectués sur la plateforme.
          </p>
        </div>

        <div className="flex w-full flex-col items-start gap-2.5 sm:w-auto sm:flex-row sm:items-center">
          <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-[12px] border border-[#e3e6ef] bg-white px-3 sm:w-[280px]">
            <Search className="size-4 shrink-0 text-[#646a8a]" aria-hidden />
            <span className="sr-only">Rechercher</span>
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Document, réservation…"
              aria-label="Rechercher dans la Time Line"
              className="h-full w-full min-w-0 bg-transparent text-sm text-[#151a33] outline-none placeholder:text-[#646a8a]"
            />
          </label>
          <AjouterDocumentTimeline />
        </div>
      </header>

      <section
        aria-label="Outils de gestion"
        className="rounded-[16px] border border-[#e3e6ef] bg-white p-4 sm:p-5"
      >
        <OngletsOutilsNav actif="timeline" />

        <div className="mt-4">
          {groupes.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#646a8a]">Aucun événement.</p>
          ) : (
            <div className="space-y-4">
              {groupes.map((groupe) => {
                const limite = groupe.id === "aujourdhui" || groupe.id === "hier" ? 25 : 12;
                const estEtendu = Boolean(etendus[groupe.id]);
                const visibles = estEtendu ? groupe.items : groupe.items.slice(0, limite);

                return (
                  <div key={groupe.id}>
                    <h2 className="mb-2 mt-4 text-base font-bold text-[#151a33] first:mt-0">
                      {groupe.libelle}
                    </h2>
                    <div className="grid gap-2">
                      {visibles.map((ev) => (
                        <div
                          key={ev.id}
                          className="grid grid-cols-[minmax(0,1fr)_auto_24px] items-center gap-3 rounded-[12px] border border-[#e3e6ef] bg-white px-3.5 py-2.5 transition-colors hover:border-[#002fa7] sm:gap-4"
                        >
                          <div className="min-w-0">
                            <p className="break-words text-sm font-bold text-[#151a33]">
                              {ev.titre}
                            </p>
                            <p className="mt-0.5 flex flex-wrap gap-x-6 gap-y-0.5 text-xs text-[#646a8a]">
                              <span>
                                Par :{" "}
                                <i className="not-italic font-medium text-[#151a33]">{ev.acteur}</i>
                              </span>
                              <span>TYPE : {ev.type}</span>
                            </p>
                          </div>
                          <span className="text-xs text-[#646a8a] sm:whitespace-nowrap">
                            {formaterQuand(ev.date)}
                          </span>
                          <CheckCircle2 className="size-5 text-[#646a8a]" aria-hidden />
                        </div>
                      ))}
                    </div>
                    {groupe.items.length > limite && !estEtendu ? (
                      <button
                        type="button"
                        onClick={() => setEtendus((prev) => ({ ...prev, [groupe.id]: true }))}
                        className="mt-2 text-xs font-semibold text-[#002fa7] hover:underline"
                      >
                        Afficher les {groupe.items.length} événements
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
