import { useState, type ReactNode } from "react";
import { dateAffichee } from "@/lib/date-affichee";
import { ASTUCES_CADRE } from "@/components/staywise/astuces-cadre";

/**
 * Bandeau bleu du cadre (artefact Claude, section.hero / .hero2).
 * Prénom et date : compte connecté et jour réel.
 */
export function Banniere({
  variante,
  prenom,
  initiale,
  cloche,
}: {
  variante: "accueil" | "page";
  prenom?: string;
  initiale: string;
  cloche?: ReactNode;
}) {
  const accueil = variante === "accueil";
  return (
    <section
      className={
        accueil
          ? "relative overflow-hidden rounded-[18px] bg-[#1d2fa0] px-[30px] pb-[92px] pt-6 text-white"
          : "relative overflow-hidden rounded-[18px] bg-[#1d2fa0] px-[30px] pb-[66px] pt-[26px] text-center text-white"
      }
    >
      <svg
        viewBox="0 0 560 220"
        className="pointer-events-none absolute bottom-0 right-0 h-[70%] w-[46%]"
        aria-hidden="true"
      >
        <path d="M80 220 210 118 300 168 430 70 560 132V220Z" fill="#c4352b" />
        <path d="M0 220 150 150 270 202 400 140 560 196V220Z" fill="#e2412e" />
        <path d="M300 62 392 26 356 92Z" fill="#f4c430" />
        <path d="M300 62 356 92 346 70Z" fill="#d7a312" />
      </svg>
      {accueil ? (
        <span className="absolute right-[18px] top-[19px] z-10 grid size-[30px] place-items-center rounded-full bg-white text-[15px] font-extrabold text-[#1d2fa0]">
          {initiale}
        </span>
      ) : (
        <span className="absolute left-[26px] top-[22px] z-10 grid size-[34px] place-items-center rounded-full bg-white text-[16px] font-extrabold text-[#1d2fa0]">
          {initiale}
        </span>
      )}
      <div
        className={
          accueil
            ? "absolute right-[54px] top-[14px] z-10"
            : "absolute right-[18px] top-[14px] z-10"
        }
      >
        {cloche}
      </div>
      {accueil && prenom ? (
        <h1 className="relative text-[44px] font-extrabold leading-[1.05] text-white">
          Bonjour {prenom},
        </h1>
      ) : null}
      <p
        suppressHydrationWarning
        className={
          accueil
            ? "relative mt-1.5 text-[22px] font-bold text-white"
            : "relative text-[28px] font-bold text-white"
        }
      >
        {dateAffichee()}
      </p>
    </section>
  );
}

export function EncartAide({ page }: { page: string }) {
  const astuces = ASTUCES_CADRE[page];
  const [index, setIndex] = useState(0);
  if (!astuces || astuces.length === 0) return null;
  const courant = astuces[index % astuces.length] ?? astuces[0];
  return (
    <button
      type="button"
      onClick={() => setIndex((i) => (i + 1) % astuces.length)}
      className="-mt-9 mb-5 flex w-full items-center gap-3.5 rounded-2xl border border-[#e3e6ef] bg-white px-6 py-5 text-left text-sm text-[#646a8a] shadow-[0_8px_24px_rgba(20,30,80,0.06)]"
    >
      <svg viewBox="0 0 24 24" className="size-[30px] shrink-0 text-[#2c45d1]" aria-hidden="true">
        <path
          d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
      </svg>
      <span className="min-w-0 flex-1">
        <b className="block text-sm font-semibold text-[#151a33]">
          Aide, tips de fonctionnement et infos divers
        </b>
        <span className="mt-0.5 block text-sm leading-[21px]">{courant}</span>
      </span>
      {astuces.length > 1 ? (
        <span className="shrink-0 text-[13px] font-bold text-[#1d2fa0]">Astuce suivante →</span>
      ) : null}
    </button>
  );
}
