import { useNavigate } from "@tanstack/react-router";
import { CalendarDays, CalendarOff, FileText, KeyRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { MissionMo1 } from "@/data/planning-mo1";

const MISSIONS: Array<{
  label: string;
  type: MissionMo1["type"];
  titre?: string;
  fond: string;
}> = [
  { label: "Ménage", type: "Menage", fond: "#e9e5fb" },
  { label: "Check-in", type: "Check-in", fond: "#e3f6e7" },
  { label: "Check-out", type: "Check-out", fond: "#fff1d6" },
  { label: "État des lieux", type: "Inventaire", fond: "#e0e7ff" },
  { label: "Inventaire logement", type: "Inventaire", titre: "Inventaire logement", fond: "#e6f0f2" },
  { label: "Inventaire mobilier", type: "Inventaire", titre: "Inventaire mobilier", fond: "#efece6" },
  { label: "Autre prestation", type: "Maintenance", fond: "#fde3df" },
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
      <DialogContent
        masquerFermeture
        className="max-w-[560px] gap-0 rounded-2xl p-[22px] shadow-[0_20px_60px_rgba(0,0,0,0.3)]"
      >
        <DialogClose
          aria-label="Fermer"
          className="absolute right-3 top-3 grid size-10 place-items-center rounded-[10px] bg-[#eff1f7] text-[20px] leading-none text-[#151a33]"
        >
          ×
        </DialogClose>
        <DialogTitle className="pr-12 text-[22px] font-bold text-[#151a33]">
          Nouvelle action
        </DialogTitle>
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
        <Groupe titre="Location" colonnes={2}>
          <Carte
            pri
            icone={<CalendarDays className="size-[18px]" strokeWidth={1.8} />}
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
          <Carte
            pri
            icone={<KeyRound className="size-[18px]" strokeWidth={1.8} />}
            label="Bail"
            detail="Location longue durée pour un locataire."
            onClick={() => {
              onFermer();
              void navigate({ to: "/outils/baux" });
            }}
          />
        </Groupe>
        <Groupe titre="Disponibilité" colonnes={1}>
          <Carte
            icone={<CalendarOff className="size-[18px]" strokeWidth={1.8} />}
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
            <Pastille
              key={m.label}
              label={m.label}
              fond={m.fond}
              onClick={() => mission(m.type, m.titre ?? "")}
            />
          ))}
        </Groupe>
        <Groupe titre="Note et alerte" colonnes={1}>
          <Carte
            icone={<FileText className="size-[18px]" strokeWidth={1.8} />}
            label="Note avec alerte"
            detail="Une action à planifier, rappelée à la date choisie et partagée avec un team mate."
            onClick={() => mission("Maintenance", "Note")}
          />
        </Groupe>
      </DialogContent>
    </Dialog>
  );
}

function Groupe({
  titre,
  colonnes,
  children,
}: {
  titre: string;
  colonnes?: 1 | 2;
  children: ReactNode;
}) {
  return (
    <div className="mt-4">
      <p className="text-xs font-bold text-[#646a8a]">{titre}</p>
      <div
        className={
          colonnes === 2
            ? "mt-2 grid gap-2.5 sm:grid-cols-2"
            : colonnes === 1
              ? "mt-2 grid gap-2.5"
              : "mt-2 flex flex-wrap gap-2"
        }
      >
        {children}
      </div>
    </div>
  );
}

function Carte({
  label,
  detail,
  icone,
  pri,
  onClick,
}: {
  label: string;
  detail: string;
  icone: ReactNode;
  pri?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        pri
          ? "flex w-full items-start gap-3 rounded-xl border-2 border-[#1d2fa0] bg-[#f1f3ff] p-3.5 text-left text-[15px] text-[#151a33] hover:border-[#2c45d1]"
          : "flex w-full items-start gap-3 rounded-xl border border-[#e3e6ef] bg-white p-3.5 text-left text-[15px] text-[#151a33] hover:border-[#2c45d1]"
      }
    >
      <span
        className={
          pri
            ? "grid size-10 shrink-0 place-items-center rounded-full bg-[#1d2fa0] text-white"
            : "grid size-10 shrink-0 place-items-center rounded-full bg-[#eff1f7] text-[#1d2fa0]"
        }
      >
        {icone}
      </span>
      <span className="min-w-0">
        <b className="block font-semibold">{label}</b>
        <small className="mt-0.5 block text-xs font-normal text-[#646a8a]">{detail}</small>
      </span>
    </button>
  );
}

function Pastille({
  label,
  fond,
  onClick,
}: {
  label: string;
  fond: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ backgroundColor: fond }}
      className="rounded-[10px] border border-[#e3e6ef] px-3.5 py-[9px] text-sm font-semibold text-[#151a33] hover:outline hover:outline-2 hover:outline-[#2c45d1]"
    >
      {label}
    </button>
  );
}
