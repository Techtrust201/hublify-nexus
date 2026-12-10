import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useDroit } from "@/auth/auth-context";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { FenetrePriceLab } from "@/components/tarifs/FenetrePriceLab";

const CARTE = "rounded-2xl border border-[#e3e6ef] bg-white";

/**
 * Outils > Price Lab. Comme sur la maquette, le Price Lab est une fenêtre ouverte depuis
 * l'onglet Tarifs du planning ; l'onglet des Outils reste un accès direct à la même fenêtre.
 */
export function PriceLabApp() {
  const [ouvert, setOuvert] = useState(false);
  const voirTarifs = useDroit("voir-finances");
  return (
    <div className="mx-auto w-full max-w-5xl space-y-3 p-3 sm:p-6" data-testid="price-lab-page">
      <div>
        <h1 className="text-xl font-bold text-[#151a33]">Price Lab</h1>
        <p className="mt-1 text-[13px] text-[#646a8a]">
          Recommandations du tarif standard selon l'occupation du mois : nuits réservées ÷ nuits
          disponibles, d'après vos réservations. Les seuils et le pas sont à vous.
        </p>
      </div>

      <section aria-label="Outils de gestion" className={`${CARTE} p-3 sm:p-4`}>
        <OngletsOutilsNav actif="price-lab" />
        <div className="mt-3 rounded-xl bg-[#f7f8fc] px-4 py-6 text-sm text-[#646a8a]">
          <p>
            Le Price Lab s'ouvre en fenêtre, depuis l'onglet Tarifs du planning (bouton « Tarifs
            Price Lab ») ou d'ici.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setOuvert(true)}
              data-testid="price-lab-ouvrir"
              className="inline-flex h-10 items-center justify-center rounded-[10px] bg-[#1d2fa0] px-4 text-sm font-bold text-white"
            >
              Ouvrir le Price Lab
            </button>
            {voirTarifs ? (
              <Link
                to="/tarifs"
                className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-semibold text-[#151a33]"
              >
                Ouvrir les tarifs
              </Link>
            ) : null}
          </div>
        </div>
      </section>
      <FenetrePriceLab ouvert={ouvert} onFermer={() => setOuvert(false)} />
    </div>
  );
}
