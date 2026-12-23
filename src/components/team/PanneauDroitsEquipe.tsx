import { useEffect, useState } from "react";
import { DROITS_PAR_ROLE, roleParLabel } from "@/auth/permissions";
import { nomComplet, type MembreEquipe } from "@/data/messagerie-mo1";
import type { BienSession } from "@/data/etat-session";
import { droitsPersonnalises } from "@/lib/gestionnaire-planning";
import { basculerModuleDroits, ListeDroits, ModeDroits } from "./DialogInviter";

export function PanneauDroitsEquipe({
  membre,
  biens,
  onFermer,
  onEnregistrer,
  onAjouterBien,
}: {
  membre: MembreEquipe;
  biens: BienSession[];
  onFermer: () => void;
  onEnregistrer: (membreId: string, droits: string[]) => void;
  onAjouterBien: (membreId: string, bienNom: string) => void;
}) {
  const [droits, setDroits] = useState<string[]>([]);
  const [mode, setMode] = useState<"profil" | "personnalise">("profil");
  const [bienNom, setBienNom] = useState(biens[0]?.nom ?? "");
  const roleId = roleParLabel(membre.role);

  const cleDroits = [...membre.droits].sort().join("\0");
  useEffect(() => {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- membre.droits est représenté par cleDroits.
  }, [cleDroits, membre.id, roleId]);

  return (
    <div id="panneau-modifier-droits" className="scroll-mt-6 space-y-4">
      <section className="rounded-2xl border border-[#e3e6ef] bg-white p-5">
        <h2
          id="titre-panneau-modifier-droits"
          tabIndex={-1}
          className="text-base font-bold text-[#151a33] outline-none focus-visible:ring-2 focus-visible:ring-[#002fa7] focus-visible:ring-offset-2"
        >
          Droits d'accès
          <span className="sr-only"> de {nomComplet(membre)}</span>
        </h2>
        <p className="mt-1 text-sm text-[#646a8a]">
          {nomComplet(membre)} · {membre.role} — choisissez les modules accessibles pour ce membre.
        </p>
        <div className="mt-4">
          <ModeDroits
            mode={mode}
            libelleProfil="Total"
            onProfil={() => {
              setMode("profil");
              setDroits([...DROITS_PAR_ROLE[roleId]]);
            }}
            onPersonnalise={() => {
              setMode("personnalise");
              setDroits([]);
            }}
          />
        </div>
        <ListeDroits
          selection={droits}
          mode={mode}
          roleId={roleId}
          onToggleModule={(mod) => setDroits((liste) => basculerModuleDroits(liste, roleId, mod))}
        />
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onFermer}
            className="h-10 flex-1 rounded-[10px] border border-[#e3e6ef] bg-white text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() =>
              onEnregistrer(
                membre.id,
                mode === "personnalise"
                  ? droitsPersonnalises(roleId, droits)
                  : [...DROITS_PAR_ROLE[roleId]],
              )
            }
            className="h-10 flex-1 rounded-[10px] bg-[#002fa7] text-sm font-semibold text-white hover:bg-[#002382]"
          >
            Enregistrer
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-[#e3e6ef] bg-white p-5">
        <h2 className="text-base font-bold text-[#151a33]">Logements partagés</h2>
        <p className="mt-1 text-sm text-[#646a8a]">
          Attribuez un logement spécifique à ce membre pour limiter son périmètre d'action.
        </p>
        <label className="mt-4 block text-xs font-medium text-[#646a8a]">
          Logement
          <select
            value={bienNom}
            onChange={(e) => setBienNom(e.target.value)}
            className="mt-1 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-[#f8f9fc] px-3 text-sm text-[#151a33] outline-none focus:border-[#002fa7] focus:bg-white"
          >
            {biens.length === 0 && <option value="">Aucun logement</option>}
            {biens.map((b) => (
              <option key={b.id} value={b.nom}>
                {b.nom}
              </option>
            ))}
          </select>
        </label>
        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={() => setBienNom(biens[0]?.nom ?? "")}
            className="h-10 flex-1 rounded-[10px] border border-[#e3e6ef] bg-white text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={!bienNom.trim()}
            onClick={() => onAjouterBien(membre.id, bienNom.trim())}
            className="h-10 flex-1 rounded-[10px] bg-[#002fa7] text-sm font-semibold text-white hover:bg-[#002382] disabled:opacity-40"
          >
            Ajouter
          </button>
        </div>
      </section>
    </div>
  );
}
