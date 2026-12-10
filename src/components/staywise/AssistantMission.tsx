import { useQuery } from "@tanstack/react-query";
import { Camera, Check } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/auth/auth-context";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ajouterMission, ajouterNotif, idNouveau, useSession } from "@/data/session";
import { apercuTarifMissionDistant } from "@/data/session-remote";
import {
  CONSIGNES_MAX,
  DESCRIPTION_MAX,
  FREQUENCES_RECURRENCE,
  PHOTOS_MAX,
  SOUS_TYPES_MAINTENANCE,
  SOUS_TYPE_AUTRE,
  TYPES_ASSISTANT_MISSION,
  aDesSousTypes,
  construireMissions,
  creneauEntreReservations,
  erreurEtape,
  estMenage,
  etapeMetier,
  nombreEtapes,
  premiereErreur,
  resumePeriode,
  resumeRecurrence,
  saisieVierge,
  sejoursEnLimite,
  sejoursLiables,
  titreAssistant,
  titresEtapes,
  type EtapeMission,
  type FrequenceRecurrence,
  type UniteRecurrence,
  JOURS_SEMAINE_COURTS,
  JOURS_SEMAINE_LONGS,
  RANGS_DANS_MOIS,
  jourParfoisAbsent,
  rangDuJour,
  type ModeMois,
  type RangDansMois,
  type SiJourAbsent,
  type LingeSaisie,
  type PaiementAssistant,
  type PhotoBrouillon,
  type SaisieAssistantMission,
  type SejourMission,
  type TypeAssistantMission,
} from "@/lib/assistant-mission";
import { decoderChoixAssigne } from "@/lib/fenetre-mission";
import { toastErreur, toastOk } from "@/lib/feedback";
import { deposerPhotosConsignes } from "@/lib/photos-consignes";
import { preparerFichier, urlDepuisBase64 } from "@/lib/fichiers-client";
import { jourCourt } from "@/lib/selection-plage";

/**
 * Assistant « Configurer la mission » (Planning P6), d'après la maquette Yannick.
 * Ménage : 6 étapes (Logement, Période d'intervention, Literie, Linge et consommables,
 * Prestataire et paiement, Consignes pour le prestataire). Autres types : 4 étapes.
 * Ouvert par « Nouvelle action › Ménage » ou « › Autre prestation » depuis une sélection du
 * planning : logement et dates sont déjà remplis. Règles dans `@/lib/assistant-mission`.
 */

const CHAMP =
  "h-[40px] w-full rounded-[10px] border border-[#e3e4ea] bg-[#f2f3f8] px-3 text-[14px] text-[#151a33] outline-none focus:border-[#2c45d1] focus:ring-2 focus:ring-[#2c45d1]/25";
const ETIQUETTE = "mb-1 block text-[12.5px] text-[#6b6f8a]";
const BOITE = "rounded-[10px] border border-[#e9ebf2] px-3 py-2.5";
const BOUTON_PRIMAIRE =
  "inline-flex h-[38px] items-center rounded-[10px] bg-[#1d2a8f] px-4 text-[13.5px] font-bold text-white hover:bg-[#2c45d1] disabled:opacity-50";
const BOUTON_SECONDAIRE =
  "inline-flex h-[38px] items-center rounded-[10px] border border-[#e3e4ea] bg-white px-3.5 text-[13.5px] font-semibold text-[#151a33] hover:bg-[#f6f7fb]";

const PAIEMENTS: Array<{ id: Exclude<PaiementAssistant, "">; label: string }> = [
  { id: "locataire", label: "Résident de la réservation" },
  { id: "proprietaire", label: "Propriétaire du logement" },
  { id: "mandataire", label: "Gestionnaire" },
];

const SOURCES_LINGE: Array<{ id: LingeSaisie["source"]; label: string }> = [
  { id: "logement", label: "Dans le logement" },
  { id: "gestionnaire", label: "À récupérer" },
  { id: "prestataire", label: "Fourni par le prestataire" },
];

const LINGE_SALE: Array<{ id: LingeSaisie["sale"]; label: string }> = [
  { id: "laisser", label: "Laisser dans le logement" },
  { id: "emporter", label: "Emporter et laver" },
  { id: "blanchisserie", label: "Déposer à la blanchisserie" },
];

