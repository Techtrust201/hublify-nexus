// SOURCE: Maquette Yannick, vidéo 1, 00:14 (« des petites poignées : tu prends ta poignée et
// tu la bouges ») et 03:30–03:42 (fin du bail déplacée, pastille « 6 mai », « Tirer pour changer
// la fin », confirmation sombre en bas).

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { appliquerRedimension } from "@/data/periode-client";
import type { DateBloqueeMo1 } from "@/data/reservations-mo1";
import { useLoyersEnChargement } from "@/data/loyers-biens-client";
import { libelleBarreBailAvecLoyer, type LoyerBien } from "@/lib/loyer-bail";
import { afficherConfirmationSombre } from "@/lib/confirmation-sombre";
import {
  barresDuGenre,
  decalerJour,
  estOuvertureSaisonniere,
  jourMaquette,
  libelleBarreOuverture,
  limitesPoignee,
  messageObstacle,
  plageApresGlisse,
  plageVisible,
  type BordPeriode,
  type GenrePeriode,
  type LimitesPoignee,
  type ObstaclePoignee,
  type PlagePeriode,
  type ReservationPourPoignee,
} from "@/lib/poignees-periode";
import { indexDepuisPosition } from "@/lib/selection-plage";
import { cn } from "@/lib/utils";

/** Couleurs des poignées, relevées sur la maquette (bail : indigo ; blocage : gris). */
const COULEUR_POIGNEE: Record<GenrePeriode, string> = {
  ouverture: "#3436c9",
  blocage: "#6f7287",
};
/** Saisonnier : poignées vertes (maquette, vidéo 1, 02:14–02:25). */
const COULEUR_SAISON = "#2e9a4b";

export type PeriodeAvecPoignees = {
  /** Clé stable de la barre dans la ligne (genre + début visible). */
  cle: string;
  genre: GenrePeriode;
  motif: string;
  /** Étendue réelle de la période (peut déborder du mois affiché). */
  reelle: PlagePeriode;
  poigneeDebut: boolean;
  poigneeFin: boolean;
};

type Glisse = {
  periode: PeriodeAvecPoignees;
  bord: BordPeriode;
  limites: LimitesPoignee;
  pointeur: number;
  jourVise: string;
};

type Apercu = {
  cle: string;
  plage: PlagePeriode;
  bloque: ObstaclePoignee | null;
  bord: BordPeriode;
};

/** Libellé de la pastille au bord qui bouge : « 6 mai », ou l'obstacle qui l'arrête. */
function pastilleApercu(apercu: Apercu) {
  const jour = apercu.bord === "fin" ? apercu.plage.fin : apercu.plage.debut;
  if (!apercu.bloque) return jourMaquette(jour);
  return apercu.bloque.type === "reservation"
    ? `Réservé${apercu.bloque.voyageur ? ` · ${apercu.bloque.voyageur}` : ""}`
    : "Déjà pris";
}

/**
 * Couche des poignées d'une ligne de la vue Mois : barres « Période bail » (contour pointillé)
 * et poignées aux deux bouts des périodes de bail et des blocages. Le blocage lui-même est
 * dessiné par la ligne ; pendant un glisser, il est masqué (`onPeriodeActive`) et l'aperçu le
 * remplace.
 */
