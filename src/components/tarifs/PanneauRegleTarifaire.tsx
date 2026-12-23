import { ChevronDown, ChevronRight, Pencil, Settings } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { EnsembleRegles, TypeRegle } from "@/data/planning-mo1";
import { modifierSession, useSession } from "@/data/session";
import { toastOk } from "@/lib/feedback";
import { jourLocalIso } from "@/lib/jour-local";
import { decalerJour } from "@/lib/poignees-periode";
import {
  COULEURS_REGLE,
  COULEUR_REGLE_DEFAUT,
  POURCENTAGE_REGLE_DEFAUT,
  appliquerRegles,
  construireRegles,
  libelleAppliquer,
  messageRegle,
  nuitsRegle,
  saisieDepuisRegle,
  validerSaisieRegle,
  type ModeRegle,
  type SaisieRegle,
} from "@/lib/regle-periode";
import {
  modeleDepuisSaisie,
  resumeModele,
  saisieDepuisModele,
  type ModeleRegle,
} from "@/lib/modeles-regles";
import { REPORT_K_MAX, reporterSurAnnee, type ModeReport } from "@/lib/report-annee";
import { cn } from "@/lib/utils";

/** Préremplissage du panneau (sélection T3, événement spécial, bouton de la barre d'outils). */
export type InitialRegle = {
  regleId?: string;
  bienIds?: string[];
  debut?: string;
  /** Départ non inclus. */
  depart?: string;
  nom?: string;
  type?: TypeRegle;
};

const CHAMP =
  "h-11 w-full rounded-lg border border-transparent bg-[#eef0f7] px-3 text-sm text-[#151a33] outline-none focus:border-[#1d2fa0]";
