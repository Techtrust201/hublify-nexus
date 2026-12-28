import { Building2, Camera, Pencil, RefreshCw, Share2, Star } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import type { UsageLieu } from "@/data/patrimoine-fiche";
import type { DecorCarte } from "@/lib/patrimoine-cartes";
import { toastInfo, toastOk } from "@/lib/feedback";
import { cn } from "@/lib/utils";

export const CARTE_PATRIMOINE =
  "rounded-[16px] border border-[#e3e7f0] bg-white shadow-[0_2px_10px_rgba(20,30,80,.04)]";
export const BOUTON_PRIMAIRE_PATRIMOINE =
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-[10px] bg-[#002fa7] font-bold text-white hover:bg-[#002382]";

const TEINTE_USAGE: Record<UsageLieu, string> = {
  meublé: "bg-[#8fa3f7]",
  vide: "bg-[#c5cce6]",
  événement: "bg-[#f5c86a]",
  travaux: "bg-[#f19a6b]",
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
  couverture?: string | undefined;
  enPropre?: boolean | undefined;
  modification?: { par: string; le: string } | undefined;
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
      <rect x="0" y="52" width="260" height="32" fill="#4f9fd0" />
      <rect x="0" y="82" width="260" height="18" fill="#e8ddc7" />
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
    return <span className="whitespace-nowrap text-[12px] text-[#667085]">Pas encore d’avis</span>;
  }
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px] font-semibold text-[#0f172a]">
      <Star aria-hidden className="size-3.5 fill-[#f5b301] text-[#f5b301]" />
      {note.toFixed(2).replace(".", ",")}
    </span>
  );
}

function badgeCanal(canal: string) {
  const c = canal.toLowerCase();
  if (c.includes("airbnb")) {
    return { code: "A", bg: "bg-[#ff5a5f] text-white", title: canal };
  }
  if (c.includes("booking")) {
    return { code: "B.", bg: "bg-[#003580] text-white", title: canal };
  }
  if (c.includes("abritel") || c.includes("vrbo")) {
    return { code: "V", bg: "bg-[#1a56db] text-white", title: canal };
  }
  return { code: "D", bg: "bg-[#f5b301] text-[#0f172a]", title: canal };
}

