import { Link } from "@tanstack/react-router";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { rechargerSessionDistante } from "@/data/session";
import {
  appliquerAssistantPeriodeDistant,
  calendrierScolaireDistant,
  lireJoursPreparationDistant,
  retirerPeriodeDistant,
} from "@/data/session-remote";
import {
  MODELES_RAPIDES,
  PREPARATION_DEFAUT,
  PREPARATION_MAX,
  ajouterUnAn,
  autreType,
  jourLong,
  libelleType,
  messageAssistant,
  periodesDuLogement,
  validerAssistant,
  type PeriodeResumee,
  type ResteAnnee,
  type TypeLocation,
} from "@/lib/assistant-periode";
import { afficherConfirmationSombre } from "@/lib/confirmation-sombre";
import { decalerJour, estJourValide } from "@/lib/poignees-periode";
import {
  ZONES_SCOLAIRES,
  ZONE_SCOLAIRE_DEFAUT,
  estZoneScolaire,
  libelleSourceCalendrier,
  libelleZone,
  type CalendrierScolaire,
  type ZoneProposee,
  type ZoneScolaire,
} from "@/lib/vacances-scolaires";

/**
 * Assistant « Définir période de location » en 4 étapes (Planning P4), d'après la maquette
 * Yannick (vidéo 1, 01:26–02:25) : accordéon « Logements concernés », « Période à définir »,
 * « Le reste de l'année », « Temps de préparation », puis « Appliquer ».
 * Les règles (découpage, conflits, stockage) sont dans `@/lib/assistant-periode` et
 * `@/data/assistant-periode-serveur` ; tout est appliqué ou rien.
 */

type Etape = 1 | 2 | 3 | 4;

const TITRES: Record<Etape, string> = {
  1: "Logements concernés",
  2: "Période à définir",
  3: "Le reste de l'année",
  4: "Temps de préparation",
};

const CHAMP =
  "h-[40px] w-full rounded-[10px] border border-[#e3e4ea] bg-[#f2f3f8] px-3 text-[14px] text-[#151a33] outline-none focus:border-[#2c45d1] focus:ring-2 focus:ring-[#2c45d1]/25";
const BOUTON_PRIMAIRE =
  "inline-flex h-[38px] items-center rounded-[10px] bg-[#1d2a8f] px-4 text-[13.5px] font-bold text-white hover:bg-[#2c45d1] disabled:opacity-50";
const BOUTON_SECONDAIRE =
  "inline-flex h-[38px] items-center rounded-[10px] border border-[#e3e4ea] bg-white px-3.5 text-[13.5px] font-semibold text-[#151a33] hover:bg-[#f6f7fb]";

export type NuitAssistant = { bienId: string; date: string; motif: string };

function texteType(type: TypeLocation) {
  return type === "bail"
    ? "Le logement est ouvert à la location en bail (longue durée, mobilité, étudiant…) pendant cette période."
    : "Le logement est ouvert à la location saisonnière sur les plateformes (Airbnb, Booking…) pendant cette période.";
}

function resumePeriode(p: PeriodeResumee) {
  const prep = p.preparation > 0 ? ` · préparation ${p.preparation} j` : "";
  return `${jourLong(p.debut)} → ${jourLong(p.fin)}${prep}`;
}

function Pastille({ type }: { type: TypeLocation }) {
  return (
    <span
      aria-hidden
      className="inline-block size-2.5 shrink-0 rounded-full"
      style={{ background: type === "bail" ? "#2c45d1" : "#2e9a4b" }}
    />
  );
}

