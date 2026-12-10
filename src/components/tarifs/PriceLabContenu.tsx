import { anneesProposees, composerMois, decouperMois, MOIS_FR } from "@/lib/champ-mois";
import { useMemo, useState } from "react";
import { useAuth, useDroit } from "@/auth/auth-context";
import { enregistrerParametrage } from "@/data/parametrage-annonce-client";
import { AUJOURD_HUI_MO1 } from "@/data/planning-mo1";
import { useSession } from "@/data/session";
import { toastErreur, toastOk } from "@/lib/feedback";
import {
  calculerPriceLab,
  estApplicable,
  lireReglagesStockes,
  nuitsDuMois,
  PAS_PRICE_LAB_MAX,
  REGLAGES_PRICE_LAB_DEFAUT,
  validerReglagesPriceLab,
  type LignePriceLab,
  type ReglagesPriceLab,
} from "@/lib/price-lab";

const CARTE = "rounded-2xl border border-[#e3e6ef] bg-white";
const CHAMP =
  "h-9 w-20 rounded-[10px] border border-[#e3e6ef] bg-white px-2 text-right text-[13px] text-[#151a33]";

const cleStockage = (orgId: string | null) => `price-lab-reglages:${orgId ?? "local"}`;

function lireDepuisNavigateur(orgId: string | null): ReglagesPriceLab {
  if (typeof window === "undefined") return REGLAGES_PRICE_LAB_DEFAUT;
  try {
    return lireReglagesStockes(window.localStorage.getItem(cleStockage(orgId)));
  } catch {
    return REGLAGES_PRICE_LAB_DEFAUT;
  }
}

type Brouillon = Record<keyof ReglagesPriceLab, string>;

const versBrouillon = (r: ReglagesPriceLab): Brouillon => ({
  seuilBas: String(r.seuilBas),
  seuilHaut: String(r.seuilHaut),
  pas: String(r.pas),
  nuitsMin: String(r.nuitsMin),
});

const LIBELLE_STATUT: Record<LignePriceLab["statut"], string> = {
  baisser: "Baisser",
  hausser: "Hausser",
  maintenir: "Maintenir",
  insuffisant: "Données insuffisantes",
};

/**
 * Price Lab : recommandations du tarif standard selon l'occupation réelle du mois
 * (réservations et nuits disponibles du compte). Seuils et pas de variation modifiables ;
 * « Appliquer » écrit le nouveau tarif standard (comme le champ « Tarif standard » de l'onglet
 * Tarifs). Aucun chiffre n'est affiché sans donnée derrière.
 *
 * Écarts lot 6 : le contenu s'affiche dans la fenêtre « Tarifs Price Lab » (maquette : bouton de
 * l'onglet Tarifs du planning). `onAnnuler` présent = rendu en fenêtre : réglages repliés sous
 * « Seuils et pas », bouton « Annuler », fermeture après une application réussie.
 */
