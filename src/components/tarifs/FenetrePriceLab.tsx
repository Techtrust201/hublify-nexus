import { X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PriceLabContenu } from "@/components/tarifs/PriceLabContenu";

/**
 * Écarts lot 6 : fenêtre « Tarifs Price Lab » (maquette PC : bouton « $ Tarifs Price Lab » de
 * l'onglet Tarifs du planning). Même calcul que l'outil : occupation réelle du mois, seuils et
 * pas modifiables, états vides honnêtes. L'en-tête et les boutons restent visibles, la liste
 * défile.
 */
export function FenetrePriceLab({
  ouvert,
  onFermer,
  moisInitial,
}: {
  ouvert: boolean;
  onFermer: () => void;
  /** AAAA-MM étudié à l'ouverture (le mois affiché dans le planning). */
  moisInitial?: string | undefined;
}) {
  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent
        masquerFermeture
        className="flex max-h-[calc(100dvh-1.5rem)] max-w-[720px] flex-col gap-0 overflow-hidden rounded-2xl border-0 bg-white p-0"
        data-testid="fenetre-price-lab"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-6 pt-6">
          <div>
            <DialogTitle className="text-xl font-bold text-[#151a33]">Tarifs Price Lab</DialogTitle>
            <DialogDescription className="text-sm text-[#646a8a]">
              Recommandations du tarif standard selon l'occupation du mois (nuits réservées ÷ nuits
              disponibles)
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#eef0f7]"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6 pt-4">
          {ouvert ? <PriceLabContenu moisInitial={moisInitial} onAnnuler={onFermer} /> : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