function frCourt(iso: string) {
  const [a, m, j] = iso.split("-");
  return `${j}/${m}/${a}`;
}

function Segment<T extends string>({
  label,
  options,
  valeur,
  onChange,
}: {
  label: string;
  options: Array<{ id: T; label: string; desactive?: boolean }>;
  valeur: T | "";
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="mt-1.5 grid gap-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={valeur === o.id}
          disabled={o.desactive}
          onClick={() => onChange(o.id)}
          className={`min-h-[44px] rounded-[10px] px-2 text-[13px] font-semibold disabled:opacity-40 ${
            valeur === o.id
              ? "bg-[#1d2a8f] text-white"
              : "bg-white text-[#151a33] hover:bg-[#f2f3f8]"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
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
  const auth = useAuth();
  const [etape, setEtape] = useState<EtapeMission>(1);
  const [valides, setValides] = useState<Set<EtapeMission>>(new Set());
  const [s, setS] = useState<SaisieAssistantMission>(() =>
    saisieVierge({ bienId: "", type: typeInitial, debut: debutInitial, fin: debutInitial }),
  );
  const [sousListe, setSousListe] = useState("");
  const [sousLibre, setSousLibre] = useState("");
  const [tarifTouche, setTarifTouche] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const champPhoto = useRef<HTMLInputElement>(null);

  const maj = (patch: Partial<SaisieAssistantMission>) => {
    setS((x) => ({ ...x, ...patch }));
    setErreur(null);
  };

  useEffect(() => {
    if (!ouvert) return;
    const initial =
      bienInitial && biens.some((b) => b.id === bienInitial) ? bienInitial : (biens[0]?.id ?? "");
    setEtape(1);
    setValides(new Set());
    setS(
      saisieVierge({
        bienId: initial,
        type: typeInitial,
        debut: debutInitial,
        fin: finInitiale && finInitiale >= debutInitial ? finInitiale : debutInitial,
      }),
    );
    setSousListe("");
    setSousLibre("");
    setTarifTouche(false);
    setErreur(null);
    setInfo(null);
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

  const sousType = !aDesSousTypes(s.type)
    ? ""
    : sousListe === SOUS_TYPE_AUTRE
      ? sousLibre.trim()
      : sousListe;
  const liables = sejoursLiables(sejours, s.bienId, s.debut, s.fin);
  const resaEffective = liables.some((x) => x.id === s.reservationId) ? s.reservationId : "";
  const saisie = (marketplace: boolean): SaisieAssistantMission => ({
    ...s,
    sousType,
    reservationId: resaEffective,
    marketplace,
  });

  // Tarif indicatif prérempli d'après la grille du prestataire ou de l'agence (lecture seule).
  const decode = decoderChoixAssigne(s.assigne);
  const { data: apercu } = useQuery({
    queryKey: [
      "apercu-tarif-assistant",
      auth?.orgId,
      s.type,
      decode.porteur,
      decode.nom,
      s.attribution,
    ],
    queryFn: () =>
      apercuTarifMissionDistant({
        data: {
          type: s.type,
          assigne: decode.nom,
          porteur: decode.porteur,
          attribution: s.attribution || null,
        },
      }),
    enabled: ouvert && Boolean(auth?.orgId),
    staleTime: 30_000,
  });
  const tarifAuto = apercu?.ok && apercu.tarif ? apercu.tarif.centimes / 100 : null;
  const sourceAuto =
    apercu?.ok && apercu.tarif
      ? apercu.tarif.source === "prestataire"
        ? "la grille du prestataire"
        : "la grille de l'agence (contrat)"
      : null;
  useEffect(() => {
    if (!tarifTouche && tarifAuto != null) setS((x) => ({ ...x, tarif: String(tarifAuto) }));
  }, [tarifAuto, tarifTouche]);

  const bien = session.biens.find((b) => b.id === s.bienId);
  const nomBien = biens.find((b) => b.id === s.bienId)?.nom ?? bien?.nom ?? "";
  const sousTitre = [nomBien, bien?.adresse].filter(Boolean).join(" · ");
  const limites = sejoursEnLimite(sejours, s.bienId, s.debut, s.fin);
  const conflit = erreurEtape(2, saisie(false), contexte);
  const n = nombreEtapes(s.type);
  const titres = titresEtapes(s.type);
  const etapes = Array.from({ length: n }, (_, i) => (i + 1) as EtapeMission);

  const valider = (e: EtapeMission) => {
    const m = erreurEtape(e, saisie(false), contexte);
    if (m) {
      setErreur(m);
      return;
    }
    setErreur(null);
    setValides((v) => new Set(v).add(e));
    if (e < n) setEtape((e + 1) as EtapeMission);
  };

  const creer = (marketplace: boolean) => {
    const x = saisie(marketplace);
    const probleme = premiereErreur(x, contexte);
    if (probleme) {
      setEtape(probleme.etape);
      setErreur(probleme.message);
      return;
    }
    const missions = construireMissions(x, idNouveau("ms"), contexte);
    for (const m of missions) ajouterMission(m);
    if (x.photos.length > 0) {
      void deposerPhotosConsignes(missions, x.photos).then((r) => {
        if (!r.ok) toastErreur(r.erreur);
      });
    }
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
        : x.recurrente
          ? `Série créée : ${missions.length} passage${missions.length > 1 ? "s" : ""}.`
          : missions.length > 1
            ? `Mission créée sur ${missions.length} jours. Le prestataire choisira son horaire dans la période.`
            : "Mission créée.",
    );
    onFermer();
  };

  const ajouterPhotos = async (fichiers: FileList | null) => {
    if (!fichiers) return;
    const ajout: PhotoBrouillon[] = [];
    for (const f of Array.from(fichiers)) {
      if (s.photos.length + ajout.length >= PHOTOS_MAX) {
        toastErreur(`Au plus ${PHOTOS_MAX} photos.`);
        break;
      }
      const r = await preparerFichier(f, "mission");
      if (!r.ok) {
        toastErreur(r.erreur);
        continue;
      }
      ajout.push({ id: idNouveau("ph"), ...r.fichier });
    }
    if (ajout.length) setS((x) => ({ ...x, photos: [...x.photos, ...ajout] }));
  };

  const apercus = useMemo(
    () =>
      s.photos.map((p) => ({
        id: p.id,
        nom: p.nom,
        url: typeof URL.createObjectURL === "function" ? urlDepuisBase64(p.mime, p.base64) : "",
      })),
    [s.photos],
  );
  useEffect(
    () => () => {
      for (const a of apercus) if (a.url) URL.revokeObjectURL(a.url);
    },
    [apercus],
  );

  const blocLogement = (
    <div className="space-y-3">
      <label className="block">
        <span className={ETIQUETTE}>Logement</span>
        <select
          aria-label="Logement"
          value={s.bienId}
          onChange={(e) => maj({ bienId: e.target.value })}
          className={CHAMP}
        >
          {biens.map((b) => (
            <option key={b.id} value={b.id}>
              {b.nom}
            </option>
          ))}
        </select>
      </label>
      {!estMenage(s.type) ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={ETIQUETTE}>Type de prestation</span>
            <select
              aria-label="Type de prestation"
              value={s.type}
              onChange={(e) => maj({ type: e.target.value as TypeAssistantMission })}
              className={CHAMP}
            >
              {TYPES_ASSISTANT_MISSION.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          {aDesSousTypes(s.type) ? (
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
                {SOUS_TYPES_MAINTENANCE.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
                <option value={SOUS_TYPE_AUTRE}>Autre…</option>
              </select>
            </label>
          ) : null}
        </div>
      ) : null}
      {aDesSousTypes(s.type) && sousListe === SOUS_TYPE_AUTRE ? (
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
      {!estMenage(s.type) ? (
        <label className="block">
          <span className={ETIQUETTE}>Description</span>
          <input
            aria-label="Description"
            value={s.description}
            maxLength={DESCRIPTION_MAX}
            onChange={(e) => maj({ description: e.target.value })}
            placeholder="ex. Fuite sous l'évier"
            className={CHAMP}
          />
        </label>
      ) : null}
      <div className={BOITE}>
        <p className="text-[13px] font-semibold text-[#151a33]">Réservation liée</p>
        {liables.length === 0 ? (
          <p className="mt-1 text-[12.5px] text-[#6b6f8a]">
            Aucun résident inscrit sur cette période.
          </p>
        ) : (
          <select
            aria-label="Réservation liée"
            value={resaEffective}
            onChange={(e) => maj({ reservationId: e.target.value })}
            className={`${CHAMP} mt-1.5`}
          >
            <option value="">Aucune</option>
            {liables.map((x) => (
              <option key={x.id} value={x.id}>
                {x.occupant || "Voyageur"} · {frCourt(x.arrivee)} → {frCourt(x.depart)}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  );

  const blocPeriode = (
    <div className="space-y-3">
      <div className="rounded-[10px] border border-[#e9ebf2] px-3 py-3">
        <button
          type="button"
          data-testid="mission-entre-reservations"
          onClick={() => {
            const c = creneauEntreReservations(sejours, s.bienId, s.debut);
            if (!c) {
              toastErreur("Aucune réservation autour de cette date.");
              setInfo("Aucune réservation autour de cette date.");
              return;
            }
            maj({
              debut: c.debut,
              fin: c.fin,
              heureDebut: c.heureDebut,
              heureFin: c.heureFin,
              reservationId: c.precedent.id,
            });
            setInfo(
              c.suivant
                ? `Créneau entre le départ de ${c.precedent.occupant || "la réservation précédente"} (${frCourt(c.precedent.depart)} ${c.heureDebut}) et l'arrivée de ${c.suivant.occupant || "la réservation suivante"} (${frCourt(c.suivant.arrivee)}).`
                : `Après le départ de ${c.precedent.occupant || "la réservation précédente"} (${frCourt(c.precedent.depart)} ${c.heureDebut}) : aucune arrivée ensuite.`,
            );
          }}
          className={BOUTON_SECONDAIRE}
        >
          ⇤ Entre les deux réservations ⇥
        </button>
        {info ? (
          <p data-testid="mission-info-creneau" className="mt-1.5 text-[12px] text-[#6b6f8a]">
            {info}
          </p>
        ) : null}
        <div className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-2">
          <span className="text-[12.5px] text-[#6b6f8a]">Début</span>
          <input
            type="date"
            aria-label="Début de la période"
            value={s.debut}
            onChange={(e) => maj({ debut: e.target.value })}
            className={CHAMP}
          />
          <input
            type="time"
            aria-label="Heure de début"
            value={s.heureDebut}
            onChange={(e) => maj({ heureDebut: e.target.value })}
            className={`${CHAMP} w-[110px]`}
          />
          <span className="text-[12.5px] text-[#6b6f8a]">Fin</span>
          <input
            type="date"
            aria-label="Fin de la période"
            value={s.fin}
            min={s.debut}
            onChange={(e) => maj({ fin: e.target.value })}
            className={CHAMP}
          />
          <input
            type="time"
            aria-label="Heure de fin"
            value={s.heureFin}
            onChange={(e) => maj({ heureFin: e.target.value })}
            className={`${CHAMP} w-[110px]`}
          />
        </div>
        <p data-testid="mission-resume-periode" className="mt-2 text-[12.5px] text-[#6b6f8a]">
          {resumePeriode(s)}
        </p>
        <p className="mt-1.5 text-[12.5px] text-[#6b6f8a]">
          {decode.porteur === "teammate" || decode.porteur === "proprietaire"
            ? "Mission interne : choisissez votre créneau dans cette période."
            : "Le prestataire extérieur choisit son créneau dans cette période et le propose avec son devis."}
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
            ? `Le ${jourCourt(s.debut)} est le jour de départ de ${sejour.occupant || "la réservation précédente"}${sejour.heureDepart ? ` (départ à ${sejour.heureDepart})` : ""} : intervenez après son départ.`
            : `Le ${jourCourt(s.fin)} est le jour d'arrivée de ${sejour.occupant || "la réservation suivante"}${sejour.heureArrivee ? ` (arrivée à ${sejour.heureArrivee})` : ""} : terminez avant son arrivée.`}
        </p>
      ))}
    </div>
  );

  const blocLiterie = (
    <div className="space-y-3">
      <div className={BOITE}>
        <p className="text-[13px] font-semibold text-[#151a33]">Configuration des lits</p>
        <label className="mt-2 block">
          <span className={ETIQUETTE}>Lits à préparer</span>
          <input
            aria-label="Lits à préparer"
            type="number"
            min={0}
            max={50}
            value={s.literie.litsAPreparer ?? ""}
            onChange={(e) =>
              maj({
                literie: {
                  ...s.literie,
                  litsAPreparer: e.target.value === "" ? null : Math.round(Number(e.target.value)),
                },
              })
            }
            placeholder="ex. 2"
            className={`${CHAMP} w-[120px]`}
          />
        </label>
        <label className="mt-2 block">
          <span className={ETIQUETTE}>Précisions literie</span>
          <input
            aria-label="Précisions literie"
            value={s.literie.note}
            maxLength={CONSIGNES_MAX}
            onChange={(e) => maj({ literie: { ...s.literie, note: e.target.value } })}
            placeholder="ex. canapé-lit du salon non utilisé"
            className={CHAMP}
          />
        </label>
        <p className="mt-1.5 text-[12px] text-[#6b6f8a]">
          Décochez mentalement les lits qui ne serviront pas (ex. 2 voyageurs dans un logement à
          plusieurs chambres) : le linge à installer est calculé sur les lits à préparer.
          {resaEffective
            ? " Configuration modifiable aussi par le résident lors de son check-in."
            : " Reliez la mission à une réservation pour reprendre la configuration choisie par le résident."}
        </p>
      </div>
    </div>
  );

  const blocLinge = (
    <div className="space-y-3">
      <div className={BOITE}>
        <p className="text-[13px] font-semibold text-[#151a33]">
          Linge et consommables{" "}
          <span className="ml-1 rounded-full bg-[#e3f6e7] px-2 py-0.5 text-[11px] font-bold text-[#2e7a43]">
            Options de base
          </span>
        </p>
        <p className="mt-2 text-[12.5px] text-[#6b6f8a]">Linge propre</p>
        <Segment
          label="Linge propre"
          options={SOURCES_LINGE}
          valeur={s.linge.source}
          onChange={(v) => maj({ linge: { ...s.linge, source: v } })}
        />
        {s.linge.source !== "prestataire" ? (
          <label className="mt-2 block">
            <span className={ETIQUETTE}>
              {s.linge.source === "gestionnaire"
                ? "Lieu où récupérer le linge"
                : "Emplacement du linge dans le logement"}
            </span>
            <input
              aria-label="Emplacement du linge"
              value={s.linge.emplacement}
              maxLength={200}
              onChange={(e) => maj({ linge: { ...s.linge, emplacement: e.target.value } })}
              placeholder={
                s.linge.source === "gestionnaire"
                  ? "ex. local à linge, cave (lot 12)"
                  : "ex. placard de l'entrée"
              }
              className={CHAMP}
            />
          </label>
        ) : null}
        <label className="mt-2 block">
          <span className={ETIQUETTE}>Linge sale</span>
          <select
            aria-label="Linge sale"
            value={s.linge.sale}
            onChange={(e) =>
              maj({ linge: { ...s.linge, sale: e.target.value as LingeSaisie["sale"] } })
            }
            className={CHAMP}
          >
            {LINGE_SALE.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-2 block">
          <span className={ETIQUETTE}>Consommables à installer</span>
          <input
            aria-label="Consommables à installer"
            value={s.linge.note}
            maxLength={CONSIGNES_MAX}
            onChange={(e) => maj({ linge: { ...s.linge, note: e.target.value } })}
            placeholder="ex. papier toilette, savon, capsules café"
            className={CHAMP}
          />
        </label>
        <p className="mt-1.5 text-[12px] text-[#6b6f8a]">
          Repris dans la rubrique « Linge et consommables » de la mission, dans l'application mobile
          du prestataire.
        </p>
      </div>
    </div>
  );

  const resume = resumeRecurrence(s);
  // Récurrence mensuelle : sans choix explicite, le jour, le rang et le jour de semaine sont
  // ceux de la date de début (« le 12 », « le 2e mardi »).
  const jourDuMoisDebut = Number(s.debut.slice(8, 10)) || 1;
  const jourDuMoisAffiche = s.jourDuMois ?? jourDuMoisDebut;
  const jourSemaineDebut = (() => {
    const j = new Date(`${s.debut}T12:00:00Z`).getUTCDay();
    return Number.isNaN(j) ? 1 : j === 0 ? 7 : j;
  })();
  const jourSemaineAffiche = s.jourSemaineMois ?? jourSemaineDebut;
  const rangAffiche =
    RANGS_DANS_MOIS.find((r) => r.id === (s.rangDansMois ?? rangDuJour(s.debut)))?.label ?? "";
  const blocPrestataire = (
    <div className="space-y-3">
      <div className={BOITE}>
        <p className="text-[12.5px] text-[#6b6f8a]">Paiement de la prestation attribué à</p>
        <Segment
          label="Paiement attribué à"
          options={PAIEMENTS.map((p) => ({
            ...p,
            desactive: p.id === "locataire" && !resaEffective,
          }))}
          valeur={s.attribution}
          onChange={(v) => maj({ attribution: s.attribution === v ? "" : v })}
        />
      </div>
      {estMenage(s.type) || s.type === "Maintenance" ? (
        <div className={BOITE} data-testid="mission-recurrence">
          <p className="text-[12.5px] text-[#6b6f8a]">Récurrence</p>
          <Segment
            label="Récurrence"
            options={[
              { id: "ponctuelle", label: "Mission ponctuelle" },
              { id: "recurrente", label: "Mission récurrente" },
            ]}
            valeur={s.recurrente ? "recurrente" : "ponctuelle"}
            onChange={(v) => maj({ recurrente: v === "recurrente" })}
          />
          {s.recurrente ? (
            <>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="block">
                  <span className={ETIQUETTE}>Fréquence</span>
                  <select
                    aria-label="Fréquence"
                    value={s.frequence}
                    onChange={(e) => maj({ frequence: e.target.value as FrequenceRecurrence })}
                    className={CHAMP}
                  >
                    {FREQUENCES_RECURRENCE.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>
                {s.frequence === "P" ? (
                  <div className="sm:col-span-2" data-testid="mission-recurrence-perso">
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="block">
                        <span className={ETIQUETTE}>Toutes les</span>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          aria-label="Toutes les N"
                          value={s.intervalle}
                          onChange={(e) => maj({ intervalle: Math.floor(Number(e.target.value)) })}
                          className={`${CHAMP} w-[80px]`}
                        />
                      </label>
                      <label className="block">
                        <span className={ETIQUETTE}>Unité</span>
                        <select
                          aria-label="Unité de récurrence"
                          value={s.unite}
                          onChange={(e) => maj({ unite: e.target.value as UniteRecurrence })}
                          className={CHAMP}
                        >
                          <option value="jour">jour(s)</option>
                          <option value="semaine">semaine(s)</option>
                          <option value="mois">mois</option>
                        </select>
                      </label>
                    </div>
                    {s.unite === "semaine" ? (
                      <div
                        role="group"
                        aria-label="Jours de la semaine"
                        className="mt-2 flex flex-wrap gap-1.5"
                      >
                        {JOURS_SEMAINE_COURTS.map((libelle, i) => {
                          const jour = i + 1;
                          const actif = s.joursSemaine.includes(jour);
                          return (
                            <label
                              key={jour}
                              className={`flex min-h-[40px] min-w-[44px] cursor-pointer items-center justify-center rounded-[10px] px-2 text-[13px] font-semibold ${
                                actif ? "bg-[#2c45d1] text-white" : "bg-[#f2f3f8] text-[#151a33]"
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="sr-only"
                                aria-label={JOURS_SEMAINE_LONGS[i]!}
                                checked={actif}
                                onChange={() =>
                                  maj({
                                    joursSemaine: actif
                                      ? s.joursSemaine.filter((j) => j !== jour)
                                      : [...s.joursSemaine, jour].sort((x, y) => x - y),
                                  })
                                }
                              />
                              {libelle}
                            </label>
                          );
                        })}
                      </div>
                    ) : null}
                    {s.unite === "mois" ? (
                      <div className="mt-2 space-y-2" data-testid="mission-recurrence-mois">
                        <Segment
                          label="Jour du mois"
                          options={[
                            {
                              id: "jour",
                              label: `Le ${jourDuMoisAffiche === 1 ? "1er" : jourDuMoisAffiche} du mois`,
                            },
                            {
                              id: "rang",
                              label: `Le ${rangAffiche} ${JOURS_SEMAINE_LONGS[jourSemaineAffiche - 1]!.toLowerCase()} du mois`,
                            },
                          ]}
                          valeur={s.modeMois}
                          onChange={(v) => maj({ modeMois: v as ModeMois })}
                        />
                        {s.modeMois === "jour" ? (
                          <label className="block">
                            <span className={ETIQUETTE}>Le</span>
                            <input
                              type="number"
                              min={1}
                              max={31}
                              aria-label="Jour du mois (1 à 31)"
                              value={s.jourDuMois ?? jourDuMoisDebut}
                              onChange={(e) =>
                                maj({
                                  jourDuMois:
                                    e.target.value === ""
                                      ? null
                                      : Math.floor(Number(e.target.value)),
                                })
                              }
                              className={`${CHAMP} w-[80px]`}
                            />
                          </label>
                        ) : (
                          <div className="flex flex-wrap items-end gap-2">
                            <label className="block">
                              <span className={ETIQUETTE}>Le</span>
                              <select
                                aria-label="Rang dans le mois"
                                value={String(s.rangDansMois ?? rangDuJour(s.debut))}
                                onChange={(e) =>
                                  maj({ rangDansMois: Number(e.target.value) as RangDansMois })
                                }
                                className={CHAMP}
                              >
                                {RANGS_DANS_MOIS.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block">
                              <span className={ETIQUETTE}>Jour</span>
                              <select
                                aria-label="Jour de la semaine du mois"
                                value={String(jourSemaineAffiche)}
                                onChange={(e) => maj({ jourSemaineMois: Number(e.target.value) })}
                                className={CHAMP}
                              >
                                {JOURS_SEMAINE_LONGS.map((libelle, i) => (
                                  <option key={libelle} value={i + 1}>
                                    {libelle.toLowerCase()}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                        )}
                        {jourParfoisAbsent(s) ? (
                          <label className="block">
                            <span className={ETIQUETTE}>Les mois où ce jour n'existe pas</span>
                            <select
                              aria-label="Les mois où ce jour n'existe pas"
                              value={s.siJourAbsent}
                              onChange={(e) =>
                                maj({ siJourAbsent: e.target.value as SiJourAbsent })
                              }
                              className={CHAMP}
                            >
                              <option value="dernier">
                                {s.modeMois === "rang"
                                  ? `Passer le dernier ${JOURS_SEMAINE_LONGS[jourSemaineAffiche - 1]!.toLowerCase()} du mois`
                                  : "Passer le dernier jour du mois"}
                              </option>
                              <option value="sauter">Pas de passage ce mois-là</option>
                            </select>
                          </label>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <label className="block">
                  <span className={ETIQUETTE}>Jusqu'au</span>
                  <input
                    type="date"
                    aria-label="Jusqu'au"
                    value={s.finRecurrence}
                    min={s.debut}
                    onChange={(e) => maj({ finRecurrence: e.target.value })}
                    className={CHAMP}
                  />
                </label>
              </div>
              <p
                data-testid="mission-resume-recurrence"
                className="mt-1.5 text-[12.5px] text-[#6b6f8a]"
              >
                {resume}
              </p>
            </>
          ) : null}
        </div>
      ) : null}
      <label className="block">
        <span className={ETIQUETTE}>Attribution</span>
        <select
          aria-label="Qui intervient"
          value={s.assigne}
          onChange={(e) => maj({ assigne: e.target.value })}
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
      <div className={BOITE}>
        <label className="flex items-center gap-2 text-[13px]">
          <input
            type="checkbox"
            aria-label="Pas de tarif proposé"
            checked={s.pasDeTarif}
            onChange={(e) => maj({ pasDeTarif: e.target.checked })}
          />
          <b>Pas de tarif proposé</b>
          <span className="text-[12px] text-[#6b6f8a]">
            le prestataire propose librement son prix dans son devis
          </span>
        </label>
        {s.pasDeTarif ? (
          <p className="mt-2 rounded-[8px] bg-[#f6f7fb] px-2.5 py-2 text-[12px] text-[#6b6f8a]">
            ⓘ Aucun tarif indiqué : le prestataire verra « Tarif libre, proposez votre prix » et
            fixera le montant dans son devis, que vous validerez ensuite.
          </p>
        ) : (
          <div className="mt-2 grid items-end gap-2 sm:grid-cols-2">
            <label className="block">
              <span className={ETIQUETTE}>Tarif indicatif de la prestation (€)</span>
              <input
                aria-label="Tarif indicatif"
                inputMode="decimal"
                value={s.tarif}
                onChange={(e) => {
                  setTarifTouche(true);
                  maj({ tarif: e.target.value });
                }}
                placeholder="ex. 80"
                className={CHAMP}
              />
            </label>
            <p data-testid="mission-source-tarif" className="text-[12px] text-[#6b6f8a]">
              {sourceAuto && !tarifTouche
                ? `Proposé d'après ${sourceAuto} ; modifiable.`
                : "Proposé d'après la grille du prestataire ou le contrat ; modifiable."}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  const blocConsignes = (
    <div>
      <label className="block">
        <span className={ETIQUETTE}>Descriptif de la mission · consignes pour le prestataire</span>
        <span className="mb-1.5 inline-block rounded-full bg-[#e3e7f6] px-2.5 py-0.5 text-[11.5px] font-bold text-[#2c3aa8]">
          Visible par le prestataire
        </span>
        <textarea
          aria-label="Consignes pour le prestataire"
          value={s.consignes}
          maxLength={CONSIGNES_MAX}
          onChange={(e) => maj({ consignes: e.target.value })}
          rows={4}
          placeholder="Écrivez ici vos consignes pour le prestataire : ex. clé chez la gardienne"
          className="w-full rounded-[10px] border border-[#e3e4ea] bg-[#f2f3f8] px-3 py-2 text-[14px] text-[#151a33] outline-none focus:border-[#2c45d1] focus:ring-2 focus:ring-[#2c45d1]/25"
        />
      </label>
      <div className="mt-2 flex flex-wrap gap-2" data-testid="mission-photos">
        {apercus.map((p) => (
          <span
            key={p.id}
            className="relative size-[72px] overflow-hidden rounded-[10px] border border-[#e3e4ea]"
          >
            {p.url ? <img src={p.url} alt={p.nom} className="size-full object-cover" /> : null}
            <button
              type="button"
              aria-label={`Retirer la photo ${p.nom}`}
              onClick={() => setS((x) => ({ ...x, photos: x.photos.filter((y) => y.id !== p.id) }))}
              className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-white/90 text-[12px]"
            >
              ×
            </button>
          </span>
        ))}
        <button
          type="button"
          onClick={() => champPhoto.current?.click()}
          className="grid size-[72px] place-items-center rounded-[10px] border border-dashed border-[#b9c0ea] text-center text-[11px] text-[#2c3aa8]"
        >
          <span>
            <Camera className="mx-auto size-4" aria-hidden />
            Ajouter une photo
          </span>
        </button>
        <input
          ref={champPhoto}
          type="file"
          accept="image/*"
          multiple
          hidden
          aria-label="Photo pour le prestataire"
          onChange={(e) => {
            void ajouterPhotos(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      <p className="mt-1.5 text-[12px] text-[#6b6f8a]">
        Ex. emplacement de la boîte à clés, appareil à vérifier, tache à traiter. Les photos sont
        visibles par le prestataire dans le détail de la mission.
      </p>
      <dl className="mt-3 rounded-[10px] bg-[#f6f7fb] px-3 py-2.5 text-[12.5px] text-[#151a33]">
        <div className="flex gap-2">
          <dt className="text-[#6b6f8a]">Mission</dt>
          <dd data-testid="mission-recap-type" className="font-semibold">
            {aDesSousTypes(s.type) && sousType
              ? `Maintenance · ${sousType}`
              : (TYPES_ASSISTANT_MISSION.find((t) => t.id === s.type)?.label ?? s.type)}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-[#6b6f8a]">Période</dt>
          <dd>{s.recurrente ? resume : resumePeriode(s)}</dd>
        </div>
      </dl>
    </div>
  );

  const contenu: Record<EtapeMission, ReactNode> = {
    1: blocLogement,
    2: blocPeriode,
    3: blocLiterie,
    4: blocLinge,
    5: blocPrestataire,
    6: blocConsignes,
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
          {titreAssistant(s.type, sousType)}
        </DialogTitle>
        <DialogDescription className="text-[13.5px] text-[#6b6f8a]">
          {sousTitre || "Logement, période d'intervention, paiement et consignes."}
        </DialogDescription>

        <ol className="mt-3 space-y-2">
          {etapes.map((e) => {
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
                    {titres[e]}
                  </h3>
                  {active ? (
                    <span className="text-[11.5px] text-[#9a9db3]">
                      Étape {e} sur {n}
                    </span>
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
                    {contenu[etapeMetier(s.type, e)]}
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
                      {e < n ? (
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

        {etape === n ? (
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button type="button" onClick={onFermer} className={BOUTON_SECONDAIRE}>
              Annuler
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
