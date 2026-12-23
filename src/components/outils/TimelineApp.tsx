import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { useSession } from "@/data/session";
import {
  construireTimeline,
  filtrerTimeline,
  formaterQuand,
  grouperTimeline,
  type PeriodeTimeline,
} from "@/lib/timeline-evenements";
import { cn } from "@/lib/utils";

const PERIODES: { id: PeriodeTimeline; label: string }[] = [
  { id: "tous", label: "Tous" },
  { id: "aujourdhui", label: "Aujourd'hui" },
  { id: "hier", label: "Hier" },
  { id: "semaine", label: "Cette semaine" },
];

export function TimelineApp() {
  const session = useSession();
  const [recherche, setRecherche] = useState("");
  const [type, setType] = useState("tous");
  const [periode, setPeriode] = useState<PeriodeTimeline>("tous");
  const [masquerAnnulees, setMasquerAnnulees] = useState(false);
  const maintenant = useMemo(() => new Date(), []);

  const tous = useMemo(
    () =>
      construireTimeline({
        documents: session.documents,
        reservations: session.reservationsDossier,
        biens: session.biens,
        projeterDemo: true,
        maintenant,
      }),
    [session.documents, session.reservationsDossier, session.biens, maintenant],
  );
  const types = useMemo(() => ["tous", ...new Set(tous.map((e) => e.type))], [tous]);
  const filtres = filtrerTimeline(tous, {
    recherche,
    type,
    periode,
    masquerAnnulees,
    maintenant,
  });
  const groupes = grouperTimeline(filtres, maintenant);
  const dernier = tous[0];

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
          Outils - Time line des événements
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#646a8a]">
          Retrouvez par ordre chronologique la gestion des réservations et autres événements sur la
          plateforme.
        </p>
      </header>

      <section className="rounded-2xl border border-[#e3e6ef] bg-white p-4 sm:p-5">
        <OngletsOutilsNav actif="timeline" />
        <div className="mt-4 space-y-5">
          <label className="flex h-[46px] items-center gap-3 rounded-[10px] border border-[#e3e6ef] bg-white px-4">
            <Search className="size-4 text-[#646a8a]" aria-hidden />
            <span className="sr-only">Rechercher</span>
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher"
              className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#646a8a]"
            />
          </label>

          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-[#151a33]">
            <span>Tri par TYPE</span>
            {types
              .filter((t) => t !== "tous")
              .map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={type === t}
                  onClick={() => setType(type === t ? "tous" : t)}
                  className={cn(
                    "underline-offset-2 hover:underline",
                    type === t && "font-medium text-[#151a33]",
                  )}
                >
                  {t}
                </button>
              ))}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#151a33]">
            {PERIODES.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={periode === p.id}
                onClick={() => setPeriode(p.id)}
                className={cn(periode === p.id ? "font-medium text-[#151a33]" : "text-[#646a8a]")}
              >
                {p.label}
              </button>
            ))}
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={masquerAnnulees}
                onChange={(e) => setMasquerAnnulees(e.target.checked)}
                className="size-3.5 accent-[#002fa7]"
              />
              filtre resa annulé
            </label>
          </div>

          {groupes.length === 0 ? (
            <p className="rounded-[10px] border border-[#e3e6ef] bg-white px-4 py-8 text-center text-sm text-[#646a8a]">
              Aucun événement sur cette période.
              {dernier ? ` Le dernier mouvement date du ${formaterQuand(dernier.date)}.` : ""}
            </p>
          ) : (
            groupes.map((groupe) => (
              <section key={groupe.id} className="space-y-2">
                <h3 className="text-sm font-medium text-[#151a33]">{groupe.libelle}</h3>
                <ul className="space-y-2">
                  {groupe.items.map((ev) => (
                    <li
                      key={ev.id}
                      className="rounded-[10px] border border-[#e3e6ef] bg-[#f7f8fc] px-4 py-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-medium text-[#151a33]">{ev.titre}</p>
                        <p className="flex shrink-0 items-center gap-2 text-xs text-[#646a8a]">
                          Le {formaterQuand(ev.date)}
                          <span className="flex size-5 items-center justify-center rounded-full border border-[#002fa7]/30 text-[#151a33]">
                            <Check className="size-3" aria-hidden />
                          </span>
                        </p>
                      </div>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#151a33]">
                        <span>
                          Gestionnaire :{" "}
                          <span className="rounded-full bg-[#f6e4ea] px-2 py-0.5 text-[11px] text-[#151a33]">
                            {ev.acteur}
                          </span>
                        </span>
                        <span>TYPE : {ev.type}</span>
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
