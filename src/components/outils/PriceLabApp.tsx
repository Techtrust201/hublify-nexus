import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useDroit } from "@/auth/auth-context";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { FenetrePriceLab } from "@/components/tarifs/FenetrePriceLab";

/**
 * Outils - Price Lab (maquette PC : mise en page pleine largeur + accès direct aux tarifs).
 */
export function PriceLabApp() {
  const [ouvert, setOuvert] = useState(false);
  const voirTarifs = useDroit("voir-finances");

  return (
    <div className="space-y-4" data-testid="price-lab-page">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
            Outils - Price Lab
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#646a8a]">Tarification de vos logements.</p>
        </div>
      </header>

      <section
        aria-label="Outils de gestion"
        className="rounded-2xl border border-[#e3e6ef] bg-white p-4 sm:p-5"
      >
        <OngletsOutilsNav actif="price-lab" />

        <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
          <p className="max-w-xl text-sm text-[#646a8a]">
            Les tarifs se règlent dans l&rsquo;onglet Tarifs du planning : tarif standard, jours
            spéciaux, règles et promotions.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {voirTarifs ? (
              <Link
                to="/tarifs"
                className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
              >
                Ouvrir les tarifs
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setOuvert(true)}
                data-testid="price-lab-ouvrir"
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
              >
                Ouvrir les tarifs
              </button>
            )}
          </div>
        </div>
      </section>

      <FenetrePriceLab ouvert={ouvert} onFermer={() => setOuvert(false)} />
    </div>
  );
}
