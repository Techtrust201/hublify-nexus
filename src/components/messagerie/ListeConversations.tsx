import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Home,
  Plane,
  Trash2,
  Users,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { Conversation, SectionConversation, TypeInterlocuteur } from "@/data/messagerie-mo1";

const ICONE_TYPE: Record<TypeInterlocuteur, typeof Plane> = {
  voyageur: Plane,
  locataire: Home,
  prestataire: Wrench,
  team: Users,
};

const SECTIONS: { id: SectionConversation; label: string; vide: string }[] = [
  { id: "inbox", label: "Résidents", vide: "Aucune conversation." },
  {
    id: "prospections",
    label: "Mes prospects",
    vide: "Aucun prospect : les demandes de bail et de location reçues arrivent ici.",
  },
  { id: "prestataires", label: "Mes prestataires", vide: "Aucun prestataire contacté." },
  { id: "team", label: "Team mate", vide: "Aucune conversation d’équipe." },
];

function LigneConversation({
  conversation,
  active,
  modeSelection,
  cochee,
  onToggleCoche,
  onSelect,
}: {
  conversation: Conversation;
  active: boolean;
  modeSelection: boolean;
  cochee: boolean;
  onToggleCoche: () => void;
  onSelect: () => void;
}) {
  const Icone = ICONE_TYPE[conversation.type];
  return (
    <div className={cn("flex items-stretch border-b border-[#eef1f8]", active && "bg-[#eef3ff]")}>
      {modeSelection && (
        <label className="flex cursor-pointer items-center pl-2.5 pr-1">
          <input
            type="checkbox"
            checked={cochee}
            onChange={onToggleCoche}
            aria-label={`Sélectionner la conversation avec ${conversation.nom}`}
          />
        </label>
      )}
      <button
        type="button"
        onClick={onSelect}
        aria-current={active ? "true" : undefined}
        className="relative flex min-h-11 min-w-0 flex-1 cursor-pointer gap-2.5 px-3 py-2.5 text-left hover:bg-[#f6f8fd]"
      >
        <span className="relative mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#eef2fb] text-[11px] font-bold text-[#0f172a]">
          {conversation.nonLu && (
            <span
              className="absolute -left-0.5 -top-0.5 size-2.5 rounded-full border-2 border-white bg-[#002fa7]"
              aria-hidden
            />
          )}
          {conversation.initiales}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1">
            <span className="truncate text-[13px] font-semibold text-[#0f172a]">
              {conversation.nom}
            </span>
            <Icone className="size-2.5 shrink-0 text-[#667085]" aria-hidden />
            <span className="sr-only">{conversation.nonLu ? "Non lu. " : ""}</span>
            <span className="ml-auto shrink-0 text-[10.5px] text-[#667085]">
              {conversation.ilYa}
            </span>
          </span>
          <span className="mt-0.5 line-clamp-1 block text-[11.5px] leading-snug text-[#667085]">
            {conversation.extrait}
          </span>
        </span>
      </button>
    </div>
  );
}

