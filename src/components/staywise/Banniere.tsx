import type { ReactNode } from "react";
import { Bell } from "lucide-react";
import { dateAffichee } from "@/lib/date-affichee";

/**
 * Bandeau repris de Banner-6ozxe_A9.js (prototype Staywise).
 * Le prénom et la date viennent de la session, jamais du texte figé du bundle.
 */
export function Banniere({
  prenom,
  initiale,
  enfants,
}: {
  prenom?: string;
  initiale: string;
  enfants?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden rounded-xl bg-banner text-primary-foreground">
      <svg
        viewBox="0 0 800 180"
        className="pointer-events-none absolute bottom-0 right-0 h-16 w-[55%]"
        aria-hidden="true"
      >
        <path
          d="M0 180 L80 70 L150 140 L230 40 L320 150 L400 60 L500 160 L600 50 L720 140 L800 90 L800 180 Z"
          className="fill-mountain-1"
        />
        <path
          d="M0 180 L120 110 L210 160 L300 90 L420 170 L540 100 L680 165 L800 120 L800 180 Z"
          className="fill-mountain-2"
        />
      </svg>
      <svg
        viewBox="0 0 64 64"
        className="pointer-events-none absolute right-28 top-3 h-14 w-14"
        aria-hidden="true"
      >
        <path d="M8 56 L32 8 L56 56 Z" className="fill-crane" />
        <path d="M32 8 L56 56 L32 40 Z" className="fill-crane-shade" />
      </svg>
      <div className="absolute right-4 top-3 flex items-center gap-2">
        <Bell className="size-4" aria-hidden="true" />
        <span className="flex size-7 items-center justify-center rounded-full bg-primary-foreground/20 text-xs font-medium">
          {initiale}
        </span>
      </div>
      <div className="relative flex h-[120px] flex-col px-5 pt-3 sm:px-8">
        {prenom ? (
          <h1 className="max-w-[16rem] font-display text-[1.7rem] font-semibold leading-tight text-primary-foreground sm:max-w-none sm:text-[2.4rem] sm:leading-none">
            Bonjour {prenom},
          </h1>
        ) : null}
        <p className="mt-1 font-display text-sm text-primary-foreground sm:text-xl lg:ml-[18rem]">
          {dateAffichee()}
        </p>
        {enfants}
      </div>
    </section>
  );
}