export function AssistantPeriode({
  ouvert,
  onFermer,
  biens,
  bienId: bienInitial,
  debut: debutInitial,
  fin: finInitial,
  datesBloquees,
  onApplique,
}: {
  ouvert: boolean;
  onFermer: () => void;
  biens: Array<{ id: string; nom: string }>;
  bienId?: string | undefined;
  debut: string;
  fin?: string | undefined;
  datesBloquees: readonly NuitAssistant[];
  onApplique?: (() => void) | undefined;
}) {
  const [etape, setEtape] = useState<Etape>(1);
  const [valides, setValides] = useState<Set<Etape>>(new Set());
  const [selection, setSelection] = useState<string[]>([]);
  const [type, setType] = useState<TypeLocation>("bail");
  const [debut, setDebut] = useState(debutInitial);
  const [fin, setFin] = useState(finInitial ?? debutInitial);
  const [reste, setReste] = useState<ResteAnnee>("autre");
  const [preparation, setPreparation] = useState<string>(String(PREPARATION_DEFAUT));
  const [memoPreparation, setMemoPreparation] = useState<Record<string, number>>({});
  const [preparationTouchee, setPreparationTouchee] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [listeLogements, setListeLogements] = useState(false);
  const [retrait, setRetrait] = useState<string | null>(null);
  // Modèle rapide « Vacances scolaires en saisonnier, bail le reste » (3 étapes).
  const [vacances, setVacances] = useState(false);
  const [zone, setZone] = useState<ZoneScolaire>(ZONE_SCOLAIRE_DEFAUT);
  // Zones publiées par l'API officielle (Corse, outre-mer…), données par le serveur.
  const [zones, setZones] = useState<ZoneProposee[]>([...ZONES_SCOLAIRES]);
  const [calendrier, setCalendrier] = useState<{
    source: "api" | "statique";
    motifSecours?: CalendrierScolaire["motifSecours"];
    debut: string;
    fin: string;
  } | null>(null);
  const [finPersonnalisee, setFinPersonnalisee] = useState("");
  const zoneLogements = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const initial =
      bienInitial && biens.some((b) => b.id === bienInitial) ? bienInitial : biens[0]?.id;
    setEtape(1);
    setValides(new Set());
    setSelection(initial ? [initial] : []);
    setType("bail");
    setDebut(debutInitial);
    setFin(finInitial && finInitial > debutInitial ? finInitial : decalerJour(debutInitial, 30));
    setReste("autre");
    setVacances(false);
    setZone(ZONE_SCOLAIRE_DEFAUT);
    setCalendrier(null);
    setPreparation(String(PREPARATION_DEFAUT));
    setPreparationTouchee(false);
    setErreur(null);
    setEnvoi(false);
    setListeLogements(false);
    let actif = true;
    lireJoursPreparationDistant()
      .then((r) => {
        if (actif && r.ok) setMemoPreparation(r.parBien);
      })
      .catch(() => {});
    return () => {
      actif = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouvert]);

  // Temps de préparation pré-rempli : valeur mémorisée du premier logement choisi qui en a une.
  useEffect(() => {
    if (preparationTouchee) return;
    const memo = selection.map((id) => memoPreparation[id]).find((v) => v !== undefined);
    setPreparation(String(memo ?? PREPARATION_DEFAUT));
  }, [selection, memoPreparation, preparationTouchee]);

  useEffect(() => {
    if (!listeLogements) return;
    const fermer = (e: MouseEvent) => {
      if (zoneLogements.current && !zoneLogements.current.contains(e.target as Node)) {
        setListeLogements(false);
      }
    };
    // « click » (et non « mousedown ») : la liste ne se replie pas avant que le clic sur
    // « Valider et continuer » ait atteint son bouton.
    document.addEventListener("click", fermer);
    return () => document.removeEventListener("click", fermer);
  }, [listeLogements]);

  const periodesParBien = useMemo(() => {
    const parBien = new Map<string, { jour: string; motif: string }[]>();
    for (const d of datesBloquees) {
      const l = parBien.get(d.bienId) ?? [];
      l.push({ jour: d.date, motif: d.motif });
      parBien.set(d.bienId, l);
    }
    const out = new Map<string, PeriodeResumee[]>();
    for (const [id, nuits] of parBien) {
      const p = periodesDuLogement(nuits);
      if (p.length) out.set(id, p);
    }
    return out;
  }, [datesBloquees]);

  const nomDe = (id: string) => biens.find((b) => b.id === id)?.nom ?? id;
  const tous = biens.length > 0 && selection.length === biens.length;
  const totalPeriodes = [...periodesParBien.entries()].filter(([id]) =>
    biens.some((b) => b.id === id),
  );
  const nbTotal = totalPeriodes.reduce((n, [, p]) => n + p.length, 0);
  const prepNombre = Number(preparation);
  const etapes: Etape[] = vacances ? [1, 2, 4] : [1, 2, 3, 4];
  const suivante = (e: Etape) => etapes[etapes.indexOf(e) + 1];
  const precedente = (e: Etape) => etapes[etapes.indexOf(e) - 1];

  // Choisit le modèle « vacances » (ou change de zone) : le serveur donne la fenêtre couverte.
  const choisirVacances = async (z: ZoneScolaire) => {
    if (!estJourValide(debut)) return;
    setErreur(null);
    try {
      const r = await calendrierScolaireDistant({ data: { zone: z, debut } });
      if (r.zones?.length) setZones(r.zones);
      if (!r.ok) {
        setErreur(r.message);
        return;
      }
      if (!r.fin) {
        setErreur(
          `Le calendrier scolaire n'est connu qu'à partir du ${jourLong(r.couvertureDebut)} : choisissez un début plus tardif.`,
        );
        return;
      }
      if (!vacances) setFinPersonnalisee(fin);
      setZone(z);
      setCalendrier({
        source: r.source,
        motifSecours: r.motifSecours,
        debut: r.couvertureDebut,
        fin: r.couvertureFin,
      });
      setFin(r.fin);
      setVacances(true);
    } catch {
      setErreur("Impossible de charger le calendrier des vacances scolaires. Réessayez.");
    }
  };

  const revenirPersonnalise = () => {
    setVacances(false);
    setCalendrier(null);
    if (finPersonnalisee && finPersonnalisee >= debut) setFin(finPersonnalisee);
    setErreur(null);
  };

  const controler = (e: Etape): string | null => {
    if (e === 1) return selection.length ? null : "Choisissez au moins un logement.";
    if (e === 2) {
      if (!estJourValide(debut) || !estJourValide(fin)) {
        return "Les dates de la période ne sont pas valides.";
      }
      if (fin < debut) return "La fin de la période doit être après son début.";
      return null;
    }
    if (e === 4) {
      if (
        preparation.trim() === "" ||
        !Number.isInteger(prepNombre) ||
        prepNombre < 0 ||
        prepNombre > PREPARATION_MAX
      ) {
        return `Le temps de préparation doit être un nombre entier de 0 à ${PREPARATION_MAX} jours.`;
      }
    }
    return null;
  };

  const validerEtape = (e: Etape) => {
    const m = controler(e);
    if (m) {
      setErreur(m);
      return;
    }
    setErreur(null);
    setListeLogements(false);
    setValides((v) => new Set(v).add(e));
    const n = suivante(e);
    if (n) setEtape(n);
  };

  const basculer = (id: string) => {
    setErreur(null);
    setSelection((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const appliquer = async () => {
    if (envoi) return;
    for (const e of [1, 2, 4] as Etape[]) {
      const m = controler(e);
      if (m) {
        setEtape(e);
        setErreur(m);
        return;
      }
    }
    const saisie = vacances
      ? { bienIds: selection, debut, fin, preparation: prepNombre, modele: "vacances", zone }
      : { bienIds: selection, type, debut, fin, reste, preparation: prepNombre };
    const v = validerAssistant(saisie);
    if (!v.ok) {
      setErreur(v.message);
      return;
    }
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await appliquerAssistantPeriodeDistant({ data: saisie });
      if (!r.ok) {
        setErreur(r.message);
        return;
      }
      await rechargerSessionDistante();
      afficherConfirmationSombre(messageAssistant(r));
      onApplique?.();
      onFermer();
    } catch {
      setErreur("Impossible d'appliquer la période. Vérifiez votre connexion et réessayez.");
    } finally {
      setEnvoi(false);
    }
  };

  const retirer = async (bienId: string, p: PeriodeResumee) => {
    const cle = `${bienId}-${p.debut}`;
    if (retrait) return;
    setRetrait(cle);
    setErreur(null);
    try {
      const r = await retirerPeriodeDistant({
        data: { bienId, type: p.type, debut: p.debut, fin: p.fin, preparation: p.preparation },
      });
      if (!r.ok) {
        setErreur(r.message);
        return;
      }
      await rechargerSessionDistante();
      afficherConfirmationSombre(r.message);
      onApplique?.();
    } catch {
      setErreur("Impossible de retirer la période. Vérifiez votre connexion et réessayez.");
    } finally {
      setRetrait(null);
    }
  };

  const finFenetre = estJourValide(debut) ? jourLong(ajouterUnAn(debut)) : "—";
  const autre = autreType(type);

  const contenu: Record<Etape, ReactNode> = {
    1: (
      <div ref={zoneLogements}>
        <p className="text-[12.5px] text-[#6b6f8a]">1 · Logements concernés</p>
        <div className="relative mt-1.5">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={listeLogements}
            aria-label="Logements concernés"
            onClick={() => setListeLogements((v) => !v)}
            className={`${CHAMP} flex h-auto min-h-[40px] items-center justify-between gap-2 py-1.5 text-left`}
          >
            <span className="flex min-w-0 flex-wrap gap-1">
              {selection.length === 0 ? (
                <span className="text-[13px] text-[#9a9db3]">Aucun logement</span>
              ) : tous && biens.length > 3 ? (
                <span className="rounded-[6px] bg-[#e3e7f6] px-2 py-0.5 text-[12.5px] font-semibold text-[#2c3aa8]">
                  Tous les logements
                </span>
              ) : (
                selection.map((id) => (
                  <span
                    key={id}
                    className="max-w-[180px] truncate rounded-[6px] bg-[#e3e7f6] px-2 py-0.5 text-[12.5px] font-semibold text-[#2c3aa8]"
                  >
                    {nomDe(id)}
                  </span>
                ))
              )}
            </span>
            <span
              data-testid="assistant-compteur"
              className="flex shrink-0 items-center gap-1.5 text-[12.5px] font-semibold text-[#6b6f8a]"
            >
              {selection.length}/{biens.length}
              <ChevronDown className="size-4 text-[#151a33]" strokeWidth={2.5} aria-hidden />
            </span>
          </button>
          {listeLogements ? (
            <ul
              role="listbox"
              aria-multiselectable
              aria-label="Choisir les logements"
              className="mt-1 max-h-56 overflow-y-auto rounded-[10px] border border-[#e3e4ea] bg-white py-1 shadow-[0_10px_30px_rgba(0,0,0,0.15)]"
            >
              <li role="option" aria-selected={tous}>
                <button
                  type="button"
                  onClick={() => {
                    setErreur(null);
                    setSelection(tous ? [] : biens.map((b) => b.id));
                  }}
                  className="flex w-full items-center gap-2 border-b border-[#eef0f5] px-3 py-2 text-left text-[13.5px] font-semibold text-[#151a33] hover:bg-[#f2f3f8]"
                >
                  <CaseCochee cochee={tous} />
                  Tous les logements
                </button>
              </li>
              {biens.map((b) => {
                const coche = selection.includes(b.id);
                return (
                  <li key={b.id} role="option" aria-selected={coche}>
                    <button
                      type="button"
                      onClick={() => basculer(b.id)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13.5px] text-[#151a33] hover:bg-[#f2f3f8]"
                    >
                      <CaseCochee cochee={coche} />
                      {b.nom}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </div>
      </div>
    ),
    2: (
      <div>
        <p className="text-[12.5px] text-[#6b6f8a]">2 · Période à définir</p>
        <div
          role="radiogroup"
          aria-label="Type de période"
          className="mt-2 grid grid-cols-2 gap-1 rounded-[10px] bg-[#f2f3f8] p-1"
        >
          {(["bail", "saisonnier"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={!vacances && type === t}
              onClick={() => {
                if (vacances) revenirPersonnalise();
                setType(t);
              }}
              className={`h-[32px] rounded-[8px] text-[13px] font-semibold ${
                !vacances && type === t
                  ? "bg-[#1d2a8f] text-white"
                  : "text-[#151a33] hover:bg-white"
              }`}
            >
              {t === "bail" ? "Période de bail" : "Période saisonnière"}
            </button>
          ))}
        </div>
        {vacances ? (
          <div data-testid="assistant-modele-vacances" className="mt-2.5">
            <p className="text-[12.5px] leading-[1.5] text-[#6b6f8a]">
              Modèle rapide sélectionné : saisonnier pendant les vacances scolaires (
              {libelleZone(zone).replace(/^Zones? /, "")}
              ), bail le reste de l'année.{" "}
              <button
                type="button"
                onClick={revenirPersonnalise}
                className="font-bold text-[#1d2a8f] hover:underline"
              >
                Revenir à une période personnalisée
              </button>
            </p>
            <label className="mt-3 block text-[12.5px] font-semibold text-[#6b6f8a]">
              Zone de vacances scolaires
              <select
                aria-label="Zone de vacances scolaires"
                value={zone}
                onChange={(e) => {
                  const z = e.target.value;
                  if (estZoneScolaire(z)) void choisirVacances(z);
                }}
                className={`${CHAMP} mt-1`}
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.libelle}
                  </option>
                ))}
              </select>
            </label>
            <p data-testid="assistant-vacances-fenetre" className="mt-2 text-[12px] text-[#6b6f8a]">
              Du {jourLong(debut)} au {jourLong(fin)} ·{" "}
              {libelleSourceCalendrier(
                calendrier?.source ?? "statique",
                calendrier?.motifSecours,
                calendrier?.fin ?? "",
                jourLong,
              )}
              . Les réservations et blocages existants restent en place.
            </p>
          </div>
        ) : (
          <>
            <p className="mt-2.5 text-[12.5px] leading-[1.5] text-[#6b6f8a]">{texteType(type)}</p>
            <div className="mt-3 grid grid-cols-2 gap-3 rounded-[10px] border border-[#cfd3e6] p-3">
              <label className="block text-[12.5px] font-semibold text-[#6b6f8a]">
                Du
                <input
                  type="date"
                  aria-label="Du"
                  value={debut}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDebut(v);
                    if (v && fin && fin < v) setFin(v);
                    setErreur(null);
                  }}
                  className={`${CHAMP} mt-1`}
                />
              </label>
              <label className="block text-[12.5px] font-semibold text-[#6b6f8a]">
                Au
                <input
                  type="date"
                  aria-label="Au"
                  value={fin}
                  min={debut || undefined}
                  onChange={(e) => {
                    setFin(e.target.value);
                    setErreur(null);
                  }}
                  className={`${CHAMP} mt-1`}
                />
              </label>
            </div>
          </>
        )}
        <p className="mt-3 text-[12.5px] text-[#6b6f8a]">Modèles rapides</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {MODELES_RAPIDES.map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={!estJourValide(debut)}
              aria-pressed={m.scolaire ? vacances : undefined}
              onClick={() => {
                if (!estJourValide(debut)) return;
                if (m.scolaire) {
                  void choisirVacances(zone);
                  return;
                }
                if (!m.appliquer) return;
                const r = m.appliquer(debut);
                if (vacances) setVacances(false);
                setType(r.type);
                setDebut(r.debut);
                setFin(r.fin);
                setErreur(null);
              }}
              className={`h-[30px] rounded-[8px] border px-2.5 text-[12px] font-semibold disabled:cursor-not-allowed disabled:opacity-45 ${
                m.scolaire && vacances
                  ? "border-[#1d2a8f] bg-[#1d2a8f] text-white"
                  : "border-[#e3e4ea] bg-white text-[#151a33] hover:bg-[#f6f7fb]"
              }`}
            >
              {m.libelle}
            </button>
          ))}
        </div>
      </div>
    ),
    3: (
      <div>
        <p className="text-[12.5px] text-[#6b6f8a]">3 · Le reste de l'année</p>
        <div role="radiogroup" aria-label="Le reste de l'année" className="mt-2 space-y-3">
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="radio"
              name="reste-annee"
              checked={reste === "autre"}
              onChange={() => setReste("autre")}
              className="mt-1 size-4 accent-[#2c45d1]"
            />
            <span>
              <span className="block text-[13.5px] font-bold text-[#151a33]">
                Ouvrir le reste de l'année en {autre === "bail" ? "bail" : "location saisonnière"}
              </span>
              <span className="block text-[12px] leading-[1.5] text-[#6b6f8a]">
                Après la période{prepNombre > 0 ? " et le temps de préparation" : ""}, jusqu'au{" "}
                {finFenetre}, sans trou. Les périodes déjà définies sur ces dates sont remplacées ;
                réservations et blocages restent en place.
              </span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="radio"
              name="reste-annee"
              checked={reste === "rien"}
              onChange={() => setReste("rien")}
              className="mt-1 size-4 accent-[#2c45d1]"
            />
            <span>
              <span className="block text-[13.5px] font-bold text-[#151a33]">
                Ne rien changer au reste de l'année
              </span>
              <span className="block text-[12px] leading-[1.5] text-[#6b6f8a]">
                Les dates sans période restent bloquées (indisponibles à la location).
              </span>
            </span>
          </label>
        </div>
      </div>
    ),
    4: (
      <div>
        <p className="border-t border-[#eef0f5] pt-3 text-[12.5px] text-[#4a4e69]">
          Temps de préparation à chaque changement entre bail et saisonnier
        </p>
        <div className="mt-2 flex items-center gap-2.5">
          <input
            type="number"
            inputMode="numeric"
            aria-label="Temps de préparation en jours"
            min={0}
            max={PREPARATION_MAX}
            step={1}
            value={preparation}
            onChange={(e) => {
              setPreparation(e.target.value);
              setPreparationTouchee(true);
              setErreur(null);
            }}
            className="h-[40px] w-[68px] rounded-[10px] border border-[#e3e4ea] bg-[#f2f3f8] px-2.5 text-[14px] text-[#151a33] outline-none focus:border-[#2c45d1] focus:ring-2 focus:ring-[#2c45d1]/25"
          />
          <span className="text-[13.5px] font-semibold text-[#151a33]">jours</span>
          <span className="text-[12px] text-[#6b6f8a]">
            pour l'état des lieux ou la vérification du logement
          </span>
        </div>
      </div>
    ),
  };

  const selectionPeriodes = selection.flatMap((id) =>
    (periodesParBien.get(id) ?? []).map((p) => ({ id, p })),
  );

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent
        masquerFermeture
        data-testid="assistant-periode"
        className="max-h-[92vh] max-w-[560px] gap-0 overflow-y-auto rounded-[18px] border-0 bg-white p-[20px] shadow-[0_20px_60px_rgba(0,0,0,0.3)]"
      >
        <DialogClose
          aria-label="Fermer la fenêtre"
          className="absolute right-3 top-3 grid size-9 place-items-center rounded-[10px] bg-[#eff1f7] text-[18px] leading-none text-[#151a33]"
        >
          ×
        </DialogClose>
        <DialogTitle className="pr-12 text-[21px] font-bold leading-[26px] text-[#151a33]">
          Définir période de location
        </DialogTitle>
        <DialogDescription className="mt-1 pr-8 text-[13.5px] leading-[1.45] text-[#6b6f8a]">
          Choisissez une période de bail ou de location saisonnière, puis ce que devient le reste de
          l'année.
        </DialogDescription>

        {biens.length === 0 ? (
          <div className="mt-4 rounded-[12px] border border-[#e3e6ef] bg-[#f7f8fc] p-5 text-center">
            <p className="text-[15px] font-bold text-[#151a33]">Ajoutez d'abord un logement</p>
            <p className="mt-1 text-[13.5px] text-[#646a8a]">
              Vous devez enregistrer au moins un bien dans votre patrimoine avant d'effectuer cette
              action.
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
            <ol className="mt-3 space-y-2">
              {etapes.map((e) => {
                const active = etape === e;
                const fait = valides.has(e) && !active;
                return (
                  <li
                    key={e}
                    data-testid={`assistant-etape-${e}`}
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
                          {etapes.indexOf(e) + 1}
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
                        <span className="text-[11.5px] text-[#9a9db3]">
                          Étape {etapes.indexOf(e) + 1} sur {etapes.length}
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
                        {contenu[e]}
                        {erreur ? (
                          <p
                            role="alert"
                            className="mt-3 text-[12.5px] font-semibold text-[#c62828]"
                          >
                            {erreur}
                          </p>
                        ) : null}
                        <div className="mt-3 flex items-center justify-between gap-2">
                          {e > 1 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setErreur(null);
                                setEtape(precedente(e) ?? 1);
                              }}
                              className={BOUTON_SECONDAIRE}
                            >
                              ← Précédent
                            </button>
                          ) : (
                            <span />
                          )}
                          {e !== 4 ? (
                            <button
                              type="button"
                              onClick={() => validerEtape(e)}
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
              <div className="mt-4 flex gap-2.5">
                <button type="button" onClick={onFermer} className={BOUTON_SECONDAIRE}>
                  Fermer
                </button>
                <button
                  type="button"
                  disabled={envoi}
                  onClick={() => void appliquer()}
                  className={`${BOUTON_PRIMAIRE} flex-1 justify-center`}
                >
                  {envoi ? "Application…" : "Appliquer"}
                </button>
              </div>
            ) : null}

            <section className="mt-5" aria-label="Périodes des logements sélectionnés">
              <h4 className="text-[13.5px] font-bold text-[#151a33]">
                Périodes des logements sélectionnés
              </h4>
              {selectionPeriodes.length === 0 ? (
                <p className="mt-2 rounded-[10px] border border-[#e9ebf2] px-3 py-2.5 text-[12.5px] text-[#6b6f8a]">
                  {nbTotal > 0
                    ? `Aucune période : ${selection.length > 1 ? "logements bloqués" : "logement bloqué"}.`
                    : `Aucune période définie pour ${selection.length > 1 ? "ces logements" : "ce logement"}.`}
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5" data-testid="assistant-periodes-selection">
                  {selectionPeriodes.map(({ id, p }) => (
                    <li
                      key={`${id}-${p.debut}`}
                      className="flex items-center gap-2 rounded-[10px] border border-[#e9ebf2] px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 text-[13px] font-semibold text-[#151a33]">
                          <Pastille type={p.type} />
                          {nomDe(id)} · {libelleType(p.type)}
                        </p>
                        <p className="mt-0.5 text-[12px] text-[#6b6f8a]">{resumePeriode(p)}</p>
                      </div>
                      <button
                        type="button"
                        disabled={retrait !== null}
                        onClick={() => void retirer(id, p)}
                        aria-label={`Retirer la période ${libelleType(p.type).toLowerCase()} de ${nomDe(id)} du ${jourLong(p.debut)}`}
                        className="h-[32px] shrink-0 rounded-[8px] border border-[#e3e4ea] bg-white px-3 text-[12.5px] font-semibold text-[#151a33] hover:bg-[#f6f7fb] disabled:opacity-50"
                      >
                        {retrait === `${id}-${p.debut}` ? "Retrait…" : "Retirer"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <details className="mt-2 rounded-[10px] border border-[#e9ebf2] px-3 py-2">
                <summary className="cursor-pointer text-[12.5px] font-semibold text-[#151a33]">
                  Liste totale des périodes · {nbTotal} période{nbTotal > 1 ? "s" : ""} sur{" "}
                  {biens.length} logement{biens.length > 1 ? "s" : ""}
                </summary>
                <ul className="mt-2 space-y-1">
                  {totalPeriodes.flatMap(([id, ps]) =>
                    ps.map((p) => (
                      <li key={`${id}-${p.debut}`} className="flex items-center gap-2 text-[12px]">
                        <Pastille type={p.type} />
                        <span className="font-semibold text-[#151a33]">
                          {nomDe(id)} · {libelleType(p.type)}
                        </span>
                        <span className="text-[#6b6f8a]">{resumePeriode(p)}</span>
                      </li>
                    )),
                  )}
                </ul>
              </details>
            </section>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CaseCochee({ cochee }: { cochee: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid size-4 shrink-0 place-items-center rounded-[4px] border ${
        cochee ? "border-[#2c45d1] bg-[#2c45d1] text-white" : "border-[#c9ccd9] bg-white"
      }`}
    >
      {cochee ? <Check className="size-3" strokeWidth={3} /> : null}
    </span>
  );
}
