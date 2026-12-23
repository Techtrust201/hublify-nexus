import { Link } from "@tanstack/react-router";
import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { creerBlocageMotifDistant } from "@/data/session-remote";
import { rechargerSessionDistante } from "@/data/session";
import { messageConfirmationBlocage, suggestionsMotif } from "@/lib/blocage-affichage";
import {
  MOTIFS_BLOCAGE,
  MOTIF_BLOCAGE_MAX,
  NOTE_BLOCAGE_MAX,
  validerBlocage,
  type MotifBlocage,
} from "@/lib/blocage-motif";
import { afficherConfirmationSombre } from "@/lib/confirmation-sombre";

const CHAMP =
  "h-[42px] w-full rounded-[10px] border border-[#e3e4ea] bg-[#f2f3f8] px-3 text-[15px] text-[#151a33] outline-none focus:border-[#2c45d1] focus:ring-2 focus:ring-[#2c45d1]/25";
const LABEL = "block text-[13px] font-semibold text-[#6b6f8a]";

/**
 * Fenêtre « Bloquer des dates » (Planning P2b), d'après la maquette Yannick
 * (vidéo 1, 04:20–04:50). Ouverte depuis la carte « Bloquer du … au … » de
 * « Nouvelle action », pré-remplie avec le logement et les dates de la sélection.
 *
 * Les deux bornes sont des nuits : « Du (première nuit bloquée) » et
 * « Au (dernière nuit bloquée) », bornes incluses.
 */
