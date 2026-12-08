import { Check } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ajouterMission, ajouterNotif, idNouveau, useSession } from "@/data/session";
import {
  CONSIGNES_MAX,
  DESCRIPTION_MAX,
  HEURE_DEBUT_DEFAUT,
  HEURE_FIN_DEFAUT,
  SOUS_TYPES_MAINTENANCE,
  SOUS_TYPE_AUTRE,
  TYPES_ASSISTANT_MISSION,
  aDesSousTypes,
  construireMissions,
  erreurEtape,
  fenetreEntreReservations,
  premiereErreur,
  resumePeriode,
  sejoursEnLimite,
  sejoursLiables,
  tarifSaisi,
  titreAssistant,
  type EtapeMission,
  type PaiementAssistant,
  type SaisieAssistantMission,
  type SejourMission,
  type TypeAssistantMission,
} from "@/lib/assistant-mission";
import { toastErreur, toastOk } from "@/lib/feedback";
import { jourCourt } from "@/lib/selection-plage";

/**
 * Assistant « Configurer la mission » en 4 étapes (Planning P6), d'après la maquette Yannick
 * (vidéo 1, 03:51–04:16) : accordéon « Logement », « Période d'intervention », « Prestataire et
 * paiement », « Consignes pour le prestataire », puis « Créer la mission ».
 * Ouvert par « Nouvelle action › Autre prestation » depuis une sélection du planning : logement
 * et dates sont déjà remplis. Les règles sont dans `@/lib/assistant-mission` ; l'écriture passe
 * par `ajouterMission`, comme la fenêtre « Créer une Mission », et « Proposer sur le marketplace »
 * pose la même méta (`marketplace`) que le panneau de la mission.
 */

const TITRES: Record<EtapeMission, string> = {
  1: "Logement",
  2: "Période d'intervention",
  3: "Prestataire et paiement",
  4: "Consignes pour le prestataire",
};

const CHAMP =
  "h-[40px] w-full rounded-[10px] border border-[#e3e4ea] bg-[#f2f3f8] px-3 text-[14px] text-[#151a33] outline-none focus:border-[#2c45d1] focus:ring-2 focus:ring-[#2c45d1]/25";
const ETIQUETTE = "mb-1 block text-[12.5px] text-[#6b6f8a]";
const BOUTON_PRIMAIRE =
  "inline-flex h-[38px] items-center rounded-[10px] bg-[#1d2a8f] px-4 text-[13.5px] font-bold text-white hover:bg-[#2c45d1] disabled:opacity-50";
const BOUTON_SECONDAIRE =
  "inline-flex h-[38px] items-center rounded-[10px] border border-[#e3e4ea] bg-white px-3.5 text-[13.5px] font-semibold text-[#151a33] hover:bg-[#f6f7fb]";

const PAIEMENTS: Array<{ id: Exclude<PaiementAssistant, "">; label: string }> = [
  { id: "locataire", label: "Résident de la réservation" },
  { id: "proprietaire", label: "Propriétaire du logement" },
  { id: "mandataire", label: "Gestionnaire" },
];

function frCourt(iso: string) {
  const [a, m, j] = iso.split("-");
  return `${j}/${m}/${a}`;
}

