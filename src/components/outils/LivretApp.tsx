import { FileText, Pencil, Plus, Search, Send, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/auth/auth-context";
import { EditeurLivret } from "@/components/outils/EditeurLivret";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  lireLivretsLegacy,
  LIVRETS_INITIAUX,
  purgerLivretsLocaux,
  type FamilleLivret,
  type LivretAccueil,
} from "@/data/livrets";
import { peutEcrireLivrets } from "@/data/outils-distant";
import { sauverLivretsDistants } from "@/data/outils-remote";
import { formatDateLongue } from "@/data/reservations-mo1";
import { useSession } from "@/data/session";
import { confirmer, toastErreur, toastOk } from "@/lib/feedback";

type ChargeLivrets = { ok: true; livrets: LivretAccueil[] } | { ok: false; raison: string };

function clonerLivret(livret: LivretAccueil): LivretAccueil {
  return {
    ...livret,
    pages: livret.pages.map((p) => ({ ...p })),
  };
}

/** Date affichée en français complet (« 23 décembre 2026 ») ; laisse tel quel ce qui n’est pas une date ISO. */
function formaterDateLivret(valeur: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valeur.trim());
  if (!m) return valeur;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return valeur;
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
}

function libelleAssignation(logement: string): string {
  const propre = logement.trim();
  if (!propre || propre.toLowerCase() === "tous les logements") return "TOUS";
  return propre.toUpperCase();
}

