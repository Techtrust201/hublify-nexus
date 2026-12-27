import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useMissionsRecues } from "@/data/missions-recues-client";
import { ActionsMissionAcceptee } from "@/components/team/ActionsMissionAcceptee";
import { useSession } from "@/data/session";
import {
  compterMissionsArchivables,
  creneauEnConflit,
  dateDuJourMissions,
  formaterDateCourteMission,
  formaterDateLongueMission,
  formaterDureeMission,
  genererCreneauxMission,
  heureEnMinutes,
  initialesOrg,
  minutesEnHeure,
  statutMissionRecue,
  type CreneauOccupe,
  type EquipeExterne,
  type MissionRecue,
} from "@/lib/missions-recues";
import { NOM_APP } from "@/components/marque/marque-hucasa";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/missions-recues")({
  component: MissionsRecuesPage,
});

const INFO_NON_REMUNERE =
  "Les team mates ne sont pas rémunérés via " +
  NOM_APP +
  ". Pour rémunérer une personne, inscrivez-la comme prestataire : elle pourra alors recevoir des missions payées, émettre ses factures et être réglée.";

function decalerJour(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(y, m - 1, d + delta);
  return dateDuJourMissions(dt);
}

function MissionsRecuesPage() {
  const navigate = useNavigate();
  const session = useSession();
  const {
    equipes,
    missions,
    charge,
    accepter,
    agir,
    refuser,
    archiver,
    archiverTerminees,
    quitterEquipe,
  } = useMissionsRecues();

  const aujourdhui = useMemo(() => dateDuJourMissions(), []);
  const [onglet, setOnglet] = useState<"cours" | "archives">("cours");
  const [creneauxChoisis, setCreneauxChoisis] = useState<Record<string, string>>({});
  const [messageToast, setMessageToast] = useState<string | null>(null);
  const [dateCalendrier, setDateCalendrier] = useState<string | null>(null);
  const [equipeDroits, setEquipeDroits] = useState<EquipeExterne | null>(null);
  const [equipeQuitter, setEquipeQuitter] = useState<EquipeExterne | null>(null);
  const [enCoursAction, setEnCoursAction] = useState<string | null>(null);

  const afficherToast = (msg: string) => {
    setMessageToast(msg);
    window.setTimeout(() => {
      setMessageToast((actuel) => (actuel === msg ? null : actuel));
    }, 3200);
  };

  const nbArchives = useMemo(() => missions.filter((m) => m.archivee).length, [missions]);
  const nbArchivables = useMemo(
    () => compterMissionsArchivables(missions, aujourdhui),
    [missions, aujourdhui],
  );

  const liste = useMemo(() => {
    const ar = onglet === "archives";
    return missions.filter((m) => m.archivee === ar);
  }, [missions, onglet]);

  const creneauxOccupesPourDate = (dateIso: string, saufId?: string): CreneauOccupe[] => {
    const externes: CreneauOccupe[] = missions
      .filter(
        (m) => m.id !== saufId && m.statut === "acc" && m.dateMission === dateIso && m.heureChoisie,
      )
      .map((m) => ({
        debut: m.heureChoisie!,
        fin: minutesEnHeure(heureEnMinutes(m.heureChoisie!) + m.dureeMin),
        titre: m.typeMission + " · " + m.logement,
      }));
    const internes: CreneauOccupe[] = session.missions
      .filter((m) => m.date === dateIso && Boolean(m.heure))
      .map((m) => ({
        debut: m.heure,
        fin: minutesEnHeure(heureEnMinutes(m.heure) + 90),
        titre: m.titre,
      }));
    return [...internes, ...externes];
  };

  const gererAccepter = async (m: MissionRecue) => {
    const heure = creneauxChoisis[m.id];
    if (!heure) {
      afficherToast("Choisissez votre heure de début avant d’accepter.");
      return;
    }
    setEnCoursAction(m.id);
    const r = await accepter(m.id, heure);
    setEnCoursAction(null);
    if (r.ok) {
      afficherToast("Mission acceptée · " + m.gestionnaire + " est prévenue.");
    } else {
      afficherToast(r.message);
    }
  };

  const gererRefuser = async (m: MissionRecue) => {
    setEnCoursAction(m.id);
    const r = await refuser(m.id);
    setEnCoursAction(null);
    if (r.ok) {
      afficherToast("Mission refusée · " + m.gestionnaire + " est prévenue.");
    } else {
      afficherToast(r.message);
    }
  };

  const gererArchiver = async (m: MissionRecue, archivee: boolean) => {
    setEnCoursAction(m.id);
    const r = await archiver(m.id, archivee);
    setEnCoursAction(null);
    if (r.ok) {
      afficherToast(archivee ? "Mission archivée." : "Mission désarchivée.");
    } else {
      afficherToast(r.message);
    }
  };

  const gererArchiverTout = async () => {
    setEnCoursAction("arch-all");
    const r = await archiverTerminees();
    setEnCoursAction(null);
    if (r.ok) {
      afficherToast("Missions finies et refusées archivées.");
    } else {
      afficherToast(r.message);
    }
  };

  const gererQuitterEquipe = async (eq: EquipeExterne) => {
    setEnCoursAction(eq.id);
    const r = await quitterEquipe(eq.id);
    setEnCoursAction(null);
    setEquipeQuitter(null);
    if (r.ok) {
      afficherToast("Vous avez quitté l’équipe " + eq.nomOrg + ".");
    } else {
      afficherToast(r.message);
    }
  };

  const missionsDuJourCalendrier = useMemo(() => {
    if (!dateCalendrier) return [];
    const internes = session.missions
      .filter((m) => m.date === dateCalendrier)
      .map((m) => ({
        id: "in-" + m.id,
        debut: m.heure || "09:00",
        fin: minutesEnHeure(heureEnMinutes(m.heure || "09:00") + 90),
        titre: m.titre,
        compte: "Mon compte",
        externe: false,
        terminee: m.statut === "terminee",
      }));
    const externes = missions
      .filter((m) => m.statut === "acc" && m.dateMission === dateCalendrier && m.heureChoisie)
      .map((m) => ({
        id: "ex-" + m.id,
        debut: m.heureChoisie!,
        fin: minutesEnHeure(heureEnMinutes(m.heureChoisie!) + m.dureeMin),
        titre: m.typeMission + " · " + m.logement,
        compte: "Pour " + m.orgEmetteur,
        externe: true,
        terminee: m.dateMission < aujourdhui,
      }));
    return [...internes, ...externes].sort((a, b) => (a.debut < b.debut ? -1 : 1));
  }, [dateCalendrier, session.missions, missions, aujourdhui]);

  return (
    <AppShell attendDonnees>
      <div className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#0f172a]">
        {/* En-tête de page (.pagehead) */}
        <div className="mb-4 mt-1 flex flex-col items-start gap-3">
          <div>
            <h1 className="m-0 text-[clamp(26px,3vw,34px)] font-bold leading-[1.1] tracking-[-0.02em] text-[#0f172a]">
              Missions reçues
            </h1>
            <p className="mb-0 mt-1 text-[14px] text-[#667085]">
              Vous êtes team mate d’autres comptes {NOM_APP} : leurs demandes de missions arrivent
              ici. Acceptez en choisissant votre créneau, ou refusez.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDateCalendrier(aujourdhui)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#e3e7f0] bg-white px-3.5 py-2 text-[13.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="17" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              Mon calendrier du jour
            </button>
          </div>
        </div>

        {/* Bloc « Je suis team mate de » (.anc) */}
        <section className="mb-3.5 rounded-[14px] border border-[#e3e7f0] bg-white px-[18px] py-4">
          <h3 className="m-0 mb-1 text-[17px] font-bold text-[#0f172a]">Je suis team mate de</h3>
          <p className="m-0 mb-2.5 text-[13px] text-[#667085]">
            Les gestionnaires qui vous ont ajouté à leur équipe. Vous pouvez quitter une équipe à
            tout moment.
          </p>

          {equipes.length > 0 ? (
            <div className="grid gap-2">
              {equipes.map((eq) => (
                <div
                  key={eq.id}
                  className="flex flex-wrap items-center gap-2.5 rounded-[12px] border border-[#e3e7f0] bg-[#fbfcff] px-3 py-2.5"
                >
                  <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-[#eef2fb] text-[11px] font-bold text-[#0f172a]">
                    {initialesOrg(eq.nomOrg)}
                  </span>
                  <div className="min-w-[180px] flex-1">
                    <div className="text-[14px] font-bold text-[#0f172a]">{eq.nomOrg}</div>
                    <div className="text-[12.5px] font-normal text-[#667085]">
                      {eq.gestionnaire} · {eq.roleLibelle} · membre depuis le{" "}
                      {formaterDateCourteMission(eq.membreDepuis)}
                    </div>
                  </div>
                  <span
                    className="inline-flex items-center rounded-full bg-[#eef3ff] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1848d6]"
                    title={"Droits accordés par " + eq.gestionnaire}
                  >
                    {eq.visibilite}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-[#e8f6ee] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1e7b3a]">
                    Actif
                  </span>
                  <button
                    type="button"
                    onClick={() => setEquipeDroits(eq)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#e3e7f0] bg-white px-2.5 py-1.5 text-[12.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]"
                  >
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="4" y="11" width="16" height="10" rx="2" />
                      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                    </svg>
                    Mes droits d’accès
                  </button>
                  <button
                    type="button"
                    onClick={() => void navigate({ to: "/messagerie" })}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#e3e7f0] bg-white px-2.5 py-1.5 text-[12.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]"
                  >
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    Conversation
                  </button>
                  <button
                    type="button"
                    onClick={() => setEquipeQuitter(eq)}
                    className="inline-flex cursor-pointer items-center rounded-[8px] border-[1.5px] border-[#f1b4ae] bg-white px-2.5 py-1.5 text-[12.5px] font-semibold text-[#b42318] hover:bg-[#fff5f5]"
                  >
                    Quitter l’équipe
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="m-0 text-[13.5px] text-[#667085]">
              Vous n’êtes team mate d’aucun autre compte.
            </p>
          )}

          <div className="mt-2.5 rounded-[10px] border border-[#f3d48a] bg-[#fff8e6] px-3 py-2 text-[13px] text-[#5c4400]">
            ⓘ {INFO_NON_REMUNERE}
          </div>
        </section>

        {/* Barre d'onglets + Archiver tout */}
        <div className="mb-2.5 flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[10px] border border-[#e3e7f0] bg-[#f4f6fb] p-[3px]">
            <button
              type="button"
              onClick={() => setOnglet("cours")}
              className={cn(
                "cursor-pointer rounded-[8px] border-0 px-3 py-1.5 text-[13px] font-semibold transition-colors",
                onglet === "cours"
                  ? "bg-[#002fa7] text-white"
                  : "bg-transparent text-[#667085] hover:text-[#0f172a]",
              )}
            >
              Missions en cours
            </button>
            <button
              type="button"
              onClick={() => setOnglet("archives")}
              className={cn(
                "cursor-pointer rounded-[8px] border-0 px-3 py-1.5 text-[13px] font-semibold transition-colors",
                onglet === "archives"
                  ? "bg-[#002fa7] text-white"
                  : "bg-transparent text-[#667085] hover:text-[#0f172a]",
              )}
            >
              Archives{nbArchives > 0 ? " (" + nbArchives + ")" : ""}
            </button>
          </div>

          <span className="flex-1" />

          {onglet === "cours" ? (
            <button
              type="button"
              disabled={nbArchivables === 0 || enCoursAction === "arch-all"}
              onClick={() => void gererArchiverTout()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#e3e7f0] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="4" rx="1" />
                <path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4" />
              </svg>
              Archiver les missions finies et refusées
              {nbArchivables > 0 ? " (" + nbArchivables + ")" : ""}
            </button>
          ) : null}
        </div>

        {/* Grille de cartes (.tmr) */}
        {!charge ? (
          <p className="py-6 text-[14px] text-[#667085]">Chargement des missions reçues…</p>
        ) : liste.length === 0 ? (
          <p className="py-6 text-[14px] text-[#667085]">
            {onglet === "archives" ? "Aucune mission archivée." : "Aucune demande reçue."}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-[14px] lg:grid-cols-2">
            {liste.map((m) => {
              const st = statutMissionRecue(m, aujourdhui);
              const occupes = creneauxOccupesPourDate(m.dateMission, m.id);
              const creneaux =
                m.statut === "new" && !m.archivee
                  ? genererCreneauxMission(m.plageDebut, m.plageFin, m.dureeMin)
                  : [];
              const choisi = creneauxChoisis[m.id];

              return (
                <article
                  key={m.id}
                  data-mission-id={m.id}
                  className={cn(
                    "grid content-start gap-2 rounded-[14px] border bg-white px-[18px] py-4",
                    st.code === "new"
                      ? "border-[#8facf7] shadow-[0_0_0_2px_#e0e9ff]"
                      : "border-[#e3e7f0]",
                    st.code === "ref" && "opacity-60",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "text-[13px] font-bold",
                        st.code === "new" && "text-[#002fa7]",
                        (st.code === "acc" || st.code === "fin") && "text-[#1e7b3a]",
                        st.code === "ref" && "text-[#b42318]",
                      )}
                    >
                      {st.libelle}
                    </span>
                    <small className="text-[12.5px] font-normal text-[#667085]">
                      {m.gestionnaire} · {m.orgEmetteur}
                    </small>
                  </div>

                  <h3 className="m-0 mt-0.5 text-[17px] font-bold leading-[1.3] text-[#0f172a]">
                    {m.typeMission} · {m.logement}
                  </h3>
                  <p className="m-0 mb-1 text-[13px] text-[#667085]">{m.adresse}</p>

                  <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[14px]">
                    <dt className="text-[#667085]">Date</dt>
                    <dd className="m-0 font-semibold text-[#0f172a]">
                      {formaterDateLongueMission(m.dateMission)}
                    </dd>
                    <dt className="text-[#667085]">Plage proposée</dt>
                    <dd className="m-0 font-semibold text-[#0f172a]">
                      {m.plageDebut} – {m.plageFin} · durée ≈ {formaterDureeMission(m.dureeMin)}
                    </dd>
                    {m.statut === "acc" && m.heureChoisie ? (
                      <>
                        <dt className="text-[#667085]">Votre créneau</dt>
                        <dd className="m-0 font-bold text-[#0f172a]">{m.heureChoisie}</dd>
                      </>
                    ) : null}
                  </dl>

                  <p className="my-1.5 text-[14px] leading-[1.45] text-[#0f172a]">{m.note}</p>

                  {m.statut === "new" && !m.archivee ? (
                    <>
                      <div>
                        <button
                          type="button"
                          onClick={() => setDateCalendrier(m.dateMission)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#e3e7f0] bg-white px-2.5 py-1.5 text-[12.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]"
                        >
                          <svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <rect x="3" y="4" width="18" height="17" rx="2" />
                            <path d="M16 2v4M8 2v4M3 10h18" />
                          </svg>
                          Voir mes missions du jour
                          {occupes.length > 0 ? " (" + occupes.length + ")" : ""}
                        </button>
                      </div>

                      <div className="mt-1 text-[12px] font-semibold text-[#667085]">
                        Choisissez votre heure de début{" "}
                        <span className="font-normal">
                          · les créneaux grisés chevauchent une autre mission
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {creneaux.map((h) => {
                          const conflit = creneauEnConflit(occupes, h, m.dureeMin);
                          const actif = choisi === h;
                          return (
                            <button
                              key={h}
                              type="button"
                              disabled={Boolean(conflit)}
                              title={
                                conflit
                                  ? "Chevauche : " +
                                    conflit.titre +
                                    " (" +
                                    conflit.debut +
                                    "–" +
                                    conflit.fin +
                                    ")"
                                  : undefined
                              }
                              onClick={() => setCreneauxChoisis((prev) => ({ ...prev, [m.id]: h }))}
                              className={cn(
                                "cursor-pointer rounded-full border px-3 py-1 text-[12.5px] font-semibold transition-colors",
                                actif
                                  ? "border-[#002fa7] bg-[#002fa7] text-white"
                                  : "border-[#e3e7f0] bg-white text-[#0f172a] hover:border-[#b7c4e6]",
                                conflit &&
                                  "cursor-not-allowed border-[#e3e7f0] bg-[#f4f6fb] text-[#98a2b3] line-through",
                              )}
                            >
                              {h}
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={enCoursAction === m.id}
                          onClick={() => void gererAccepter(m)}
                          className="cursor-pointer rounded-[10px] border-0 bg-[#002fa7] px-3.5 py-2 text-[13.5px] font-semibold text-white hover:bg-[#002382] disabled:opacity-50"
                        >
                          Accepter la mission
                        </button>
                        <button
                          type="button"
                          disabled={enCoursAction === m.id}
                          onClick={() => void gererRefuser(m)}
                          className="cursor-pointer rounded-[10px] border border-[#e3e7f0] bg-white px-3.5 py-2 text-[13.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd] disabled:opacity-50"
                        >
                          Refuser
                        </button>
                        <button
                          type="button"
                          onClick={() => void navigate({ to: "/messagerie" })}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#e3e7f0] bg-white px-3.5 py-2 text-[13.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]"
                        >
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                          </svg>
                          Conversation
                        </button>
                      </div>
                    </>
                  ) : (
                    <div
                      className={cn(
                        "flex flex-wrap items-center gap-2",
                        st.code === "acc" && !m.archivee ? "mt-1.5 justify-start" : "mt-1",
                      )}
                    >
                      {st.code === "acc" && !m.archivee ? (
                        <ActionsMissionAcceptee
                          mission={m}
                          occupes={occupes}
                          agir={agir}
                          notifier={afficherToast}
                        />
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void navigate({ to: "/messagerie" })}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#e3e7f0] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]",
                          st.code === "acc" &&
                            !m.archivee &&
                            "min-h-[36px] gap-0 whitespace-nowrap rounded-[10px] text-[13px] font-bold leading-[1.5] text-[#151a33]",
                        )}
                      >
                        <svg
                          width={st.code === "acc" && !m.archivee ? 20 : 13}
                          height={st.code === "acc" && !m.archivee ? 20 : 13}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                        </svg>
                        Conversation
                      </button>
                      {m.archivee ? (
                        <button
                          type="button"
                          disabled={enCoursAction === m.id}
                          onClick={() => void gererArchiver(m, false)}
                          className="cursor-pointer rounded-[8px] border border-[#e3e7f0] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]"
                        >
                          Désarchiver
                        </button>
                      ) : st.code === "fin" || st.code === "ref" ? (
                        <button
                          type="button"
                          disabled={enCoursAction === m.id}
                          onClick={() => void gererArchiver(m, true)}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#e3e7f0] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]"
                        >
                          <svg
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <rect x="3" y="4" width="18" height="4" rx="1" />
                            <path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4" />
                          </svg>
                          Archiver
                        </button>
                      ) : null}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Modale Mon calendrier du jour */}
      {dateCalendrier ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/35 p-4"
          onClick={() => setDateCalendrier(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mon calendrier du jour"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[560px] rounded-[16px] bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,.2)]"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="m-0 text-[20px] font-bold text-[#0f172a]">Mon calendrier du jour</h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setDateCalendrier(null)}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-[#f4f6fb] text-[18px] text-[#0f172a]"
              >
                ×
              </button>
            </div>
            <p className="mt-1 text-[13.5px] text-[#667085]">
              Les missions qui vous sont attribuées sur votre compte et celles acceptées pour
              d’autres gestionnaires.
            </p>
            <div className="my-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-label="Jour précédent"
                onClick={() => setDateCalendrier(decalerJour(dateCalendrier, -1))}
                className="cursor-pointer rounded-[8px] border border-[#e3e7f0] bg-white px-2.5 py-1 text-[14px] font-bold text-[#0f172a]"
              >
                ‹
              </button>
              <b className="min-w-[200px] text-center text-[14px]">
                {formaterDateLongueMission(dateCalendrier)}
              </b>
              <button
                type="button"
                aria-label="Jour suivant"
                onClick={() => setDateCalendrier(decalerJour(dateCalendrier, 1))}
                className="cursor-pointer rounded-[8px] border border-[#e3e7f0] bg-white px-2.5 py-1 text-[14px] font-bold text-[#0f172a]"
              >
                ›
              </button>
              {dateCalendrier !== aujourdhui ? (
                <button
                  type="button"
                  onClick={() => setDateCalendrier(aujourdhui)}
                  className="cursor-pointer rounded-[8px] border border-[#e3e7f0] bg-white px-2.5 py-1 text-[12.5px] font-semibold text-[#0f172a]"
                >
                  Aujourd’hui
                </button>
              ) : null}
              <span className="flex-1" />
              <small className="text-[12.5px] text-[#667085]">
                {missionsDuJourCalendrier.length} mission
                {missionsDuJourCalendrier.length > 1 ? "s" : ""}
              </small>
            </div>
            <div className="grid max-h-[52vh] gap-2 overflow-auto">
              {missionsDuJourCalendrier.length === 0 ? (
                <p className="py-5 text-center text-[13.5px] text-[#667085]">
                  Aucune mission ce jour-là.
                </p>
              ) : (
                missionsDuJourCalendrier.map((x) => (
                  <div
                    key={x.id}
                    className={cn(
                      "flex items-center gap-3 rounded-[12px] border border-[#e3e7f0] border-l-4 px-3 py-2.5",
                      x.externe ? "border-l-[#0b7a75]" : "border-l-[#002fa7]",
                      x.terminee && "opacity-65",
                    )}
                  >
                    <div className="grid min-w-[52px]">
                      <b className="text-[13.5px]">{x.debut}</b>
                      <small className="text-[12px] text-[#667085]">{x.fin}</small>
                    </div>
                    <div className="grid flex-1">
                      <b className="text-[14px]">{x.titre}</b>
                      <small className="text-[12.5px] text-[#667085]">
                        {x.compte}
                        {x.terminee ? " · réalisée" : ""}
                      </small>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Modale Mes droits d'accès */}
      {equipeDroits ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/35 p-4"
          onClick={() => setEquipeDroits(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mes droits d’accès"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] rounded-[16px] bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,.2)]"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="m-0 text-[19px] font-bold text-[#0f172a]">
                Mes droits d’accès · {equipeDroits.nomOrg}
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setEquipeDroits(null)}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border-0 bg-[#f4f6fb] text-[18px] text-[#0f172a]"
              >
                ×
              </button>
            </div>
            <p className="mt-1 text-[13.5px] text-[#667085]">
              Accordés par {equipeDroits.gestionnaire} ({equipeDroits.roleLibelle}).
            </p>
            <div className="mt-3 divide-y divide-[#e3e7f0] text-[13.5px]">
              <div className="flex justify-between py-2">
                <span>Niveau d’accès</span>
                <b className="text-[#1848d6]">{equipeDroits.visibilite}</b>
              </div>
              <div className="flex justify-between py-2">
                <span>Accepter / refuser des missions</span>
                <b className="text-[#1e7b3a]">Autorisé</b>
              </div>
              <div className="flex justify-between py-2">
                <span>Accès finances & facturation</span>
                <b className="text-[#b42318]">Non autorisé</b>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modale confirmation Quitter l'équipe */}
      {equipeQuitter ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#0f172a]/35 p-4"
          onClick={() => setEquipeQuitter(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={"Quitter l’équipe " + equipeQuitter.nomOrg}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] rounded-[16px] bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,.2)]"
          >
            <h2 className="m-0 text-[19px] font-bold text-[#0f172a]">
              Quitter l’équipe {equipeQuitter.nomOrg} ?
            </h2>
            <p className="my-3 text-[13.5px] text-[#667085]">
              Vous ne recevrez plus de missions de ce gestionnaire et perdrez l’accès à son
              planning. Vos missions en attente ou à venir seront annulées et le gestionnaire en
              sera prévenu.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEquipeQuitter(null)}
                className="cursor-pointer rounded-[10px] border border-[#e3e7f0] bg-white px-3.5 py-2 text-[13.5px] font-semibold text-[#0f172a]"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void gererQuitterEquipe(equipeQuitter)}
                className="cursor-pointer rounded-[10px] border-0 bg-[#b42318] px-3.5 py-2 text-[13.5px] font-semibold text-white"
              >
                Quitter l’équipe
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {messageToast ? (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-[12px] bg-[#0f172a] px-4 py-2.5 text-[13.5px] font-medium text-white shadow-[0_12px_30px_rgba(15,23,42,.28)]"
        >
          {messageToast}
        </div>
      ) : null}
    </AppShell>
  );
}
