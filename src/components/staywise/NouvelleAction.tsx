import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { MissionMo1 } from "@/data/planning-mo1";

const MISSIONS: Array<{ label: string; type: MissionMo1["type"]; titre?: string }> = [
  { label: "Ménage", type: "Menage" },
  { label: "Check-in", type: "Check-in" },
  { label: "Check-out", type: "Check-out" },
  { label: "État des lieux", type: "Inventaire" },
  { label: "Inventaire logement", type: "Inventaire", titre: "Inventaire logement" },
  { label: "Inventaire mobilier", type: "Inventaire", titre: "Inventaire mobilier" },
  { label: "Autre prestation", type: "Maintenance" },
];

/**
 * Menu « + Nouvelle action » de la maquette. Chaque entrée ouvre une création
 * déjà réelle : réservation, baux, blocage de dates, ou la fenêtre de mission.
 */
export function NouvelleAction({
  ouvert,
  onFermer,
  biens,
  date,
  onMission,
}: {
  ouvert: boolean;
  onFermer: () => void;
  biens: Array<{ id: string; nom: string }>;
  date: string;
  onMission: (choix: {
    bienId: string;
    date: string;
    dateFin: string;
    type: MissionMo1["type"];
    titre: string;
  }) => void;
}) {
  const navigate = useNavigate();
  const [bienId, setBienId] = useState(biens[0]?.id ?? "");
  const [du, setDu] = useState(date);
  const [au, setAu] = useState(date);
  const premier = biens[0]?.id ?? "";
  const logement = bienId || premier;

  useEffect(() => {
    if (!ouvert) return;
    setBienId(premier);
    setDu(date);
    setAu(date);
  }, [ouvert, date, premier]);

  const mission = (type: MissionMo1["type"], titre = "") => {
    onFermer();
    onMission({ bienId: logement, date: du || date, dateFin: au || du || date, type, titre });
  };

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="max-w-[560px] rounded-2xl p-[22px] shadow-[0_20px_60px_rgba(0,0,0,0.3)]">
        <DialogTitle className="text-lg font-bold text-[#151a33]">Nouvelle action</DialogTitle>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <label className="block text-xs text-[#646a8a]">
            Logement
            <select
              value={logement}
              onChange={(e) => setBienId(e.target.value)}
              className="mt-1 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-2 text-sm text-[#151a33]"
            >
              {biens.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nom}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[#646a8a]">
            Du
            <input
              type="date"
              value={du}
              onChange={(e) => setDu(e.target.value)}
              className="mt-1 h-10 rounded-[10px] border border-[#e3e6ef] px-2 text-sm"
            />
          </label>
          <label className="block text-xs text-[#646a8a]">
            Au
            <input
              type="date"
              value={au}
              onChange={(e) => setAu(e.target.value)}
              className="mt-1 h-10 rounded-[10px] border border-[#e3e6ef] px-2 text-sm"
            />
          </label>
        </div>
        <Groupe titre="Location">
          <Entree
            label="Réservation"
            detail="Séjour courte durée, à partir du 1 déc.."
            onClick={() => {
              onFermer();
              void navigate({
                to: "/reservations/nouveau",
                search: {
                  ...(logement ? { bien: logement } : {}),
                  ...(du ? { arrivee: du } : {}),
                },
              });
            }}
          />
          <Entree
            label="Bail"
            detail="Location longue durée pour un locataire."
            onClick={() => {
              onFermer();
              void navigate({ to: "/outils/baux" });
            }}
          />
        </Groupe>
        <Groupe titre="Disponibilité">
          <Entree
            label="Bloquer des dates"
            detail="Usage du propriétaire, travaux…"
            onClick={() => {
              onFermer();
              void navigate({ to: "/outils/vue-annuelle" });
            }}
          />
        </Groupe>
        <Groupe titre="Mission">
          {MISSIONS.map((m) => (
            <Entree key={m.label} label={m.label} onClick={() => mission(m.type, m.titre ?? "")} />
          ))}
        </Groupe>
        <Groupe titre="Note et alerte">
          <Entree
            label="Note avec alerte"
            detail="Une action à planifier, rappelée à la date choisie et partagée avec un team mate."
            onClick={() => mission("Maintenance", "Note")}
          />
        </Groupe>
      </DialogContent>
    </Dialog>
  );
}

function Groupe({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <p className="text-xs font-bold uppercase tracking-wide text-[#646a8a]">{titre}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Entree({
  label,
  detail,
  onClick,
}: {
  label: string;
  detail?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-[10px] border border-[#e3e6ef] bg-[#eff1f7] px-3 py-2 text-left text-sm text-[#151a33] hover:bg-white"
    >
      <span className="block font-semibold">{label}</span>
      {detail ? <span className="block text-xs text-[#646a8a]">{detail}</span> : null}
    </button>
  );
}
