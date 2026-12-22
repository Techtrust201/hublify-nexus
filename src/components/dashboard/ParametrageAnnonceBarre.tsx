import { useEffect, useMemo, useRef, useState } from "react";
import { enregistrerParametrage, type EtatParametrage } from "@/data/parametrage-annonce-client";
import type { BienMo1 } from "@/data/planning-mo1";
import { afficherConfirmationSombre } from "@/lib/confirmation-sombre";
import type { JourSemaine } from "@/lib/moteur-tarifs";
import {
  JOURS_BARRE,
  POURCENTAGE_PAR_DEFAUT,
  etatsJours,
  messageEnregistrement,
  parametrageDuBien,
  pourcentageCommun,
  validerSaisieParametrage,
  valeurCommune,
  type SaisieParametrage,
} from "@/lib/parametrage-annonce";
import { cn } from "@/lib/utils";

// SOURCE : maquette Yannick, vidéo 2 (01:41 à 02:57), barre « Paramétrage de l'annonce » de
// l'onglet Tarifs. Sans bouton « Appliquer » : chaque champ s'enregistre seul (Yannick, 02:04).

/** Délai après la dernière frappe avant l'enregistrement automatique (ms). */
export const DELAI_ENREGISTREMENT = 700;

type Props = {
  biens: BienMo1[];
  coches: string[];
  parametrages: EtatParametrage;
  onToutDecocher: () => void;
  maquette?: boolean;
};

async function envoyer(saisie: SaisieParametrage): Promise<boolean> {
  const v = validerSaisieParametrage(saisie);
  if (!v.ok) {
    afficherConfirmationSombre(v.message);
    return false;
  }
  const r = await enregistrerParametrage(v.valeur);
  afficherConfirmationSombre(r.ok ? messageEnregistrement(v.valeur) : r.message);
  return r.ok;
}

/**
 * Champ numérique enregistré tout seul : après une pause de frappe, en quittant le champ ou
 * avec Entrée. Vide quand les logements cochés n'ont pas la même valeur (« Mixte »).
 */
function ChampAuto({
  libelle,
  valeur,
  min,
  max,
  largeur,
  testId,
  onValider,
}: {
  libelle: string;
  valeur: number | null;
  min: number;
  max: number;
  largeur: string;
  testId: string;
  onValider: (n: number) => void;
}) {
  const [brouillon, setBrouillon] = useState(valeur === null ? "" : String(valeur));
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  const derniere = useRef(valeur);

  useEffect(() => {
    derniere.current = valeur;
    setBrouillon(valeur === null ? "" : String(valeur));
  }, [valeur]);
  useEffect(
    () => () => {
      if (minuterie.current) clearTimeout(minuterie.current);
    },
    [],
  );

  const valider = (texte: string) => {
    if (minuterie.current) clearTimeout(minuterie.current);
    minuterie.current = null;
    if (texte.trim() === "") return;
    const n = Number(texte);
    if (n === derniere.current) return;
    derniere.current = n;
    onValider(n);
  };

  return (
    <input
      type="number"
      inputMode="numeric"
      aria-label={libelle}
      data-testid={testId}
      min={min}
      max={max}
      step={1}
      value={brouillon}
      placeholder={valeur === null ? "Mixte" : undefined}
      onChange={(e) => {
        const texte = e.target.value;
        setBrouillon(texte);
        if (minuterie.current) clearTimeout(minuterie.current);
        minuterie.current = setTimeout(() => valider(texte), DELAI_ENREGISTREMENT);
      }}
      onBlur={(e) => valider(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") valider(e.currentTarget.value);
      }}
      className={cn(
        "h-8 rounded-md border border-transparent bg-transparent px-1 text-right text-lg font-bold text-[#151a33] outline-none placeholder:text-xs placeholder:font-normal placeholder:text-[#646a8a] hover:border-[#e3e6ef] focus:border-[#1d2fa0]",
        largeur,
      )}
    />
  );
}

