import { Link } from "@tanstack/react-router";
import { useDroit } from "@/auth/auth-context";
import { ongletsOutils } from "@/lib/outils-maquette";
import { cn } from "@/lib/utils";

/** Barre d'onglets des outils (maquette PC), limitée aux droits du compte. */
export function OngletsOutilsNav({ actif }: { actif: string }) {
  const onglets = ongletsOutils({
    voirBiens: useDroit("voir-biens"),
    parametrer: useDroit("mod-biens"),
    voirDocs: useDroit("voir-documents"),
    messagerie: useDroit("messagerie"),
  });
  return (
    <nav
      aria-label="Outils"
      // Défilement horizontal seulement : overflow-x-auto passerait sinon overflow-y en auto
      // et afficherait des flèches de défilement vertical à grande largeur.
      className="flex min-w-0 gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_#e3e6ef]"
    >
      {onglets.map((o) => {
        const courant = o.id === actif;
        return (
          <Link
            key={o.id}
            to={o.vers}
            {...(o.hash ? { hash: o.hash } : {})}
            {...(o.search ? { search: o.search } : {})}
            aria-current={courant ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center border-b-2 px-2.5 text-[13px]",
              courant
                ? "border-[#151a33] font-bold text-[#151a33]"
                : "border-transparent font-semibold text-[#646a8a] hover:text-[#151a33]",
            )}
          >
            {o.titre}
          </Link>
        );
      })}
    </nav>
  );
}