export function LivretApp({ charge }: { charge: ChargeLivrets }) {
  const auth = useAuth();
  const session = useSession();
  const peutEcrire = Boolean(auth && peutEcrireLivrets(auth));
  const initiaux = charge.ok ? charge.livrets : LIVRETS_INITIAUX.map(clonerLivret);
  const [livrets, setLivrets] = useState<LivretAccueil[]>(initiaux);
  const [synchro, setSynchro] = useState<"ok" | "cours" | "erreur">(charge.ok ? "ok" : "erreur");
  const [revision, setRevision] = useState(0);
  const [hydrate, setHydrate] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [pageId, setPageId] = useState<string | null>(null);
  const [apercuId, setApercuId] = useState<string | null>(null);
  const [ajoutOuvert, setAjoutOuvert] = useState(false);
  const [nouveauNom, setNouveauNom] = useState("");
  const [nouvelleFamille, setNouvelleFamille] = useState<FamilleLivret>("livret");
  const [nouveauLogement, setNouveauLogement] = useState("Tous les logements");
  const [nouvelleIntro, setNouvelleIntro] = useState(
    "Bienvenue ! Toute l'équipe vous souhaite un excellent séjour.",
  );
  const [nouveauQuartier, setNouveauQuartier] = useState("");
  const [erreurAjout, setErreurAjout] = useState("");

  useEffect(() => {
    setHydrate(true);
  }, []);
  const dernier = useRef(JSON.stringify(initiaux));
  const migre = useRef(false);
  const livretsRef = useRef(livrets);
  const peutEcrireRef = useRef(peutEcrire);
  const chargeOkRef = useRef(charge.ok);
  const generationSauve = useRef(0);
  livretsRef.current = livrets;
  peutEcrireRef.current = peutEcrire;
  chargeOkRef.current = charge.ok;

  useEffect(() => {
    if (migre.current || !charge.ok || !peutEcrire) return;
    migre.current = true;
    if (charge.livrets.length > 0) {
      purgerLivretsLocaux();
      return;
    }
    const legacy = lireLivretsLegacy();
    if (legacy) setLivrets(legacy);
  }, [charge, peutEcrire]);

  useEffect(() => {
    if (!peutEcrire || !charge.ok) return;
    const json = JSON.stringify(livrets);
    if (json === dernier.current) return;
    setSynchro("cours");
    let annule = false;
    const timer = window.setTimeout(() => {
      const generation = ++generationSauve.current;
      void sauverLivretsDistants({ data: { livrets } })
        .then((res) => {
          if (annule || generation !== generationSauve.current) return;
          if (res.ok) {
            dernier.current = json;
            purgerLivretsLocaux();
            setSynchro("ok");
            setRevision((r) => r + 1);
            return;
          }
          setSynchro("erreur");
          toastErreur("Le livret n'a pas été enregistré.");
        })
        .catch(() => {
          if (annule || generation !== generationSauve.current) return;
          setSynchro("erreur");
          toastErreur("Le livret n'a pas été enregistré.");
        });
    }, 350);
    return () => {
      annule = true;
      window.clearTimeout(timer);
    };
  }, [livrets, peutEcrire, charge.ok]);

  const courant = livrets.find((l) => l.id === ouvert) ?? null;
  const apercu = livrets.find((l) => l.id === apercuId) ?? null;

  const filtres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    if (!q) return livrets;
    return livrets.filter(
      (l) =>
        l.nom.toLowerCase().includes(q) ||
        l.reference.toLowerCase().includes(q) ||
        l.logement.toLowerCase().includes(q),
    );
  }, [livrets, recherche]);

  const ouvrirAjout = () => {
    setNouveauNom("");
    setNouvelleFamille("livret");
    setNouveauLogement("Tous les logements");
    setNouvelleIntro("Bienvenue ! Toute l'équipe vous souhaite un excellent séjour.");
    setNouveauQuartier("");
    setErreurAjout("");
    setAjoutOuvert(true);
  };

  const creerDocument = (e: React.FormEvent) => {
    e.preventDefault();
    const nom = nouveauNom.trim();
    if (!nom) {
      setErreurAjout("Indiquez un nom pour ce document.");
      return;
    }
    const num = String(livrets.length + 1).padStart(4, "0");
    const aujourdhui = formatDateLongue(new Date().toISOString().slice(0, 10));
    const auteur = auth?.nom || "Gestionnaire";
    const nouveau: LivretAccueil = {
      id: `lv-${Date.now()}`,
      nom,
      reference: `#ETDLE${num}`,
      famille: nouvelleFamille,
      logement: nouveauLogement,
      modifiePar: auteur,
      modifieLe: aujourdhui,
      couleurFond: "#002fa7",
      logo: "Hücasa",
      arrivee: "15:00",
      depart: "11:00",
      wifiNom: "Wi-Fi du logement",
      wifiCode: "Transmis à l'arrivée",
      pages: [
        {
          id: `p-${Date.now()}-1`,
          nom: "Bienvenue",
          titre: "Bienvenue",
          sousTitre: nom,
          texte: nouvelleIntro.trim(),
        },
        ...(nouveauQuartier.trim()
          ? [
              {
                id: `p-${Date.now()}-2`,
                nom: "Le quartier",
                titre: "Le quartier",
                sousTitre: "Bonnes adresses",
                texte: nouveauQuartier.trim(),
              },
            ]
          : []),
      ],
    };
    setLivrets((liste) => [nouveau, ...liste]);
    setAjoutOuvert(false);
    toastOk(nouvelleFamille === "fiche" ? "Visuel ajouté." : "Livret d'accueil ajouté.");
  };

  const supprimer = (livret: LivretAccueil) => {
    if (!confirmer(`Supprimer « ${livret.nom} » ?`)) return;
    setLivrets((liste) => liste.filter((l) => l.id !== livret.id));
    if (ouvert === livret.id) setOuvert(null);
    if (apercuId === livret.id) setApercuId(null);
    toastOk("Document supprimé.");
  };

  if (courant) {
    const pageActive = courant.pages.find((p) => p.id === pageId) ??
      courant.pages[0] ?? {
        id: "accueil",
        nom: "Bienvenue",
        titre: "Bienvenue",
        sousTitre: courant.nom,
        texte: "",
      };
    return (
      <div className="space-y-4" data-hydrated={hydrate ? "oui" : "non"}>
        <span
          role="status"
          aria-label="Synchronisation des livrets"
          className="sr-only"
          data-revision={revision}
        >
          {synchro === "ok" ? "Enregistré" : synchro === "cours" ? "Enregistrement…" : "Erreur"}
        </span>
        <EditeurLivret
          livret={courant}
          pageActive={pageActive}
          verrouille={!peutEcrire}
          onPage={setPageId}
          onChange={(recette) => {
            const aujourdhui = formatDateLongue(new Date().toISOString().slice(0, 10));
            setLivrets((liste) =>
              liste.map((l) =>
                l.id === courant.id ? { ...recette(l), modifieLe: aujourdhui } : l,
              ),
            );
          }}
          onEnregistrer={() => toastOk("Livret enregistré.")}
          onRetour={() => {
            setOuvert(null);
            setPageId(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4" data-hydrated={hydrate ? "oui" : "non"}>
      <span
        role="status"
        aria-label="Synchronisation des livrets"
        className="sr-only"
        data-revision={revision}
      >
        {synchro === "ok" ? "Enregistré" : synchro === "cours" ? "Enregistrement…" : "Erreur"}
      </span>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] font-bold leading-tight text-[#151a33]">
            Outils - Livrets d&rsquo;accueil, visuels
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#646a8a]">
            Tous les livrets d&rsquo;accueil personnalisables pour chaque logement, envoyés
            directement à l&rsquo;occupant à son arrivée.
          </p>
        </div>

        <div className="flex w-full flex-col items-start gap-2.5 sm:w-auto sm:flex-row sm:items-center">
          <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-[12px] border border-[#e3e6ef] bg-white px-3 sm:w-[280px]">
            <Search className="size-4 shrink-0 text-[#646a8a]" aria-hidden />
            <span className="sr-only">Rechercher un livret d&rsquo;accueil</span>
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Livret d'accueil…"
              aria-label="Rechercher un livret d'accueil"
              className="h-full w-full min-w-0 bg-transparent text-sm text-[#151a33] outline-none placeholder:text-[#646a8a]"
            />
          </label>
          <button
            type="button"
            onClick={ouvrirAjout}
            className="inline-flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
          >
            <Plus className="size-4" aria-hidden />
            Ajouter un document
          </button>
        </div>
      </header>

      <section
        aria-label="Outils de gestion"
        className="rounded-[16px] border border-[#e3e6ef] bg-white p-4 sm:p-5"
      >
        <OngletsOutilsNav actif="livrets" />

        {synchro === "erreur" && !charge.ok ? (
          <p className="mt-3 rounded-[10px] border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#b91c1c]">
            Synchronisation distante indisponible : les modifications restent locales.
          </p>
        ) : null}

        <div className="mt-4 overflow-x-auto">
          <table className="otb-stack w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e3e6ef] text-xs font-bold text-[#151a33]">
                <th className="py-2.5 pr-3">#</th>
                <th className="px-3 py-2.5">Référence</th>
                <th className="px-3 py-2.5">Aperçu</th>
                <th className="px-3 py-2.5">Date</th>
                <th className="px-3 py-2.5">Modifié par</th>
                <th className="px-3 py-2.5">Assignation</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f6]">
              {filtres.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-[#646a8a]">
                    Aucun livret ou visuel. Ajoutez-en un avec « + Ajouter un document ».
                  </td>
                </tr>
              ) : (
                filtres.map((l) => {
                  const estVisuel = l.famille === "fiche";
                  return (
                    <tr key={l.id} className="hover:bg-[#f7f8fc]">
                      <td
                        data-l="#"
                        className="whitespace-nowrap py-3 pr-3 font-mono text-xs text-[#646a8a]"
                      >
                        {l.reference}
                      </td>
                      <td data-l="Référence" className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <FileText className="size-4 shrink-0 text-[#646a8a]" aria-hidden />
                          <span className="font-bold text-[#151a33]">{l.nom}</span>
                          <span
                            className={
                              estVisuel
                                ? "inline-flex items-center rounded-full bg-[#fef3c7] px-2 py-0.5 text-[11px] font-semibold text-[#92400e]"
                                : "inline-flex items-center rounded-full bg-[#e6edff] px-2 py-0.5 text-[11px] font-semibold text-[#002fa7]"
                            }
                          >
                            {estVisuel ? "Visuel" : "Livret"}
                          </span>
                        </div>
                      </td>
                      <td data-l="Aperçu" className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => setApercuId(l.id)}
                          className="inline-flex h-8 cursor-pointer items-center rounded-[8px] border border-[#e3e6ef] bg-white px-3 text-xs font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
                        >
                          Aperçu
                        </button>
                      </td>
                      <td
                        data-l="Date"
                        className="whitespace-nowrap px-3 py-3 text-xs text-[#646a8a]"
                      >
                        {formaterDateLivret(l.modifieLe)}
                      </td>
                      <td
                        data-l="Modifié par"
                        className="whitespace-nowrap px-3 py-3 text-xs text-[#151a33]"
                      >
                        {l.modifiePar}
                      </td>
                      <td
                        data-l="Assignation"
                        className="px-3 py-3 text-xs font-semibold text-[#646a8a]"
                      >
                        {libelleAssignation(l.logement)}
                      </td>
                      <td data-l="Actions" className="py-3 pl-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setOuvert(l.id);
                              setPageId(l.pages[0]?.id ?? null);
                            }}
                            aria-label="Personnaliser"
                            title="Personnaliser"
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-[#e3e6ef] bg-white text-[#151a33] hover:bg-[#f0f3fc]"
                          >
                            <Pencil className="size-3.5" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              toastOk(`« ${l.nom} » prêt à être envoyé aux occupants concernés.`)
                            }
                            aria-label="Envoyer aux occupants"
                            title="Envoyer aux occupants"
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-[#e3e6ef] bg-white text-[#151a33] hover:bg-[#f0f3fc]"
                          >
                            <Send className="size-3.5" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => supprimer(l)}
                            aria-label="Supprimer"
                            title="Supprimer"
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-[#e3e6ef] bg-white text-[#dc2626] hover:bg-[#fef2f2]"
                          >
                            <Trash2 className="size-3.5" aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modale Ajouter un document (maquette lvFormHTML) */}
      <Dialog open={ajoutOuvert} onOpenChange={setAjoutOuvert}>
        <DialogContent className="max-w-lg rounded-2xl bg-white p-6">
          <DialogTitle className="text-lg font-bold text-[#151a33]">
            Ajouter un document
          </DialogTitle>
          <DialogDescription className="text-xs text-[#646a8a]">
            Créez un livret d&rsquo;accueil ou un visuel imprimable pour vos logements.
          </DialogDescription>

          <form onSubmit={creerDocument} noValidate className="mt-3 space-y-3">
            <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
              <span>Nom du document</span>
              <input
                value={nouveauNom}
                onChange={(e) => setNouveauNom(e.target.value)}
                placeholder="ex. Livret d'accueil standard"
                className="h-10 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
                <span>Type</span>
                <select
                  value={nouvelleFamille}
                  onChange={(e) => setNouvelleFamille(e.target.value as FamilleLivret)}
                  className="h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                >
                  <option value="livret">Livret d&rsquo;accueil</option>
                  <option value="fiche">Visuel</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
                <span>Logements assignés</span>
                <select
                  value={nouveauLogement}
                  onChange={(e) => setNouveauLogement(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                >
                  <option value="Tous les logements">Tous les logements</option>
                  {session.biens.map((b) => (
                    <option key={b.id} value={b.nom}>
                      {b.nom}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
              <span>Message de bienvenue</span>
              <textarea
                rows={3}
                value={nouvelleIntro}
                onChange={(e) => setNouvelleIntro(e.target.value)}
                className="w-full rounded-[10px] border border-[#e3e6ef] p-3 text-sm font-normal outline-none focus:border-[#002fa7]"
              />
            </label>

            <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
              <span>Le quartier (optionnel)</span>
              <textarea
                rows={2}
                value={nouveauQuartier}
                onChange={(e) => setNouveauQuartier(e.target.value)}
                placeholder="Boulangerie, transports, commerces à proximité…"
                className="w-full rounded-[10px] border border-[#e3e6ef] p-3 text-sm font-normal outline-none focus:border-[#002fa7]"
              />
            </label>

            {erreurAjout ? (
              <p className="text-xs font-semibold text-[#dc2626]">{erreurAjout}</p>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAjoutOuvert(false)}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] bg-[#002fa7] px-5 text-sm font-semibold text-white hover:bg-[#002382]"
              >
                Ajouter
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modale Aperçu Livret / Visuel (maquette livretHTML) */}
      <Dialog open={apercu !== null} onOpenChange={(o) => !o && setApercuId(null)}>
        <DialogContent className="max-w-lg rounded-2xl bg-white p-6">
          <DialogTitle className="text-lg font-bold text-[#151a33]">
            {apercu ? apercu.nom : "Aperçu"}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#646a8a]">
            Aperçu du document tel qu&rsquo;il est présenté à l&rsquo;occupant.
          </DialogDescription>

          {apercu ? (
            apercu.famille === "fiche" ? (
              <div className="mt-3 rounded-2xl border border-[#e3e6ef] bg-gradient-to-br from-[#002fa7] to-[#4a75e3] p-6 text-white">
                <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
                  {apercu.logement}
                </span>
                <h3 className="mt-1 text-xl font-extrabold">{apercu.nom}</h3>
                <p className="mt-3 text-sm leading-relaxed opacity-95">
                  {apercu.pages[0]?.texte || "Visuel d'information destiné aux occupants."}
                </p>
                <p className="mt-6 text-xs font-bold uppercase tracking-widest opacity-80">
                  Hücasa
                </p>
              </div>
            ) : (
              <div className="mt-3 max-h-[65vh] overflow-y-auto rounded-[14px] border border-[#e3e6ef]">
                <div className="bg-gradient-to-br from-[#002fa7] to-[#4a75e3] px-5 py-6 text-white">
                  <span className="text-xs font-semibold uppercase tracking-wider opacity-85">
                    Livret d&rsquo;accueil
                  </span>
                  <h3 className="mt-1 text-xl font-extrabold">{apercu.nom}</h3>
                  <span className="text-xs opacity-90">{apercu.logement}</span>
                </div>
                <div className="space-y-4 p-5 text-sm text-[#151a33]">
                  <p className="text-xs leading-relaxed text-[#646a8a]">
                    {apercu.pages[0]?.texte ||
                      "Bienvenue ! Toute l'équipe vous souhaite un excellent séjour."}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#e3e6ef] bg-[#f7f8fc] p-3">
                      <span className="block text-[11px] text-[#646a8a]">Arrivée</span>
                      <b className="text-xs">À partir de {apercu.arrivee || "15:00"}</b>
                      <span className="mt-2 block text-[11px] text-[#646a8a]">Départ</span>
                      <b className="text-xs">Avant {apercu.depart || "11:00"}</b>
                    </div>
                    <div className="rounded-xl border border-[#e3e6ef] bg-[#f7f8fc] p-3">
                      <span className="block text-[11px] text-[#646a8a]">Wi-Fi</span>
                      <b className="text-xs">{apercu.wifiNom || "Réseau du logement"}</b>
                      <span className="mt-2 block text-[11px] text-[#646a8a]">Mot de passe</span>
                      <b className="text-xs">{apercu.wifiCode || "Transmis à l'arrivée"}</b>
                    </div>
                  </div>
                  {apercu.pages.slice(1).map((p) => (
                    <div key={p.id}>
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#002fa7]">
                        {p.titre || p.nom}
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-[#646a8a]">{p.texte}</p>
                    </div>
                  ))}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wide text-[#002fa7]">
                      Contact
                    </h4>
                    <p className="mt-1 text-xs text-[#646a8a]">
                      {apercu.contact || "Conciergerie Hücasa · 24h/24 depuis l'application"}
                    </p>
                  </div>
                </div>
              </div>
            )
          ) : null}

          <div className="mt-3 flex justify-end gap-2">
            {apercu ? (
              <button
                type="button"
                onClick={() => {
                  const id = apercu.id;
                  const firstPage = apercu.pages[0]?.id ?? null;
                  setApercuId(null);
                  setOuvert(id);
                  setPageId(firstPage);
                }}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
              >
                Personnaliser
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setApercuId(null)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] bg-[#002fa7] px-5 text-sm font-semibold text-white hover:bg-[#002382]"
            >
              Fermer
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
