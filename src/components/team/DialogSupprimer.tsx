import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { nomComplet, type MembreEquipe } from "@/data/messagerie-mo1";

export function DialogSupprimer({
  membre,
  onFermer,
  onConfirmer,
}: {
  membre: MembreEquipe | null;
  onFermer: () => void;
  onConfirmer: (id: string) => void;
}) {
  return (
    <Dialog open={Boolean(membre)} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="max-w-[420px] gap-0 rounded-2xl border-[#e3e6ef] bg-white p-6 sm:rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-[#151a33]">
            Supprimer ce membre ?
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-sm leading-relaxed text-[#646a8a]">
            {membre
              ? `${nomComplet(membre)} sera retiré de l'équipe et perdra l'accès à Hücasa.`
              : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={onFermer}
            className="h-10 flex-1 rounded-[10px] border border-[#e3e6ef] bg-white text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => {
              if (membre) onConfirmer(membre.id);
              onFermer();
            }}
            className="h-10 flex-1 rounded-[10px] bg-[#b42318] text-sm font-semibold text-white hover:bg-[#912018]"
          >
            Supprimer
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