export function PoigneesPeriode({
  grille,
  jours,
  bienId,
  bienNom,
  datesBloquees,
  reservations,
  blocages,
  editable,
  onPeriodeActive,
  loyer,
}: {
  grille: RefObject<HTMLDivElement | null>;
  jours: readonly string[];
  bienId: string;
  bienNom: string;
  datesBloquees: readonly DateBloqueeMo1[];
  reservations: readonly ReservationPourPoignee[];
  /** Barres de blocage affichées par la ligne (début / fin visibles, motif). */
  blocages: readonly { debut: string; fin: string; motif: string }[];
  editable: boolean;
  onPeriodeActive?: (cle: string | null) => void;
  /** Écarts lot 4 : loyer mensuel du logement (fiche lieu) ; `undefined` si la fiche n'est pas lue. */
  loyer?: LoyerBien | undefined;
}) {
  const loyersEnChargement = useLoyersEnChargement();
  const ouvertures = barresDuGenre(jours, datesBloquees, "ouverture");
  const blocs = barresDuGenre(jours, datesBloquees, "blocage").filter((b) =>
    blocages.some((x) => x.debut === b.debut),
  );
  const periodes: (PeriodeAvecPoignees & { visible: PlagePeriode })[] = [
    ...ouvertures.map((b) => ({
      cle: `ouverture-${b.debut}`,
      genre: b.genre,
      motif: b.motif,
      reelle: b.reelle,
      poigneeDebut: b.poigneeDebut,
      poigneeFin: b.poigneeFin,
      visible: { debut: b.debut, fin: b.fin },
    })),
    ...blocs.map((b) => ({
      cle: `blocage-${b.debut}`,
      genre: b.genre,
      motif: b.motif,
      reelle: b.reelle,
      poigneeDebut: b.poigneeDebut,
      poigneeFin: b.poigneeFin,
      visible: { debut: b.debut, fin: b.fin },
    })),
  ];

  const glisseRef = useRef<Glisse | null>(null);
  const [apercu, setApercu] = useState<Apercu | null>(null);
  /** Plage envoyée au serveur, affichée jusqu'au rechargement du planning. */
  const [enAttente, setEnAttente] = useState<Apercu | null>(null);

  const actif = apercu ?? enAttente;
  const cleActive = actif?.cle ?? null;
  useEffect(() => {
    onPeriodeActive?.(cleActive);
  }, [cleActive, onPeriodeActive]);

  const limitesDe = (p: PeriodeAvecPoignees) =>
    limitesPoignee(
      p.reelle,
      datesBloquees.filter((d) => d.date < p.reelle.debut || d.date > p.reelle.fin),
      reservations,
    );

  const jourSous = (x: number) => {
    const r = grille.current?.getBoundingClientRect();
    if (!r || jours.length === 0) return null;
    return jours[indexDepuisPosition(x, r.left, r.width, jours.length)] ?? null;
  };

  const terminer = (g: Glisse) => {
    const res = plageApresGlisse(g.periode.reelle, g.bord, g.jourVise, g.limites);
    if (res.bloque) {
      afficherConfirmationSombre(messageObstacle(res.bloque));
      return;
    }
    if (!res.modifiee) return;
    const attente: Apercu = { cle: g.periode.cle, plage: res.plage, bloque: null, bord: g.bord };
    setEnAttente(attente);
    void appliquerRedimension({
      bienId,
      bienNom,
      genre: g.periode.genre,
      motif: g.periode.motif,
      precedent: g.periode.reelle,
      nouveau: res.plage,
    }).finally(() => setEnAttente((a) => (a === attente ? null : a)));
  };

  const majApercu = (g: Glisse) => {
    const res = plageApresGlisse(g.periode.reelle, g.bord, g.jourVise, g.limites);
    setApercu({ cle: g.periode.cle, plage: res.plage, bloque: res.bloque, bord: g.bord });
  };

  useEffect(() => {
    if (!apercu) return;
    const echap = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      glisseRef.current = null;
      setApercu(null);
    };
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [apercu]);

  const appui =
    (p: PeriodeAvecPoignees, bord: BordPeriode) => (e: PointerEvent<HTMLButtonElement>) => {
      if (!editable || enAttente || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      const g: Glisse = {
        periode: p,
        bord,
        limites: limitesDe(p),
        pointeur: e.pointerId,
        jourVise: bord === "fin" ? p.reelle.fin : p.reelle.debut,
      };
      glisseRef.current = g;
      majApercu(g);
    };

  const deplacement = (e: PointerEvent<HTMLButtonElement>) => {
    const g = glisseRef.current;
    if (!g || g.pointeur !== e.pointerId) return;
    const jour = jourSous(e.clientX);
    if (!jour || jour === g.jourVise) return;
    g.jourVise = jour;
    majApercu(g);
  };

  const relache = (e: PointerEvent<HTMLButtonElement>) => {
    const g = glisseRef.current;
    if (!g || g.pointeur !== e.pointerId) return;
    glisseRef.current = null;
    setApercu(null);
    terminer(g);
  };

  const abandon = (e: PointerEvent<HTMLButtonElement>) => {
    if (glisseRef.current?.pointeur !== e.pointerId) return;
    glisseRef.current = null;
    setApercu(null);
  };

  /** Clavier : flèches gauche / droite = un jour de plus ou de moins, enregistré aussitôt. */
  const clavier =
    (p: PeriodeAvecPoignees, bord: BordPeriode) => (e: KeyboardEvent<HTMLButtonElement>) => {
      if (!editable || enAttente) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const bordActuel = bord === "fin" ? p.reelle.fin : p.reelle.debut;
      terminer({
        periode: p,
        bord,
        limites: limitesDe(p),
        pointeur: -1,
        jourVise: decalerJour(bordActuel, e.key === "ArrowRight" ? 1 : -1),
      });
    };

  const n = jours.length;
  const pourcent = (i: number) => `${(i / n) * 100}%`;

  return (
    <>
      {periodes.map((p) => {
        const courant = actif?.cle === p.cle ? actif : null;
        const plage = courant ? courant.plage : p.reelle;
        const pos = plageVisible(plage, jours);
        if (!pos) return null;
        const ouverture = p.genre === "ouverture";
        const saison = ouverture && estOuvertureSaisonniere(p.motif);
        const libelleBase = libelleBarreOuverture(p.motif);
        // Écarts lot 4 : « Période bail · X €/mois CC » (loyer de la fiche lieu), bail seulement.
        const libelleBarre =
          ouverture && libelleBase === "Période bail"
            ? libelleBarreBailAvecLoyer(libelleBase, loyer, loyersEnChargement)
            : libelleBase;
        const couleur = saison ? COULEUR_SAISON : COULEUR_POIGNEE[p.genre];
        const finVisible = plage.fin <= (jours[n - 1] ?? "");
        const debutVisible = plage.debut >= (jours[0] ?? "");
        const libelleBien = `${bienNom}, ${ouverture ? libelleBarreOuverture(p.motif).toLowerCase() : `blocage ${p.motif}`}`;
        const poignee = (bord: BordPeriode) => {
          const presente =
            bord === "debut" ? p.poigneeDebut && debutVisible : p.poigneeFin && finVisible;
          if (!presente || !editable) return null;
          const indice = bord === "debut" ? pos.premier : pos.premier + pos.nbJours;
          return (
            <button
              key={bord}
              type="button"
              data-testid="poignee-periode"
              data-bord={bord}
              data-genre={p.genre}
              data-type={saison ? "saisonnier" : ouverture ? "bail" : "blocage"}
              data-periode-debut={p.reelle.debut}
              data-periode-fin={p.reelle.fin}
              aria-label={`${bord === "fin" ? "Changer la fin" : "Changer le début"} — ${libelleBien} (${jourMaquette(bord === "fin" ? p.reelle.fin : p.reelle.debut)}). Flèches gauche et droite pour décaler d'un jour.`}
              title={bord === "fin" ? "Tirer pour changer la fin" : "Tirer pour changer le début"}
              onPointerDown={appui(p, bord)}
              onPointerMove={deplacement}
              onPointerUp={relache}
              onPointerCancel={abandon}
              onLostPointerCapture={abandon}
              onKeyDown={clavier(p, bord)}
              className={cn(
                "group absolute z-[4] flex w-4 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full outline-none",
                "focus-visible:ring-2 focus-visible:ring-[#1d2fa0] focus-visible:ring-offset-1",
                ouverture ? "h-9" : "h-8",
              )}
              style={{ left: pourcent(indice), top: ouverture ? "50%" : 19 }}
            >
              <span
                aria-hidden
                className={cn(
                  "block w-[7px] rounded-full shadow-[0_0_0_1px_rgba(255,255,255,0.9)] transition-transform group-hover:scale-x-125",
                  ouverture ? "h-[26px]" : "h-[22px]",
                )}
                style={{
                  backgroundColor: couleur,
                  backgroundImage:
                    "repeating-linear-gradient(to bottom, transparent 0, transparent 2px, rgba(255,255,255,0.55) 2px, rgba(255,255,255,0.55) 3px)",
                  backgroundSize: "100% calc(100% - 4px)",
                  backgroundPosition: "center",
                  backgroundRepeat: "no-repeat",
                }}
              />
            </button>
          );
        };
        const bordAffiche = courant
          ? courant.bord === "fin"
            ? pos.premier + pos.nbJours
            : pos.premier
          : null;
        return (
          <div key={p.cle} className="contents">
            {ouverture ? (
              <div
                data-testid="barre-periode"
                data-genre="ouverture"
                data-type={saison ? "saisonnier" : "bail"}
                data-debut={plage.debut}
                data-fin={plage.fin}
                data-motif={p.motif}
                title={`${libelleBarre} : ${jourMaquette(p.reelle.debut)} → ${jourMaquette(p.reelle.fin)}`}
                className={cn(
                  "pointer-events-none absolute inset-y-1 z-[2] rounded-[7px] border border-dashed",
                  saison ? "border-[#4caf6a] bg-[#2e9a4b]/[0.07]" : "border-[#6f73df]",
                  courant && (saison ? "bg-[#2e9a4b]/[0.12]" : "bg-[#3436c9]/[0.07]"),
                  courant?.bloque && "border-[#d64545]",
                )}
                style={{ left: pourcent(pos.premier), width: pourcent(pos.nbJours) }}
              >
                <span
                  className={cn(
                    "absolute bottom-1 right-2 truncate text-[10px] font-semibold",
                    saison ? "text-[#237a3b]" : "text-[#3436c9]",
                  )}
                >
                  {libelleBarre}
                </span>
              </div>
            ) : courant ? (
              <div
                data-testid="apercu-blocage"
                data-debut={plage.debut}
                data-fin={plage.fin}
                className={cn(
                  "pointer-events-none absolute z-[2] flex h-[26px] items-center overflow-hidden rounded-[6px] border border-dashed bg-[repeating-linear-gradient(-45deg,#e6e7ee,#e6e7ee_5px,#f3f4f8_5px,#f3f4f8_10px)] px-1 text-[11px] font-semibold text-[#5f6278]",
                  courant.bloque ? "border-[#d64545]" : "border-[#6f7287]",
                )}
                style={{ top: 6, left: pourcent(pos.premier), width: pourcent(pos.nbJours) }}
              >
                <span className="truncate">{p.motif ? `Bloqué · ${p.motif}` : "Bloqué"}</span>
              </div>
            ) : null}
            {courant && bordAffiche !== null ? (
              <span
                data-testid="apercu-poignee"
                data-bloque={courant.bloque ? "oui" : "non"}
                role="status"
                className={cn(
                  "pointer-events-none absolute z-[5] -translate-y-full whitespace-nowrap rounded-[5px] px-1.5 py-[1px] text-[10px] font-bold text-white shadow-sm",
                  courant.bloque ? "bg-[#d64545]" : saison ? "bg-[#2e9a4b]" : "bg-[#3436c9]",
                  courant.bord === "fin" ? "-translate-x-[2px]" : "-translate-x-[calc(100%-2px)]",
                )}
                style={{ left: pourcent(bordAffiche), top: ouverture ? 4 : 6 }}
              >
                {pastilleApercu(courant)}
              </span>
            ) : null}
            {poignee("debut")}
            {poignee("fin")}
          </div>
        );
      })}
    </>
  );
}