export function BloquerDates({
  ouvert,
  onFermer,
  biens,
  bienId: bienInitial,
  bienIds: biensInitiaux,
  debut: debutInitial,
  fin: finInitial,
  onEnregistre,
}: {
  ouvert: boolean;
  onFermer: () => void;
  biens: Array<{ id: string; nom: string }>;
  bienId?: string | undefined;
  /** Écarts lot 2 : plusieurs logements cochés (sélection de l'onglet Tarifs). */
  bienIds?: string[] | undefined;
  debut: string;
  fin: string;
  /** Appelé après un enregistrement réussi (rafraîchir la sélection, etc.). */
  onEnregistre?: (() => void) | undefined;
}) {
  const premier = biens[0]?.id ?? "";
  const initialListe = (biensInitiaux ?? []).filter((id) => biens.some((b) => b.id === id));
  const initial =
    initialListe.length > 0
      ? initialListe.join("|")
      : bienInitial && biens.some((b) => b.id === bienInitial)
        ? bienInitial
        : premier;
  // Écarts lot 2 : un ou plusieurs logements (clé « a|b » pour garder une dépendance stable).
  const [bienIds, setBienIds] = useState<string[]>(initial ? initial.split("|") : []);
  const [debut, setDebut] = useState(debutInitial);
  const [fin, setFin] = useState(finInitial);
  const [motifTexte, setMotifTexte] = useState<string>(MOTIFS_BLOCAGE[0]);
  const [note, setNote] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [listeMotifs, setListeMotifs] = useState(false);
  const [listeLogements, setListeLogements] = useState(false);
  const zoneMotif = useRef<HTMLDivElement>(null);
  const zoneLogements = useRef<HTMLDivElement>(null);
  const idMotif = useId();

  useEffect(() => {
    if (!ouvert) return;
    setBienIds(initial ? initial.split("|") : []);
    setDebut(debutInitial);
    setFin(finInitial && finInitial >= debutInitial ? finInitial : debutInitial);
    setMotifTexte(MOTIFS_BLOCAGE[0]);
    setNote("");
    setErreur(null);
    setEnvoi(false);
    setListeMotifs(false);
    setListeLogements(false);
  }, [ouvert, initial, debutInitial, finInitial]);

  useEffect(() => {
    if (!listeMotifs && !listeLogements) return;
    const fermer = (e: MouseEvent) => {
      const cible = e.target as Node;
      if (listeMotifs && zoneMotif.current && !zoneMotif.current.contains(cible)) {
        setListeMotifs(false);
      }
      if (listeLogements && zoneLogements.current && !zoneLogements.current.contains(cible)) {
        setListeLogements(false);
      }
    };
    document.addEventListener("mousedown", fermer);
    return () => document.removeEventListener("mousedown", fermer);
  }, [listeMotifs, listeLogements]);

  const choisis = biens.filter((b) => bienIds.includes(b.id));
  const motifNormalise = motifTexte.trim().toLowerCase();
  const suggestions = suggestionsMotif(motifTexte);

  const choisirMotif = (m: MotifBlocage) => {
    setMotifTexte(m);
    setListeMotifs(false);
    setErreur(null);
  };

  const enregistrer = async () => {
    if (envoi) return;
    if (choisis.length === 0) {
      setErreur("Choisissez au moins un logement.");
      return;
    }
    // Motif libre (maquette : « peinture ») : non vide, 60 caractères max, pas un motif de bail.
    for (const b of choisis) {
      const controle = validerBlocage({ bienId: b.id, debut, fin, motif: motifTexte, note });
      if (!controle.ok) {
        setErreur(choisis.length > 1 ? `${b.nom} : ${controle.message}` : controle.message);
        return;
      }
    }
    const motif = validerBlocage({ bienId: choisis[0]!.id, debut, fin, motif: motifTexte, note });
    if (!motif.ok) return;
    setEnvoi(true);
    setErreur(null);
    // Un logement après l'autre : chacun a ses garde-fous (réservation, bail) côté serveur.
    const reussis: { id: string; nom: string; debut: string; fin: string; nuits: number }[] = [];
    const echecs: string[] = [];
    try {
      for (const b of choisis) {
        const r = await creerBlocageMotifDistant({
          data: { bienId: b.id, debut, fin, motif: motif.valeur.motif, note },
        });
        if (r.ok)
          reussis.push({ id: b.id, nom: b.nom, debut: r.debut, fin: r.fin, nuits: r.nuits });
        else echecs.push(choisis.length > 1 ? `${b.nom} : ${r.message}` : r.message);
      }
    } catch {
      echecs.push("Impossible d'enregistrer le blocage. Vérifiez votre connexion et réessayez.");
    } finally {
      setEnvoi(false);
    }
    if (reussis.length > 0) {
      void rechargerSessionDistante();
      const premier = reussis[0]!;
      afficherConfirmationSombre(
        messageConfirmationBlocage({
          debut: premier.debut,
          fin: premier.fin,
          nuits: premier.nuits,
          logement: reussis.map((x) => x.nom).join(", "),
        }),
      );
    }
    if (echecs.length > 0) {
      // Ceux qui ont réussi sont retirés de la liste : « Bloquer » ne les refait pas.
      setBienIds((l) => l.filter((id) => !reussis.some((x) => x.id === id)));
      setErreur(
        reussis.length > 0
          ? `Bloqué pour ${reussis.map((x) => x.nom).join(", ")}. Non bloqué : ${echecs.join(" · ")}`
          : echecs.join(" · "),
      );
      return;
    }
    onEnregistre?.();
    onFermer();
  };

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent
        masquerFermeture
        data-testid="bloquer-dates"
        className="max-w-[560px] gap-0 rounded-[18px] border-0 bg-white p-[22px] shadow-[0_20px_60px_rgba(0,0,0,0.3)]"
      >
        <DialogClose
          aria-label="Fermer"
          className="absolute right-3 top-3 grid size-10 place-items-center rounded-[10px] bg-[#eff1f7] text-[20px] leading-none text-[#151a33]"
        >
          ×
        </DialogClose>
        <DialogTitle className="pr-12 text-[22px] font-bold leading-[26px] text-[#151a33]">
          Bloquer des dates
        </DialogTitle>
        <DialogDescription className="mt-2 pr-6 text-[14px] leading-[1.5] text-[#6b6f8a]">
          Le logement ne pourra pas être réservé sur ces dates, ni sur les plateformes ni en direct.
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
            {/* Logements : un ou plusieurs (compteur « N/total » de la maquette). */}
            <div className="mt-2.5" ref={zoneLogements}>
              <p className={LABEL}>Logements</p>
              <div className="relative mt-1.5">
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={listeLogements}
                  aria-label="Logements"
                  onClick={() => setListeLogements((v) => !v)}
                  className={`${CHAMP} flex items-center justify-between gap-2 text-left`}
                >
                  <span className="flex max-w-[75%] flex-wrap gap-1">
                    {choisis.length === 0 ? (
                      <span className="text-[13px] text-[#8a8fa8]">—</span>
                    ) : (
                      choisis.map((b) => (
                        <span
                          key={b.id}
                          className="inline-flex max-w-full truncate rounded-[6px] bg-[#e3e7f6] px-2.5 py-1 text-[13px] font-semibold text-[#2c3aa8]"
                        >
                          {b.nom}
                        </span>
                      ))
                    )}
                  </span>
                  <span className="flex items-center gap-2 text-[13px] font-semibold text-[#3f9b57]">
                    {choisis.length}/{biens.length}
                    <ChevronDown className="size-4 text-[#151a33]" strokeWidth={2.5} aria-hidden />
                  </span>
                </button>
                {listeLogements ? (
                  <ul
                    role="listbox"
                    aria-multiselectable="true"
                    aria-label="Choisir les logements"
                    className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 max-h-56 overflow-y-auto rounded-[10px] border border-[#e3e4ea] bg-white py-1 shadow-[0_10px_30px_rgba(0,0,0,0.15)]"
                  >
                    {biens.map((b) => (
                      <li key={b.id} role="option" aria-selected={bienIds.includes(b.id)}>
                        <label
                          className={`flex w-full items-center gap-2 px-3 py-2 text-left text-[14px] hover:bg-[#f2f3f8] ${
                            bienIds.includes(b.id)
                              ? "font-semibold text-[#2c3aa8]"
                              : "text-[#151a33]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={bienIds.includes(b.id)}
                            onChange={() => {
                              setBienIds((l) =>
                                l.includes(b.id) ? l.filter((x) => x !== b.id) : [...l, b.id],
                              );
                              setErreur(null);
                            }}
                          />
                          {b.nom}
                        </label>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className={LABEL}>
                Du (première nuit bloquée)
                <input
                  type="date"
                  value={debut}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDebut(v);
                    if (v && fin && fin < v) setFin(v);
                    setErreur(null);
                  }}
                  className={`${CHAMP} mt-1.5`}
                />
              </label>
              <label className={LABEL}>
                Au (dernière nuit bloquée)
                <input
                  type="date"
                  value={fin}
                  min={debut || undefined}
                  onChange={(e) => {
                    setFin(e.target.value);
                    setErreur(null);
                  }}
                  className={`${CHAMP} mt-1.5`}
                />
              </label>
            </div>

            {/* Motif : champ avec liste déroulante + 4 pastilles, toujours synchronisés. */}
            <div className="mt-3" ref={zoneMotif}>
              <label htmlFor={idMotif} className={LABEL}>
                Motif affiché dans le planning
              </label>
              <div className="relative mt-1.5">
                <input
                  id={idMotif}
                  type="text"
                  role="combobox"
                  autoComplete="off"
                  maxLength={MOTIF_BLOCAGE_MAX}
                  aria-expanded={listeMotifs}
                  aria-controls={`${idMotif}-liste`}
                  aria-autocomplete="list"
                  value={motifTexte}
                  onChange={(e) => {
                    setMotifTexte(e.target.value);
                    setListeMotifs(true);
                    setErreur(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setListeMotifs(true);
                    } else if (e.key === "Escape" && listeMotifs) {
                      e.stopPropagation();
                      setListeMotifs(false);
                    } else if (e.key === "Enter") {
                      e.preventDefault();
                      // Entrée ne remplace jamais un motif libre (« peinture ») : on ferme juste la liste.
                      setListeMotifs(false);
                    }
                  }}
                  className={`${CHAMP} pr-11 ${listeMotifs ? "border-[#2c45d1] ring-2 ring-[#2c45d1]/25" : ""}`}
                />
                <button
                  type="button"
                  aria-label="Afficher la liste des motifs"
                  tabIndex={-1}
                  onClick={() => setListeMotifs((v) => !v)}
                  className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center text-[#151a33]"
                >
                  <ChevronDown className="size-5 fill-current" strokeWidth={2} aria-hidden />
                </button>
                {listeMotifs ? (
                  <ul
                    id={`${idMotif}-liste`}
                    role="listbox"
                    aria-label="Motifs"
                    className="absolute left-0 right-0 top-[calc(100%+4px)] z-20 rounded-[10px] border border-[#e3e4ea] bg-white py-1 shadow-[0_10px_30px_rgba(0,0,0,0.15)]"
                  >
                    {suggestions.map((m) => (
                      <li key={m} role="option" aria-selected={m.toLowerCase() === motifNormalise}>
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => choisirMotif(m)}
                          className={`block w-full px-3 py-2 text-left text-[14px] hover:bg-[#f2f3f8] ${
                            m.toLowerCase() === motifNormalise
                              ? "font-semibold text-[#2c3aa8]"
                              : "text-[#151a33]"
                          }`}
                        >
                          {m}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <div
                className="mt-2.5 flex flex-wrap gap-1.5"
                role="group"
                aria-label="Motifs proposés"
              >
                {MOTIFS_BLOCAGE.map((m) => {
                  const actif = m.toLowerCase() === motifNormalise;
                  return (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={actif}
                      onClick={() => choisirMotif(m)}
                      className={
                        actif
                          ? "rounded-full border-[1.5px] border-[#4a55c8] bg-[#e3e7f6] px-3.5 py-[5px] text-[13px] font-semibold text-[#2c3aa8]"
                          : "rounded-full border border-[#e3e4ea] bg-white px-3.5 py-[5px] text-[13px] font-medium text-[#4b4f6b] hover:border-[#b9bedb]"
                      }
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className={`${LABEL} mt-3`}>
              Note (facultatif)
              <input
                type="text"
                value={note}
                maxLength={NOTE_BLOCAGE_MAX}
                placeholder="ex. Séjour de la famille du propriétaire"
                onChange={(e) => setNote(e.target.value)}
                className={`${CHAMP} mt-1.5 placeholder:text-[#8a8ea6]`}
              />
            </label>

            {erreur ? (
              <p
                role="alert"
                data-testid="bloquer-dates-erreur"
                className="mt-3 rounded-[10px] border border-[#f3c2c2] bg-[#fdf1f1] px-3 py-2 text-[13px] text-[#a3221f]"
              >
                {erreur}
              </p>
            ) : null}

            <div className="mt-9 grid grid-cols-[auto_1fr] gap-2.5">
              <button
                type="button"
                onClick={onFermer}
                className="h-11 rounded-[10px] border border-[#e3e4ea] bg-white px-5 text-[15px] font-semibold text-[#151a33] hover:bg-[#f6f7fb]"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void enregistrer()}
                disabled={envoi}
                className="h-11 rounded-[10px] bg-[#1f279b] text-[15px] font-bold text-white hover:bg-[#2a33b8] disabled:opacity-60"
              >
                {envoi ? "Enregistrement…" : "Bloquer"}
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