const LIBELLE = "mb-1 block text-xs text-[#646a8a]";
const BOUTON_CLAIR =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e3e6ef] bg-white px-3 text-xs font-bold text-[#151a33] hover:bg-[#f6f7fb]";
const SEJOURS = [1, 2, 3, 4, 5, 6, 7, 10, 14, 21, 28, 30];
const ENSEMBLE_PERIODE: EnsembleRegles = {
  id: "en-periodes",
  nom: "Règles de période",
  description: "Règles créées depuis le panneau « Règle tarifaire »",
  actif: true,
};

function saisieInitiale(
  initial: InitialRegle | undefined,
  premierBien: string | undefined,
): SaisieRegle {
  const debut = initial?.debut ?? jourLocalIso();
  return {
    nom: initial?.nom ?? "",
    bienIds: initial?.bienIds?.length ? initial.bienIds : premierBien ? [premierBien] : [],
    debut,
    depart: initial?.depart ?? decalerJour(debut, 1),
    mode: "fixe",
    prixFixe: null,
    pourcentage: POURCENTAGE_REGLE_DEFAUT,
    unite: "%",
    montant: null,
    sejourMinimum: null,
    couleur: COULEUR_REGLE_DEFAUT,
    type: initial?.type ?? "perso",
  };
}

/**
 * Tarifs T4 : panneau latéral « Règle tarifaire » (maquette Yannick, vidéo 2, 04:45 à 05:23).
 * Lit et écrit les règles du compte (`public.regles`) ; le prix est ensuite calculé par le moteur.
 */
export function PanneauRegleTarifaire({
  ouvert,
  onFermer,
  initial,
  ensembleId: ensemblePrefere,
  onGererRegles,
}: {
  ouvert: boolean;
  onFermer: () => void;
  initial?: InitialRegle | undefined;
  ensembleId?: string | undefined;
  onGererRegles?: (() => void) | undefined;
}) {
  const session = useSession();
  const biens = session.biens;
  const tousLesBiens = useMemo(() => biens.map((b) => b.id), [biens]);
  const [saisie, setSaisie] = useState<SaisieRegle>(() => saisieInitiale(initial, biens[0]?.id));
  // « regle:ID » (règle en place) ou « modele:ID » (modèle) ; vide : rien de choisi.
  const [regleSource, setRegleSource] = useState("");
  // Écarts lot 4 : « Reporter sur l'année N+k ».
  const [ecartAnnees, setEcartAnnees] = useState(1);
  const [modeReport, setModeReport] = useState<ModeReport>("semaine");
  const [sauvegarder, setSauvegarder] = useState(false);
  const [listeBiens, setListeBiens] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!ouvert) return;
    const existanteInitiale = initial?.regleId
      ? session.regles.find((x) => x.id === initial.regleId)
      : undefined;
    if (existanteInitiale) {
      setSaisie(saisieDepuisRegle(existanteInitiale, tousLesBiens));
      setRegleSource(`regle:${existanteInitiale.id}`);
      setSauvegarder(true);
    } else {
      setSaisie(saisieInitiale(initial, biens[0]?.id));
      setRegleSource("");
      setSauvegarder(false);
    }
    setEcartAnnees(1);
    setModeReport("semaine");
    setListeBiens(false);
    setErreur(null);
    // L'ouverture seule réinitialise : une modification de la session ne doit pas effacer la saisie.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouvert, initial]);

  const maj = (p: Partial<SaisieRegle>) => {
    setErreur(null);
    setSaisie((s) => ({ ...s, ...p }));
  };
  const nuits = nuitsRegle(saisie.debut, saisie.depart);
  // Écarts lot 2 : ajustement en € ou en % (« cliquez sur l'unité pour passer de € à % »).
  const { data: capaciteMontant } = useQuery({
    queryKey: ["regles-montant-disponible"],
    queryFn: async () => (await import("@/data/session-remote")).reglesMontantDisponibleDistant(),
    enabled: ouvert,
    staleTime: 5 * 60_000,
  });
  const montantDisponible = Boolean(capaciteMontant?.disponible);
  const enEuros = saisie.unite === "€";
  const valeurSignee = enEuros ? (saisie.montant ?? 0) : (saisie.pourcentage ?? 0);
  const signe = valeurSignee < 0 ? -1 : 1;
  const valeurAbsolue = Math.abs(valeurSignee);
  const majValeur = (v: number) => maj(enEuros ? { montant: v } : { pourcentage: v });
  const changerUnite = () => {
    if (!enEuros && !montantDisponible) {
      setErreur("L'ajustement en euros sera disponible après la mise à jour de la base.");
      return;
    }
    maj(
      enEuros
        ? { unite: "%", pourcentage: signe * (valeurAbsolue || POURCENTAGE_REGLE_DEFAUT) }
        : { unite: "€", montant: signe * (valeurAbsolue || 20) },
    );
  };
  // Écarts lot 4 : modèles de règles (migration 037).
  const client = useQueryClient();
  const { data: lectureModeles } = useQuery({
    queryKey: ["modeles-regles"],
    queryFn: async () => (await import("@/data/session-remote")).lireModelesReglesDistant(),
    enabled: ouvert,
    staleTime: 60_000,
  });
  const modeles: ModeleRegle[] = lectureModeles?.ok ? lectureModeles.modeles : [];
  const modelesDisponibles = Boolean(lectureModeles?.ok && lectureModeles.disponible);
  const modeleChoisi = regleSource.startsWith("modele:")
    ? (modeles.find((m) => m.id === regleSource.slice(7)) ?? null)
    : null;
  const existante = regleSource.startsWith("regle:")
    ? (session.regles.find((r) => r.id === regleSource.slice(6)) ?? null)
    : null;
  const nomsCoches = biens.filter((b) => saisie.bienIds.includes(b.id));

  const partirDe = (valeur: string) => {
    setRegleSource(valeur);
    setErreur(null);
    if (valeur.startsWith("modele:")) {
      // Un modèle donne la règle ; période et logements restent ceux du panneau.
      const m = modeles.find((x) => x.id === valeur.slice(7));
      if (m) setSaisie((s) => saisieDepuisModele(m, s));
      setSauvegarder(false);
      return;
    }
    const r = session.regles.find((x) => x.id === valeur.slice(6));
    if (r) setSaisie(saisieDepuisRegle(r, tousLesBiens));
    setSauvegarder(Boolean(r));
  };

  const enregistrerModele = async () => {
    if (!modelesDisponibles) {
      setErreur("Les modèles de règles seront disponibles après la mise à jour de la base.");
      return;
    }
    if (!saisie.nom.trim()) {
      setErreur("Donnez un nom à la règle : il sera celui du modèle.");
      return;
    }
    const id =
      modeleChoisi?.nom === saisie.nom.trim() ? modeleChoisi.id : `mr-${Date.now().toString(36)}`;
    const v = modeleDepuisSaisie(saisie, saisie.nom, id);
    if (!v.ok) {
      setErreur(v.message);
      return;
    }
    const r = await (
      await import("@/data/session-remote")
    ).enregistrerModeleRegleDistant({ data: v.valeur });
    if (!r.ok) {
      setErreur(r.message);
      return;
    }
    await client.invalidateQueries({ queryKey: ["modeles-regles"] });
    setRegleSource(`modele:${id}`);
    toastOk(`Modèle « ${v.valeur.nom} » enregistré.`);
  };

  const supprimerModele = async () => {
    if (!modeleChoisi) return;
    const r = await (
      await import("@/data/session-remote")
    ).supprimerModeleRegleDistant({ data: { id: modeleChoisi.id } });
    if (!r.ok) {
      setErreur(r.message);
      return;
    }
    await client.invalidateQueries({ queryKey: ["modeles-regles"] });
    setRegleSource("");
    toastOk(`Modèle « ${modeleChoisi.nom} » supprimé.`);
  };

  const anneeCible = Number(saisie.debut.slice(0, 4)) + ecartAnnees;
  const reporter = () => {
    const r = reporterSurAnnee(saisie, ecartAnnees, modeReport);
    if (!r.ok) {
      setErreur(r.message);
      return;
    }
    maj({ debut: r.debut, depart: r.depart });
  };

  const appliquer = () => {
    const v = validerSaisieRegle(saisie);
    if (!v.ok) {
      setErreur(v.message);
      return;
    }
    const ensembles = session.ensembles;
    const ensembleId =
      ensembles.find((e) => e.id === ensemblePrefere)?.id ??
      ensembles.find((e) => e.actif)?.id ??
      ensembles[0]?.id ??
      ENSEMBLE_PERIODE.id;
    const r = construireRegles(v.valeur, {
      tousLesBiens,
      ensembleId,
      maintenant: Date.now(),
      existante: sauvegarder ? existante : null,
      montantDisponible,
    });
    modifierSession((e) => ({
      ...e,
      ensembles: e.ensembles.some((x) => x.id === ensembleId)
        ? e.ensembles
        : [...e.ensembles, ENSEMBLE_PERIODE],
      regles: appliquerRegles(e.regles, r),
    }));
    toastOk(messageRegle(v.valeur, r));
    onFermer();
  };

  return (
    <Sheet open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <SheetContent
        side="right"
        showClose={false}
        className="flex w-full flex-col gap-0 p-0 sm:max-w-[470px]"
        data-testid="panneau-regle-tarifaire"
      >
        <div className="flex items-start gap-3 px-5 pb-3 pt-4">
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer le panneau"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-[#e3e6ef] bg-white"
          >
            <ChevronRight className="size-4" />
          </button>
          <div>
            <SheetTitle className="text-xl font-bold text-[#151a33]">Règle tarifaire</SheetTitle>
            <SheetDescription className="text-xs text-[#646a8a]">
              Une nuit ou une période, à votre rythme.
            </SheetDescription>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-4">
          {onGererRegles ? (
            <button type="button" onClick={onGererRegles} className={BOUTON_CLAIR}>
              <Settings className="size-3.5" />
              Gérer les règles tarifaires
            </button>
          ) : null}

          <label className="block">
            <span className={LIBELLE}>Partir d'une règle enregistrée</span>
            <select
              value={regleSource}
              onChange={(e) => partirDe(e.target.value)}
              className={CHAMP}
              aria-label="Partir d'une règle enregistrée"
            >
              <option value="">Choisir une règle existante</option>
              {modeles.length > 0 ? (
                <optgroup label="Modèles">
                  {modeles.map((m) => (
                    <option key={m.id} value={`modele:${m.id}`}>
                      {m.nom} · {resumeModele(m.contenu)}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              {session.regles.length > 0 ? (
                <optgroup label="Règles en place">
                  {session.regles.map((r) => (
                    <option key={r.id} value={`regle:${r.id}`}>
                      {r.nom}
                      {r.biens === "tous" ? " · tous les logements" : ""}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </select>
          </label>

          <div className="relative">
            <span className={LIBELLE}>Appartements sélectionnés</span>
            <button
              type="button"
              onClick={() => setListeBiens((x) => !x)}
              aria-expanded={listeBiens}
              aria-label="Choisir les appartements"
              className={cn(CHAMP, "flex h-auto min-h-11 items-center gap-1.5 py-1.5 text-left")}
            >
              <span className="flex flex-1 flex-wrap gap-1">
                {nomsCoches.length === 0 ? (
                  <span className="text-[#8a8fa8]">Aucun appartement</span>
                ) : (
                  nomsCoches.map((b) => (
                    <span
                      key={b.id}
                      className="rounded bg-[#e3e7fb] px-2 py-0.5 text-xs font-medium text-[#1d2fa0]"
                    >
                      {b.nom}
                    </span>
                  ))
                )}
              </span>
              <span className="text-xs text-[#646a8a]">
                {nomsCoches.length}/{biens.length}
              </span>
              <ChevronDown className="size-3.5 text-[#646a8a]" />
            </button>
            {listeBiens ? (
              <div
                role="group"
                aria-label="Appartements"
                className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-lg border border-[#e3e6ef] bg-white p-1 shadow-lg"
              >
                <label className="flex items-center gap-2 rounded px-2 py-2 text-sm font-bold hover:bg-[#f6f7fb]">
                  <input
                    type="checkbox"
                    checked={biens.length > 0 && saisie.bienIds.length === biens.length}
                    onChange={(e) => maj({ bienIds: e.target.checked ? [...tousLesBiens] : [] })}
                  />
                  Tous les appartements
                </label>
                {biens.map((b) => (
                  <label
                    key={b.id}
                    className="flex items-center gap-2 rounded px-2 py-2 text-sm hover:bg-[#f6f7fb]"
                  >
                    <input
                      type="checkbox"
                      checked={saisie.bienIds.includes(b.id)}
                      onChange={() =>
                        maj({
                          bienIds: saisie.bienIds.includes(b.id)
                            ? saisie.bienIds.filter((x) => x !== b.id)
                            : [...saisie.bienIds, b.id],
                        })
                      }
                    />
                    {b.nom}
                  </label>
                ))}
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className={LIBELLE}>Première nuit</span>
              <input
                type="date"
                value={saisie.debut}
                onChange={(e) => maj({ debut: e.target.value })}
                className={CHAMP}
              />
            </label>
            <label className="block">
              <span className={LIBELLE}>Départ · non inclus</span>
              <input
                type="date"
                value={saisie.depart}
                onChange={(e) => maj({ depart: e.target.value })}
                className={CHAMP}
              />
            </label>
          </div>

          <div>
            <span className={LIBELLE}>Mode de tarification</span>
            <div
              role="radiogroup"
              aria-label="Mode de tarification"
              className="grid w-[300px] max-w-full grid-cols-2 gap-1 rounded-xl border border-[#e3e6ef] p-1"
            >
              {(
                [
                  ["fixe", "Prix fixe"],
                  ["ajustement", "Ajustement"],
                ] as [ModeRegle, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={saisie.mode === id}
                  onClick={() => maj({ mode: id })}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 rounded-lg text-sm font-bold",
                    saisie.mode === id ? "bg-[#1d2fa0] text-white" : "text-[#151a33]",
                  )}
                >
                  {label}
                  {id === "ajustement" ? (
                    <span className="flex gap-1 text-[10px]" aria-hidden>
                      <span className="rounded bg-[#e2f5e7] px-1 text-[#1c7c3c]">+</span>
                      <span className="rounded bg-[#fde4e4] px-1 text-[#b42318]">−</span>
                      <span className="rounded bg-[#e3e7fb] px-1 text-[#1d2fa0]">€ / %</span>
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {saisie.mode === "fixe" ? (
              <label className="block">
                <span className={LIBELLE}>Tarif par nuit (€)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={saisie.prixFixe ?? ""}
                  placeholder="150"
                  onChange={(e) =>
                    maj({ prixFixe: e.target.value === "" ? null : Number(e.target.value) })
                  }
                  className={CHAMP}
                />
              </label>
            ) : (
              <div>
                <span className={LIBELLE}>Ajustement par nuit</span>
                <div className="flex h-11 overflow-hidden rounded-lg bg-[#eef0f7]">
                  <button
                    type="button"
                    onClick={() => majValeur(-signe * valeurAbsolue)}
                    aria-label={signe < 0 ? "Passer en majoration" : "Passer en réduction"}
                    className={cn(
                      "w-11 text-lg font-bold",
                      signe < 0 ? "bg-[#fde4e4] text-[#b42318]" : "bg-[#e2f5e7] text-[#1c7c3c]",
                    )}
                  >
                    {signe < 0 ? "−" : "+"}
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    aria-label={enEuros ? "Montant d'ajustement (€)" : "Pourcentage d'ajustement"}
                    value={valeurAbsolue}
                    onChange={(e) => majValeur(signe * Math.abs(Number(e.target.value)))}
                    className="w-full min-w-0 bg-transparent text-center text-base font-medium text-[#151a33] outline-none"
                  />
                  <button
                    type="button"
                    onClick={changerUnite}
                    data-testid="unite-ajustement"
                    aria-label={enEuros ? "Passer en pourcentage" : "Passer en euros"}
                    className="flex w-11 items-center justify-center bg-[#e3e7fb] font-bold text-[#1d2fa0]"
                  >
                    {enEuros ? "€" : "%"}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-[#646a8a]">
                  + majoration · − réduction · cliquez sur l'unité pour passer de € à %
                </p>
              </div>
            )}
            <label className="block">
              <span className={LIBELLE}>Séjour minimum</span>
              <select
                value={saisie.sejourMinimum ?? ""}
                onChange={(e) =>
                  maj({ sejourMinimum: e.target.value === "" ? null : Number(e.target.value) })
                }
                className={CHAMP}
                aria-label="Séjour minimum"
              >
                <option value="">Comme le logement</option>
                {SEJOURS.map((n) => (
                  <option key={n} value={n}>
                    {n} nuit{n > 1 ? "s" : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset
            className="space-y-2 rounded-lg border border-[#e3e6ef] p-3"
            data-testid="report-annee"
          >
            <legend className="px-1 text-xs text-[#646a8a]">Reporter sur une autre année</legend>
            <label className="flex items-center gap-2 text-sm text-[#151a33]">
              Année N +
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={REPORT_K_MAX}
                value={ecartAnnees}
                aria-label="Nombre d'années à ajouter (k)"
                onChange={(e) =>
                  setEcartAnnees(Math.max(1, Math.trunc(Number(e.target.value)) || 1))
                }
                className="h-9 w-16 rounded-lg bg-[#eef0f7] px-2 text-center outline-none focus:ring-2 focus:ring-[#1d2fa0]"
              />
              <span className="text-xs text-[#646a8a]">soit {anneeCible}</span>
            </label>
            <div role="radiogroup" aria-label="Façon de reporter" className="space-y-1 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="mode-report"
                  checked={modeReport === "semaine"}
                  onChange={() => setModeReport("semaine")}
                />
                Garder les jours de la semaine
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="mode-report"
                  checked={modeReport === "dates"}
                  onChange={() => setModeReport("dates")}
                />
                Garder les dates
              </label>
            </div>
            <button
              type="button"
              onClick={reporter}
              className={BOUTON_CLAIR}
              data-testid="reporter"
            >
              Reporter sur {anneeCible} ↗
            </button>
          </fieldset>

          <div>
            <span className={LIBELLE}>Choisir une couleur pour cette règle</span>
            <div
              className="flex flex-wrap gap-2"
              role="radiogroup"
              aria-label="Couleur de la règle"
            >
              {COULEURS_REGLE.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={saisie.couleur === c}
                  aria-label={`Couleur ${c}`}
                  onClick={() => maj({ couleur: c })}
                  className={cn(
                    "size-6 rounded-full",
                    saisie.couleur === c && "ring-2 ring-[#151a33] ring-offset-1",
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <label
            className={cn(
              "flex items-center gap-3 rounded-lg bg-[#eef0f7] px-4 py-3 text-sm text-[#151a33]",
              !existante && "opacity-60",
            )}
          >
            <input
              type="checkbox"
              checked={sauvegarder && Boolean(existante)}
              disabled={!existante}
              onChange={(e) => setSauvegarder(e.target.checked)}
              className="size-4"
            />
            Sauvegarder la modification de la règle
          </label>

          <label className="block">
            <span className={LIBELLE}>Nom de la règle</span>
            <input
              value={saisie.nom}
              onChange={(e) => maj({ nom: e.target.value })}
              placeholder="Ex : Salon Paris Photo"
              maxLength={80}
              className={CHAMP}
            />
          </label>

          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRegleSource("");
                setSauvegarder(false);
                setSaisie(saisieInitiale(initial, biens[0]?.id));
              }}
              className={BOUTON_CLAIR}
            >
              <Pencil className="size-3.5" />
              Créer nouvelle règle
            </button>
            {onGererRegles ? (
              <button type="button" onClick={onGererRegles} className={BOUTON_CLAIR}>
                <Settings className="size-3.5" />
                Gérer les règles
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => void enregistrerModele()}
              className={BOUTON_CLAIR}
              data-testid="enregistrer-modele"
            >
              Enregistrer comme modèle
            </button>
            {modeleChoisi ? (
              <button
                type="button"
                onClick={() => void supprimerModele()}
                className={BOUTON_CLAIR}
                data-testid="supprimer-modele"
              >
                Supprimer le modèle
              </button>
            ) : null}
          </div>

          {erreur ? (
            <p role="alert" className="rounded-lg bg-[#fde4e4] px-3 py-2 text-sm text-[#b42318]">
              {erreur}
            </p>
          ) : null}
        </div>

        <div className="flex gap-2 border-t border-[#e3e6ef] px-5 py-3">
          <button
            type="button"
            onClick={onFermer}
            className="h-11 rounded-lg border border-[#e3e6ef] px-4 text-sm font-bold text-[#151a33]"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={appliquer}
            disabled={nuits < 1}
            className="h-11 flex-1 rounded-lg bg-[#1d2fa0] text-sm font-bold text-white disabled:opacity-50"
          >
            {libelleAppliquer(Math.max(nuits, 0))}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
