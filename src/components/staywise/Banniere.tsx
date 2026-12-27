import { useState, type ReactNode } from "react";
import { dateAffichee } from "@/lib/date-affichee";
import { ASTUCES_CADRE } from "@/components/staywise/astuces-cadre";

/**
 * Bandeau bleu du cadre (maquette « Plateforme PC - Vision », section.hero / .hero2) :
 * fond uni #002fa7 sans décor (l'illustration .crx de la maquette est masquée), rayon 18 px.
 * Accueil : padding 30 px 34 px 128 px. Autres pages : 26 px 30 px 66 px, date centrée.
 * Autres pages en mobile (≤ 600 px) : la date passe sous la rangée avatar / clé / cloche
 * (62 px 30 px 58 px) pour rester lisible en entier à 390 px et 360 px.
 * Accueil en mobile (≤ 600 px) : « Bonjour … » en 22 px avec 124 px réservés à droite pour la clé,
 * la cloche et l'avatar, afin qu'un prénom réel long ne passe pas dessous.
 * Inclut le bouton clé à molette « Problèmes de maintenance » (.bell.wr, right 96 px sur
 * l'accueil, right 60 px sur les autres pages), la cloche et l'avatar.
 */
export function Banniere({
  variante,
  prenom,
  avatar,
  cloche,
  maintenance,
}: {
  variante: "accueil" | "page";
  prenom?: string;
  avatar: ReactNode;
  cloche?: ReactNode;
  maintenance?: ReactNode;
}) {
  const accueil = variante === "accueil";
  return (
    <section
      className={
        accueil
          ? "relative overflow-hidden rounded-[18px] bg-[#002fa7] px-[34px] pb-[128px] pt-[30px] text-white"
          : "relative overflow-hidden rounded-[18px] bg-[#002fa7] px-[30px] pb-[66px] pt-[26px] text-center text-white max-[600px]:pb-[58px] max-[600px]:pt-[62px]"
      }
    >
      <div
        className={
          accueil
            ? "absolute right-[18px] top-[19px] z-[4]"
            : "absolute left-[26px] top-[22px] z-[4]"
        }
      >
        {avatar}
      </div>
      {maintenance ? (
        <div
          className={
            accueil
              ? "absolute right-[96px] top-[14px] z-[4]"
              : "absolute right-[60px] top-[14px] z-[4]"
          }
        >
          {maintenance}
        </div>
      ) : null}
      <div
        className={
          accueil
            ? "absolute right-[54px] top-[14px] z-[4]"
            : "absolute right-[18px] top-[14px] z-[4]"
        }
      >
        {cloche}
      </div>
      {accueil && prenom ? (
        <h1 className="relative z-[2] m-0 text-[clamp(28px,4vw,44px)] font-extrabold leading-[1.05] text-white max-[600px]:pr-[124px] max-[600px]:text-[22px]">
          Bonjour {prenom},
        </h1>
      ) : null}
      <p
        suppressHydrationWarning
        className={
          accueil
            ? "relative z-[2] mt-1.5 text-[clamp(16px,2vw,22px)] font-bold text-white [text-shadow:0_1px_8px_rgba(10,20,80,0.35)]"
            : "relative z-[2] m-0 text-[clamp(20px,2.2vw,28px)] font-bold text-white [text-shadow:0_1px_8px_rgba(10,20,80,0.35)]"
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
      className="relative z-[5] -mt-9 mb-5 flex w-full items-center gap-3.5 rounded-2xl border border-[#e3e6ef] bg-white px-6 py-5 text-left text-sm text-[#646a8a] shadow-[0_8px_24px_rgba(20,30,80,0.06)]"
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
        <span className="mt-0.5 block text-sm leading-[21px]">
          {courant}
          {astuces.length > 1 ? (
            <>
              {" "}
              <span className="inline text-[13px] font-bold text-[#1d2fa0]">Astuce suivante →</span>
            </>
          ) : null}
        </span>
      </span>
    </button>
  );
}
