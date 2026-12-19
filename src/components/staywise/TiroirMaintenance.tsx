import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMaintenance } from "@/data/maintenance-client";
import { toastErreur, toastOk } from "@/lib/feedback";
import {
  SOURCES_MAINTENANCE,
  compterMaintenanceOuverts,
  formaterDateCourteMaintenance,
  type SourceMaintenance,
  type UrgenceMaintenance,
} from "@/lib/maintenance";
import { cn } from "@/lib/utils";

function IconeCle({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("size-5 shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />
    </svg>
  );
}

/**
 * Bouton clé à molette du bandeau bleu (maquette Hücasa, .bell.wr).
 * Affiche le nombre de problèmes de maintenance à traiter dans une pastille rouge.
 */
export function BoutonMaintenance({ ouverts, onClick }: { ouverts: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Problèmes de maintenance"
      title="Problèmes de maintenance"
      data-testid="bouton-maintenance"
      className="relative grid size-10 place-items-center rounded-full bg-[rgba(14,28,92,0.5)] text-white backdrop-blur-[2px] [filter:drop-shadow(0_1px_4px_rgba(8,18,70,0.7))]"
    >
      <IconeCle className="size-5" />
      {ouverts > 0 ? (
        <span
          data-testid="badge-maintenance"
          className="absolute right-[2px] top-[4px] rounded-full border-2 border-[#002fa7] bg-[#e2412e] px-[5px] text-[11px] font-extrabold leading-[16.5px] text-white"
        >
          {ouverts}
        </span>
      ) : null}
    </button>
  );
}

function classeUrgence(urgence: UrgenceMaintenance): string {
  if (urgence === "Urgente") return "bg-[#fde0da] text-[#9c2113]";
  if (urgence === "Faible") return "bg-[#dcf2e1] text-[#1d6630]";
  return "bg-[#e0e9ff] text-[#002fa7]";
}

const FILTRES: ReadonlyArray<{ cle: SourceMaintenance | ""; libelle: string }> = [
  { cle: "", libelle: "Toutes" },
  { cle: "edl", libelle: "État des lieux" },
  { cle: "presta", libelle: "Prestataires" },
  { cle: "app", libelle: "Résidents" },
];

/**
 * Tiroir latéral « Maintenance » (maquette Hücasa, #drawer / maintDrawer).
 * Branché sur les données réelles de l'organisation (signalements, EDL à réparer, rapports).
 */
export function TiroirMaintenance({ ouvert, onFermer }: { ouvert: boolean; onFermer: () => void }) {
  const { items, resoudre, rouvrir } = useMaintenance();
  const [onglet, setOnglet] = useState<"open" | "res">("open");
  const [filtreSource, setFiltreSource] = useState<SourceMaintenance | "">("");

  useEffect(() => {
    if (!ouvert) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFermer();
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, [ouvert, onFermer]);

  if (!ouvert) return null;

  const ouverts = items.filter((x) => !x.resolution);
  const resolus = items.filter((x) => Boolean(x.resolution));
  const liste = (onglet === "open" ? ouverts : resolus).filter(
    (x) => !filtreSource || x.source === filtreSource,
  );

  const gererResolution = async (id: string) => {
    const r = await resoudre(id);
    if (r.ok) toastOk("Problème classé dans « Résolues ».");
    else toastErreur(r.message);
  };

  const gererReouverture = async (id: string) => {
    const r = await rouvrir(id);
    if (r.ok) toastOk("Problème rouvert.");
    else toastErreur(r.message);
  };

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
        aria-label="Maintenance"
        data-testid="tiroir-maintenance"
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
          <h2 className="mb-1 mt-0 flex items-center gap-1.5 text-[22px] font-bold leading-[26.4px] text-[#151a33]">
            <IconeCle className="size-5" />
            Maintenance
          </h2>
          <p className="mb-3 mt-0.5 text-[15px] leading-[22.5px] text-[#646a8a]">
            Problèmes relevés dans vos logements : remarques d’état des lieux, rapports des
            prestataires et signalements des résidents depuis l’application.
          </p>

          <div
            role="tablist"
            aria-label="Statut des problèmes"
            className="mt-1 inline-flex max-w-[420px] gap-[3px] whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white p-[3px]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={onglet === "open"}
              onClick={() => setOnglet("open")}
              className={cn(
                "rounded-[8px] px-4 py-[7px] text-[14px] font-semibold leading-[21px]",
                onglet === "open" ? "bg-[#002fa7] text-white" : "bg-white text-[#151a33]",
              )}
            >
              À traiter ({ouverts.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={onglet === "res"}
              onClick={() => setOnglet("res")}
              className={cn(
                "rounded-[8px] px-4 py-[7px] text-[14px] font-semibold leading-[21px]",
                onglet === "res" ? "bg-[#002fa7] text-white" : "bg-white text-[#151a33]",
              )}
            >
              Résolues ({resolus.length})
            </button>
          </div>

          <div className="my-2.5 flex flex-wrap gap-1.5">
            {FILTRES.map(({ cle, libelle }) => {
              const actif = filtreSource === cle;
              const couleur = cle ? SOURCES_MAINTENANCE[cle].couleur : undefined;
              const compte = compterMaintenanceOuverts(items, cle);
              return (
                <button
                  key={cle || "toutes"}
                  type="button"
                  onClick={() => setFiltreSource(cle)}
                  className={cn(
                    "inline-flex items-center rounded-full border px-3 py-[5px] text-[12px] leading-[18px]",
                    actif
                      ? "border-[#002fa7] bg-[#002fa7] text-white"
                      : "border-[#e3e6ef] bg-white text-[#151a33]",
                  )}
                >
                  {couleur ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mr-[5px] inline-block size-2 rounded-full",
                        actif && "shadow-[0_0_0_2px_#fff]",
                      )}
                      style={{ backgroundColor: couleur }}
                    />
                  ) : null}
                  {libelle}
                  <small className="ml-0.5 text-[11px] opacity-70">{compte}</small>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2">
            {liste.length === 0 ? (
              <p className="py-6 text-center text-[14px] text-[#646a8a]">
                {onglet === "open"
                  ? "Aucun problème à traiter. 🎉"
                  : "Aucun problème résolu pour le moment."}
              </p>
            ) : (
              liste.map((item) => {
                const src = SOURCES_MAINTENANCE[item.source];
                return (
                  <article
                    key={item.id}
                    data-testid="carte-maintenance"
                    className={cn(
                      "flex flex-col gap-[3px] rounded-[12px] border border-[#e3e6ef] border-l-4 bg-white px-3 py-2.5",
                      item.resolution && "opacity-75",
                    )}
                    style={{ borderLeftColor: src.couleur }}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="inline-flex items-center gap-[5px] rounded-full py-0.5 pl-[7px] pr-[9px] text-[11px] font-bold"
                        style={{
                          color: src.couleur,
                          backgroundColor: `color-mix(in srgb, ${src.couleur} 12%, transparent)`,
                        }}
                      >
                        <span
                          aria-hidden="true"
                          className="inline-block size-2 rounded-full"
                          style={{ backgroundColor: src.couleur }}
                        />
                        {src.libelle}
                      </span>
                      {item.urgence ? (
                        <span
                          className={cn(
                            "inline-block whitespace-nowrap rounded-full px-[9px] py-0.5 text-[12px] font-bold",
                            classeUrgence(item.urgence),
                          )}
                        >
                          {item.urgence}
                        </span>
                      ) : null}
                      {item.categorie ? (
                        <span className="inline-block whitespace-nowrap rounded-full bg-[#fff0cc] px-[9px] py-0.5 text-[12px] font-bold text-[#7d5200]">
                          {item.categorie}
                        </span>
                      ) : null}
                      <span className="flex-1" />
                      <small className="text-[12px] text-[#646a8a]">
                        {formaterDateCourteMaintenance(item.date)}
                        {item.heure ? ` · ${item.heure}` : ""}
                      </small>
                    </div>

                    <b className="text-[15px] font-bold text-[#151a33]">{item.texte}</b>

                    <small className="text-[12.75px] text-[#646a8a]">
                      {item.bienNom} · {item.libelleSource}
                      {item.auteur ? ` · ${item.auteur}` : ""}
                      {item.nbPhotos > 0
                        ? ` · ${item.nbPhotos} photo${item.nbPhotos > 1 ? "s" : ""}`
                        : ""}
                    </small>

                    {item.resolution ? (
                      <small className="text-[12.75px] font-semibold text-[#1e7b3a]">
                        ✓ Résolu le {formaterDateCourteMaintenance(item.resolution.date)}
                        {item.resolution.par ? ` · ${item.resolution.par}` : ""}
                      </small>
                    ) : null}

                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {item.lien ? (
                        <Link
                          to={item.lien.vers}
                          onClick={onFermer}
                          className="inline-flex min-h-[34px] items-center rounded-[10px] bg-[#002fa7] px-2.5 py-1.5 text-[13px] font-bold text-white"
                        >
                          {item.lien.libelle} →
                        </Link>
                      ) : null}
                      {item.resolution ? (
                        <button
                          type="button"
                          onClick={() => void gererReouverture(item.id)}
                          className="inline-flex min-h-[34px] items-center rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 py-1.5 text-[13px] font-bold text-[#151a33]"
                        >
                          Rouvrir
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void gererResolution(item.id)}
                          className="inline-flex min-h-[34px] items-center rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 py-1.5 text-[13px] font-bold text-[#151a33]"
                        >
                          ✓ Marquer comme résolu
                        </button>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