export function AssistantMission({
  ouvert,
  onFermer,
  biens,
  bienId: bienInitial,
  debut: debutInitial,
  fin: finInitiale,
  typeInitial = "Maintenance",
}: {
  ouvert: boolean;
  onFermer: () => void;
  biens: Array<{ id: string; nom: string }>;
  bienId?: string | undefined;
  debut: string;
  fin?: string | undefined;
  typeInitial?: TypeAssistantMission | undefined;
}) {
  const session = useSession();
  const [etape, setEtape] = useState<EtapeMission>(1);
  const [valides, setValides] = useState<Set<EtapeMission>>(new Set());
  const [bienId, setBienId] = useState("");
  const [type, setType] = useState<TypeAssistantMission>(typeInitial);
  const [sousListe, setSousListe] = useState("");
  const [sousLibre, setSousLibre] = useState("");
  const [description, setDescription] = useState("");
  const [reservationId, setReservationId] = useState("");
  const [debut, setDebut] = useState(debutInitial);
  const [fin, setFin] = useState(finInitiale ?? debutInitial);
  const [heureDebut, setHeureDebut] = useState(HEURE_DEBUT_DEFAUT);
  const [heureFin, setHeureFin] = useState(HEURE_FIN_DEFAUT);
  const [attribution, setAttribution] = useState<PaiementAssistant>("");
  const [assigne, setAssigne] = useState("");
  const [tarif, setTarif] = useState("");
  const [consignes, setConsignes] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!ouvert) return;
    const initial =
      bienInitial && biens.some((b) => b.id === bienInitial) ? bienInitial : (biens[0]?.id ?? "");
    setEtape(1);
    setValides(new Set());
    setBienId(initial);
    setType(typeInitial);
    setSousListe("");
    setSousLibre("");
    setDescription("");
    setReservationId("");
    setDebut(debutInitial);
    setFin(finInitiale && finInitiale >= debutInitial ? finInitiale : debutInitial);
    setHeureDebut(HEURE_DEBUT_DEFAUT);
    setHeureFin(HEURE_FIN_DEFAUT);
    setAttribution("");
    setAssigne("");
    setTarif("");
    setConsignes("");
    setErreur(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouvert]);

  const sejours: SejourMission[] = useMemo(
    () =>
      session.reservationsDossier.map((r) => ({
        id: r.id,
        bienId: r.bienId,
        occupant: r.occupant,
        arrivee: r.arrivee,
        depart: r.depart,
        heureArrivee: r.heureArrivee,
        heureDepart: r.heureDepart,
        statut: r.statut,
      })),
    [session.reservationsDossier],
  );
  const contexte = useMemo(
    () => ({ sejours, logementsValides: biens.map((b) => b.id) }),
    [sejours, biens],
  );

  const sousType = !aDesSousTypes(type)
    ? ""
    : sousListe === SOUS_TYPE_AUTRE
      ? sousLibre.trim()
      : sousListe;
  const liables = sejoursLiables(sejours, bienId, debut, fin);
  const resaEffective = liables.some((s) => s.id === reservationId) ? reservationId : "";

  const saisie = (marketplace: boolean): SaisieAssistantMission => ({
    bienId,
    type,
    sousType,
    description,
    debut,
    fin,
    heureDebut,
    heureFin,
    assigne,
    attribution,
    tarif,
    reservationId: resaEffective,
    consignes,
    marketplace,
  });

  const bien = session.biens.find((b) => b.id === bienId);
  const nomBien = biens.find((b) => b.id === bienId)?.nom ?? bien?.nom ?? "";
  const sousTitre = [nomBien, bien?.adresse].filter(Boolean).join(" · ");
  // Fenêtre libre autour des dates saisies ; si elles recouvrent déjà un séjour, autour de la
  // sélection de départ, pour que le bouton serve justement à se remettre entre deux réservations.
  const fenetre =
    fenetreEntreReservations(sejours, bienId, debut, fin) ??
    fenetreEntreReservations(sejours, bienId, debutInitial, finInitiale ?? debutInitial);
  const limites = sejoursEnLimite(sejours, bienId, debut, fin);
  const conflit = erreurEtape(2, saisie(false), contexte);
  const tarifTexte = tarifSaisi(tarif);

  const valider = (e: EtapeMission) => {
    const m = erreurEtape(e, saisie(false), contexte);
    if (m) {
      setErreur(m);
      return;
    }
    setErreur(null);
    setValides((v) => new Set(v).add(e));
    if (e < 4) setEtape((e + 1) as EtapeMission);
  };

  const creer = (marketplace: boolean) => {
    const s = saisie(marketplace);
    const probleme = premiereErreur(s, contexte);
    if (probleme) {
      setEtape(probleme.etape);
      setErreur(probleme.message);
      return;
    }
    const missions = construireMissions(s, idNouveau("ms"), contexte);
    for (const m of missions) ajouterMission(m);
    const titre = missions[0]?.titre ?? "Mission";
    if (marketplace) {
      ajouterNotif({
        titre: "Mission proposée sur la marketplace",
        detail: titre,
        href: `/missions/${missions[0]?.id ?? ""}`,
      });
    }
    toastOk(
      marketplace
        ? "Mission créée et proposée sur la marketplace."
        : missions.length > 1
          ? `Mission créée sur ${missions.length} jours. Le prestataire choisira son horaire dans la période.`
          : "Mission créée.",
    );
    onFermer();
  };

  const contenu: Record<EtapeMission, ReactNode> = {
    1: (
      <div className="space-y-3">
        <label className="block">
          <span className={ETIQUETTE}>Logement</span>
          <select
            aria-label="Logement"
            value={bienId}
            onChange={(e) => {
              setBienId(e.target.value);
              setErreur(null);
            }}
            className={CHAMP}
          >
            {biens.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nom}
              </option>
            ))}
          </select>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={ETIQUETTE}>Type de prestation</span>
            <select
              aria-label="Type de prestation"
              value={type}
              onChange={(e) => {
                setType(e.target.value as TypeAssistantMission);
                setErreur(null);
              }}
              className={CHAMP}
            >
              {TYPES_ASSISTANT_MISSION.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          {aDesSousTypes(type) ? (
            <label className="block">
              <span className={ETIQUETTE}>Sous-type</span>
              <select
                aria-label="Sous-type"
                value={sousListe}
                onChange={(e) => {
                  setSousListe(e.target.value);
                  setErreur(null);
                }}
                className={CHAMP}
              >
                <option value="">Non précisé</option>
                {SOUS_TYPES_MAINTENANCE.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                <option value={SOUS_TYPE_AUTRE}>Autre…</option>
              </select>
            </label>
          ) : null}
        </div>
        {aDesSousTypes(type) && sousListe === SOUS_TYPE_AUTRE ? (
          <label className="block">
            <span className={ETIQUETTE}>Nom du sous-type</span>
            <input
              aria-label="Nom du sous-type"
              value={sousLibre}
              maxLength={60}
              onChange={(e) => setSousLibre(e.target.value)}
              placeholder="ex. Serrurerie"
              className={CHAMP}
            />
          </label>
        ) : null}
        <label className="block">
          <span className={ETIQUETTE}>Description</span>
          <input
            aria-label="Description"
            value={description}
            maxLength={DESCRIPTION_MAX}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="ex. Fuite sous l'évier"
            className={CHAMP}
          />
        </label>
        <div className="rounded-[10px] border border-[#e9ebf2] px-3 py-2.5">
          <p className="text-[13px] font-semibold text-[#151a33]">Réservation liée</p>
          {liables.length === 0 ? (
            <p className="mt-1 text-[12.5px] text-[#6b6f8a]">
              Aucun résident inscrit sur cette période.
            </p>
          ) : (
            <select
              aria-label="Réservation liée"
              value={resaEffective}
              onChange={(e) => setReservationId(e.target.value)}
              className={`${CHAMP} mt-1.5`}
            >
              <option value="">Aucune</option>
              {liables.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.occupant || "Voyageur"} · {frCourt(s.arrivee)} → {frCourt(s.depart)}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
    ),
    2: (
      <div className="space-y-3">
        <div className="rounded-[10px] border border-[#e9ebf2] px-3 py-3">
          <p className="text-[12.5px] text-[#6b6f8a]">Période d'intervention</p>
          <button
            type="button"
            data-testid="mission-entre-reservations"
            disabled={!fenetre}
            onClick={() => {
              if (!fenetre) return;
              setDebut(fenetre.debut);
              setFin(fenetre.fin);
              setErreur(null);
            }}
            className={`${BOUTON_SECONDAIRE} mt-1.5`}
          >
            ⇤ Entre les deux réservations ⇥
          </button>
          {fenetre ? (
            <p className="mt-1.5 text-[12px] text-[#6b6f8a]">
              {fenetre.precedent
                ? `Après le départ de ${fenetre.precedent.occupant || "la réservation précédente"} (${frCourt(fenetre.precedent.depart)})`
                : "Aucune réservation avant"}
              {" · "}
              {fenetre.suivant
                ? `avant l'arrivée de ${fenetre.suivant.occupant || "la réservation suivante"} (${frCourt(fenetre.suivant.arrivee)})`
                : "aucune réservation après"}
              .
            </p>
          ) : null}
          <div className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-2">
            <span className="text-[12.5px] text-[#6b6f8a]">Début</span>
            <input
              type="date"
              aria-label="Début de la période"
              value={debut}
              onChange={(e) => {
                setDebut(e.target.value);
                setErreur(null);
              }}
              className={CHAMP}
            />
            <input
              type="time"
              aria-label="Heure de début"
              value={heureDebut}
              onChange={(e) => setHeureDebut(e.target.value)}
              className={`${CHAMP} w-[110px]`}
            />
            <span className="text-[12.5px] text-[#6b6f8a]">Fin</span>
            <input
              type="date"
              aria-label="Fin de la période"
              value={fin}
              min={debut}
              onChange={(e) => {
                setFin(e.target.value);
                setErreur(null);
              }}
              className={CHAMP}
            />
            <input
              type="time"
              aria-label="Heure de fin"
              value={heureFin}
              onChange={(e) => setHeureFin(e.target.value)}
              className={`${CHAMP} w-[110px]`}
            />
          </div>
          <p data-testid="mission-resume-periode" className="mt-2 text-[12.5px] text-[#6b6f8a]">
            {resumePeriode({ debut, fin, heureDebut, heureFin })}
          </p>
          <p className="mt-1.5 text-[12.5px] text-[#6b6f8a]">
            Le prestataire extérieur choisit son créneau dans cette période et le propose avec son
            devis.
          </p>
        </div>
        {conflit?.startsWith("Cette période recouvre") ? (
          <p
            role="alert"
            data-testid="mission-conflit"
            className="text-[12.5px] font-semibold text-[#c62828]"
          >
            {conflit}
          </p>
        ) : null}
        {limites.map(({ sejour, cote }) => (
          <p key={`${sejour.id}-${cote}`} className="text-[12.5px] text-[#8a5a00]">
            {cote === "depart"
              ? `Le ${jourCourt(debut)} est le jour de départ de ${sejour.occupant || "la réservation précédente"}${sejour.heureDepart ? ` (départ à ${sejour.heureDepart})` : ""} : intervenez après son départ.`
              : `Le ${jourCourt(fin)} est le jour d'arrivée de ${sejour.occupant || "la réservation suivante"}${sejour.heureArrivee ? ` (arrivée à ${sejour.heureArrivee})` : ""} : terminez avant son arrivée.`}
          </p>
        ))}
      </div>
    ),
    3: (
      <div className="space-y-3">
        <div className="rounded-[10px] border border-[#e9ebf2] px-3 py-2.5">
          <p className="text-[12.5px] text-[#6b6f8a]">Paiement de la prestation attribué à</p>
          <div
            role="group"
            aria-label="Paiement attribué à"
            className="mt-1.5 grid grid-cols-3 gap-1"
          >
            {PAIEMENTS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={attribution === p.id}
                onClick={() => {
                  setAttribution(attribution === p.id ? "" : p.id);
                  setErreur(null);
                }}
                className={`min-h-[44px] rounded-[10px] px-2 text-[13px] font-semibold ${
                  attribution === p.id
                    ? "bg-[#1d2a8f] text-white"
                    : "bg-white text-[#151a33] hover:bg-[#f2f3f8]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className={ETIQUETTE}>Qui intervient</span>
          <select
            aria-label="Qui intervient"
            value={assigne}
            onChange={(e) => setAssigne(e.target.value)}
            className={CHAMP}
          >
            <option value="">En attente · à attribuer plus tard</option>
            <option value="proprio">Propriétaire (je le fais moi-même)</option>
            {session.prestataires
              .filter((p) => p.actif)
              .map((p) => (
                <option key={p.id} value={`presta:${p.nom}`}>
                  {p.nom}
                </option>
              ))}
          </select>
        </label>
        <div className="rounded-[10px] border border-[#e9ebf2] px-3 py-2.5">
          <p className="text-[13px] font-semibold text-[#151a33]">
            {tarifTexte === null ? "Pas de tarif proposé" : "Tarif proposé"}
          </p>
          <p className="text-[12px] text-[#6b6f8a]">
            Facultatif : sans tarif, le prestataire propose librement son prix dans son devis.
          </p>
          <label className="mt-2 block">
            <span className={ETIQUETTE}>Tarif indicatif de la prestation (€)</span>
            <input
              aria-label="Tarif indicatif"
              inputMode="decimal"
              value={tarif}
              onChange={(e) => {
                setTarif(e.target.value);
                setErreur(null);
              }}
              placeholder="ex. 80"
              className={CHAMP}
            />
          </label>
        </div>
      </div>
    ),
    4: (
      <div>
        <label className="block">
          <span className={ETIQUETTE}>
            Descriptif de la mission · consignes pour le prestataire
          </span>
          <span className="mb-1.5 inline-block rounded-full bg-[#e3e7f6] px-2.5 py-0.5 text-[11.5px] font-bold text-[#2c3aa8]">
            Visible par le prestataire
          </span>
          <textarea
            aria-label="Consignes pour le prestataire"
            value={consignes}
            maxLength={CONSIGNES_MAX}
            onChange={(e) => setConsignes(e.target.value)}
            rows={4}
            placeholder="Écrivez ici vos consignes pour le prestataire : ex. clé chez la gardienne"
            className="w-full rounded-[10px] border border-[#e3e4ea] bg-[#f2f3f8] px-3 py-2 text-[14px] text-[#151a33] outline-none focus:border-[#2c45d1] focus:ring-2 focus:ring-[#2c45d1]/25"
          />
        </label>
        <dl className="mt-3 rounded-[10px] bg-[#f6f7fb] px-3 py-2.5 text-[12.5px] text-[#151a33]">
          <div className="flex gap-2">
            <dt className="text-[#6b6f8a]">Mission</dt>
            <dd data-testid="mission-recap-type" className="font-semibold">
              {aDesSousTypes(type) && sousType
                ? `Maintenance · ${sousType}`
                : (TYPES_ASSISTANT_MISSION.find((t) => t.id === type)?.label ?? type)}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-[#6b6f8a]">Période</dt>
            <dd>{resumePeriode({ debut, fin, heureDebut, heureFin })}</dd>
          </div>
        </dl>
      </div>
    ),
  };

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent
        masquerFermeture
        data-testid="assistant-mission"
        className="max-h-[90vh] w-[calc(100vw-1rem)] max-w-[560px] gap-0 overflow-y-auto rounded-2xl p-[22px] shadow-[0_20px_60px_rgba(0,0,0,0.3)]"
      >
        <DialogClose
          aria-label="Fermer"
          className="absolute right-3 top-3 grid size-10 place-items-center rounded-[10px] bg-[#eff1f7] text-[20px] leading-none text-[#151a33]"
        >
          ×
        </DialogClose>
        <DialogTitle className="pr-12 text-[22px] font-bold text-[#151a33]">
          {titreAssistant(type, sousType)}
        </DialogTitle>
        <DialogDescription className="text-[13.5px] text-[#6b6f8a]">
          {sousTitre || "Logement, période d'intervention, paiement et consignes."}
        </DialogDescription>

        <ol className="mt-3 space-y-2">
          {([1, 2, 3, 4] as EtapeMission[]).map((e) => {
            const active = etape === e;
            const fait = valides.has(e) && !active;
            return (
              <li
                key={e}
                data-testid={`mission-etape-${e}`}
                data-etat={active ? "active" : fait ? "validee" : "a-venir"}
                className={`rounded-[12px] border ${
                  active ? "border-[#b9c0ea] shadow-[0_0_0_1px_#e3e7f6]" : "border-[#e9ebf2]"
                }`}
              >
                <div className="flex items-center gap-2.5 px-3 py-2.5">
                  {fait ? (
                    <span className="grid size-[20px] place-items-center rounded-full bg-[#2e9a4b] text-white">
                      <Check className="size-3" strokeWidth={3} aria-hidden />
                    </span>
                  ) : (
                    <span
                      className={`grid size-[20px] place-items-center rounded-full text-[11px] font-bold ${
                        active ? "bg-[#1d2a8f] text-white" : "bg-[#f0f1f6] text-[#9a9db3]"
                      }`}
                    >
                      {e}
                    </span>
                  )}
                  <h3
                    className={`flex-1 text-[13.5px] ${
                      active || fait ? "font-bold text-[#151a33]" : "font-medium text-[#6b6f8a]"
                    }`}
                  >
                    {TITRES[e]}
                  </h3>
                  {active ? (
                    <span className="text-[11.5px] text-[#9a9db3]">Étape {e} sur 4</span>
                  ) : fait ? (
                    <button
                      type="button"
                      onClick={() => {
                        setErreur(null);
                        setEtape(e);
                      }}
                      className="text-[11.5px] text-[#6b6f8a] hover:text-[#2c45d1] hover:underline"
                    >
                      Validé · modifier
                    </button>
                  ) : null}
                </div>
                {active ? (
                  <div className="px-3 pb-3">
                    {contenu[e]}
                    {erreur ? (
                      <p role="alert" className="mt-3 text-[12.5px] font-semibold text-[#c62828]">
                        {erreur}
                      </p>
                    ) : null}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      {e > 1 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setErreur(null);
                            setEtape((e - 1) as EtapeMission);
                          }}
                          className={BOUTON_SECONDAIRE}
                        >
                          ← Précédent
                        </button>
                      ) : (
                        <span />
                      )}
                      {e < 4 ? (
                        <button
                          type="button"
                          onClick={() => valider(e)}
                          className={BOUTON_PRIMAIRE}
                        >
                          Valider et continuer →
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>

        {etape === 4 ? (
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button type="button" onClick={onFermer} className={BOUTON_SECONDAIRE}>
              Fermer
            </button>
            <button
              type="button"
              data-testid="mission-marketplace"
              onClick={() => {
                try {
                  creer(true);
                } catch {
                  toastErreur("Impossible de créer la mission.");
                }
              }}
              className={BOUTON_SECONDAIRE}
            >
              Proposer sur le marketplace
            </button>
            <button
              type="button"
              data-testid="mission-creer"
              onClick={() => {
                try {
                  creer(false);
                } catch {
                  toastErreur("Impossible de créer la mission.");
                }
              }}
              className={`${BOUTON_PRIMAIRE} flex-1 justify-center`}
            >
              Créer la mission
            </button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
