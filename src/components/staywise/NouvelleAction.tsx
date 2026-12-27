import { Link, useNavigate } from "@tanstack/react-router";
import { Bell, Home, Lock, Users } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { MissionMo1 } from "@/data/planning-mo1";
import { ModalNouvelleReservation } from "@/components/reservations/ModalNouvelleReservation";
import { useDroit } from "@/auth/auth-context";
import { jourCourt, nbJoursPlage } from "@/lib/selection-plage";

const MISSIONS: Array<{
  label: string;
  type: MissionMo1["type"];
  titre?: string;
  fond: string;
  /** Ouvre l'assistant mission en étapes (P6) quand il est branché. */
  assistant?: boolean;
}> = [
  { label: "Ménage", type: "Menage", fond: "#e9e5fb", assistant: true },
  { label: "Check-in", type: "Check-in", fond: "#d9f0de" },
  { label: "Check-out", type: "Check-out", fond: "#e6e9cf" },
  { label: "État des lieux", type: "Inventaire", fond: "#dbe5fe" },
  {
    label: "Inventaire logement",
    type: "Inventaire",
    titre: "Inventaire logement",
    fond: "#dbe5fe",
  },
  {
    label: "Inventaire mobilier",
    type: "Inventaire",
    titre: "Inventaire mobilier",
    fond: "#dbe5fe",
  },
  { label: "Autre prestation", type: "Maintenance", fond: "#fdedcc", assistant: true },
];