export function CarteLogement({
  logement: l,
  alerte,
  onFiche,
  onConfig,
  onCopierAdresse,
  onPlanning,
}: {
  logement: CarteLogementDonnees;
  selectionne?: boolean;
  peutMod?: boolean;
  alerte?: ReactNode;
  onSelectionner?: () => void;
  onFiche: () => void;
  onConfig: () => void;
  onCopierAdresse: () => void;
  onDocs?: () => void;
  onPlanning: () => void;
  onSupprimer?: () => void;
}) {
  const [enLigne, setEnLigne] = useState(l.statut !== "en travaux");
  const titreId = `lieu-titre-${l.id}`;
  const icone =
    "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-[#667085] hover:bg-[#f0f3fc] hover:text-[#002fa7]";

  return (
    <li
      id={`lieu-${l.id}`}
      data-lieu={l.id}
      className={cn(CARTE_PATRIMOINE, "flex flex-col overflow-hidden")}
    >
      <article aria-labelledby={titreId} className="flex h-full flex-col">
        {/* Couverture (.pcov) */}
        <button
          type="button"
          onClick={onFiche}
          aria-label={`Voir la fiche de ${l.nom}`}
          className="relative aspect-[26/10] w-full shrink-0 cursor-pointer overflow-hidden border-0 bg-[#eef3f8] p-0 text-left"
        >
          {l.couverture ? (
            <img src={l.couverture} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <Decor decor={l.decor} />
          )}
          <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-[8px] bg-[#0f172a]/70 px-2.5 py-1 text-[11.5px] font-semibold text-white">
            <Camera aria-hidden className="size-3.5" />
            {`${l.photos} photo${l.photos > 1 ? "s" : ""}`}
          </span>
        </button>

        <div className="flex flex-1 flex-col gap-2 px-4 pb-4 pt-3.5">
          {/* Ligne titre */}
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden
              className={cn("size-[22px] shrink-0 rounded-[6px]", TEINTE_USAGE[l.usage])}
            />
            <h2
              id={titreId}
              className="m-0 min-w-0 flex-1 truncate text-[17px] font-bold leading-snug text-[#0f172a]"
            >
              {l.nom}
            </h2>
            <span className="-mr-1 flex shrink-0">
              <button
                type="button"
                aria-label={`Copier l'adresse de ${l.nom}`}
                title="Partager le lien / copier l'adresse"
                onClick={onCopierAdresse}
                className={icone}
              >
                <Share2 className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Fiche config ${l.nom}`}
                title="Modifier"
                onClick={onConfig}
                className={icone}
              >
                <Pencil className="size-4" />
              </button>
            </span>
          </div>

          {/* Statut en ligne + note */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              aria-pressed={enLigne}
              onClick={() => {
                setEnLigne((v) => !v);
                toastOk(enLigne ? "Annonce mise en pause." : "Annonce remise en ligne.");
              }}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 px-2.5 py-0.5 text-[12px] font-semibold",
                enLigne ? "bg-[#e3f5ea] text-[#1e7b3a]" : "bg-[#f4f6fb] text-[#667085]",
              )}
            >
              <span
                aria-hidden
                className={cn("size-2 rounded-full", enLigne ? "bg-[#1e7b3a]" : "bg-[#98a2b3]")}
              />
              {enLigne ? "Annonce en ligne" : "Annonce en pause"}
            </button>
            <span className="inline-flex items-center gap-1.5">
              {alerte}
              <Note note={l.note} />
            </span>
          </div>

          {/* Adresse, immeuble, propriétaire, caractéristiques */}
          <div className="space-y-1 text-[13.5px] leading-[1.45] text-[#667085]">
            {l.adresse !== "—" && <p className="m-0">{l.adresse}</p>}
            <p className="m-0 flex items-center gap-1.5">
              {l.immeuble !== "—" ? (
                <>
                  <Building2 aria-hidden className="size-3.5 shrink-0" />
                  <span>
                    Immeuble : <span className="font-semibold text-[#002fa7]">{l.immeuble}</span>
                  </span>
                </>
              ) : (
                <span>Logement indépendant · hors immeuble</span>
              )}
            </p>
            <p className="m-0">
              {l.proprietaire === "—" || l.enPropre ? (
                <span className="inline-flex rounded-full bg-[#eef3ff] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#002fa7]">
                  Bien en propre
                </span>
              ) : (
                <>
                  Propriétaire :{" "}
                  <span className="font-semibold text-[#002fa7]">{l.proprietaire}</span>
                </>
              )}
            </p>
            {l.caracteristiques ? <p className="m-0">{l.caracteristiques}</p> : null}
          </div>

          {/* Synchronisé : */}
          <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#667085]">
            <span>Synchronisé :</span>
            {l.canaux.length > 0 ? (
              l.canaux.map((c) => {
                const b = badgeCanal(c);
                return (
                  <span
                    key={c}
                    title={b.title}
                    className={cn(
                      "inline-grid size-[20px] place-items-center rounded-[5px] text-[10px] font-bold",
                      b.bg,
                    )}
                  >
                    {b.code}
                  </span>
                );
              })
            ) : (
              <span>aucune plateforme</span>
            )}
            <span className="flex-1" />
            <button
              type="button"
              onClick={() =>
                toastInfo(
                  `Synchronisation des calendriers (${l.nom}) bientôt disponible — connexion iCal/plateformes non encore branchée.`,
                )
              }
              className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap border-0 bg-transparent p-0 text-[12.5px] font-semibold text-[#002fa7] hover:underline"
            >
              <RefreshCw className="size-3" aria-hidden />
              Synchroniser
            </button>
          </div>

          {l.modification ? (
            <p className="m-0 text-[12px] text-[#667085]">
              Paramétrage modifié par <b className="text-[#0f172a]">{l.modification.par}</b> le{" "}
              {new Date(l.modification.le).toLocaleDateString("fr-FR", {
                day: "numeric",
                month: "short",
                year: "numeric",
                timeZone: "Europe/Paris",
              })}
            </p>
          ) : null}

          {/* Pied de carte : Fiche logement + Voir au planning → sur la même ligne */}
          <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onFiche}
              className={cn(BOUTON_PRIMAIRE_PATRIMOINE, "h-9 px-3.5 text-[13px]")}
            >
              Fiche logement
            </button>
            <button
              type="button"
              onClick={onPlanning}
              className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-[#002fa7] hover:underline"
            >
              Voir au planning →
            </button>
          </div>
        </div>
      </article>
    </li>
  );
}
