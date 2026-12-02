// SOURCE: maquette « Créer une Mission » (chantier facturation, PR 4/6).
// Ordre des champs : type, titre, date et heure, réservation, période, assigné à,
// description, attribution, tarif. La méta JSON de `description` reste le format
// d'échange ; le serveur (PR 3) en dérive les colonnes et la valide.

import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth, useDroit } from "@/auth/auth-context";
import { AnneauPaiement, CoquilleDetails } from "@/components/dashboard/CoquilleDetails";
import type { MissionMo1 } from "@/data/planning-mo1";
import { formatJourCourt, formatMontant } from "@/data/reservations-mo1";
import {
  ajouterMission,
  ajouterNotif,
  enregistrerEncaissement,
  idNouveau,
  modifierMission,
  retirerMission,
  useSession,
} from "@/data/session";
import { apercuTarifMissionDistant } from "@/data/session-remote";
import { emojiMission } from "@/data/v1-metier";
import { BAREME_FRAIS_GESTION_CENTIMES } from "@/lib/analyse-finance";
import { listerEquipe } from "@/lib/auth.functions";
import { confirmer, toastErreur, toastOk } from "@/lib/feedback";
import {
  TYPES_PRESTATION,
  descriptionVisible,
  ecrireDescription,
  heureAffichee,
  horaireDansPlage,
  joursPrestation,
  lireMetaPrestation,
  plageValide,
  type AttributionPrestation,
  type MetaPrestation,
  type PorteurPrestation,
} from "@/lib/gestionnaire-planning";
import {
  choixAssigne,
  decoderChoixAssigne,
  fusionnerMetaFenetre,
  libelleOrigineTarif,
} from "@/lib/fenetre-mission";
import { tarifAffiche } from "@/lib/mission-facturation-serveur";

const champ =
  "mt-1 h-11 w-full min-w-0 rounded-card border border-line bg-white px-3 text-sm text-ink outline-none md:h-9";
const etiquette = "block min-w-0 text-xs text-ink-muted";
// Champs date et heure : moins de marge interne pour tenir à 320 px.
const champSerre = champ.replace("px-3", "px-2");
const champTuile =
  "mt-1 h-8 w-full min-w-0 max-w-full rounded-md border border-border bg-card px-2 text-[0.75rem] text-ink outline-none";

