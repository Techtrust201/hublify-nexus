import { Building2, Camera, Eye, Pencil, Share2, Star, Trash2 } from "lucide-react";
import { useId, type ReactNode } from "react";
import type { UsageLieu } from "@/data/patrimoine-fiche";
import type { DecorCarte } from "@/lib/patrimoine-cartes";
import { cn } from "@/lib/utils";

export const CARTE_PATRIMOINE = "rounded-2xl border border-[#e3e6ef] bg-white";
export const BOUTON_PRIMAIRE_PATRIMOINE =
  "inline-flex items-center justify-center whitespace-nowrap rounded-[10px] bg-[#1d2fa0] font-bold text-white hover:bg-[#2c45d1]";

const TEINTE_USAGE: Record<UsageLieu, string> = {
  meublé: "bg-[#aab4f5]",
  vide: "bg-[#d5d9e6]",
  événement: "bg-[#f5c86a]",
  travaux: "bg-[#f19a6b]",
};

const STATUT: Record<string, { libelle: string; classe: string; point: string }> = {
  loué: { libelle: "Loué", classe: "bg-[#e3f5ea] text-[#1f8a4c]", point: "bg-[#2fb36a]" },
  libre: { libelle: "Libre", classe: "bg-[#e8ebfb] text-[#1d2fa0]", point: "bg-[#4c63e0]" },
  "en travaux": {
    libelle: "En travaux",
    classe: "bg-[#fdf1df] text-[#a4620f]",
    point: "bg-[#e59a2f]",
  },
};

export type CarteLogementDonnees = {
  id: string;
  nom: string;
  adresse: string;
  proprietaire: string;
  immeuble: string;
  statut: string;
  usage: UsageLieu;
  libelleUsage: string;
  caracteristiques: string;
  note: number | null;
  photos: number;
  decor: DecorCarte;
  occupation: { mois: string; pourcent: number };
  canaux: string[];
};

function Decor({ decor }: { decor: DecorCarte }) {
  const ciel = `ciel-${useId().replace(/:/g, "")}`;
  const commun = "absolute inset-0 size-full";
  if (decor === "salon") {
    return (
      <svg
        aria-hidden
        viewBox="0 0 260 100"
        preserveAspectRatio="xMidYMid slice"
        className={commun}
      >
        <rect width="260" height="100" fill="#f3f5f8" />
        <rect x="90" y="12" width="80" height="44" rx="2" fill="#fff" stroke="#d9dee8" />
        <rect x="94" y="16" width="72" height="22" fill="#cfe6f5" />
        <rect x="94" y="38" width="72" height="14" fill="#4f9fd0" />
        <rect x="0" y="86" width="260" height="14" fill="#e6dccd" />
        <rect x="78" y="58" width="104" height="30" rx="10" fill="#3d6fa8" />
        <rect x="86" y="50" width="88" height="16" rx="8" fill="#5584bb" />
        <rect x="34" y="40" width="2" height="48" fill="#8a8f9c" />
        <path d="M27 40h16l-4-12h-8z" fill="#f2d48b" />
        <circle cx="222" cy="72" r="12" fill="#6aa66f" />
        <rect x="216" y="80" width="12" height="8" fill="#b98b5e" />
      </svg>
    );
  }
  if (decor === "chambre") {
    return (
      <svg
        aria-hidden
        viewBox="0 0 260 100"
        preserveAspectRatio="xMidYMid slice"
        className={commun}
      >
        <rect width="260" height="100" fill="#f7f1ec" />
        <rect x="104" y="8" width="52" height="30" fill="#fff" stroke="#c98b7a" strokeWidth="3" />
        <rect x="110" y="14" width="40" height="18" fill="#e9a48f" />
        <rect x="0" y="88" width="260" height="12" fill="#eadfd5" />
        <rect x="80" y="46" width="100" height="20" rx="3" fill="#7b5b4b" />
        <rect x="74" y="62" width="112" height="26" rx="4" fill="#d9776a" />
        <rect x="86" y="56" width="34" height="10" rx="4" fill="#fff" />
        <rect x="140" y="56" width="34" height="10" rx="4" fill="#fff" />
        <rect x="24" y="0" width="10" height="88" fill="#e7b7aa" />
        <rect x="226" y="0" width="10" height="88" fill="#e7b7aa" />
      </svg>
    );
  }
  return (
    <svg aria-hidden viewBox="0 0 260 100" preserveAspectRatio="xMidYMid slice" className={commun}>
      <defs>
        <linearGradient id={ciel} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe0f4" />
          <stop offset="1" stopColor="#eef8fd" />
        </linearGradient>
      </defs>
      <rect width="260" height="100" fill={`url(#${ciel})`} />
      <circle cx="200" cy="22" r="10" fill="#fff6cf" />
      <path d="M0 58c40-10 70-14 110-6s80 4 150-4v12H0z" fill="#a9c9b0" />
      <rect x="0" y="60" width="260" height="22" fill="#4e9fd2" />
      <rect x="0" y="80" width="260" height="20" fill="#e9eef3" />
      <rect x="0" y="80" width="260" height="3" fill="#ffffff" />
      {Array.from({ length: 14 }).map((_, i) => (
        <rect key={i} x={6 + i * 19} y="66" width="4" height="16" fill="#ffffff" />
      ))}
      <rect x="0" y="64" width="260" height="3" fill="#ffffff" />
      <path d="M32 82c2-24 6-44 14-62" stroke="#8a6a45" strokeWidth="3" fill="none" />
      <path
        d="M46 20c-10-6-22-4-30 2 10-2 20 0 30-2zm0 0c8-8 20-10 30-6-10 0-20 2-30 6zm0 0c-4 8-12 14-20 16 6-6 12-12 20-16zm0 0c6 6 10 14 10 22-4-8-6-14-10-22z"
        fill="#3f8a4f"
      />
    </svg>
  );
}

