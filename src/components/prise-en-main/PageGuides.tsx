import { Link } from "@tanstack/react-router";
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  CircleHelp,
  FileText,
  Home,
  Lock,
  MessageSquare,
  Settings,
  Tag,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/auth/auth-context";
import { droitRequisPourChemin } from "@/auth/permissions";
import { guidesAccessibles, libelleCarte } from "@/lib/guides-prise-en-main";
import { cn } from "@/lib/utils";
import { definirGuide } from "./guide-en-cours";
import { useGuidesTermines } from "./progression";

const ICONES: Record<string, LucideIcon> = {
  home: Home,
  building: Building2,
  cal: CalendarDays,
  padlock: Lock,
  tag: Tag,
  tool: Wrench,
  chat: MessageSquare,
  doc: FileText,
  bell: Bell,
  users: Users,
  chart: BarChart3,
  gear: Settings,
};

/** Maquette Claude, vue `aide` : « Prise en main Hublify », 12 guides pas à pas. */
export function PageGuides() {
  const auth = useAuth();
  const { termines } = useGuidesTermines(auth?.userId);
  const guides = guidesAccessibles(droitRequisPourChemin, auth?.droits ?? []);
  const n = guides.filter((g) => termines.includes(g.id)).length;
  return (
    <div className="mx-auto w-full max-w-[1212px]">
      <div className="mb-4 mt-1 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-[clamp(26px,3vw,34px)] font-extrabold leading-[1.1] text-[#151a33]">
            Prise en main Hublify
          </h1>
          <p className="mt-1 text-[15px] text-[#646a8a]">
            Choisissez une fonction : un guide pas à pas vous montre où cliquer, directement dans
            l’application.
          </p>
        </div>
        <div className="grid min-w-[220px] gap-1 text-right" aria-label="Progression des guides">
          <b className="text-[22px] text-[#1d2fa0]">
            {n} / {guides.length}
          </b>
          <span className="text-xs text-[#646a8a]">guides terminés</span>
          <i className="block h-2 overflow-hidden rounded-md bg-[#eff1f7]">
            <u
              className="block h-full rounded-md bg-[#1d2fa0]"
              style={{ width: `${(n / guides.length) * 100}%` }}
            />
          </i>
        </div>
      </div>
      <div className="mt-1.5 grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5">
        {guides.map((g, i) => {
          const fait = termines.includes(g.id);
          const Icone = ICONES[g.icone] ?? CircleHelp;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => definirGuide({ id: g.id, etape: 0 })}
              className={cn(
                "relative flex flex-col gap-1.5 rounded-[18px] border-[1.5px] border-[#e3e6ef] bg-white p-[18px] text-left text-[#151a33] transition hover:-translate-y-0.5 hover:border-[#1d2fa0] hover:shadow-[0_10px_24px_rgba(29,47,160,.12)]",
                fait && "border-[#bfe3c8] bg-[linear-gradient(180deg,#f3fbf5,#fff)]",
              )}
            >
              <span
                className={cn(
                  "grid size-12 place-items-center rounded-full bg-[#e3e9f8] text-[#1d2fa0]",
                  fait && "bg-[#dcf2e1] text-[#1d6630]",
                )}
              >
                <Icone className="size-6" aria-hidden />
              </span>
              <span className="absolute right-4 top-3.5 text-xs font-extrabold text-[#646a8a]">
                {i + 1}
              </span>
              <b className="mt-1 text-base">{g.titre}</b>
              <small className="text-[13px] leading-[1.4] text-[#646a8a]">{g.resume}</small>
              <em
                className={cn(
                  "mt-auto pt-1.5 text-xs font-bold not-italic text-[#1d2fa0]",
                  fait && "text-[#1d6630]",
                )}
              >
                {libelleCarte(g, fait)}
              </em>
            </button>
          );
        })}
      </div>
      <div className="mt-[18px] flex gap-3 rounded-[14px] bg-[#eff1f7] px-4 py-3.5">
        <CircleHelp className="size-[22px] flex-none text-[#1d2fa0]" aria-hidden />
        <div>
          <b>Comment ça marche ?</b>
          <p className="mt-1 text-[13px] text-[#646a8a]">
            Le guide ouvre la bonne page et encadre l’élément à regarder. Utilisez « Suivant » et «
            Précédent » ; vous pouvez quitter à tout moment avec « × » ou la touche Échap. Les
            guides terminés sont mémorisés sur cet appareil.
          </p>
          <p className="mt-2 text-[13px] text-[#646a8a]">
            Fiches pratiques détaillées :{" "}
            <Link to="/outils/debuter" className="font-bold text-[#1d2fa0] underline">
              Je débute
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
