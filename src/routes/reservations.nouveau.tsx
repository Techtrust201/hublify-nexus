import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { aLeDroit } from "@/auth/permissions";
import { FormulaireReservation } from "@/components/reservations/FormulaireReservation";
import { AppShell } from "@/components/layout/AppShell";
import { useSession } from "@/data/session";

export const Route = createFileRoute("/reservations/nouveau")({
  validateSearch: (
    raw: Record<string, unknown>,
  ): { id?: string; bien?: string; arrivee?: string } => {
    const id = typeof raw["id"] === "string" ? raw["id"] : undefined;
    const bien = typeof raw["bien"] === "string" ? raw["bien"] : undefined;
    const arrivee = typeof raw["arrivee"] === "string" ? raw["arrivee"] : undefined;
    return {
      ...(id ? { id } : {}),
      ...(bien ? { bien } : {}),
      ...(arrivee ? { arrivee } : {}),
    };
  },
  beforeLoad: ({ context }) => {
    if (!context.auth || !aLeDroit(context.auth.droits, "mod-reservations")) {
      throw redirect({ to: "/reservations" });
    }
  },
  head: ({ match }) => {
    const id = (match.search as { id?: string }).id;
    return {
      meta: [
        { title: id ? "Modifier une réservation — Hücasa" : "Créer une réservation — Hücasa" },
        {
          name: "description",
          content: id
            ? "Mettre à jour une réservation dans Hücasa."
            : "Créer une réservation saisonnière ou un bail longue durée dans Hücasa.",
        },
      ],
    };
  },
  component: PageNouvelleReservation,
});

function PageNouvelleReservation() {
  const { id, bien, arrivee } = Route.useSearch();
  const session = useSession();

  return (
    <AppShell attendDonnees>
      {!id && session.biens.length === 0 ? (
        <section className="mx-auto max-w-xl rounded-2xl border border-[#e3e6ef] bg-white p-6 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[#ecf0fa] text-[#002fa7]">
            <Building2 className="size-6" aria-hidden />
          </div>
          <h1 className="mt-4 text-lg font-bold text-[#151a33]">Ajoutez d'abord un logement</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#646a8a]">
            Ajoutez d'abord un logement dans Patrimoine avant de créer une réservation.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <Link
              to="/reservations"
              className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
            >
              Retour aux réservations
            </Link>
            <Link
              to="/patrimoines"
              className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
            >
              + Ajouter un logement
            </Link>
          </div>
        </section>
      ) : (
        <FormulaireReservation
          {...(id ? { reservationId: id } : {})}
          {...(bien ? { bienId: bien } : {})}
          {...(arrivee ? { arrivee } : {})}
        />
      )}
    </AppShell>
  );
}