/** Lendemain d'une date ISO : la nuit du dernier jour sélectionné se termine le matin suivant. */
function lendemain(iso: string) {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Menu « + Nouvelle action » de la maquette. Chaque entrée ouvre une création
 * déjà réelle : réservation, baux, blocage de dates, ou la fenêtre de mission.
 *
 * Ouvert depuis une sélection du planning, il reçoit le logement et la plage
 * (début et fin inclus) : rien n'est à ressaisir.
 */
export function NouvelleAction({
  ouvert,
  onFermer,
  biens,
  date,
  dateFin,
  bienId: bienInitial,
  droits = { reservations: true, missions: true },
  estBloque,
  onBloquer,
  onDemanderBlocage,
  onEvenement,
  onMission,
  onAssistantMission,
}: {
  ouvert: boolean;
  onFermer: () => void;
  biens: Array<{ id: string; nom: string }>;
  date: string;
  /** Dernier jour sélectionné (inclus). Par défaut, le même jour que `date`. */
  dateFin?: string | undefined;
  /** Logement de la ligne sélectionnée. Par défaut, le premier logement. */
  bienId?: string | undefined;
  droits?: { reservations: boolean; missions: boolean };
  /** Vrai si tous les jours de la plage sont déjà bloqués pour ce logement. */
  estBloque?: (bienId: string, debut: string, fin: string) => boolean;
  /**
   * Déblocage direct sur le planning (comme l'ancien choix par case), quand toute
   * la plage est déjà bloquée. La carte « Bloquer … » n'utilise plus ce rappel.
   */
  onBloquer?: (choix: { bienId: string; debut: string; fin: string; debloquer: boolean }) => void;
  /**
   * Carte « Bloquer du … au … » (P2b) : ouvre la fenêtre « Bloquer des dates »,
   * pré-remplie avec le logement et les dates. Elle ne mène plus à la vue annuelle.
   */
  onDemanderBlocage?: (choix: { bienId: string; debut: string; fin: string }) => void;
  /**
   * Carte « Note avec alerte » de la maquette : ouvre la création d'une note ou
   * d'un événement (ancien choix par case du planning), dates et logement pré-remplis.
   * Sans ce rappel, la carte ouvre une mission « Note », comme avant.
   */
  onEvenement?: (choix: { bienId: string; debut: string; fin: string }) => void;
  onMission: (choix: {
    bienId: string;
    date: string;
    dateFin: string;
    type: MissionMo1["type"];
    titre: string;
  }) => void;
  /**
   * « Autre prestation » (P6) : ouvre l'assistant « Configurer la mission » en étapes, logement
   * et dates pré-remplis. Sans ce rappel, la carte ouvre la fenêtre « Créer une Mission », comme avant.
   */
  onAssistantMission?: (choix: {
    bienId: string;
    debut: string;
    fin: string;
    type?: MissionMo1["type"];
  }) => void;
}) {
  const navigate = useNavigate();
  const peutCreerReservation = useDroit("mod-reservations");
  const [nouvelleReservation, setNouvelleReservation] = useState<{
    bienId?: string | undefined;
    arrivee: string;
    depart?: string | undefined;
  } | null>(null);
  const premier = biens[0]?.id ?? "";
  const initial = bienInitial && biens.some((b) => b.id === bienInitial) ? bienInitial : premier;
  const finInitiale = dateFin && dateFin >= date ? dateFin : date;
  const [bienId, setBienId] = useState(initial);
  const [du, setDu] = useState(date);
  const [au, setAu] = useState(finInitiale);
  const logement = bienId || premier;

  useEffect(() => {
    if (!ouvert) return;
    setBienId(initial);
    setDu(date);
    setAu(finInitiale);
  }, [ouvert, date, finInitiale, initial]);

  const debut = du || date;
  const fin = au && au >= debut ? au : debut;
  const plage = { debut, fin };
  const nbJours = nbJoursPlage(plage);
  const plusieurs = nbJours > 1;
  const bloque = Boolean(onBloquer && estBloque?.(logement, debut, fin));

  const mission = (type: MissionMo1["type"], titre = "") => {
    onFermer();
    onMission({ bienId: logement, date: debut, dateFin: fin, type, titre });
  };

  return (
    <>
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
          {biens.length === 0 ? (
            <div className="mt-4 rounded-[12px] border border-[#e3e6ef] bg-[#f7f8fc] p-5 text-center">
              <p className="text-[15px] font-bold text-[#151a33]">Ajoutez d'abord un logement</p>
              <p className="mt-1 text-[13.5px] text-[#646a8a]">
                Vous devez enregistrer au moins un bien dans votre patrimoine avant d'effectuer
                cette action.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => onFermer()}
                  className="inline-flex h-10 items-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-[13.5px] font-semibold text-[#151a33] hover:bg-[#f6f7fb]"
                >
                  Fermer
                </button>
                <Link
                  to="/patrimoines"
                  onClick={() => onFermer()}
                  className="inline-flex h-10 items-center rounded-[10px] bg-[#002fa7] px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#00268a]"
                >
                  Aller dans Patrimoine
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                <label className="flex flex-col gap-1 text-xs font-semibold text-[#646a8a]">
                  Logement
                  <select
                    value={logement}
                    onChange={(e) => setBienId(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 text-sm font-normal text-[#151a33]"
                  >
                    {biens.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nom}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[#646a8a]">
                  Du
                  <input
                    type="date"
                    value={du}
                    onChange={(e) => {
                      setDu(e.target.value);
                      if (au && e.target.value && au < e.target.value) setAu(e.target.value);
                    }}
                    className="h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 text-sm font-normal text-[#151a33]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-[#646a8a]">
                  Au
                  <input
                    type="date"
                    value={au}
                    min={du || undefined}
                    onChange={(e) => setAu(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 text-sm font-normal text-[#151a33]"
                  />
                </label>
              </div>
              {plusieurs ? (
                <p
                  data-testid="nouvelle-action-periode"
                  className="mt-2 inline-flex w-fit rounded-full bg-[#e8ebff] px-2.5 py-1 text-[11px] font-semibold text-[#1d2fa0]"
                >
                  Période de {nbJours} jours sélectionnée
                </p>
              ) : null}
              {droits.reservations ? (
                <>
                  <Groupe titre="Location" colonnes={2}>
                    <Carte
                      pri
                      icone={<Users className="size-[18px]" strokeWidth={1.8} />}
                      label="Réservation"
                      detail={
                        plusieurs
                          ? `Séjour du ${jourCourt(debut)} au ${jourCourt(lendemain(fin))} (${nbJours} nuits).`
                          : `Séjour courte durée, à partir du ${jourCourt(debut)}.`
                      }
                      onClick={() => {
                        onFermer();
                        if (!peutCreerReservation) return;
                        setNouvelleReservation({
                          bienId: logement || undefined,
                          arrivee: debut,
                          ...(fin > debut ? { depart: lendemain(fin) } : {}),
                        });
                      }}
                    />
                    <Carte
                      icone={<Home className="size-[18px]" strokeWidth={1.8} />}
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
                      enLigne
                      icone={<Lock className="size-[18px]" strokeWidth={1.8} />}
                      label={
                        bloque
                          ? plusieurs
                            ? `Débloquer du ${jourCourt(debut)} au ${jourCourt(fin)}`
                            : `Débloquer le ${jourCourt(debut)}`
                          : plusieurs
                            ? `Bloquer du ${jourCourt(debut)} au ${jourCourt(fin)}`
                            : "Bloquer des dates"
                      }
                      detail={
                        bloque
                          ? "Les dates redeviennent réservables."
                          : "Usage du propriétaire, travaux…"
                      }
                      onClick={() => {
                        onFermer();
                        if (bloque && onBloquer) {
                          onBloquer({ bienId: logement, debut, fin, debloquer: true });
                          return;
                        }
                        onDemanderBlocage?.({ bienId: logement, debut, fin });
                      }}
                    />
                  </Groupe>
                </>
              ) : null}
              {droits.missions ? (
                <>
                  <Groupe titre="Mission">
                    {MISSIONS.map((m) => (
                      <Pastille
                        key={m.label}
                        label={m.label}
                        fond={m.fond}
                        onClick={() => {
                          if (m.assistant && onAssistantMission) {
                            onFermer();
                            onAssistantMission({ bienId: logement, debut, fin, type: m.type });
                            return;
                          }
                          mission(m.type, m.titre ?? "");
                        }}
                      />
                    ))}
                  </Groupe>
                  <Groupe titre="Note et alerte" colonnes={1}>
                    <Carte
                      icone={<Bell className="size-[18px]" strokeWidth={1.8} />}
                      label="Note avec alerte"
                      detail="Une action à planifier, rappelée à la date choisie et partagée avec un team mate."
                      onClick={() => {
                        if (onEvenement) {
                          onFermer();
                          onEvenement({ bienId: logement, debut, fin });
                          return;
                        }
                        mission("Maintenance", "Note");
                      }}
                    />
                  </Groupe>
                </>
              ) : null}
            </>
          )}
        </DialogContent>
      </Dialog>
      {nouvelleReservation && peutCreerReservation && droits.reservations ? (
        <ModalNouvelleReservation
          ouvert
          initial={nouvelleReservation}
          onOpenChange={(o) => {
            if (!o) setNouvelleReservation(null);
          }}
        />
      ) : null}
    </>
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
  enLigne,
  onClick,
}: {
  label: string;
  detail: string;
  icone: ReactNode;
  pri?: boolean;
  enLigne?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        pri
          ? "flex w-full items-start gap-3 rounded-xl border-2 border-[#002fa7] bg-[#f1f5ff] p-3.5 text-left text-[15px] text-[#151a33] hover:border-[#1d46c4]"
          : enLigne
            ? "flex w-full items-center gap-3 rounded-xl border border-[#e3e6ef] bg-white p-3.5 text-left text-[15px] text-[#151a33] hover:border-[#1d46c4]"
            : "flex w-full items-start gap-3 rounded-xl border border-[#e3e6ef] bg-white p-3.5 text-left text-[15px] text-[#151a33] hover:border-[#1d46c4]"
      }
    >
      <span
        className={
          pri
            ? "grid size-10 shrink-0 place-items-center rounded-full bg-[#002fa7] text-white"
            : "grid size-10 shrink-0 place-items-center rounded-full bg-[#eff1f7] text-[#002fa7]"
        }
      >
        {icone}
      </span>
      {enLigne ? (
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <b className="shrink-0 font-semibold">{label}</b>
          <small className="min-w-0 truncate text-xs font-normal text-[#646a8a]">{detail}</small>
        </span>
      ) : (
        <span className="min-w-0">
          <b className="block font-semibold">{label}</b>
          <small className="mt-0.5 block text-xs font-normal text-[#646a8a]">{detail}</small>
        </span>
      )}
    </button>
  );
}

function Pastille({ label, fond, onClick }: { label: string; fond: string; onClick: () => void }) {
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
