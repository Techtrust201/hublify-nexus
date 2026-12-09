import { ChevronDown, Pause, Play, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { enregistrerPromotions } from "@/data/promotions-auto-client";
import { toastOk } from "@/lib/feedback";
import {
  BORNES_CONDITION,
  RESOLUTIONS_PROMOTIONS,
  RESOLUTION_PROMOTIONS_DEFAUT,
  type ConditionPromotion,
  type ResolutionPromotions,
  type TypePromotion,
} from "@/lib/moteur-tarifs";
import {
  DEFINITIONS_PROMOTION,
  LIBELLES_RESOLUTION,
  POURCENTAGE_PROMOTION_DEFAUT,
  PREREGLAGES_PROMOTION,
  PROMOTIONS_MAX,
  TYPES_PROMOTION_MAQUETTE,
  cibleDepuisCoches,
  conditionEffective,
  libelleRegle,
  validerPromotion,
  type PromotionStockee,
} from "@/lib/promotions-auto";
import { cn } from "@/lib/utils";

const CHAMP =
  "h-11 w-full rounded-lg border border-transparent bg-[#eef0f7] px-3 text-sm text-[#151a33] outline-none focus:border-[#1d2fa0]";
const LIBELLE = "mb-1 block text-xs text-[#646a8a]";

/**
 * Tarifs T5 : fenêtre « Règle automatique de promotion » (maquette Yannick, vidéo 2, 02:57 à 04:34).
 * « Ajouter la règle » l'ajoute à « Règles définies » ; « Appliquer » enregistre la liste.
 *
 * Écarts lot 4 : la liste « Condition de déclenchement » ne fait que préremplir la phrase ; chaque
 * seuil y reste modifiable (nombre, heures ou jours, « ou plus » / « ou moins », nuits de N à M).
 * La règle de résolution et le pourcentage proposé sont des réglages du compte.
 */
export function ReglePromotionDialog({
  ouvert,
  onFermer,
  biens,
  promotions,
  enregistrable,
  majorations = true,
  conditions = true,
  reglages = { resolution: RESOLUTION_PROMOTIONS_DEFAUT, pourcentageDefaut: null },
}: {
  ouvert: boolean;
  onFermer: () => void;
  biens: ReadonlyArray<{ id: string; nom: string }>;
  promotions: readonly PromotionStockee[];
  enregistrable: boolean;
  /** Écarts lot 1 : faux tant que la migration 035 (majorations) n'est pas appliquée. */
  majorations?: boolean;
  /** Écarts lot 4 : faux tant que la migration 037 (seuils libres) n'est pas appliquée. */
  conditions?: boolean;
  reglages?: { resolution: ResolutionPromotions; pourcentageDefaut: number | null };
}) {
  const tousLesBiens = useMemo(() => biens.map((b) => b.id), [biens]);
  const noms = useMemo(() => Object.fromEntries(biens.map((b) => [b.id, b.nom])), [biens]);
  const [coches, setCoches] = useState<string[]>(tousLesBiens);
  const [type, setType] = useState<TypePromotion>("creneau_vacant");
  const [condition, setCondition] = useState<ConditionPromotion>(
    PREREGLAGES_PROMOTION.creneau_vacant,
  );
  const pourcentagePropose = reglages.pourcentageDefaut ?? POURCENTAGE_PROMOTION_DEFAUT;
  const [remise, setRemise] = useState(Math.abs(pourcentagePropose));
  // Écarts lot 1 : « − réduction · + majoration », comme la maquette.
  const [signe, setSigne] = useState<-1 | 1>(pourcentagePropose > 0 ? 1 : -1);
  const [resolution, setResolution] = useState<ResolutionPromotions>(reglages.resolution);
  const [proposeParDefaut, setProposeParDefaut] = useState(false);
  // Écarts lot 4 : règle en cours de modification (« Modifier » dans Règles définies).
  const [enEdition, setEnEdition] = useState<string | null>(null);
  const [liste, setListe] = useState<PromotionStockee[]>([]);
  const [listeBiens, setListeBiens] = useState(false);
  // Hauteur bornée à la partie visible de l'écran (clavier mobile compris) : le contenu défile,
  // l'en-tête et les boutons restent visibles.
  const cadre = useRef<HTMLDivElement>(null);
  const [hauteurVisible, setHauteurVisible] = useState<number | null>(null);
  useEffect(() => {
    if (!ouvert) return;
    const vv = window.visualViewport;
    const mesurer = () => {
      const h = vv?.height ?? window.innerHeight;
      setHauteurVisible(Math.max(240, Math.floor(h - 24)));
      // Centre la fenêtre dans la partie visible (clavier mobile ouvert).
      const el = cadre.current;
      if (el && vv) {
        const decalage = vv.offsetTop + vv.height / 2 - window.innerHeight / 2;
        // La propriété « translate » en ligne remplace les classes -translate-x/y-1/2 : on les reprend.
        el.style.translate = `-50% calc(-50% + ${Math.round(decalage)}px)`;
      }
    };
    mesurer();
    vv?.addEventListener("resize", mesurer);
    vv?.addEventListener("scroll", mesurer);
    window.addEventListener("resize", mesurer);
    return () => {
      vv?.removeEventListener("resize", mesurer);
      vv?.removeEventListener("scroll", mesurer);
      window.removeEventListener("resize", mesurer);
    };
  }, [ouvert]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (!ouvert) return;
    setCoches(tousLesBiens);
    setType("creneau_vacant");
    setCondition(PREREGLAGES_PROMOTION.creneau_vacant);
    setRemise(Math.abs(pourcentagePropose));
    setSigne(pourcentagePropose > 0 ? 1 : -1);
    setResolution(reglages.resolution);
    setProposeParDefaut(false);
    setEnEdition(null);
    setListe([...promotions]);
    setListeBiens(false);
    setErreur(null);
    setEnvoi(false);
    // L'ouverture seule réinitialise la fenêtre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouvert]);

  const choisirType = (t: TypePromotion) => {
    setType(t);
    setCondition(PREREGLAGES_PROMOTION[t]);
    setErreur(null);
  };
  const modifier = (p: PromotionStockee) => {
    setEnEdition(p.id);
    setType(p.type);
    setCondition(conditionEffective(p));
    setRemise(Math.abs(p.pourcentage));
    setSigne(p.pourcentage > 0 ? 1 : -1);
    setCoches(p.biens ?? tousLesBiens);
    setErreur(null);
  };
  const tous = coches.length === biens.length && biens.length > 0;

  const ajouter = () => {
    if (coches.length === 0) {
      setErreur("Choisissez au moins un logement.");
      return;
    }
    if (liste.length >= PROMOTIONS_MAX) {
      setErreur(`Au plus ${PROMOTIONS_MAX} règles de promotion.`);
      return;
    }
    if (signe > 0 && !majorations) {
      setErreur(
        "Les majorations automatiques seront disponibles après la mise à jour de la base. Choisissez une réduction (−).",
      );
      return;
    }
    const existante = enEdition ? liste.find((p) => p.id === enEdition) : undefined;
    const v = validerPromotion({
      id: existante?.id ?? `pa-${Date.now().toString(36)}-${liste.length}`,
      type,
      pourcentage: signe * Math.abs(remise),
      biens: cibleDepuisCoches(coches, tousLesBiens),
      parametre: null,
      condition,
      actif: existante?.actif ?? true,
    });
    if (!v.ok) {
      setErreur(v.message);
      return;
    }
    if (!conditions) {
      setErreur(
        "Les seuils libres des promotions seront disponibles après la mise à jour de la base.",
      );
      return;
    }
    setErreur(null);
    setEnEdition(null);
    setListe((l) =>
      existante ? l.map((p) => (p.id === existante.id ? v.valeur : p)) : [...l, v.valeur],
    );
  };

  const appliquer = async () => {
    setEnvoi(true);
    const r = await enregistrerPromotions(
      liste,
      conditions
        ? {
            resolution,
            pourcentageDefaut: proposeParDefaut
              ? signe * Math.abs(remise)
              : reglages.pourcentageDefaut,
          }
        : undefined,
    );
    setEnvoi(false);
    if (!r.ok) {
      setErreur(r.message);
      return;
    }
    toastOk(
      liste.length === 0
        ? "Aucune règle de promotion automatique."
        : `${liste.length} règle${liste.length > 1 ? "s" : ""} de promotion automatique enregistrée${liste.length > 1 ? "s" : ""}.`,
    );
    onFermer();
  };

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent
        ref={cadre}
        className="flex max-h-[calc(100dvh-1.5rem)] max-w-[560px] flex-col gap-0 overflow-hidden rounded-2xl border-0 bg-white p-0 [&>button]:hidden"
        style={
          hauteurVisible !== null
            ? ({ maxHeight: `${hauteurVisible}px` } as CSSProperties)
            : undefined
        }
        data-testid="regle-promotion"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-6 pt-6">
          <div>
            <DialogTitle className="text-xl font-bold text-[#151a33]">
              Règle automatique de promotion
            </DialogTitle>
            <DialogDescription className="text-sm text-[#646a8a]">
              Appliquer une promotion en fonction de certains paramètres
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#eef0f7]"
          >
            <X className="size-4" />
          </button>
        </div>

        <div
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6"
          data-testid="regle-promotion-corps"
        >
          <div className="relative mt-4">
            <span className={LIBELLE}>Appartements concernés</span>
            <button
              type="button"
              onClick={() => setListeBiens((x) => !x)}
              aria-expanded={listeBiens}
              aria-label="Choisir les appartements concernés"
              className={cn(CHAMP, "flex h-auto min-h-11 items-center gap-1.5 py-1.5 text-left")}
            >
              <span className="flex flex-1 flex-wrap gap-1">
                {tous ? (
                  <span className="rounded bg-[#1d2fa0] px-2 py-0.5 text-xs font-bold text-white">
                    Tous les logements
                  </span>
                ) : coches.length === 0 ? (
                  <span className="text-[#8a8fa8]">Aucun appartement</span>
                ) : (
                  coches.map((id) => (
                    <span
                      key={id}
                      className="rounded bg-[#e3e7fb] px-2 py-0.5 text-xs font-medium text-[#1d2fa0]"
                    >
                      {noms[id] ?? id}
                    </span>
                  ))
                )}
              </span>
              <span className="text-xs text-[#646a8a]">
                {coches.length}/{biens.length}
              </span>
              <ChevronDown className="size-3.5 text-[#646a8a]" />
            </button>
            {listeBiens ? (
              <div
                role="group"
                aria-label="Appartements"
                className="absolute inset-x-0 top-full z-10 mt-1 max-h-60 overflow-y-auto rounded-lg border border-[#e3e6ef] bg-white p-1 shadow-lg"
              >
                <label className="flex items-center gap-2 rounded px-2 py-2 text-sm font-bold hover:bg-[#f6f7fb]">
                  <input
                    type="checkbox"
                    checked={tous}
                    onChange={(e) => setCoches(e.target.checked ? [...tousLesBiens] : [])}
                  />
                  Tous les logements
                </label>
                {biens.map((b) => (
                  <label
                    key={b.id}
                    className="flex items-center gap-2 rounded px-2 py-2 text-sm hover:bg-[#f6f7fb]"
                  >
                    <input
                      type="checkbox"
                      checked={coches.includes(b.id)}
                      onChange={() =>
                        setCoches((l) =>
                          l.includes(b.id) ? l.filter((x) => x !== b.id) : [...l, b.id],
                        )
                      }
                    />
                    {b.nom}
                  </label>
                ))}
              </div>
            ) : null}
          </div>

          <label className="mt-4 block">
            <span className={LIBELLE}>Condition de déclenchement</span>
            <select
              value={type}
              onChange={(e) => choisirType(e.target.value as TypePromotion)}
              className={CHAMP}
              aria-label="Condition de déclenchement"
            >
              {TYPES_PROMOTION_MAQUETTE.map((t) => (
                <option key={t} value={t}>
                  {DEFINITIONS_PROMOTION[t].libelle}
                </option>
              ))}
            </select>
          </label>

          <div className="mt-3 text-sm leading-9 text-[#151a33]" data-testid="phrase-condition">
            <PhraseCondition condition={condition} onChanger={setCondition} />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-[#e3e6ef] px-3 py-2">
            <span className="text-sm font-bold text-[#151a33]">Ajustement</span>
            <div className="flex h-11 overflow-hidden rounded-lg bg-[#eef0f7]">
              <button
                type="button"
                onClick={() => setSigne((x) => (x < 0 ? 1 : -1))}
                aria-label={
                  signe < 0
                    ? "Réduction (cliquer pour une majoration)"
                    : "Majoration (cliquer pour une réduction)"
                }
                data-testid="signe-ajustement"
                className={cn(
                  "flex w-11 items-center justify-center text-lg font-bold",
                  signe < 0 ? "bg-[#fde4e4] text-[#b42318]" : "bg-[#dcf3e5] text-[#1a7f37]",
                )}
              >
                {signe < 0 ? "−" : "+"}
              </button>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={signe < 0 ? 99 : 100}
                aria-label={signe < 0 ? "Pourcentage de réduction" : "Pourcentage de majoration"}
                value={remise}
                onChange={(e) => setRemise(Math.abs(Number(e.target.value)))}
                className="w-20 bg-transparent text-center text-lg font-medium text-[#151a33] outline-none"
              />
              <span className="flex w-11 items-center justify-center bg-[#e3e7fb] font-bold text-[#1d2fa0]">
                %
              </span>
            </div>
            <span className="text-[11px] text-[#646a8a]">− réduction · + majoration</span>
          </div>

          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={ajouter}
              className="h-11 rounded-lg bg-[#1d2fa0] px-4 text-sm font-bold text-white"
            >
              {enEdition ? "Mettre à jour la règle" : "Ajouter la règle"}
            </button>
            {enEdition ? (
              <button
                type="button"
                onClick={() => {
                  setEnEdition(null);
                  choisirType(type);
                }}
                className="ml-2 h-11 rounded-lg border border-[#e3e6ef] px-4 text-sm font-bold text-[#151a33]"
              >
                Annuler la modification
              </button>
            ) : null}
          </div>

          <div className="mt-5">
            <p className="text-xs font-bold text-[#646a8a]">Règles définies :</p>
            <ul className="mt-1 space-y-1 text-sm text-[#151a33]" data-testid="regles-definies">
              {liste.length === 0 ? (
                <li className="ml-5 list-disc text-[#646a8a]">Aucune</li>
              ) : (
                liste.map((p) => (
                  <li
                    key={p.id}
                    data-actif={p.actif ? "oui" : "non"}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg bg-[#f6f7fb] px-3 py-1.5",
                      !p.actif && "text-[#8a8fa8]",
                    )}
                  >
                    <span className={cn("flex-1", !p.actif && "line-through decoration-[#c3c6d6]")}>
                      {libelleRegle(p, noms)}
                    </span>
                    <button
                      type="button"
                      onClick={() => modifier(p)}
                      aria-label={`Modifier la règle ${DEFINITIONS_PROMOTION[p.type].libelle}`}
                      className="rounded px-1.5 text-xs font-bold text-[#1d2fa0] hover:bg-[#e3e7fb]"
                    >
                      Modifier
                    </button>
                    <button
                      type="button"
                      aria-label={`${p.actif ? "Mettre en pause" : "Réactiver"} la règle ${DEFINITIONS_PROMOTION[p.type].libelle}`}
                      title={p.actif ? "Mettre en pause" : "Réactiver"}
                      onClick={() =>
                        setListe((l) =>
                          l.map((x) => (x.id === p.id ? { ...x, actif: !x.actif } : x)),
                        )
                      }
                      className="flex size-8 items-center justify-center rounded text-[#1d2fa0] hover:bg-[#e3e7fb]"
                    >
                      {p.actif ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                    </button>
                    <button
                      type="button"
                      aria-label={`Supprimer la règle ${DEFINITIONS_PROMOTION[p.type].libelle}`}
                      onClick={() => setListe((l) => l.filter((x) => x.id !== p.id))}
                      className="flex size-8 items-center justify-center rounded text-[#b42318] hover:bg-[#fde4e4]"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))
              )}
            </ul>
            <label className="mt-3 block">
              <span className={LIBELLE}>Si plusieurs règles se déclenchent sur une même nuit</span>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as ResolutionPromotions)}
                disabled={!conditions}
                aria-label="Si plusieurs règles se déclenchent"
                className={CHAMP}
              >
                {RESOLUTIONS_PROMOTIONS.map((r) => (
                  <option key={r} value={r}>
                    {LIBELLES_RESOLUTION[r].titre}
                  </option>
                ))}
              </select>
            </label>
            <p className="mt-1 text-xs text-[#646a8a]" data-testid="aide-resolution">
              {LIBELLES_RESOLUTION[resolution].aide} Les promotions ne s'additionnent jamais entre
              réductions : un séjour qui remplit « 5 nuits −10 % » et « 15 nuits −15 % » reçoit −15
              %.
            </p>
            {conditions ? (
              <label className="mt-2 flex items-center gap-2 text-xs text-[#151a33]">
                <input
                  type="checkbox"
                  checked={proposeParDefaut}
                  onChange={(e) => setProposeParDefaut(e.target.checked)}
                />
                Proposer {signe < 0 ? "−" : "+"}
                {Math.abs(remise)} % par défaut pour les prochaines règles
              </label>
            ) : null}
          </div>

          {erreur ? (
            <p
              role="alert"
              className="mt-3 rounded-lg bg-[#fde4e4] px-3 py-2 text-sm text-[#b42318]"
            >
              {erreur}
            </p>
          ) : null}
          {!enregistrable ? (
            <p className="mt-3 text-xs text-[#646a8a]">
              Les promotions automatiques seront enregistrables après la mise à jour de la base.
            </p>
          ) : null}
        </div>

        <div
          className="flex shrink-0 gap-2 border-t border-[#eef0f7] bg-white px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
          data-testid="regle-promotion-pied"
        >
          <button
            type="button"
            onClick={onFermer}
            className="h-11 rounded-lg border border-[#e3e6ef] px-4 text-sm font-bold text-[#151a33]"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={() => void appliquer()}
            disabled={envoi || !enregistrable}
            className="h-11 flex-1 rounded-lg bg-[#1d2fa0] text-sm font-bold text-white disabled:opacity-50"
          >
            Appliquer
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const PETIT_CHAMP =
  "mx-0.5 inline-block h-9 w-16 rounded-lg bg-[#eef0f7] px-2 text-center align-middle outline-none focus:ring-2 focus:ring-[#1d2fa0]";
const PETITE_LISTE =
  "mx-0.5 inline-block h-9 rounded-lg bg-[#eef0f7] px-2 align-middle text-sm outline-none focus:ring-2 focus:ring-[#1d2fa0]";

function entier(v: string): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

/**
 * Écarts lot 4 : la phrase de la maquette, avec CHAQUE seuil modifiable dans la phrase même.
 * Aucune valeur n'est figée : le préréglage choisi ne fait que la remplir.
 */
function PhraseCondition({
  condition: c,
  onChanger,
}: {
  condition: ConditionPromotion;
  onChanger: (c: ConditionPromotion) => void;
}) {
  const fin = ", la règle applique une promotion automatique.";
  if (c.genre === "delai") {
    const max =
      c.unite === "heures" ? BORNES_CONDITION.delaiHeuresMax : BORNES_CONDITION.delaiJoursMax;
    return (
      <p>
        Quand l'arrivée est dans{" "}
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={max}
          value={c.valeur}
          aria-label="Délai avant l'arrivée"
          onChange={(e) => onChanger({ ...c, valeur: entier(e.target.value) })}
          className={PETIT_CHAMP}
        />{" "}
        <select
          value={c.unite}
          aria-label="Unité du délai"
          onChange={(e) => onChanger({ ...c, unite: e.target.value as "heures" | "jours" })}
          className={PETITE_LISTE}
        >
          <option value="heures">heures</option>
          <option value="jours">jours</option>
        </select>{" "}
        <select
          value={c.sens}
          aria-label="Sens du délai"
          onChange={(e) => onChanger({ ...c, sens: e.target.value as "au_moins" | "au_plus" })}
          className={PETITE_LISTE}
        >
          <option value="au_moins">ou plus</option>
          <option value="au_plus">ou moins</option>
        </select>
        {fin}
      </p>
    );
  }
  if (c.genre === "creneau") {
    return (
      <p>
        Dans le cas où{" "}
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={BORNES_CONDITION.creneauNuitsMax}
          value={c.min}
          aria-label="Nuits vacantes minimum"
          onChange={(e) => onChanger({ ...c, min: entier(e.target.value) })}
          className={PETIT_CHAMP}
        />{" "}
        à{" "}
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={BORNES_CONDITION.creneauNuitsMax}
          value={c.max}
          aria-label="Nuits vacantes maximum"
          onChange={(e) => onChanger({ ...c, max: entier(e.target.value) })}
          className={PETIT_CHAMP}
        />{" "}
        nuit{c.max > 1 ? "s" : ""} sont disponibles entre 2 réservations{fin}
      </p>
    );
  }
  return (
    <p>
      Pour les séjours de{" "}
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={BORNES_CONDITION.dureeNuitsMax}
        value={c.min}
        aria-label="Nuits minimum du séjour"
        onChange={(e) => onChanger({ ...c, min: entier(e.target.value) })}
        className={PETIT_CHAMP}
      />{" "}
      nuit{c.min > 1 ? "s" : ""} ou plus{fin}
    </p>
  );
}
