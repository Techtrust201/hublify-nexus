import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { RetourMissionRecue } from "@/data/missions-recues-client";
import {
  creneauEnConflit,
  genererCreneauxMission,
  type ActionMissionAcceptee,
  type CreneauOccupe,
  type MissionRecue,
} from "@/lib/missions-recues";
import { cn } from "@/lib/utils";

const principal =
  "cursor-pointer rounded-[8px] border-0 bg-[#002fa7] px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#002382] disabled:opacity-50";
const secondaire =
  "cursor-pointer rounded-[8px] border border-[#e3e7f0] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd] disabled:opacity-50";

const carte =
  "min-h-[36px] whitespace-nowrap rounded-[10px] text-[13px] font-bold leading-[1.5] text-[#151a33]";
const cartePrincipal = "!text-white";

export function ActionsMissionAcceptee({
  mission: m,
  occupes,
  agir,
  notifier,
}: {
  mission: MissionRecue;
  occupes: CreneauOccupe[];
  agir: (id: string, action: ActionMissionAcceptee, heure?: string) => Promise<RetourMissionRecue>;
  notifier: (message: string) => void;
}) {
  const [dialogue, setDialogue] = useState<"horaire" | "annuler" | null>(null);
  const [heure, setHeure] = useState(m.heureChoisie ?? "");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  const executer = async (action: ActionMissionAcceptee) => {
    if (envoi) return;
    if (action === "horaire") {
      const c = creneauEnConflit(occupes, heure, m.dureeMin);
      if (!heure || c) {
        setErreur(
          c
            ? "Ce créneau chevauche une autre mission : " + c.titre + "."
            : "Choisissez un horaire.",
        );
        return;
      }
    }
    setEnvoi(true);
    setErreur("");
    try {
      const r = await agir(m.id, action, action === "horaire" ? heure : undefined);
      if (!r.ok) {
        if (dialogue) setErreur(r.message);
        else notifier(r.message);
        return;
      }
      setDialogue(null);
      notifier(
        {
          commencer: "Mission commencée.",
          terminer: "Mission terminée.",
          horaire: "Horaire de la mission modifié.",
          annuler: "Mission annulée.",
        }[action],
      );
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={envoi}
        className={cn(principal, carte, cartePrincipal)}
        onClick={() => void executer(m.commenceeLe ? "terminer" : "commencer")}
      >
        {m.commenceeLe ? "Terminer la mission" : "Commencer la mission"}
      </button>
      {!m.commenceeLe ? (
        <button
          type="button"
          disabled={envoi}
          className={cn(secondaire, carte)}
          onClick={() => {
            setHeure(m.heureChoisie ?? "");
            setErreur("");
            setDialogue("horaire");
          }}
        >
          Modifier l’horaire
        </button>
      ) : null}
      <button
        type="button"
        disabled={envoi}
        className={cn(secondaire, carte)}
        onClick={() => {
          setErreur("");
          setDialogue("annuler");
        }}
      >
        Annuler la mission
      </button>
      <Dialog
        open={dialogue !== null}
        onOpenChange={(o) => {
          if (!o && !envoi) setDialogue(null);
        }}
      >
        <DialogContent>
          <DialogTitle>
            {dialogue === "horaire" ? "Modifier l’horaire" : "Annuler la mission ?"}
          </DialogTitle>
          <DialogDescription>
            {m.typeMission} · {m.logement}
            {dialogue === "annuler"
              ? " — la mission sera marquée comme annulée."
              : " — choisissez votre nouvelle heure de début."}
          </DialogDescription>
          {dialogue === "horaire" ? (
            <div className="flex flex-wrap gap-2">
              {genererCreneauxMission(m.plageDebut, m.plageFin, m.dureeMin).map((h) => {
                const c = creneauEnConflit(occupes, h, m.dureeMin);
                return (
                  <button
                    key={h}
                    type="button"
                    disabled={Boolean(c) || envoi}
                    aria-pressed={heure === h}
                    title={c ? "Chevauche : " + c.titre : undefined}
                    onClick={() => {
                      setHeure(h);
                      setErreur("");
                    }}
                    className={cn(
                      "rounded-full border px-3 py-1 text-[12.5px] font-semibold",
                      heure === h
                        ? "border-[#002fa7] bg-[#002fa7] text-white"
                        : "border-[#e3e7f0] bg-white text-[#0f172a]",
                      c && "cursor-not-allowed bg-[#f4f6fb] text-[#98a2b3] line-through",
                    )}
                  >
                    {h}
                  </button>
                );
              })}
            </div>
          ) : null}
          {erreur ? (
            <p role="alert" className="text-sm text-[#b42318]">
              {erreur}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={envoi}
              className={secondaire}
              onClick={() => setDialogue(null)}
            >
              {dialogue === "annuler" ? "Garder la mission" : "Annuler la modification"}
            </button>
            <button
              type="button"
              disabled={envoi || (dialogue === "horaire" && !heure)}
              className={principal}
              onClick={() => dialogue && void executer(dialogue)}
            >
              {dialogue === "horaire" ? "Enregistrer l’horaire" : "Annuler la mission"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