export function ParametrageAnnonceBarre({
  biens,
  coches,
  parametrages,
  onToutDecocher,
  maquette = false,
}: Props) {
  const selection = useMemo(() => biens.filter((b) => coches.includes(b.id)), [biens, coches]);
  const params = useMemo(
    () => selection.map((b) => parametrageDuBien(b.baseNuit, parametrages.parBien[b.id])),
    [selection, parametrages.parBien],
  );
  const ids = selection.map((b) => b.id);
  const sejour = valeurCommune(params.map((p) => p.sejourMinimum));
  const tarif = valeurCommune(params.map((p) => p.tarifStandard));
  const etats = etatsJours(params);
  const commun = pourcentageCommun(params);
  const [pourcentage, setPourcentage] = useState(commun ?? POURCENTAGE_PAR_DEFAUT);
  useEffect(() => {
    if (commun !== null) setPourcentage(commun);
  }, [commun]);
  const joursAllumes = JOURS_BARRE.filter(({ jour }) => etats[jour] !== "inactif").map(
    (j) => j.jour,
  );
  const verrou = !parametrages.enregistrable;

  if (selection.length === 0) {
    if (maquette) {
      return (
        <div
          data-testid="parametrage-annonce"
          className="grid grid-cols-1 items-center gap-2 border-b border-[#e3e6ef]/70 px-3.5 py-2.5 md:grid-cols-[190px_minmax(0,1fr)]"
        >
          <p className="text-[13px] font-semibold text-[#151a33] md:pr-1.5 md:text-right">
            Paramétrage de l’annonce
          </p>
          <p className="text-[13px] text-[#646a8a]">
            Cochez un ou plusieurs logements dans la grille pour régler leurs paramètres d’annonce.
          </p>
        </div>
      );
    }
    return (
      <div
        data-testid="parametrage-annonce"
        className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-surface-soft px-4 py-2.5"
      >
        <p className="text-xs font-bold text-[#151a33]">Paramétrage de l'annonce</p>
        <p className="text-xs text-[#646a8a]">
          Cochez un ou plusieurs logements dans la grille pour régler leurs paramètres d'annonce.
        </p>
      </div>
    );
  }

  const changerPourcentage = (p: number) => {
    setPourcentage(p);
    if (joursAllumes.length === 0 || p === 0) return;
    void envoyer({
      bienIds: ids,
      majorations: Object.fromEntries(joursAllumes.map((j) => [j, p])),
    });
  };
  const basculerJour = (jour: JourSemaine) => {
    const retirer = etats[jour] === "actif";
    void envoyer({ bienIds: ids, majorations: { [jour]: retirer ? null : pourcentage } });
  };
  const signe = pourcentage < 0 ? -1 : 1;

  return (
    <div
      data-testid="parametrage-annonce"
      className={cn(
        "border-b border-surface-soft px-4 py-2",
        maquette
          ? "grid grid-cols-1 items-center gap-2 border-[#e3e6ef]/70 px-3.5 py-2.5 md:grid-cols-[190px_minmax(0,1fr)]"
          : "flex flex-wrap items-center gap-2",
      )}
    >
      <div className={cn(maquette ? "md:pr-1.5 md:text-right" : "mr-1 min-w-[150px] text-right")}>
        <p className="text-xs font-bold text-[#151a33]">Paramétrage de l'annonce</p>
        <p className="truncate text-[10px] text-[#646a8a]" data-testid="parametrage-cible">
          {selection.length === 1 ? selection[0]?.nom : `${selection.length} logements cochés`}
          {" · "}
          <button type="button" onClick={onToutDecocher} className="underline">
            Tout décocher
          </button>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <fieldset
          disabled={verrou}
          className="flex min-h-[40px] items-center gap-1.5 rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 py-1"
        >
          <legend className="sr-only">Séjour minimum</legend>
          <span className="text-[10px] text-[#646a8a]">Séjour minimum</span>
          <ChampAuto
            libelle="Séjour minimum"
            testId="parametrage-sejour"
            valeur={sejour}
            min={1}
            max={365}
            largeur="w-14"
            onValider={(n) => void envoyer({ bienIds: ids, sejourMinimum: n })}
          />
          <span className="text-[12px] text-[#646a8a]">Nuits</span>
          {maquette && sejour !== null ? (
            <button
              type="button"
              onClick={() => void envoyer({ bienIds: ids, sejourMinimum: sejour })}
              className="ml-1 inline-flex h-7 items-center rounded-[6px] bg-[#002fa7] px-4 text-[13px] font-semibold text-white hover:bg-[#1d46c4]"
            >
              Appliquer
            </button>
          ) : null}
        </fieldset>

        <div className="flex h-11 items-center gap-1 rounded-lg border border-[#e3e6ef] px-3">
          <span className="text-[10px] leading-tight text-[#646a8a]">Tarif standard</span>
          <ChampAuto
            libelle="Tarif standard"
            testId="parametrage-tarif"
            valeur={tarif}
            min={1}
            max={100000}
            largeur="w-20"
            onValider={(n) => void envoyer({ bienIds: ids, tarifStandard: n })}
          />
          <span className="text-[12px] text-[#646a8a]">€</span>
          {maquette && tarif !== null ? (
            <button
              type="button"
              onClick={() => void envoyer({ bienIds: ids, tarifStandard: tarif })}
              className="ml-1 inline-flex h-7 items-center rounded-[6px] bg-[#002fa7] px-4 text-[13px] font-semibold text-white hover:bg-[#1d46c4]"
            >
              Appliquer
            </button>
          ) : null}
        </div>

        <fieldset
          disabled={verrou}
          className="flex h-11 items-center gap-1 rounded-lg border border-[#e3e6ef] px-3"
        >
          <legend className="sr-only">Tarifs spéciaux</legend>
          <span className="mr-1 text-[10px] text-[#646a8a]">Tarifs spéciaux</span>
          {JOURS_BARRE.map(({ jour, court }) => (
            <button
              key={jour}
              type="button"
              aria-pressed={
                etats[jour] === "actif" ? true : etats[jour] === "mixte" ? "mixed" : false
              }
              aria-label={`Majoration du ${jour}`}
              onClick={() => basculerJour(jour)}
              className={cn(
                "h-7 min-w-9 rounded-md border px-1.5 text-[11px] font-medium",
                etats[jour] === "actif" && "border-[#c7cdf2] bg-[#e8ebfb] text-[#1d2fa0]",
                etats[jour] === "mixte" && "border-dashed border-[#9aa4e6] bg-white text-[#1d2fa0]",
                etats[jour] === "inactif" && "border-[#c7cdf2] bg-white text-[#1d2fa0]",
              )}
            >
              {court}
            </button>
          ))}
          <button
            type="button"
            aria-label={
              signe > 0 ? "Majoration (passer en réduction)" : "Réduction (passer en majoration)"
            }
            onClick={() => changerPourcentage(-pourcentage)}
            className={cn(
              "ml-1 h-7 w-7 rounded-md text-sm font-bold",
              signe > 0 ? "bg-[#e3f4e8] text-[#1f7a3a]" : "bg-[#fde8e8] text-[#b42318]",
            )}
          >
            {signe > 0 ? "+" : "−"}
          </button>
          <ChampAuto
            libelle="Pourcentage des tarifs spéciaux"
            testId="parametrage-pourcentage"
            valeur={commun === null && joursAllumes.length > 0 ? null : Math.abs(pourcentage)}
            min={1}
            max={1000}
            largeur="w-12"
            onValider={(n) => changerPourcentage(signe * n)}
          />
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#e8ebfb] text-xs font-bold text-[#1d2fa0]">
            %
          </span>
        </fieldset>
        {verrou && parametrages.charge ? (
          <p className="w-full text-[10px] text-[#646a8a]">
            Séjour minimum et tarifs spéciaux seront enregistrables après la mise à jour de la base.
          </p>
        ) : null}
      </div>
    </div>
  );
}
