import { useEffect, useState } from "react";
import { DROITS_PAR_ROLE, roleParLabel } from "@/auth/permissions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { nomComplet, type MembreEquipe } from "@/data/messagerie-mo1";
import { droitsPersonnalises } from "@/lib/gestionnaire-planning";
import { basculerModuleDroits, ListeDroits, ModeDroits } from "./DialogInviter";

export function DialogDroits({
  membre,
  onFermer,
  onEnregistrer,
}: {
  membre: MembreEquipe | null;
  onFermer: () => void;
  onEnregistrer: (id: string, droits: string[]) => void;
}) {
  const [droits, setDroits] = useState<string[]>([]);
  const [mode, setMode] = useState<"profil" | "personnalise">("profil");
  const roleId = membre ? roleParLabel(membre.role) : "gestionnaire";

  useEffect(() => {
    if (!membre) return;
    const profil = DROITS_PAR_ROLE[roleId];
    const effectifs = membre.droits.filter((id) => profil.includes(id as (typeof profil)[number]));
    const estProfil =
      effectifs.length === profil.length && profil.every((id) => effectifs.includes(id));
    if (effectifs.length === 0 || !estProfil) {
      setMode("personnalise");
      setDroits(effectifs);
      return;
    }
    setMode("profil");
    setDroits([...profil]);
  }, [membre, roleId]);

  return (
    <Dialog open={Boolean(membre)} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="max-h-[85vh] max-w-[540px] gap-0 overflow-y-auto rounded-2xl border-[#e3e6ef] bg-white p-0 sm:rounded-2xl">
        <DialogHeader className="border-b border-[#e3e6ef] px-6 py-5">
          <DialogTitle className="text-lg font-bold tracking-tight text-[#151a33]">
            Droits d'accès
          </DialogTitle>
          <DialogDescription className="text-xs text-[#646a8a]">
            {membre ? `${nomComplet(membre)} · ${membre.role}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="px-6 py-5">
          <ModeDroits
            mode={mode}
            onProfil={() => {
              setMode("profil");
              setDroits([...DROITS_PAR_ROLE[roleId]]);
            }}
            onPersonnalise={() => {
              setMode("personnalise");
              setDroits([]);
            }}
          />
          <ListeDroits
            selection={droits}
            mode={mode}
            roleId={roleId}
            onToggleModule={(mod) => setDroits((liste) => basculerModuleDroits(liste, roleId, mod))}
          />
        </div>
        <div className="flex gap-3 border-t border-[#e3e6ef] px-6 py-4">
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
              if (membre) {
                onEnregistrer(
                  membre.id,
                  mode === "personnalise"
                    ? droitsPersonnalises(roleId, droits)
                    : [...DROITS_PAR_ROLE[roleId]],
                );
              }
              onFermer();
            }}
            className="h-10 flex-1 rounded-[10px] bg-[#002fa7] text-sm font-semibold text-white hover:bg-[#002382]"
          >
            Enregistrer
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
