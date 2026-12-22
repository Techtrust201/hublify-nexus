import { useEffect, useState } from "react";
import { formaterAjustement } from "@/lib/ajustement-ponctuel";
import { cn } from "@/lib/utils";

// SOURCE : maquette Yannick, vidéo 2 (01:08 à 01:41). « Ajuster les prix [−] [10] [%] » en tête
// de l'onglet Tarifs, et le même réglage dans la barre sombre de la sélection.

/** Signe, valeur et bouton « Appliquer ». `pourcentage` est signé (−10 = promotion). */
export function AjustementPrixControle({
  pourcentage,
  onChanger,
  onAppliquer,
  actif,
  sombre = false,
  encadre = false,
  libelle,
}: {
  pourcentage: number;
  onChanger: (p: number) => void;
  onAppliquer: () => void;
  actif: boolean;
  sombre?: boolean;
  encadre?: boolean;
  libelle: string;
}) {
  const [brouillon, setBrouillon] = useState(String(Math.abs(pourcentage)));
  useEffect(() => setBrouillon(String(Math.abs(pourcentage))), [pourcentage]);
  const signe = pourcentage < 0 ? -1 : 1;
  const valider = (texte: string) => {
    const n = Number(texte);
    if (Number.isFinite(n) && n > 0) onChanger(signe * n);
    else setBrouillon(String(Math.abs(pourcentage)));
  };
  return (
    <div
      className={cn(
        "flex items-center gap-1.5",
        encadre && "min-h-[40px] rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 py-1",
      )}
    >
      <span className={cn("text-xs", sombre ? "text-white/80" : "text-[#151a33]")}>{libelle}</span>
      <button
        type="button"
        aria-label={signe < 0 ? "Réduction (passer en hausse)" : "Hausse (passer en réduction)"}
        onClick={() => onChanger(-pourcentage)}
        className={cn(
          "h-7 w-7 rounded-md text-sm font-bold",
          signe < 0 ? "bg-[#fde8e8] text-[#b42318]" : "bg-[#e3f4e8] text-[#1f7a3a]",
        )}
      >
        {signe < 0 ? "−" : "+"}
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={1000}
        aria-label={`${libelle} : pourcentage`}
        value={brouillon}
        onChange={(e) => setBrouillon(e.target.value)}
        onBlur={(e) => valider(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") valider(e.currentTarget.value);
        }}
        className="h-7 w-12 rounded-md border border-[#e3e6ef] bg-white px-1 text-center text-sm font-bold text-[#151a33] outline-none focus:border-[#1d2fa0]"
      />
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#e8ebfb] text-xs font-bold text-[#1d2fa0]">
        %
      </span>
      <button
        type="button"
        disabled={!actif}
        onClick={onAppliquer}
        title={
          actif
            ? `Appliquer ${formaterAjustement(pourcentage)}`
            : "Sélectionnez des nuits dans la grille"
        }
        className={cn(
          "ml-1 inline-flex h-7 items-center rounded-[6px] bg-[#002fa7] px-4 text-[13px] font-semibold text-white hover:bg-[#1d46c4] disabled:opacity-40",
          encadre && "px-5",
        )}
      >
        Appliquer
      </button>
    </div>
  );
}

/** Barre sombre en bas de l'écran quand des nuits sont sélectionnées (maquette, 01:22). */
export function BarreSelectionTarifs({
  libelle,
  pourcentage,
  onChanger,
  onAppliquer,
  onRetirer,
  onRegle,
  onBloquer,
  onAnnuler,
}: {
  libelle: string;
  pourcentage: number;
  onChanger: (p: number) => void;
  onAppliquer: () => void;
  onRetirer: (() => void) | null;
  onRegle: (() => void) | null;
  /** T4 : bloquer les nuits sélectionnées (un seul logement), fenêtre « Bloquer des dates ». */
  onBloquer?: (() => void) | null | undefined;
  onAnnuler: () => void;
}) {
  return (
    <div
      role="region"
      aria-label="Nuits sélectionnées"
      data-testid="barre-selection-tarifs"
      className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-3"
    >
      <div className="flex max-w-full flex-wrap items-center gap-2 rounded-xl bg-[#151a33] px-3 py-2 text-white shadow-lg">
        <p className="text-sm font-bold" data-testid="libelle-selection-tarifs">
          {libelle}
        </p>
        {onRegle ? (
          <button
            type="button"
            onClick={onRegle}
            className="inline-flex h-7 items-center rounded-md bg-[#2c45d1] px-2.5 text-xs font-bold"
          >
            Règle tarifaire
          </button>
        ) : null}
        <AjustementPrixControle
          libelle="Ajustement"
          sombre
          pourcentage={pourcentage}
          onChanger={onChanger}
          onAppliquer={onAppliquer}
          actif
        />
        {onBloquer ? (
          <button
            type="button"
            onClick={onBloquer}
            className="inline-flex h-7 items-center rounded-md border border-white/40 bg-white px-2.5 text-xs font-bold text-[#151a33]"
          >
            Bloquer
          </button>
        ) : null}
        {onRetirer ? (
          <button
            type="button"
            onClick={onRetirer}
            className="inline-flex h-7 items-center rounded-md border border-white/40 bg-white px-2.5 text-xs font-bold text-[#151a33]"
          >
            Retirer l'ajustement
          </button>
        ) : null}
        <button
          type="button"
          onClick={onAnnuler}
          className="inline-flex h-7 items-center rounded-md border border-white/40 bg-white px-2.5 text-xs font-bold text-[#151a33]"
        >
          Annuler
        </button>
      </div>
    </div>
  );
}
