import { Copy, Plus, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/auth/auth-context";
import { EditeurLivret } from "@/components/outils/EditeurLivret";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import {
  dupliquerLivret,
  lireLivretsLegacy,
  LIVRETS_INITIAUX,
  purgerLivretsLocaux,
  type LivretAccueil,
} from "@/data/livrets";
import { peutEcrireLivrets } from "@/data/outils-distant";
import { sauverLivretsDistants } from "@/data/outils-remote";
import { formatDateLongue } from "@/data/reservations-mo1";
import { choisirFichierComplet, confirmer, toastErreur, toastOk } from "@/lib/feedback";

type ChargeLivrets = { ok: true; livrets: LivretAccueil[] } | { ok: false; raison: string };

export function LivretApp({ charge }: { charge: ChargeLivrets }) {
  const auth = useAuth();
  const peutEcrire = Boolean(auth && peutEcrireLivrets(auth));
  const initiaux = charge.ok ? charge.livrets : LIVRETS_INITIAUX.map(clonerLivret);
  const [livrets, setLivrets] = useState<LivretAccueil[]>(initiaux);
  const [synchro, setSynchro] = useState<"ok" | "cours" | "erreur">(charge.ok ? "ok" : "erreur");
  const [revision, setRevision] = useState(0);
  const [recherche, setRecherche] = useState("");
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [pageId, setPageId] = useState<string | null>(null);
  const [hydrate, setHydrate] = useState(false);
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
    setHydrate(true);
  }, []);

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
            setRevision((n) => n + 1);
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

  useEffect(() => {
    return () => {
      if (!peutEcrireRef.current || !chargeOkRef.current) return;
      const frais = livretsRef.current;
      const json = JSON.stringify(frais);
      if (json === dernier.current) return;
      const generation = ++generationSauve.current;
      void sauverLivretsDistants({ data: { livrets: frais } }).then((res) => {
        if (generation !== generationSauve.current || !res.ok) return;
        dernier.current = json;
      });
    };
  }, []);

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    if (!q) return livrets;
    return livrets.filter((l) =>
      `${l.nom} ${l.reference} ${l.logement} ${l.famille}`.toLowerCase().includes(q),
    );
  }, [livrets, recherche]);

  const courant = livrets.find((l) => l.id === ouvert) ?? null;
  const pageActive = courant?.pages.find((p) => p.id === pageId) ?? courant?.pages[0] ?? null;

  const maj = (id: string, recette: (l: LivretAccueil) => LivretAccueil) => {
    setLivrets((listeActuelle) => listeActuelle.map((l) => (l.id === id ? recette(l) : l)));
  };

  const ouvrir = (livret: LivretAccueil) => {
    setOuvert(livret.id);
    setPageId(livret.pages[0]?.id ?? null);
  };

  if (courant && pageActive) {
    return (
      <div className="space-y-3">
        <StatutSynchro synchro={synchro} revision={revision} />
        <EditeurLivret
          livret={courant}
          pageActive={pageActive}
          verrouille={!peutEcrire || !charge.ok}
          onRetour={() => setOuvert(null)}
          onPage={setPageId}
          onChange={(recette) => maj(courant.id, recette)}
          onEnregistrer={() => {
            if (!peutEcrire || !charge.ok) return;
            setSynchro("cours");
            void sauverLivretsDistants({ data: { livrets } }).then((res) => {
              if (!res.ok) {
                setSynchro("erreur");
                toastErreur("Le livret n'a pas été enregistré.");
                return;
              }
              dernier.current = JSON.stringify(livrets);
              setSynchro("ok");
              setRevision((n) => n + 1);
              toastOk("Livret enregistré.");
            });
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4" data-hydrated={hydrate ? "oui" : "non"}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
            Outils - Livrets d&rsquo;accueil &amp; Fiches d&rsquo;accès
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#646a8a]">
            Modèles à personnaliser, dupliquer et remettre au voyageur.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!peutEcrire}
            onClick={() => importer((livret) => setLivrets((l) => [livret, ...l]))}
            className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-[#e3e6ef] bg-white px-3.5 text-sm font-semibold text-[#151a33] hover:bg-[#f0f3fc] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Importer
          </button>
          <button
            type="button"
            disabled={!peutEcrire}
            onClick={() => setLivrets((l) => [creer("fiche"), ...l])}
            className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-[10px] border border-[#e3e6ef] bg-white px-3.5 text-sm font-semibold text-[#151a33] hover:bg-[#f0f3fc] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="size-3.5" /> Fiche d&rsquo;accès
          </button>
          <button
            type="button"
            disabled={!peutEcrire}
            onClick={() => setLivrets((l) => [creer("livret"), ...l])}
            className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="size-4" /> Livret
          </button>
        </div>
      </header>
      <section className="rounded-2xl border border-[#e3e6ef] bg-white p-4 sm:p-5">
        <OngletsOutilsNav actif="livrets" />
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#151a33]">Modèles</h2>
            <p className="mt-1 max-w-xl text-xs text-[#646a8a]">
              Une fois le livret créé, vous pouvez le modifier, le dupliquer et l'adapter à un
              logement. La fiche d'accès reprend codes, Wi-Fi et contact.
            </p>
            <StatutSynchro synchro={synchro} revision={revision} />
          </div>
        </div>
        <label className="mt-4 flex h-11 max-w-md items-center gap-2 rounded-[10px] border border-[#e3e6ef] px-3 text-sm md:h-9">
          <Search className="size-4 text-[#646a8a]" aria-hidden />
          <span className="sr-only">Rechercher</span>
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un livret ou une fiche"
            className="w-full bg-transparent text-[#151a33] outline-none"
          />
        </label>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#e3e6ef] text-xs text-[#646a8a]">
                {["Référence", "Nom", "Type", "Logement", "Modifié", "Actions"].map((col) => (
                  <th key={col} className="px-2 py-2 font-medium">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {liste.map((livret) => (
                <tr key={livret.id} className="border-b border-[#e3e6ef]">
                  <td className="px-2 py-3 text-[#646a8a]">#{livret.reference}</td>
                  <td className="px-2 py-3 font-medium text-[#151a33]">{livret.nom}</td>
                  <td className="px-2 py-3 text-[#151a33]">
                    {livret.famille === "fiche" ? "Fiche d'accès" : "Livret d'accueil"}
                  </td>
                  <td className="px-2 py-3 text-[#151a33]">{livret.logement}</td>
                  <td className="px-2 py-3 text-[#151a33]">
                    {formatDateLongue(livret.modifieLe)}
                    <span className="mt-0.5 block text-xs text-[#646a8a]">{livret.modifiePar}</span>
                  </td>
                  <td className="px-2 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => ouvrir(livret)}
                        className="h-11 rounded-[10px] px-2 text-sm font-medium text-[#151a33] md:h-8"
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        disabled={!peutEcrire}
                        onClick={() => {
                          const copie = dupliquerLivret(livret);
                          setLivrets((l) => [copie, ...l]);
                          toastOk("Modèle dupliqué.");
                        }}
                        className="inline-flex h-11 items-center gap-1 rounded-[10px] px-2 text-sm text-[#151a33] md:h-8"
                      >
                        <Copy className="size-3.5" /> Dupliquer
                      </button>
                      <button
                        type="button"
                        disabled={!peutEcrire}
                        onClick={() => {
                          void (async () => {
                            const ok = await confirmer({
                              titre: `Retirer « ${livret.nom} » ?`,
                              description: "Le modèle disparaît de cette liste.",
                              libelleConfirmer: "Retirer",
                              danger: true,
                            });
                            if (!ok) return;
                            setLivrets((l) => l.filter((x) => x.id !== livret.id));
                            toastOk("Modèle retiré.");
                          })();
                        }}
                        className="h-11 rounded-[10px] px-2 text-sm text-[#646a8a] md:h-8"
                      >
                        Retirer
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {liste.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-2 py-8 text-center text-sm text-[#646a8a]">
                    Aucun modèle pour cette recherche.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StatutSynchro({
  synchro,
  revision,
}: {
  synchro: "ok" | "cours" | "erreur";
  revision: number;
}) {
  const texte =
    synchro === "cours" ? "Enregistrement…" : synchro === "ok" ? "Enregistré" : "Non enregistré";
  return (
    <p
      role="status"
      aria-label="Synchronisation des livrets"
      data-revision={revision}
      className="text-xs text-[#646a8a]"
    >
      {texte}
    </p>
  );
}

function clonerLivret(livret: LivretAccueil): LivretAccueil {
  return { ...livret, pages: livret.pages.map((page) => ({ ...page })) };
}

function creer(famille: "livret" | "fiche"): LivretAccueil {
  const maintenant = new Date();
  const id = `${famille}-${maintenant.getTime().toString(36)}`;
  return {
    id,
    nom: famille === "fiche" ? "Nouvelle fiche d'accès" : "Nouveau livret d'accueil",
    reference:
      famille === "fiche" ? `ACC${id.slice(-4).toUpperCase()}` : `LIV${id.slice(-4).toUpperCase()}`,
    famille,
    logement: "",
    modifiePar: "Équipe Hücasa",
    modifieLe: maintenant.toISOString().slice(0, 10),
    couleurFond: famille === "fiche" ? "#f0f3fc" : "#f7f6f2",
    logo: "Hücasa",
    pages: [
      {
        id: "accueil",
        nom: famille === "fiche" ? "Accès" : "Page d'accueil",
        titre: "",
        sousTitre: "",
        texte: "",
      },
    ],
  };
}

function importer(onCree: (livret: LivretAccueil) => void) {
  choisirFichierComplet((fichier) => {
    const livret = creer("livret");
    livret.nom = fichier.nom.replace(/\.[^.]+$/, "");
    const texte =
      fichier.mime.startsWith("text/") || fichier.nom.endsWith(".txt")
        ? decoder(fichier.base64)
        : `Pièce jointe importée : ${fichier.nom}`;
    livret.pages[0] = {
      ...livret.pages[0]!,
      titre: livret.nom,
      texte,
    };
    onCree(livret);
    toastOk("Modèle importé. Vous pouvez le modifier.");
  });
}

function decoder(base64: string) {
  try {
    const binaire = atob(base64);
    const octets = Uint8Array.from(binairesVersOctets(binaire));
    return new TextDecoder().decode(octets).slice(0, 4000);
  } catch {
    return "";
  }
}

function* binairesVersOctets(binaire: string) {
  for (let i = 0; i < binaire.length; i += 1) yield binaire.charCodeAt(i);
}
