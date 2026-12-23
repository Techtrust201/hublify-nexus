import { useState, type ReactNode } from "react";
import {
  DROITS_PAR_ROLE,
  ROLES_EQUIPE,
  roleParLabel,
  type DroitId,
  type RoleId,
  type RoleLabel,
} from "@/auth/permissions";
import { droitsPersonnalises } from "@/lib/gestionnaire-planning";
import { MODULES_DROITS_EQUIPE, type ModuleDroitEquipe } from "@/lib/equipe-maquette";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function basculerModuleDroits(
  selection: string[],
  roleId: RoleId,
  mod: ModuleDroitEquipe,
): string[] {
  const plafond = DROITS_PAR_ROLE[roleId];
  const droitsModule = mod.droits.filter((d) => plafond.includes(d));
  const actif = droitsModule.some((d) => selection.includes(d));
  const sansModule = selection.filter((id) => !droitsModule.includes(id as DroitId));
  return actif ? sansModule : [...sansModule, ...droitsModule];
}

export function DialogInviter({
  ouvert,
  onFermer,
  onInviter,
}: {
  ouvert: boolean;
  onFermer: () => void;
  onInviter: (payload: {
    prenom: string;
    nom: string;
    email: string;
    role: RoleLabel;
    affectation: string;
    droits: string[];
  }) => void;
}) {
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<RoleLabel>("Gestionnaire");
  const [affectation, setAffectation] = useState("");
  const [droits, setDroits] = useState<string[]>([...DROITS_PAR_ROLE.gestionnaire]);
  const [modeDroits, setModeDroits] = useState<"profil" | "personnalise">("profil");

  const reset = () => {
    setPrenom("");
    setNom("");
    setEmail("");
    setRole("Gestionnaire");
    setAffectation("");
    setDroits([...DROITS_PAR_ROLE.gestionnaire]);
    setModeDroits("profil");
  };

  const roleId = roleParLabel(role);

  return (
    <Dialog
      open={ouvert}
      onOpenChange={(o) => {
        if (!o) {
          reset();
          onFermer();
        }
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-[580px] gap-0 overflow-y-auto rounded-2xl border-[#e3e6ef] bg-white p-0 sm:rounded-2xl">
        <DialogHeader className="border-b border-[#e3e6ef] px-6 py-5">
          <DialogTitle className="text-lg font-bold tracking-tight text-[#151a33]">
            Inviter un membre
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs leading-relaxed text-[#646a8a]">
            Un lien personnel est envoyé par e-mail pour choisir son mot de passe. L'accès reste en
            attente tant qu'un administrateur ne l'a pas validé.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ label="Prénom *">
              <input
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                placeholder="Prénom"
                className={champClasse}
              />
            </Champ>
            <Champ label="Nom">
              <input
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Nom"
                className={champClasse}
              />
            </Champ>
          </div>
          <Champ label="E-mail *">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="prenom.nom@exemple.fr"
              className={champClasse}
            />
          </Champ>
          <div className="grid gap-4 sm:grid-cols-2">
            <Champ label="Rôle">
              <select
                value={role}
                onChange={(e) => {
                  const prochain = e.target.value as RoleLabel;
                  setRole(prochain);
                  setModeDroits("profil");
                  setDroits([...DROITS_PAR_ROLE[roleParLabel(prochain)]]);
                }}
                className={champClasse}
              >
                {ROLES_EQUIPE.map((r) => (
                  <option key={r.id}>{r.label}</option>
                ))}
              </select>
            </Champ>
            <Champ label="Affectation">
              <input
                value={affectation}
                onChange={(e) => setAffectation(e.target.value)}
                placeholder="Ex. Tous les logements"
                className={champClasse}
              />
            </Champ>
          </div>

          <div className="rounded-2xl border border-[#e3e6ef] bg-[#f8f9fc] p-4">
            <p className="mb-1 text-sm font-semibold text-[#151a33]">Modules accessibles</p>
            <p className="mb-3 text-xs text-[#646a8a]">
              Le rôle propose des droits par défaut, modifiables par module.
            </p>
            <ModeDroits
              mode={modeDroits}
              onProfil={() => {
                setModeDroits("profil");
                setDroits([...DROITS_PAR_ROLE[roleId]]);
              }}
              onPersonnalise={() => {
                setModeDroits("personnalise");
                setDroits([]);
              }}
            />
            <ListeDroits
              selection={droits}
              onToggleModule={(mod) =>
                setDroits((liste) => basculerModuleDroits(liste, roleId, mod))
              }
              mode={modeDroits}
              roleId={roleId}
            />
          </div>
        </div>

        <div className="flex gap-3 border-t border-[#e3e6ef] px-6 py-4">
          <button
            type="button"
            onClick={() => {
              reset();
              onFermer();
            }}
            className="h-10 flex-1 rounded-[10px] border border-[#e3e6ef] bg-white text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={!prenom.trim() || !email.trim()}
            onClick={() => {
              onInviter({
                prenom: prenom.trim(),
                nom: nom.trim(),
                email: email.trim(),
                role,
                affectation: affectation.trim() || "—",
                droits:
                  modeDroits === "personnalise"
                    ? droitsPersonnalises(roleId, droits)
                    : [...DROITS_PAR_ROLE[roleId]],
              });
              reset();
              onFermer();
            }}
            className="h-10 flex-1 rounded-[10px] bg-[#002fa7] text-sm font-semibold text-white hover:bg-[#002382] disabled:opacity-40"
          >
            Envoyer l'invitation
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ModeDroits({
  mode,
  onProfil,
  onPersonnalise,
  libelleProfil = "Par défaut",
}: {
  mode: "profil" | "personnalise";
  onProfil: () => void;
  onPersonnalise: () => void;
  libelleProfil?: string;
}) {
  return (
    <div className="mb-3 inline-flex rounded-[10px] border border-[#e3e6ef] bg-white p-0.5">
      {(
        [
          ["profil", libelleProfil, onProfil],
          ["personnalise", "Personnalisé", onPersonnalise],
        ] as const
      ).map(([id, label, onClick]) => (
        <button
          key={id}
          type="button"
          aria-pressed={mode === id}
          onClick={onClick}
          className={cn(
            "h-8 rounded-[8px] px-3 text-xs font-semibold transition-colors",
            mode === id ? "bg-[#002fa7] text-white" : "text-[#646a8a] hover:text-[#151a33]",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function ListeDroits({
  selection,
  onToggleModule,
  mode = "personnalise",
  roleId = "gestionnaire",
}: {
  selection: string[];
  onToggleModule: (mod: ModuleDroitEquipe) => void;
  mode?: "profil" | "personnalise";
  roleId?: RoleId;
}) {
  const plafond = DROITS_PAR_ROLE[roleId];

  return (
    <div className="space-y-2.5">
      {mode === "profil" && (
        <p className="text-xs text-[#646a8a]">
          Accès par défaut du rôle. Passez en « Personnalisé » pour ajuster module par module.
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {MODULES_DROITS_EQUIPE.map((mod) => {
          const droitsAutorises = mod.droits.filter((d) => plafond.includes(d));
          const autorise = droitsAutorises.length > 0;
          const coche =
            mode === "profil" ? autorise : droitsAutorises.some((d) => selection.includes(d));
          const lectureSeule = mode === "profil" || !autorise;

          return (
            <label
              key={mod.id}
              className={cn(
                "flex items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-sm transition-colors",
                coche
                  ? "border-[#c7d4f7] bg-white text-[#151a33]"
                  : "border-[#e3e6ef] bg-white/70 text-[#646a8a]",
                lectureSeule
                  ? "cursor-default opacity-80"
                  : "cursor-pointer hover:border-[#002fa7]/40",
              )}
            >
              <Checkbox
                checked={coche}
                disabled={lectureSeule}
                onCheckedChange={() => {
                  if (!lectureSeule) onToggleModule(mod);
                }}
              />
              <span className="font-medium leading-tight">{mod.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

const champClasse =
  "mt-1 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-[#f8f9fc] px-3 text-sm text-[#151a33] outline-none transition-colors placeholder:text-[#8b91ad] focus:border-[#002fa7] focus:bg-white";

function Champ({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-xs font-medium text-[#646a8a]">
      {label}
      {children}
    </label>
  );
}
