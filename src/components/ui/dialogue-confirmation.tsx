import { useEffect, useState, useSyncExternalStore } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  abonnerConfirmation,
  confirmationCourante,
  repondreConfirmation,
} from "@/lib/confirmation";
import { cn } from "@/lib/utils";

export function DialogueConfirmation() {
  const demande = useSyncExternalStore(abonnerConfirmation, confirmationCourante, () => null);
  // Radix garde le contenu monté pendant l'animation de fermeture : on continue
  // d'afficher la dernière demande pour éviter un dialogue vide qui clignote.
  const [derniere, setDerniere] = useState(demande);
  useEffect(() => {
    if (demande) setDerniere(demande);
  }, [demande]);
  const affichee = demande ?? derniere;

  return (
    <Dialog
      open={Boolean(demande)}
      onOpenChange={(ouvert) => {
        if (!ouvert) repondreConfirmation(false);
      }}
    >
      <DialogContent
        className="max-w-sm rounded-2xl border-[#e3e6ef] bg-white p-6 sm:rounded-2xl"
        aria-describedby={undefined}
      >
        <DialogTitle className="text-base font-bold text-[#151a33]">
          {affichee?.titre ?? ""}
        </DialogTitle>
        {affichee?.description && (
          <DialogDescription className="mt-1.5 text-sm leading-relaxed text-[#646a8a]">
            {affichee.description}
          </DialogDescription>
        )}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => repondreConfirmation(false)}
            className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
          >
            {affichee?.libelleAnnuler ?? "Annuler"}
          </button>
          <button
            type="button"
            autoFocus
            onClick={() => repondreConfirmation(true)}
            className={cn(
              "inline-flex h-10 items-center justify-center rounded-[10px] px-4 text-sm font-semibold text-white",
              affichee?.danger
                ? "bg-[#b42318] hover:bg-[#912018]"
                : "bg-[#002fa7] hover:bg-[#002382]",
            )}
          >
            {affichee?.libelleConfirmer ?? "Confirmer"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