export function PriceLabContenu({
  moisInitial,
  onAnnuler,
}: {
  /** AAAA-MM ; défaut : le mois du jour. */
  moisInitial?: string | undefined;
  onAnnuler?: () => void;
}) {
  const enFenetre = Boolean(onAnnuler);
  const [reglagesOuverts, setReglagesOuverts] = useState(!enFenetre);
  const session = useSession();
  const orgId = useAuth()?.orgId ?? null;
  const peutFinances = useDroit("mod-finances");
  const [mois, setMois] = useState(moisInitial ?? AUJOURD_HUI_MO1.slice(0, 7));
  const [reglages, setReglages] = useState<ReglagesPriceLab>(() => lireDepuisNavigateur(orgId));
  const [brouillon, setBrouillon] = useState<Brouillon>(() => versBrouillon(reglages));
  const [coches, setCoches] = useState<Record<string, boolean>>({});
  const [enCours, setEnCours] = useState(false);

  const validation = validerReglagesPriceLab(brouillon);

  const changer = (cle: keyof ReglagesPriceLab, texte: string) => {
    const suivant = { ...brouillon, [cle]: texte };
    setBrouillon(suivant);
    const v = validerReglagesPriceLab(suivant);
    if (v.ok) {
      setReglages(v.valeur);
      try {
        window.localStorage.setItem(cleStockage(orgId), JSON.stringify(v.valeur));
      } catch {
        /* stockage indisponible : les réglages restent valables pour cette session */
      }
    }
  };

  const reinitialiser = () => {
    setBrouillon(versBrouillon(REGLAGES_PRICE_LAB_DEFAUT));
    setReglages(REGLAGES_PRICE_LAB_DEFAUT);
    try {
      window.localStorage.removeItem(cleStockage(orgId));
    } catch {
      /* rien à retirer */
    }
  };

  const nuits = useMemo(() => nuitsDuMois(mois), [mois]);
  const resultat = useMemo(
    () =>
      calculerPriceLab({
        nuits,
        reglages,
        biens: session.biens.map((b) => ({
          id: b.id,
          nom: b.nom,
          prixStandard: Number.isInteger(b.baseNuit) && b.baseNuit > 0 ? b.baseNuit : null,
        })),
        sejours: session.reservationsDossier.map((d) => ({
          bienId: d.bienId,
          arrivee: d.arrivee,
          depart: d.depart,
          statut: d.statut,
          type: d.type,
        })),
        nuitsBloquees: session.datesBloquees.map((d) => ({
          bienId: d.bienId,
          date: d.date,
          motif: d.motif,
        })),
      }),
    [nuits, reglages, session.biens, session.reservationsDossier, session.datesBloquees],
  );

  const applicables = resultat.lignes.filter(estApplicable);
  const choisies = applicables.filter((l) => coches[l.bienId] !== false);

  const appliquer = async () => {
    if (choisies.length === 0 || enCours) return;
    setEnCours(true);
    const echecs: string[] = [];
    for (const l of choisies) {
      const r = await enregistrerParametrage({
        bienIds: [l.bienId],
        tarifStandard: l.prixRecommande as number,
      });
      if (!r.ok) echecs.push(`${l.nom} : ${r.message}`);
    }
    setEnCours(false);
    const reussis = choisies.length - echecs.length;
    if (reussis > 0) {
      toastOk(`${reussis} tarif${reussis > 1 ? "s" : ""} standard mis à jour.`);
    }
    if (echecs.length > 0) toastErreur(echecs.join(" "));
    else if (onAnnuler) onAnnuler();
  };

  return (
    <div data-testid="price-lab">
      <div
        className={`flex flex-wrap items-end gap-3 rounded-xl bg-[#f0f3fc] p-3 ${enFenetre ? "" : "mt-3"}`}
      >
        <div
          role="group"
          aria-label="Mois étudié"
          data-testid="price-lab-mois"
          data-valeur={mois}
          className="flex flex-col gap-1 text-xs text-[#646a8a]"
        >
          Mois étudié
          <div className="flex gap-2">
            <select
              aria-label="Mois"
              value={decouperMois(mois)?.mois ?? 1}
              onChange={(e) =>
                setMois(composerMois(decouperMois(mois)?.annee ?? 2026, Number(e.target.value)))
              }
              data-testid="price-lab-mois-mois"
              lang="fr"
              className="h-9 rounded-[10px] border border-[#e3e6ef] bg-white px-2 text-[13px] text-[#151a33]"
            >
              {MOIS_FR.map((nom, i) => (
                <option key={nom} value={i + 1}>
                  {nom}
                </option>
              ))}
            </select>
            <select
              aria-label="Année"
              value={decouperMois(mois)?.annee ?? 2026}
              onChange={(e) =>
                setMois(composerMois(Number(e.target.value), decouperMois(mois)?.mois ?? 1))
              }
              data-testid="price-lab-mois-annee"
              className="h-9 rounded-[10px] border border-[#e3e6ef] bg-white px-2 text-[13px] text-[#151a33]"
            >
              {anneesProposees(decouperMois(mois)?.annee ?? 2026).map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>
        {enFenetre ? (
          <button
            type="button"
            aria-expanded={reglagesOuverts}
            onClick={() => setReglagesOuverts((o) => !o)}
            data-testid="price-lab-reglages"
            className="h-9 rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[13px] font-semibold text-[#151a33]"
          >
            Seuils et pas {reglagesOuverts ? "▴" : "▾"}
          </button>
        ) : null}
        {reglagesOuverts ? (
          <>
            {(
              [
                ["seuilBas", "Seuil bas (%)", 0, 100],
                ["seuilHaut", "Seuil haut (%)", 0, 100],
                ["pas", "Pas (%)", 1, PAS_PRICE_LAB_MAX],
                ["nuitsMin", "Nuits dispo. min.", 1, 31],
              ] as const
            ).map(([cle, libelle, min, max]) => (
              <label key={cle} className="flex flex-col gap-1 text-xs text-[#646a8a]">
                {libelle}
                <input
                  type="number"
                  inputMode="numeric"
                  min={min}
                  max={max}
                  value={brouillon[cle]}
                  onChange={(e) => changer(cle, e.target.value)}
                  data-testid={`price-lab-${cle}`}
                  className={CHAMP}
                />
              </label>
            ))}
            <button
              type="button"
              onClick={reinitialiser}
              className="h-9 rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[13px] font-semibold text-[#151a33]"
            >
              Valeurs par défaut
            </button>
          </>
        ) : (
          <p className="self-center text-xs text-[#646a8a]">
            Baisse sous {reglages.seuilBas} %, hausse au-dessus de {reglages.seuilHaut} %, pas de{" "}
            {reglages.pas} %.
          </p>
        )}
      </div>
      {!validation.ok ? (
        <p role="alert" className="mt-2 text-xs text-[#b42318]" data-testid="price-lab-erreur">
          {validation.message} Les derniers réglages valides restent utilisés.
        </p>
      ) : null}

      {resultat.vide ? (
        <p
          className="mt-3 rounded-lg border border-[#e3e6ef] bg-[#f7f8fc] px-4 py-6 text-sm text-[#646a8a]"
          data-testid="price-lab-vide"
        >
          {resultat.vide}
        </p>
      ) : null}

      {resultat.lignes.length > 0 ? (
        <div className="mt-3 overflow-x-auto">
          <table
            className="w-full min-w-[640px] text-left text-[13px] max-sm:block max-sm:min-w-0"
            data-testid="price-lab-table"
          >
            <thead className="max-sm:sr-only">
              <tr className="border-b border-[#e3e6ef] text-xs text-[#646a8a]">
                <th className="w-8 py-2" />
                <th className="py-2 pr-3 font-semibold">Logement</th>
                <th className="px-3 py-2 text-right font-semibold">Occupation</th>
                <th className="px-3 py-2 text-right font-semibold">Actuel</th>
                <th className="px-3 py-2 text-right font-semibold">Recommandé</th>
                <th className="py-2 pl-3 font-semibold">Avis</th>
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {resultat.lignes.map((l) => {
                const cochable = estApplicable(l) && peutFinances;
                return (
                  <tr
                    key={l.bienId}
                    className="border-b border-[#eef0f6] max-sm:mb-2 max-sm:grid max-sm:grid-cols-[1.25rem_1fr_1fr_1fr] max-sm:gap-x-3 max-sm:gap-y-1 max-sm:rounded-xl max-sm:border max-sm:p-3"
                    data-testid="price-lab-ligne"
                    data-statut={l.statut}
                  >
                    <td className="py-2 max-sm:col-start-1 max-sm:row-start-1 max-sm:py-0">
                      {cochable ? (
                        <input
                          type="checkbox"
                          aria-label={`Appliquer la recommandation pour ${l.nom}`}
                          checked={coches[l.bienId] !== false}
                          onChange={(e) =>
                            setCoches((c) => ({ ...c, [l.bienId]: e.target.checked }))
                          }
                        />
                      ) : null}
                    </td>
                    <td className="py-2 pr-3 text-[#151a33] max-sm:col-span-3 max-sm:row-start-1 max-sm:py-0 max-sm:font-semibold">
                      {l.nom}
                    </td>
                    <td
                      data-label="Occupation"
                      className="px-3 py-2 text-right max-sm:col-start-2 max-sm:px-0 max-sm:block max-sm:before:mb-0.5 max-sm:before:block max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:text-[#646a8a] max-sm:before:content-[attr(data-label)] max-sm:py-0 max-sm:text-left"
                    >
                      {l.occupation === null ? (
                        "—"
                      ) : (
                        <>
                          {l.occupation.toLocaleString("fr-FR")} %{" "}
                          <span className="text-xs text-[#646a8a]">
                            ({l.nuitsReservees}/{l.nuitsDisponibles} nuits)
                          </span>
                        </>
                      )}
                    </td>
                    <td
                      data-label="Actuel"
                      className="px-3 py-2 text-right max-sm:col-start-3 max-sm:px-0 max-sm:block max-sm:before:mb-0.5 max-sm:before:block max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:text-[#646a8a] max-sm:before:content-[attr(data-label)] max-sm:py-0 max-sm:text-left"
                    >
                      {l.prixActuel === null ? "—" : `${l.prixActuel} €`}
                    </td>
                    <td
                      data-label="Recommandé"
                      className="px-3 py-2 text-right font-bold text-[#b42318] max-sm:col-start-4 max-sm:px-0 max-sm:block max-sm:before:mb-0.5 max-sm:before:block max-sm:before:text-[11px] max-sm:before:font-semibold max-sm:before:text-[#646a8a] max-sm:before:content-[attr(data-label)] max-sm:py-0 max-sm:text-left"
                      data-testid="price-lab-recommande"
                    >
                      {l.prixRecommande === null || l.statut === "maintenir"
                        ? "—"
                        : `${l.prixRecommande} €`}
                    </td>
                    <td className="py-2 pl-3 text-xs text-[#646a8a] max-sm:col-span-4 max-sm:mt-1 max-sm:pl-0 max-sm:py-0">
                      {l.raison ??
                        `${LIBELLE_STATUT[l.statut]}${
                          l.variation
                            ? ` (${l.variation > 0 ? "+" : "−"}${Math.abs(l.variation)} %)`
                            : ""
                        }`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {applicables.length > 0 || enFenetre ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {onAnnuler ? (
            <button
              type="button"
              onClick={onAnnuler}
              className="inline-flex h-10 items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-semibold text-[#151a33]"
            >
              Annuler
            </button>
          ) : null}
          {applicables.length > 0 ? (
            <button
              type="button"
              disabled={!peutFinances || choisies.length === 0 || enCours}
              onClick={() => void appliquer()}
              data-testid="price-lab-appliquer"
              className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-[10px] bg-[#1d2fa0] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Appliquer les recommandations cochées
            </button>
          ) : null}
          {applicables.length > 0 ? (
            <p className="text-xs text-[#646a8a]">
              {peutFinances
                ? "Le tarif standard du logement est remplacé ; les règles de période restent appliquées par-dessus."
                : "Appliquer les tarifs demande le droit finances."}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
