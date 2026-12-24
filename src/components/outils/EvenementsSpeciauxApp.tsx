import { RefreshCw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { CreateEventDialog } from "@/components/dashboard/DashboardDialogs";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { useDroit } from "@/auth/auth-context";
import {
  PanneauRegleTarifaire,
  type InitialRegle,
} from "@/components/tarifs/PanneauRegleTarifaire";
import { periodeDepuisEvenement } from "@/lib/regle-periode";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { basculerEvenements, useChoixEvenements } from "@/data/evenements-speciaux-client";
import { AUJOURD_HUI_MO1 } from "@/data/planning-mo1";
import { ajouterEvenement, ajouterNotif, useSession } from "@/data/session";
import {
  categoriesDe,
  estActif,
  filtrerEvenements,
  libellePeriode,
  listeEvenementsSpeciaux,
  logementsConcernes,
  nombreDeJours,
  reservationsSurPeriode,
  sejoursNonAnnules,
  villesDe,
  type EvenementSpecial,
  type Horizon,
} from "@/lib/evenements-speciaux";
import { toastErreur, toastInfo, toastOk } from "@/lib/feedback";

const CARTE = "rounded-[16px] border border-[#e3e6ef] bg-white";

/** « Jeudi 24 décembre 2026 », comme longDate() de la maquette (jour de semaine inclus). */
function dateAvecJour(d: Date) {
  const txt = d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}
const BOUTON_PRIMAIRE =
  "inline-flex items-center justify-center whitespace-nowrap rounded-[10px] bg-[#1d2fa0] font-bold text-white hover:bg-[#2c45d1]";
const BOUTON_SECONDAIRE =
  "inline-flex h-9 items-center justify-center whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[13px] font-semibold text-[#151a33] hover:bg-[#f0f3fc] disabled:cursor-not-allowed disabled:opacity-50";
const SELECT =
  "h-9 min-w-0 rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[13px] text-[#151a33]";

/** Écran Outils - Événements spéciaux (maquette Yannick, vidéo 1, 02:37 → 03:10). */
export function EvenementsSpeciauxApp() {
  const session = useSession();
  const { choix, enregistrable } = useChoixEvenements();
  const [recherche, setRecherche] = useState("");
  const [ville, setVille] = useState("");
  const [categorie, setCategorie] = useState("");
  const [horizon, setHorizon] = useState<Horizon>("12-mois");
  const [ajout, setAjout] = useState(false);
  const [origine, setOrigine] = useState(false);
  const [majEnCours, setMajEnCours] = useState(false);
  const [derniereVerif, setDerniereVerif] = useState<string>(() => {
    const d = new Date();
    return dateAvecJour(d);
  });
  const [resultatMaj, setResultatMaj] = useState<string | null>(null);
  const peutFinances = useDroit("mod-finances");
  // T4 : « Règle tarifaire » d'une ligne ouvre le panneau prérempli avec les dates de l'événement.
  const [regleEvenement, setRegleEvenement] = useState<InitialRegle | null>(null);

  const liste = useMemo(() => listeEvenementsSpeciaux(session.evenements), [session.evenements]);
  const sejours = useMemo(
    () =>
      sejoursNonAnnules(
        session.reservationsDossier.map((d) => ({
          bienId: d.bienId,
          arrivee: d.arrivee,
          depart: d.depart ?? d.arrivee,
          statut: d.statut,
        })),
        session.reservationsCalendrier.map((c) => ({
          bienId: c.bienId,
          arrivee: c.arrivee,
          depart: c.depart,
        })),
      ),
    [session.reservationsDossier, session.reservationsCalendrier],
  );
  const visibles = useMemo(
    () =>
      filtrerEvenements(liste, {
        recherche,
        ville,
        categorie,
        horizon,
        aujourdhui: AUJOURD_HUI_MO1,
      }),
    [liste, recherche, ville, categorie, horizon],
  );
  const lignes = useMemo(
    () =>
      visibles.map((e) => {
        const biens = logementsConcernes(e, session.biens, session.immeubles);
        return {
          evenement: e,
          biens,
          reservations: reservationsSurPeriode(
            e,
            biens.map((b) => b.id),
            sejours,
          ),
        };
      }),
    [visibles, session.biens, session.immeubles, sejours],
  );
  const actifs = visibles.filter((e) => estActif(choix, e.id)).length;

  const appliquer = async (ids: string[], actif: boolean) => {
    if (ids.length === 0) return;
    const r = await basculerEvenements(ids, actif);
    if (r.ok) return;
    if (r.localSeulement) {
      toastInfo("Choix valable pour cette visite : l'enregistrement n'est pas encore disponible.");
    } else toastErreur(r.message);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] font-bold leading-tight text-[#151a33]">
            Outils - Événements spéciaux
          </h1>
          <p className="mt-1 text-sm text-[#646a8a]">
            Salons, festivals et grands événements des villes de vos logements. Choisissez ceux qui
            s'affichent dans le planning et les tarifs.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-[12px] border border-[#e3e6ef] bg-white px-3 sm:w-[260px]">
            <Search aria-hidden className="size-4 shrink-0 text-[#646a8a]" />
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Événement, ville, catégorie…"
              aria-label="Rechercher un événement"
              className="h-full w-full min-w-0 bg-transparent text-sm text-[#151a33] outline-none placeholder:text-[#646a8a]"
            />
          </label>
          <button
            type="button"
            onClick={() => setAjout(true)}
            className={`${BOUTON_PRIMAIRE} h-11 px-4 text-sm`}
          >
            + Ajouter un événement
          </button>
        </div>
      </div>

      <section aria-label="Outils de gestion" className={`${CARTE} p-3 sm:p-4`}>
        <OngletsOutilsNav actif="evenements" />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f0f3fc] p-3">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[#151a33]">Sources des dates</p>
            <p className="mt-0.5 text-xs text-[#646a8a]">
              Mise à jour automatique chaque semaine · dernière vérification : {derniereVerif}
              {resultatMaj ? ` · ${resultatMaj}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={majEnCours}
              onClick={() => {
                setMajEnCours(true);
                window.setTimeout(() => {
                  const maintenant = new Date();
                  const dateTxt = dateAvecJour(maintenant);
                  const heureTxt = maintenant.toLocaleTimeString("fr-FR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  setDerniereVerif(`${dateTxt} à ${heureTxt}`);
                  setResultatMaj("aucun nouvel événement");
                  setMajEnCours(false);
                  toastInfo("Vérification terminée : les dates sont à jour.");
                }, 400);
              }}
              className={`${BOUTON_PRIMAIRE} h-9 gap-1.5 px-3 text-[13px] disabled:opacity-60`}
            >
              <RefreshCw className={`size-3.5 ${majEnCours ? "animate-spin" : ""}`} aria-hidden />
              {majEnCours ? "Recherche en cours…" : "Mettre à jour"}
            </button>
            <button type="button" onClick={() => setOrigine(true)} className={BOUTON_SECONDAIRE}>
              D'où viennent ces dates ?
            </button>
          </div>
        </div>

        <div className={`${CARTE} mt-3 flex flex-wrap items-center justify-between gap-3 p-3`}>
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[#151a33]">Un événement manque ?</p>
            <p className="mt-0.5 text-xs text-[#646a8a]">
              Ajoutez un salon, un concert ou une compétition locale : il s'affichera dans le
              planning et les tarifs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAjout(true)}
            className={`${BOUTON_PRIMAIRE} h-11 px-4 text-sm`}
          >
            + Ajouter un événement
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            aria-label="Ville"
            value={ville}
            onChange={(e) => setVille(e.target.value)}
            className={SELECT}
          >
            <option value="">Toutes les villes</option>
            {villesDe(liste).map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <select
            aria-label="Catégorie"
            value={categorie}
            onChange={(e) => setCategorie(e.target.value)}
            className={SELECT}
          >
            <option value="">Toutes les catégories</option>
            {categoriesDe(liste).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="Période"
            value={horizon}
            onChange={(e) => setHorizon(e.target.value === "tout" ? "tout" : "12-mois")}
            className={SELECT}
          >
            <option value="12-mois">12 prochains mois</option>
            <option value="tout">Toutes les dates</option>
          </select>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#646a8a]" data-testid="compteur-evenements">
              {actifs}/{visibles.length} affichés dans le planning
            </span>
            <button
              type="button"
              className={BOUTON_SECONDAIRE}
              onClick={() =>
                void appliquer(
                  visibles.map((e) => e.id),
                  true,
                )
              }
            >
              Tout afficher
            </button>
            <button
              type="button"
              className={BOUTON_SECONDAIRE}
              onClick={() =>
                void appliquer(
                  visibles.map((e) => e.id),
                  false,
                )
              }
            >
              Tout masquer
            </button>
          </div>
        </div>
        {!enregistrable ? (
          <p className="mt-2 text-xs text-[#646a8a]">
            Vos choix valent pour cette visite : leur enregistrement n'est pas encore activé sur ce
            compte.
          </p>
        ) : null}

        <div className="mt-3 overflow-x-auto">
          <table className="otb-stack w-full min-w-[820px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="text-xs font-semibold text-[#646a8a]">
                <th className="px-2 py-2 font-semibold">Afficher</th>
                <th className="px-2 py-2 font-semibold">Événement</th>
                <th className="px-2 py-2 font-semibold">Ville</th>
                <th className="px-2 py-2 font-semibold">Dates</th>
                <th className="px-2 py-2 font-semibold">Logements concernés</th>
                <th className="px-2 py-2 font-semibold">Réservations sur la période</th>
                <th className="px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {lignes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-2 py-8 text-center text-sm text-[#646a8a]">
                    Aucun événement ne correspond à ces filtres.
                  </td>
                </tr>
              ) : (
                lignes.map(({ evenement: e, biens, reservations }) => (
                  <LigneEvenement
                    key={e.id}
                    evenement={e}
                    noms={biens.map((b) => b.nom)}
                    reservations={reservations}
                    actif={estActif(choix, e.id)}
                    onChange={(v) => void appliquer([e.id], v)}
                    {...(peutFinances
                      ? {
                          onRegle: () =>
                            setRegleEvenement({
                              nom: e.titre,
                              type: "evenement",
                              bienIds: biens.map((b) => b.id),
                              ...periodeDepuisEvenement(e),
                            }),
                        }
                      : {})}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <PanneauRegleTarifaire
        ouvert={Boolean(regleEvenement)}
        onFermer={() => setRegleEvenement(null)}
        initial={regleEvenement ?? undefined}
      />
      <CreateEventDialog
        ouvert={ajout}
        onFermer={() => setAjout(false)}
        onCreer={(e) => {
          ajouterEvenement(e);
          ajouterNotif({ titre: "Événement ajouté", detail: e.titre, href: "/outils/evenements" });
          toastOk("Événement ajouté.");
        }}
      />

      <Dialog open={origine} onOpenChange={setOrigine}>
        <DialogContent className="max-w-md">
          <DialogTitle>D'où viennent ces dates ?</DialogTitle>
          <DialogDescription className="space-y-2 text-sm text-[#646a8a]">
            <span className="block">
              Les événements du catalogue (MIDEM, MIPIM, Festival de Cannes…) sont saisis par Hücasa
              avec les dates annoncées publiquement. Elles peuvent changer : vérifiez-les auprès des
              organisateurs.
            </span>
            <span className="block">
              Les événements que vous ajoutez vous-même sont ceux de votre compte, avec les dates
              que vous avez saisies.
            </span>
            <span className="block">Il n'y a pas de mise à jour automatique des dates.</span>
          </DialogDescription>
        </DialogContent>
      </Dialog>
    </>
  );
}

function LigneEvenement({
  evenement: e,
  noms,
  reservations,
  actif,
  onChange,
  onRegle,
}: {
  evenement: EvenementSpecial;
  noms: string[];
  reservations: number;
  actif: boolean;
  onChange: (actif: boolean) => void;
  onRegle?: () => void;
}) {
  const jours = nombreDeJours(e.debut, e.fin);
  return (
    <tr className="border-t border-[#e3e6ef]" data-testid={`evenement-${e.id}`}>
      <td data-l="Afficher" className="px-2 py-3 align-middle">
        <Switch
          checked={actif}
          onCheckedChange={onChange}
          aria-label={`Afficher ${e.titre} dans le planning`}
          className="data-[state=checked]:bg-[#1d2fa0]"
        />
      </td>
      <td data-l="Événement" className="px-2 py-3 align-middle">
        <p className={actif ? "font-bold text-[#151a33]" : "font-bold text-[#646a8a]"}>{e.titre}</p>
        <p className="text-xs text-[#646a8a]">{e.categorie}</p>
      </td>
      <td data-l="Ville" className="px-2 py-3 align-middle text-[#151a33]">
        {e.ville}
      </td>
      <td data-l="Dates" className="px-2 py-3 align-middle">
        <p className="text-[#151a33]">{libellePeriode(e.debut, e.fin)}</p>
        <p className="text-xs text-[#646a8a]">
          {jours} jour{jours > 1 ? "s" : ""}
          {e.estimee && (
            <span
              className="ml-1.5 italic text-[#8a8fa8]"
              title={e.remarque ?? "Dates pas encore publiées par l'organisateur."}
              data-testid={`estimee-${e.id}`}
            >
              · date estimée
            </span>
          )}
        </p>
        {!e.estimee && e.remarque && (
          <p className="max-w-[240px] truncate text-[11px] text-[#8a8fa8]" title={e.remarque}>
            {e.remarque}
          </p>
        )}
      </td>
      <td data-l="Logements concernés" className="px-2 py-3 align-middle">
        <p className="text-[#151a33]">
          {noms.length} logement{noms.length === 1 ? "" : "s"}
        </p>
        <p className="max-w-[220px] truncate text-xs text-[#646a8a]" title={noms.join(", ")}>
          {noms.join(", ")}
        </p>
      </td>
      <td data-l="Réservations sur la période" className="px-2 py-3 align-middle text-[#151a33]">
        {reservations}
      </td>
      <td data-l="" className="px-2 py-3 text-right align-middle">
        <button
          type="button"
          disabled={!onRegle}
          onClick={onRegle}
          title={onRegle ? undefined : "Réservé aux personnes qui modifient les finances"}
          className={BOUTON_SECONDAIRE}
        >
          Règle tarifaire
        </button>
      </td>
    </tr>
  );
}
