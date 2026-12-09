import { ChevronDown, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { enregistrerPromotions } from "@/data/promotions-auto-client";
import { toastOk } from "@/lib/feedback";
import type { TypePromotion } from "@/lib/moteur-tarifs";
import {
  DEFINITIONS_PROMOTION,
  POURCENTAGE_PROMOTION_DEFAUT,
  PROMOTIONS_MAX,
  TYPES_PROMOTION_MAQUETTE,
  cibleDepuisCoches,
  libelleRegle,
  phraseCondition,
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
 */
export function ReglePromotionDialog({
  ouvert,
  onFermer,
  biens,
  promotions,
  enregistrable,
}: {
  ouvert: boolean;
  onFermer: () => void;
  biens: ReadonlyArray<{ id: string; nom: string }>;
  promotions: readonly PromotionStockee[];
  enregistrable: boolean;
}) {
  const tousLesBiens = useMemo(() => biens.map((b) => b.id), [biens]);
  const noms = useMemo(() => Object.fromEntries(biens.map((b) => [b.id, b.nom])), [biens]);
  const [coches, setCoches] = useState<string[]>(tousLesBiens);
  const [type, setType] = useState<TypePromotion>("creneau_vacant");
  const [parametre, setParametre] = useState<number>(3);
  const [remise, setRemise] = useState(Math.abs(POURCENTAGE_PROMOTION_DEFAUT));
  const [liste, setListe] = useState<PromotionStockee[]>([]);
  const [listeBiens, setListeBiens] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (!ouvert) return;
    setCoches(tousLesBiens);
    setType("creneau_vacant");
    setParametre(DEFINITIONS_PROMOTION.creneau_vacant.parametre?.defaut ?? 3);
    setRemise(Math.abs(POURCENTAGE_PROMOTION_DEFAUT));
    setListe([...promotions]);
    setListeBiens(false);
    setErreur(null);
    setEnvoi(false);
    // L'ouverture seule réinitialise la fenêtre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouvert]);

  const def = DEFINITIONS_PROMOTION[type];
  const choisirType = (t: TypePromotion) => {
    setType(t);
    setParametre(DEFINITIONS_PROMOTION[t].parametre?.defaut ?? 0);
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
    const v = validerPromotion({
      id: `pa-${Date.now().toString(36)}-${liste.length}`,
      type,
      pourcentage: -Math.abs(remise),
      biens: cibleDepuisCoches(coches, tousLesBiens),
      parametre: def.parametre ? parametre : null,
      actif: true,
    });
    if (!v.ok) {
      setErreur(v.message);
      return;
    }
    setErreur(null);
    setListe((l) => [...l, v.valeur]);
  };

  const appliquer = async () => {
    setEnvoi(true);
    const r = await enregistrerPromotions(liste);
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
        className="max-h-[92vh] max-w-[560px] overflow-y-auto rounded-2xl border-0 bg-white p-6 [&>button]:hidden"
        data-testid="regle-promotion"
      >
        <div className="flex items-start justify-between gap-3">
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

        <div className="mt-3 text-sm text-[#151a33]">
          {def.parametre ? (
            <label className="flex flex-wrap items-center gap-2">
              <span className="sr-only">Paramètre de la condition</span>
              <input
                type="number"
                inputMode="numeric"
                min={def.parametre.min}
                max={def.parametre.max}
                value={parametre}
                aria-label={`Paramètre (${def.parametre.unite})`}
                onChange={(e) => setParametre(Number(e.target.value))}
                className="h-9 w-16 rounded-lg bg-[#eef0f7] px-2 text-center outline-none"
              />
              <span className="text-xs text-[#646a8a]">{def.parametre.unite}</span>
            </label>
          ) : null}
          <p className="mt-2" data-testid="phrase-condition">
            {phraseCondition(type, def.parametre ? parametre : null)}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-[#e3e6ef] px-3 py-2">
          <span className="text-sm font-bold text-[#151a33]">Ajustement</span>
          <div className="flex h-11 overflow-hidden rounded-lg bg-[#eef0f7]">
            <span className="flex w-11 items-center justify-center bg-[#fde4e4] text-lg font-bold text-[#b42318]">
              −
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              aria-label="Pourcentage de réduction"
              value={remise}
              onChange={(e) => setRemise(Math.abs(Number(e.target.value)))}
              className="w-20 bg-transparent text-center text-lg font-medium text-[#151a33] outline-none"
            />
            <span className="flex w-11 items-center justify-center bg-[#e3e7fb] font-bold text-[#1d2fa0]">
              %
            </span>
          </div>
          <span className="text-[11px] text-[#646a8a]">− réduction du prix de la nuit</span>
        </div>

        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={ajouter}
            className="h-11 rounded-lg bg-[#1d2fa0] px-4 text-sm font-bold text-white"
          >
            Ajouter la règle
          </button>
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
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#f6f7fb] px-3 py-1.5"
                >
                  <span>{libelleRegle(p, noms)}</span>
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
          <p className="mt-2 text-xs text-[#646a8a]">
            Si plusieurs règles se déclenchent sur une réservation, seule la promotion la plus
            élevée s'applique, sur l'ensemble du séjour. Exemple : séjour de 5 nuits −10 % et séjour
            de 15 nuits −15 % → −15 % appliqués.
          </p>
        </div>

        {erreur ? (
          <p role="alert" className="mt-3 rounded-lg bg-[#fde4e4] px-3 py-2 text-sm text-[#b42318]">
            {erreur}
          </p>
        ) : null}
        {!enregistrable ? (
          <p className="mt-3 text-xs text-[#646a8a]">
            Les promotions automatiques seront enregistrables après la mise à jour de la base.
          </p>
        ) : null}

        <div className="mt-4 flex gap-2">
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