function euros(centimes: number) {
  return (centimes / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}

export function CreatePrestationDialog({
  ouvert,
  onFermer,
  bienId,
  date,
  mission,
}: {
  ouvert: boolean;
  onFermer: () => void;
  bienId?: string | undefined;
  date?: string | undefined;
  mission?: MissionMo1 | null | undefined;
}) {
  const session = useSession();
  const auth = useAuth();
  // La liste d'équipe est réservée au droit « gérer l'équipe » : sans lui, le
  // serveur refuse (à raison) et l'appel ne ferait que remonter une erreur.
  // Sans liste, le champ « assigné » retombe sur la saisie libre.
  const peutListerEquipe = useDroit("gerer-equipe");
  const peutEncaisser = useDroit("mod-reservations");
  const edition = Boolean(mission);
  const { data: equipe } = useQuery({
    queryKey: ["equipe-prestation", auth?.orgId],
    queryFn: () => listerEquipe(),
    enabled: ouvert && peutListerEquipe && Boolean(auth?.orgId),
    staleTime: 60_000,
  });
  const [type, setType] = useState<MissionMo1["type"]>("Menage");
  const [typeLibre, setTypeLibre] = useState("");
  const [creerType, setCreerType] = useState(false);
  const [titre, setTitre] = useState("");
  const [logement, setLogement] = useState(bienId ?? "");
  const [jour, setJour] = useState(date ?? "");
  const [heure, setHeure] = useState("10:00");
  const [lierResa, setLierResa] = useState(false);
  const [reservationId, setReservationId] = useState("");
  const [periode, setPeriode] = useState(false);
  const [jourFin, setJourFin] = useState(date ?? "");
  const [plageDebut, setPlageDebut] = useState("10:00");
  const [plageFin, setPlageFin] = useState("14:00");
  const [precise, setPrecise] = useState("");
  const [choix, setChoix] = useState("");
  const [choixInitial, setChoixInitial] = useState("");
  const [description, setDescription] = useState("");
  const [attribution, setAttribution] = useState<AttributionPrestation | "">("");
  const [tarif, setTarif] = useState("");
  const [noteInterne, setNoteInterne] = useState("");
  const [paiementSaisi, setPaiementSaisi] = useState("");
  const [onglet, setOnglet] = useState<"prestataire" | "logement" | "statut">("prestataire");

  useEffect(() => {
    if (!ouvert) return;
    const meta = mission ? lireMetaPrestation(mission.description) : {};
    const avecPlage = Boolean(meta.plageDebut && meta.plageFin);
    setType(mission?.type ?? "Menage");
    setTypeLibre(meta.typeLibre ?? "");
    setCreerType(Boolean(meta.typeLibre));
    setTitre(mission ? descriptionVisible(mission.titre) : "");
    setLogement(mission?.bienId ?? bienId ?? session.biens[0]?.id ?? "");
    setJour(mission?.date ?? date ?? "");
    setJourFin(mission?.date ?? date ?? "");
    setHeure(avecPlage ? (meta.plageDebut ?? "10:00") : mission?.heure?.slice(0, 5) || "10:00");
    setLierResa(Boolean(meta.reservationId));
    setReservationId(meta.reservationId ?? "");
    setPeriode(avecPlage);
    setPlageDebut(meta.plageDebut ?? "10:00");
    setPlageFin(meta.plageFin ?? "14:00");
    setPrecise(meta.horairePrecise ?? "");
    const initial = mission ? choixAssigne(meta, mission.assigne) : "";
    setChoix(initial);
    setChoixInitial(initial);
    setDescription(mission ? descriptionVisible(mission.description) : "");
    setAttribution(meta.attribution ?? "");
    setTarif(meta.tarif != null ? String(meta.tarif) : "");
    setNoteInterne(meta.noteInterne ?? "");
    setPaiementSaisi("");
  }, [ouvert, mission, bienId, date, session.biens]);

  const membres = useMemo(
    () =>
      (equipe ?? [])
        .filter((m) => m.statut === "actif")
        .map((m) => `${m.prenom} ${m.nom}`.trim())
        .filter(Boolean),
    [equipe],
  );
  const decode = decoderChoixAssigne(choix);
  // Valeur enregistrée qui n'est plus dans les listes : on la garde visible.
  const horsListe =
    decode.porteur === "prestataire" &&
    decode.nom &&
    !session.prestataires.some((p) => p.nom === decode.nom)
      ? choix
      : decode.porteur === "teammate" && decode.nom && !membres.includes(decode.nom)
        ? choix
        : "";

  const sejours = session.reservationsDossier.filter(
    (r) =>
      r.bienId === logement &&
      r.statut !== "Annulé" &&
      (edition || (r.arrivee <= ((periode && jourFin) || jour) && r.depart >= jour)),
  );
  const sejourCourant =
    reservationId && !sejours.some((r) => r.id === reservationId)
      ? session.reservationsDossier.find((r) => r.id === reservationId)
      : undefined;

  const typeStocke: MissionMo1["type"] = creerType && typeLibre.trim() ? "Maintenance" : type;
  const { data: apercu } = useQuery({
    queryKey: [
      "apercu-tarif-mission",
      auth?.orgId,
      typeStocke,
      decode.porteur,
      decode.nom,
      attribution,
    ],
    queryFn: () =>
      apercuTarifMissionDistant({
        data: {
          type: typeStocke,
          assigne: decode.nom,
          porteur: decode.porteur,
          attribution: attribution || null,
        },
      }),
    enabled: ouvert && Boolean(auth?.orgId),
    staleTime: 30_000,
  });
  const manuel = tarif.trim() ? Math.max(0, Number(tarif.replace(",", ".")) || 0) : null;
  const affiche = tarifAffiche({
    manuelEuros: manuel,
    auto: apercu?.ok ? apercu.tarif : null,
    type: typeStocke,
    porteur: decode.porteur,
    bareme: BAREME_FRAIS_GESTION_CENTIMES,
  });

  const enregistrer = (origine?: "signifier") => {
    const bien = logement || bienId;
    const debut = mission?.date ?? jour;
    if (!bien || !debut) {
      toastErreur("Indiquez le logement et la date.");
      return;
    }
    if (periode && !plageValide(plageDebut, plageFin)) {
      toastErreur("Dans la période, l'heure de fin doit suivre l'heure de début.");
      return;
    }
    if (periode && !edition && jourFin && jourFin < debut) {
      toastErreur("La période doit finir après son début.");
      return;
    }
    if (!periode && !/^\d{2}:\d{2}$/.test(heure)) {
      toastErreur("Indiquez l'heure de la mission.");
      return;
    }
    if (edition && periode && !horaireDansPlage(precise, plageDebut, plageFin)) {
      toastErreur("L'horaire précis doit rester dans la période indiquée au prestataire.");
      return;
    }
    const typeLibrePropre = creerType ? typeLibre.trim() : "";
    if (creerType && !typeLibrePropre) {
      toastErreur("Indiquez le nom du type de mission.");
      return;
    }
    const resa = lierResa ? reservationId : "";
    if (decode.porteur !== "proprietaire" && attribution === "locataire" && !resa) {
      toastErreur("Une mission facturée au locataire doit être associée à une réservation.");
      return;
    }
    const precedente: MetaPrestation = mission
      ? lireMetaPrestation(
          session.missions.find((item) => item.id === mission.id)?.description ??
            mission.description,
        )
      : {};
    const meta = fusionnerMetaFenetre(precedente, {
      periode,
      plageDebut,
      plageFin,
      horairePrecise: edition && periode ? precise : "",
      attribution: decode.porteur === "proprietaire" ? "" : attribution,
      tarif: manuel,
      reservationId: resa,
      typeLibre: typeLibrePropre,
      porteur: decode.porteur,
      ouvert: choix === "ouvert",
      choixInchange: choix === choixInitial,
    });
    if (noteInterne.trim()) meta.noteInterne = noteInterne.trim();
    else delete meta.noteInterne;
    if (origine === "signifier") {
      meta.signifiee = true;
      meta.envoi = "envoyee";
    }
    const libelle =
      typeLibrePropre || titre.trim() || TYPES_PRESTATION.find((t) => t.id === type)?.label || type;
    const commun = {
      type: typeStocke,
      titre: libelle,
      emoji: emojiMission(typeStocke),
      heure: heureAffichee(periode ? "" : heure, meta),
      assigne: decode.assigne,
      description: ecrireDescription(description.trim() || `${libelle} planifié.`, meta),
      bienId: bien,
    };
    const statutSignifie = origine === "signifier" ? ("en_cours" as const) : undefined;
    if (edition && mission) {
      modifierMission(mission.id, {
        ...commun,
        ...(statutSignifie ? { statut: statutSignifie } : {}),
      });
      if (origine === "signifier") {
        ajouterNotif({
          titre: "Mission signifiée au prestataire",
          detail: `${libelle} · ${decode.nom || decode.assigne}`,
          href: `/missions/${mission.id}`,
        });
      }
      toastOk(
        origine === "signifier" && decode.nom
          ? `Mission signifiée à ${decode.nom}`
          : "Mission mise à jour.",
      );
      onFermer();
      return;
    }
    const jours = periode ? joursPrestation(debut, jourFin || debut) : [debut];
    const baseId = idNouveau("ms");
    jours.forEach((jourPose, index) => {
      ajouterMission({
        id: index === 0 ? baseId : `${baseId}-${index}`,
        date: jourPose,
        statut: statutSignifie ?? "a_faire",
        ...commun,
      });
    });
    if (origine === "signifier") {
      ajouterNotif({
        titre: "Mission signifiée au prestataire",
        detail: `${libelle} · ${decode.nom || decode.assigne}`,
        href: `/missions/${baseId}`,
      });
    }
    toastOk(
      origine === "signifier" && decode.nom
        ? `Mission signifiée à ${decode.nom}`
        : jours.length > 1
          ? `Mission posée sur ${jours.length} jours. Le prestataire choisira son horaire dans la période.`
          : "Mission ajoutée.",
    );
    onFermer();
  };

  const resaAffichee = reservationId
    ? session.reservationsDossier.find((r) => r.id === reservationId)
    : undefined;
  const upsellsResa = (resaAffichee?.upsellIds ?? []).reduce((somme, id) => {
    const ligne = session.parametrage.upsells.find((u) => u.id === id);
    return somme + (ligne?.prix ?? 0);
  }, 0);

  if (!ouvert) return null;
  const libelleType = TYPES_PRESTATION.find((t) => t.id === type)?.label ?? type;
  const nomLogement = session.biens.find((b) => b.id === logement)?.nom || "—";
  const statutVisible = edition && mission?.statut === "terminee" ? "Validé" : "À valider";

  return (
    <CoquilleDetails
      onFermer={onFermer}
      type={libelleType}
      typeControle={
        <label className="text-[0] leading-none">
          Type
          <select
            value={creerType ? "__creer__" : type}
            onChange={(e) => {
              if (e.target.value === "__creer__") {
                setCreerType(true);
                return;
              }
              setCreerType(false);
              setType(e.target.value as MissionMo1["type"]);
            }}
            aria-label="Type"
            className="h-6 max-w-[7.5rem] rounded-sm border border-muted-foreground/50 bg-secondary px-1 text-[0.68rem] text-foreground"
          >
            {TYPES_PRESTATION.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
            <option value="__creer__">Créer un type…</option>
          </select>
        </label>
      }
      logement={nomLogement}
      prestataire={decode.nom || "Prestataire"}
      statut={statutVisible}
      onglet={onglet}
      onOnglet={setOnglet}
      pied={
        <>
          <Link
            to="/messagerie"
            className="inline-flex h-8 items-center rounded-md border border-border px-2 text-[0.68rem]"
          >
            Envoyer un message
          </Link>
          <button
            type="button"
            onClick={() => setChoix("ouvert")}
            className="h-8 rounded-md border border-border px-2 text-[0.68rem]"
          >
            Proposer sur le Market Place
          </button>
          <button
            type="button"
            onClick={() => {
              if (!decode.nom && choix !== "proprio") {
                toastErreur("Choisissez un prestataire");
                return;
              }
              enregistrer("signifier");
            }}
            className="h-8 rounded-md border border-border px-2 text-[0.68rem]"
          >
            Signifier la mission au prestataire
          </button>
          <button
            type="button"
            onClick={() => {
              if (!resaAffichee) {
                toastOk("Aucun séjour associé : les upsells s'ajoutent depuis la réservation.");
                return;
              }
              toastOk("Les upsells de ce séjour se gèrent dans son panneau.");
            }}
            className="h-8 rounded-md border border-border px-2 text-[0.68rem]"
          >
            Ajouter Upsells
          </button>
          <button
            type="button"
            onClick={() => toastOk("Aucun rapport d'intervention n'est déposé pour cette mission.")}
            className="h-8 rounded-md bg-secondary px-2 text-[0.68rem]"
          >
            Voir rapport d'intervention
          </button>
          <button
            type="button"
            onClick={() => {
              if (!resaAffichee) {
                toastOk("Aucun séjour associé : le remboursement se fait depuis la réservation.");
                return;
              }
              toastOk("Ouvrez le séjour pour enregistrer le remboursement.");
            }}
            className="h-8 rounded-md bg-secondary px-2 text-[0.68rem]"
          >
            Remboursement
          </button>
          <button
            type="button"
            onClick={() => {
              if (!edition || !mission) {
                onFermer();
                return;
              }
              void confirmer({
                titre: "Supprimer cette prestation ?",
                description: `${mission.titre} disparaît du calendrier.`,
                libelleConfirmer: "Supprimer",
                danger: true,
              }).then((ok) => {
                if (!ok) return;
                retirerMission(mission.id);
                toastOk("Prestation supprimée.");
                onFermer();
              });
            }}
            className="h-8 rounded-md bg-secondary px-2 text-[0.68rem]"
          >
            Supprimer
          </button>
          <button
            type="button"
            onClick={onFermer}
            className="h-8 rounded-md border border-border px-2 text-[0.68rem]"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => enregistrer()}
            className="h-8 rounded-md bg-ink px-3 text-[0.68rem] font-medium text-white"
          >
            Enregistrer
          </button>
        </>
      }
    >
      {creerType && (
        <label className="tile mb-2 block min-w-0 text-left text-[0.68rem] text-muted-foreground">
          Nouveau type
          <input
            value={typeLibre}
            onChange={(e) => setTypeLibre(e.target.value)}
            placeholder="Ex. Pressing, lit bébé"
            className={champTuile}
          />
        </label>
      )}

      <ChampsStaywise
        arrivee={resaAffichee ? formatJourCourt(resaAffichee.arrivee) : "—"}
        heureArrivee={resaAffichee?.heureArrivee || "—"}
        depart={resaAffichee ? formatJourCourt(resaAffichee.depart) : "—"}
        heureDepart={resaAffichee?.heureDepart || "—"}
        reservation={resaAffichee?.occupant || "Aucune"}
        ouverture={
          periode
            ? `du ${formatJourCourt(jour)} - ${plageDebut} au ${formatJourCourt(jourFin || jour)} - ${plageFin}`
            : "—"
        }
        horaireProposee={heure || "—"}
        horairePrestataire={precise || "—"}
        occupant={resaAffichee?.occupant || "—"}
        nom={decode.nom || "—"}
        telephone={session.prestataires.find((p) => p.nom === decode.nom)?.telephone || "—"}
        reste={
          resaAffichee
            ? `${formatMontant(Math.max(0, resaAffichee.montant - resaAffichee.paye))}/${formatMontant(resaAffichee.montant)}`
            : "—"
        }
        prestation={
          affiche.centimes == null ? "—" : `${euros(affiche.centimes)}/${euros(affiche.centimes)}`
        }
        upsells={resaAffichee ? `${formatMontant(upsellsResa)}/${formatMontant(upsellsResa)}` : "—"}
        note={noteInterne}
        onNote={setNoteInterne}
        paiement={paiementSaisi}
        onPaiement={setPaiementSaisi}
        onMandataire={() => {
          setAttribution("mandataire");
          toastOk("Paiement par le mandataire");
        }}
        anneau={{
          paye: resaAffichee?.paye ?? 0,
          prestation: affiche.centimes == null ? 0 : Math.round(affiche.centimes / 100),
          upsells: upsellsResa,
          reste: resaAffichee ? Math.max(0, resaAffichee.montant - resaAffichee.paye) : 0,
          total: resaAffichee ? resaAffichee.montant + upsellsResa : 0,
        }}
        titre={
          <div className="tile min-w-0 text-left">
            <label className="block min-w-0 text-[0.68rem] text-muted-foreground">
              Titre
              <input
                value={titre}
                onChange={(e) => setTitre(e.target.value)}
                placeholder={TYPES_PRESTATION.find((t) => t.id === type)?.label ?? ""}
                className={champTuile}
              />
            </label>
          </div>
        }
        logement={
          !mission ? (
            <div className="tile min-w-0 text-left">
              <label className="block min-w-0 text-[0.68rem] text-muted-foreground">
                Logement
                <select
                  value={logement}
                  onChange={(e) => {
                    setLogement(e.target.value);
                    setReservationId("");
                  }}
                  className={champTuile}
                >
                  {session.biens.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.nom}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null
        }
        date={
          <label className="block min-w-0 text-left text-[0.68rem] font-normal text-muted-foreground">
            Date
            <input
              type="date"
              value={jour}
              onChange={(e) => {
                setJour(e.target.value);
                if (!jourFin || jourFin < e.target.value) setJourFin(e.target.value);
              }}
              className={champTuile}
              disabled={edition}
            />
          </label>
        }
        heure={
          <label className="block min-w-0 text-left text-[0.68rem] font-normal text-muted-foreground">
            Heure
            <input
              type="time"
              value={periode ? plageDebut : heure}
              onChange={(e) => (periode ? setPlageDebut(e.target.value) : setHeure(e.target.value))}
              className={champTuile}
            />
          </label>
        }
        onEnregistrerPaiement={() => {
          if (!peutEncaisser) {
            toastErreur("Vous n'avez pas le droit d'enregistrer un paiement.");
            return;
          }
          if (!resaAffichee) {
            toastOk("Aucun séjour associé : le paiement s'enregistre depuis la réservation.");
            return;
          }
          const montant = Number(paiementSaisi.replace(",", ".")) || 0;
          if (montant <= 0) {
            toastErreur("Indiquez un montant");
            return;
          }
          enregistrerEncaissement(resaAffichee.id, resaAffichee.paye + montant, {
            methode: "Virement",
            reference: "Paiement manuel",
            ajoutePar: auth ? `${auth.prenom} ${auth.nom}` : "Gestionnaire",
          });
          setPaiementSaisi("");
          toastOk("Paiement enregistré.");
        }}
      />
      {onglet === "statut" ? <p className="mb-3 text-[0.78rem]">{statutVisible}.</p> : null}
      {onglet === "logement" ? (
        <p className="tile mb-3">
          <span className="tile-label">Nom</span>
          <span className="tile-value block">{nomLogement}</span>
        </p>
      ) : null}
      <div className="min-w-0 space-y-1">
        <label className="flex items-center gap-2 text-xs text-ink-muted">
          <input
            type="checkbox"
            checked={lierResa}
            onChange={(e) => setLierResa(e.target.checked)}
            className="h-4 w-4"
          />
          Associer la mission à la réservation
        </label>
        {lierResa && (
          <label className={etiquette}>
            <span className="sr-only">Réservation</span>
            <select
              aria-label="Réservation"
              value={reservationId}
              onChange={(e) => setReservationId(e.target.value)}
              className={champ}
            >
              <option value="">Choisir une réservation</option>
              {sejourCourant && <option value={sejourCourant.id}>{sejourCourant.occupant}</option>}
              {sejours.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.occupant} · {r.arrivee} → {r.depart}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="min-w-0 space-y-2">
        <label className="flex items-center justify-between gap-2 text-xs text-ink-muted">
          Ouverture d'une période de réalisation
          <input
            type="checkbox"
            role="switch"
            aria-checked={periode}
            checked={periode}
            onChange={(e) => {
              setPeriode(e.target.checked);
              if (e.target.checked) setPlageDebut(heure);
              else setHeure(plageDebut);
            }}
            className="h-4 w-4"
          />
        </label>
        {periode && (
          <>
            <div className="grid min-w-0 grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,7rem)] items-end gap-2">
              <span className="pb-3 text-xs text-ink-muted md:pb-2">Du</span>
              <label className={etiquette}>
                <span className="sr-only">Début de la période</span>
                <input
                  type="date"
                  aria-label="Début de la période"
                  value={jour}
                  onChange={(e) => setJour(e.target.value)}
                  className={champSerre}
                  disabled={edition}
                />
              </label>
              <label className={etiquette}>
                <span className="sr-only">Heure de début</span>
                <input
                  type="time"
                  aria-label="Heure de début"
                  value={plageDebut}
                  onChange={(e) => setPlageDebut(e.target.value)}
                  className={champSerre}
                />
              </label>
            </div>
            <div className="grid min-w-0 grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,7rem)] items-end gap-2">
              <span className="pb-3 text-xs text-ink-muted md:pb-2">Au</span>
              <label className={etiquette}>
                <span className="sr-only">Fin de la période</span>
                <input
                  type="date"
                  aria-label="Fin de la période"
                  value={jourFin}
                  onChange={(e) => setJourFin(e.target.value)}
                  className={champSerre}
                  disabled={edition}
                />
              </label>
              <label className={etiquette}>
                <span className="sr-only">Heure de fin</span>
                <input
                  type="time"
                  aria-label="Heure de fin"
                  value={plageFin}
                  onChange={(e) => setPlageFin(e.target.value)}
                  className={champSerre}
                />
              </label>
            </div>
            <p className="text-[11px] text-ink-muted">
              Une mission par jour de la période. Le prestataire choisit son horaire dans ce
              créneau.
            </p>
            {edition && (
              <label className={etiquette}>
                Horaire précis (choisi par le prestataire)
                <input
                  type="time"
                  value={precise}
                  onChange={(e) => setPrecise(e.target.value)}
                  className={champ}
                />
              </label>
            )}
          </>
        )}
      </div>

      <p className="text-sm font-medium text-ink">Modifier le prestataire</p>
      <label className={etiquette}>
        Assigné à
        <select value={choix} onChange={(e) => setChoix(e.target.value)} className={champ}>
          <option value="">Choisir</option>
          <option value="proprio">Propriétaire (pas de facturation)</option>
          {horsListe && <option value={horsListe}>{decode.nom}</option>}
          {session.prestataires.length > 0 && (
            <optgroup label="Prestataires">
              {session.prestataires.map((p) => (
                <option key={p.id} value={`presta:${p.nom}`}>
                  {p.nom}
                </option>
              ))}
            </optgroup>
          )}
          {membres.length > 0 && (
            <optgroup label="Membres de l'équipe">
              {membres.map((nom) => (
                <option key={nom} value={`team:${nom}`}>
                  {nom}
                </option>
              ))}
            </optgroup>
          )}
          <option value="ouvert">Ouvert (marketplace)</option>
        </select>
      </label>

      <label className={etiquette}>
        Description
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          placeholder="Ex. Installer le lit bébé dans la chambre 1"
          className="mt-1 w-full min-w-0 rounded-card border border-line px-3 py-2 text-sm text-ink outline-none"
        />
      </label>

      {decode.porteur !== "proprietaire" && (
        <label className={etiquette}>
          Prestation attribuée au
          <select
            value={attribution}
            onChange={(e) => setAttribution(e.target.value as AttributionPrestation | "")}
            className={champ}
          >
            <option value="">Choisir</option>
            <option value="mandataire">Mandataire</option>
            <option value="proprietaire">Propriétaire</option>
            <option value="locataire">Locataire</option>
          </select>
        </label>
      )}
      {decode.porteur !== "proprietaire" &&
        attribution === "locataire" &&
        !(lierResa && reservationId) && (
          <p className="text-[11px] text-red-700">
            Facturée au locataire : associez la mission à une réservation.
          </p>
        )}

      {decode.porteur === "proprietaire" ? (
        <p className="rounded-card border border-line bg-surface px-3 py-2 text-xs text-ink-body">
          Le propriétaire réalise la mission : pas de facturation.
        </p>
      ) : (
        <div className="min-w-0 rounded-card border border-line bg-surface px-3 py-2">
          <p className="text-sm text-ink" data-testid="tarif-facture">
            Tarif facturé de la prestation :{" "}
            <strong>{affiche.centimes == null ? "à définir" : euros(affiche.centimes)}</strong>{" "}
            <span className="text-xs text-ink-muted">({libelleOrigineTarif(affiche.origine)})</span>
          </p>
          <label className="mt-2 block text-xs text-ink-muted">
            Modifier le tarif (€)
            <input
              inputMode="decimal"
              value={tarif}
              onChange={(e) => setTarif(e.target.value)}
              placeholder="Laisser vide pour le tarif automatique"
              className={champ}
            />
          </label>
        </div>
      )}
    </CoquilleDetails>
  );
}

function Tuile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="tile text-center">
      <p className="tile-label">{label}</p>
      <div className="tile-value">{children}</div>
    </div>
  );
}

function ChampsStaywise({
  arrivee,
  heureArrivee,
  depart,
  heureDepart,
  reservation,
  ouverture,
  horaireProposee,
  horairePrestataire,
  occupant,
  nom,
  telephone,
  reste,
  prestation,
  upsells,
  note,
  onNote,
  paiement,
  onPaiement,
  onMandataire,
  onEnregistrerPaiement,
  anneau,
  titre,
  logement,
  date,
  heure,
}: {
  arrivee: string;
  heureArrivee: string;
  depart: string;
  heureDepart: string;
  reservation: string;
  ouverture: string;
  horaireProposee: string;
  horairePrestataire: string;
  occupant: string;
  nom: string;
  telephone: string;
  reste: string;
  prestation: string;
  upsells: string;
  note: string;
  onNote: (valeur: string) => void;
  paiement: string;
  onPaiement: (valeur: string) => void;
  onMandataire: () => void;
  onEnregistrerPaiement: () => void;
  anneau: {
    paye: number;
    prestation: number;
    upsells: number;
    reste: number;
    total: number;
  } | null;
  titre?: ReactNode;
  logement?: ReactNode;
  date?: ReactNode;
  heure?: ReactNode;
}) {
  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 gap-1.5">
        {titre}
        {logement}
        <Tuile label="Arrivée">
          {arrivee}
          <p className="text-[0.68rem] font-normal">{heureArrivee}</p>
        </Tuile>
        <Tuile label="Départ">
          {depart}
          <p className="text-[0.68rem] font-normal">{heureDepart}</p>
        </Tuile>
        <Tuile label="Réservation associée">{reservation}</Tuile>
        <div className="tile min-w-0 overflow-hidden text-left">
          <p className="tile-label">Horaire d'ouverture de la prestation</p>
          {date ?? <p className="tile-value break-normal">{ouverture}</p>}
          {date && ouverture !== "—" ? (
            <p className="tile-value break-normal">{ouverture}</p>
          ) : null}
        </div>
        <div className="tile min-w-0 overflow-hidden text-left">
          <p className="tile-label">Horaire proposée</p>
          {heure ?? <p className="tile-value break-normal">{horaireProposee}</p>}
          <p className="text-[0.5rem] font-normal text-muted-foreground">
            Horaire proposée par le prestataire
          </p>
          <p className="text-[0.68rem] font-normal">{horairePrestataire}</p>
        </div>
      </div>
      <p className="tile-label">Occupant</p>
      <div className="inline-flex flex-col items-start">
        <div className="grid w-14 place-items-center rounded-md border border-border bg-card px-2 pb-1.5 pt-1">
          <span className="text-[0.55rem] font-semibold">{occupant === "—" ? "—" : occupant}</span>
        </div>
        <span className="mt-1 text-[0.62rem] text-muted-foreground">Chambre</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <Tuile label="Nom">{nom}</Tuile>
        <Tuile label="Téléphone">{telephone}</Tuile>
      </div>
      <p className="sr-only">Téléphone {telephone}</p>
      <div>
        <p className="mb-1.5 mt-4 text-[0.75rem] text-muted-foreground">Paiement du séjour</p>
        <div className="flex gap-3">
          {anneau && anneau.total > 0 ? <AnneauPaiement {...anneau} /> : null}
          <div className="min-w-0 flex-1 space-y-0.5 text-[0.74rem]">
            <p>Reste à payer {reste}</p>
            <p>
              Prestation : {prestation}{" "}
              <span className="italic text-muted-foreground">dont arrhes</span>
            </p>
            <p>Upsells : {upsells}</p>
          </div>
        </div>
        <button type="button" onClick={onMandataire} className="mt-1 underline">
          Mandataire
        </button>
      </div>
      <div>
        <p className="mb-1 text-[0.72rem] text-muted-foreground">
          Ajouter un paiement manuellement
        </p>
        <div className="flex gap-2">
          <input
            value={paiement}
            onChange={(e) => onPaiement(e.target.value)}
            inputMode="decimal"
            placeholder="0"
            aria-label="Montant du paiement"
            className="h-8 w-24 rounded-md border border-border px-2"
          />
          <button
            type="button"
            aria-label="Valider le paiement manuel"
            onClick={onEnregistrerPaiement}
            className="h-8 rounded-md border border-border px-2"
          >
            Enregistrer
          </button>
        </div>
      </div>
      <label className="block">
        Note Interne
        <textarea
          value={note}
          onChange={(e) => onNote(e.target.value)}
          placeholder="Note"
          rows={3}
          className="mt-1 w-full resize-none rounded-md border border-border p-2"
        />
      </label>
    </div>
  );
}