export function ListeConversations({
  conversations,
  selectionId,
  recherche,
  onSelection,
  sectionsOuvertes,
  onToggleSection,
  onSupprimerMultiple,
  className,
}: {
  conversations: Conversation[];
  selectionId: string | undefined;
  recherche: string;
  onSelection: (id: string) => void;
  sectionsOuvertes: Record<SectionConversation, boolean>;
  onToggleSection: (s: SectionConversation) => void;
  onSupprimerMultiple?: (ids: string[]) => void;
  className?: string;
}) {
  const [modeSelection, setModeSelection] = useState(false);
  const [coches, setCoches] = useState<string[]>([]);
  const [confirmerSuppr, setConfirmerSuppr] = useState(false);

  const toutCoche = conversations.length > 0 && conversations.every((c) => coches.includes(c.id));

  const toggleCoche = (id: string) => {
    setCoches((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <aside
      aria-label="Conversations"
      className={cn(
        "flex min-h-0 flex-col border-b border-[#e3e7f0] lg:w-[290px] lg:shrink-0 lg:border-b-0 lg:border-r",
        className,
      )}
    >
      {onSupprimerMultiple && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#eef1f8] px-3 py-2">
          {modeSelection ? (
            <>
              <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-[#0f172a]">
                <input
                  type="checkbox"
                  checked={toutCoche}
                  onChange={() => setCoches(toutCoche ? [] : conversations.map((c) => c.id))}
                />
                Tout
              </label>
              <span className="text-[11.5px] text-[#667085]">{coches.length} sél.</span>
              <span className="flex-1" />
              {confirmerSuppr ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onSupprimerMultiple(coches);
                      setCoches([]);
                      setConfirmerSuppr(false);
                      setModeSelection(false);
                    }}
                    className="cursor-pointer rounded-[8px] border-0 bg-[#b42318] px-2.5 py-1 text-[11.5px] font-semibold text-white"
                  >
                    Confirmer
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmerSuppr(false)}
                    className="cursor-pointer rounded-[8px] border border-[#e3e7f0] bg-white px-2 py-1 text-[11.5px] text-[#0f172a]"
                  >
                    Annuler
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={coches.length === 0}
                  onClick={() => setConfirmerSuppr(true)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-[#f1b4ae] bg-white px-2 py-1 text-[11.5px] font-semibold text-[#b42318] disabled:opacity-40"
                >
                  <Trash2 className="size-3" /> Supprimer
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setModeSelection(false);
                  setCoches([]);
                  setConfirmerSuppr(false);
                }}
                className="cursor-pointer rounded-[8px] border border-[#e3e7f0] bg-white px-2 py-1 text-[11.5px] font-semibold text-[#0f172a]"
              >
                Terminer
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setModeSelection(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#e3e7f0] bg-white px-2.5 py-1 text-[12px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]"
            >
              <CheckSquare className="size-3.5 text-[#646a8a]" aria-hidden />
              Sélectionner pour supprimer
            </button>
          )}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {conversations.length === 0 && recherche.trim() ? (
          <p className="px-4 py-10 text-center text-sm text-[#667085]">
            Aucune conversation pour cette recherche.
          </p>
        ) : (
          SECTIONS.map((s) => {
            const items = conversations.filter((c) => c.section === s.id);
            if (items.length === 0 && recherche.trim()) return null;
            const aNonLu = items.some((c) => c.nonLu);
            const ouverte = sectionsOuvertes[s.id];
            return (
              <div key={s.id}>
                <button
                  type="button"
                  onClick={() => onToggleSection(s.id)}
                  aria-expanded={ouverte}
                  className="flex min-h-10 w-full cursor-pointer items-center justify-between border-b border-[#eef1f8] bg-[#fafbfe] px-3 py-2 text-[12px] font-bold text-[#0f172a]"
                >
                  <span className="flex items-center gap-1.5">
                    {s.label}
                    {aNonLu && <span className="size-2 rounded-full bg-[#002fa7]" aria-hidden />}
                  </span>
                  {ouverte ? (
                    <ChevronDown className="size-3.5 text-[#667085]" />
                  ) : (
                    <ChevronRight className="size-3.5 text-[#667085]" />
                  )}
                </button>
                {ouverte &&
                  (items.length > 0 ? (
                    items.map((c) => (
                      <LigneConversation
                        key={c.id}
                        conversation={c}
                        active={selectionId === c.id}
                        modeSelection={modeSelection}
                        cochee={coches.includes(c.id)}
                        onToggleCoche={() => toggleCoche(c.id)}
                        onSelect={() => onSelection(c.id)}
                      />
                    ))
                  ) : (
                    <p className="m-0 border-b border-[#eef1f8] px-3 py-2.5 text-[12px] text-[#667085]">
                      {s.vide}
                    </p>
                  ))}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