function Note({ note }: { note: number | null }) {
  if (note === null) {
    return <span className="whitespace-nowrap text-[12px] text-[#646a8a]">Pas encore d'avis</span>;
  }
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[12px] font-semibold text-[#151a33]">
      <Star aria-hidden className="size-3 fill-[#f5b301] text-[#f5b301]" />
      {note.toFixed(1)}
    </span>
  );
}

export function CarteLogement({
  logement: l,
  selectionne,
  peutMod,
  alerte,
  onSelectionner,
  onFiche,
  onConfig,
  onCopierAdresse,
  onDocs,
  onPlanning,
  onSupprimer,
}: {
  logement: CarteLogementDonnees;
  selectionne: boolean;
  peutMod: boolean;
  alerte: ReactNode;
  onSelectionner: () => void;
  onFiche: () => void;
  onConfig: () => void;
  onCopierAdresse: () => void;
  onDocs: () => void;
  onPlanning: () => void;
  onSupprimer: () => void;
}) {
  const statut = STATUT[l.statut] ?? {
    libelle: l.statut,
    classe: "bg-[#eef0f5] text-[#646a8a]",
    point: "bg-[#9aa0b8]",
  };
  const titreId = `lieu-titre-${l.id}`;
  const icone =
    "flex size-8 shrink-0 items-center justify-center rounded-[8px] text-[#646a8a] hover:bg-[#f0f3fc] hover:text-[#1d2fa0]";
  return (
    <li
      id={`lieu-${l.id}`}
      data-lieu={l.id}
      className={cn(
        CARTE_PATRIMOINE,
        "flex flex-col overflow-hidden",
        selectionne && "ring-2 ring-[#1d2fa0]",
      )}
    >
      <article aria-labelledby={titreId} className="flex h-full flex-col">
        <div className="relative aspect-[26/10] w-full shrink-0 overflow-hidden bg-[#eef3f8]">
          <Decor decor={l.decor} />
          <label className="absolute left-2 top-2 flex size-8 cursor-pointer items-center justify-center rounded-[8px] bg-white/90 shadow-sm">
            <input
              type="checkbox"
              checked={selectionne}
              onChange={onSelectionner}
              aria-label={`Sélectionner ${l.nom}`}
            />
          </label>
          {l.photos > 0 && (
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-[#151a33]/75 px-2 py-0.5 text-[11px] font-semibold text-white">
              <Camera aria-hidden className="size-3" />
              {l.photos} photo{l.photos > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-start gap-2">
            <span
              aria-hidden
              className={cn("mt-[3px] size-3.5 shrink-0 rounded-[4px]", TEINTE_USAGE[l.usage])}
            />
            <h2
              id={titreId}
              className="min-w-0 flex-1 break-words text-[15px] font-bold leading-tight text-[#151a33]"
            >
              {l.nom}
            </h2>
            <span className="-mr-1.5 -mt-1.5 flex shrink-0">
              <button
                type="button"
                aria-label={`Copier l'adresse de ${l.nom}`}
                title="Copier l'adresse"
                onClick={onCopierAdresse}
                className={icone}
              >
                <Share2 className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Fiche config ${l.nom}`}
                title="Fiche config"
                onClick={onConfig}
                className={icone}
              >
                <Pencil className="size-3.5" />
              </button>
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-semibold",
                statut.classe,
              )}
            >
              <span aria-hidden className={cn("size-1.5 rounded-full", statut.point)} />
              {statut.libelle}
            </span>
            <span className="inline-flex items-center gap-1">
              {alerte}
              <Note note={l.note} />
            </span>
          </div>

          <div className="mt-2 space-y-0.5">
            {l.adresse !== "—" && (
              <p className="text-[13px] leading-5 text-[#646a8a]">{l.adresse}</p>
            )}
            <p className="flex items-center gap-1 text-[13px] leading-5 text-[#646a8a]">
              {l.immeuble !== "—" ? (
                <>
                  <Building2 aria-hidden className="size-3.5 shrink-0" />
                  <span>
                    Immeuble : <span className="font-semibold text-[#1d2fa0]">{l.immeuble}</span>
                  </span>
                </>
              ) : (
                "Logement indépendant · hors immeuble"
              )}
            </p>
          </div>
          <p className="mt-1.5">
            <span className="inline-block rounded-[6px] bg-[#e8ebfb] px-2 py-0.5 text-[12px] font-semibold text-[#1d2fa0]">
              {l.libelleUsage}
            </span>
          </p>
          {l.proprietaire !== "—" && (
            <p className="mt-1.5 text-[13px] leading-5 text-[#646a8a]">
              Propriétaire : <span className="font-semibold text-[#1d2fa0]">{l.proprietaire}</span>
            </p>
          )}
          {l.caracteristiques && (
            <p className="mt-0.5 text-[13px] leading-5 text-[#646a8a]">{l.caracteristiques}</p>
          )}

          <div className="mt-2.5">
            <p className="text-[13px] text-[#646a8a]">
              Occupation {l.occupation.mois} :{" "}
              <span className="font-bold text-[#151a33]">{l.occupation.pourcent} %</span>
            </p>
            <div
              role="progressbar"
              aria-label={`Occupation ${l.occupation.mois} de ${l.nom}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={l.occupation.pourcent}
              className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#eef0f5]"
            >
              <div
                className="h-full rounded-full bg-[#1d2fa0]"
                style={{ width: `${l.occupation.pourcent}%` }}
              />
            </div>
          </div>

          <p className="mt-2.5 text-[12px] leading-5 text-[#646a8a]">
            Canaux :{" "}
            {l.canaux.length > 0 ? (
              <span className="font-semibold text-[#151a33]">{l.canaux.join(", ")}</span>
            ) : (
              "aucune réservation reçue"
            )}
          </p>

          <div className="mt-auto pt-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <button
                type="button"
                onClick={onFiche}
                className={`${BOUTON_PRIMAIRE_PATRIMOINE} h-9 px-3 text-[13px]`}
              >
                Fiche logement
              </button>
              <button
                type="button"
                onClick={onPlanning}
                className="whitespace-nowrap text-[13px] font-bold text-[#1d2fa0] hover:underline"
              >
                Voir au planning →
              </button>
            </div>
            <div className="mt-2 flex items-center gap-1 border-t border-[#eef0f5] pt-2">
              <button
                type="button"
                aria-label="Voir docs"
                onClick={onDocs}
                className="inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-[8px] px-2 text-[12px] font-semibold text-[#646a8a] hover:bg-[#f0f3fc] hover:text-[#1d2fa0]"
              >
                <Eye aria-hidden className="size-3.5" />
                Docs
              </button>
              {peutMod && (
                <button
                  type="button"
                  aria-label={`Supprimer ${l.nom}`}
                  onClick={onSupprimer}
                  className="ml-auto flex size-8 items-center justify-center rounded-[8px] text-[#646a8a] hover:bg-[#fdecee] hover:text-[#c2255c]"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </article>
    </li>
  );
}
