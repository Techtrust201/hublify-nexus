import { FileText, Paperclip, Plus, Search, Upload } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/auth/auth-context";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  ficheEffective,
  filtrerUpsells,
  fusionMigrationFiches,
  lireFichesUpsellLegacy,
  purgerFichesUpsellLocales,
  type FicheUpsell,
} from "@/data/upsells-catalogue";
import { modifierSession, useSession } from "@/data/session";
import type { UpsellParam } from "@/data/parametrage-mo1";
import { peutEcrireFichesUpsell } from "@/data/outils-distant";
import { retirerFicheUpsellDistante, sauverFicheUpsellDistante } from "@/data/outils-remote";
import { confirmer, toastErreur, toastOk } from "@/lib/feedback";

type ExtrasLocaux = {
  description: string;
  telephone: string;
  email: string;
  note: string;
  surDevis?: boolean;
};

type Brouillon = FicheUpsell &
  ExtrasLocaux & {
    nom: string;
    prix: string;
  };

const CLE_EXTRAS = "hublify.upsells.extras.v1";

function lireExtrasLocaux(): Record<string, ExtrasLocaux> {
  if (typeof localStorage === "undefined") return {};
  try {
    const brut = localStorage.getItem(CLE_EXTRAS);
    if (!brut) return {};
    const parsed = JSON.parse(brut) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, ExtrasLocaux>)
      : {};
  } catch {
    return {};
  }
}

function sauverExtrasLocaux(extras: Record<string, ExtrasLocaux>) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(CLE_EXTRAS, JSON.stringify(extras));
  } catch {
    // Stockage local plein ou indisponible.
  }
}

const VIDE: Brouillon = {
  nom: "",
  prix: "",
  code: "",
  type: "Service",
  prestataire: "",
  ville: "Tous les logements",
  pieceJointe: "",
  description: "",
  telephone: "",
  email: "",
  note: "",
  surDevis: false,
};

function formatEur(montant: number) {
  return `${montant.toLocaleString("fr-FR", {
    minimumFractionDigits: Number.isInteger(montant) ? 0 : 2,
    maximumFractionDigits: 2,
  })} €`;
}

export function UpsellsApp({
  fichesInitiales,
  distantOk,
}: {
  fichesInitiales: Record<string, FicheUpsell>;
  distantOk: boolean;
}) {
  const session = useSession();
  const auth = useAuth();
  const peutEcrire = Boolean(distantOk && auth && peutEcrireFichesUpsell(auth));
  const [recherche, setRecherche] = useState("");
  const [fiches, setFiches] = useState(fichesInitiales);
  const [extras, setExtras] = useState<Record<string, ExtrasLocaux>>(() => lireExtrasLocaux());
  const [edition, setEdition] = useState<string | "nouveau" | null>(null);
  const [apercuPj, setApercuPj] = useState<string | null>(null);
  const [brouillon, setBrouillon] = useState<Brouillon>(VIDE);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const migre = useRef(false);

  useEffect(() => {
    if (migre.current || !peutEcrire) return;
    migre.current = true;
    const decision = fusionMigrationFiches(fichesInitiales, lireFichesUpsellLegacy());
    if (!decision.pousser) {
      if (Object.keys(fichesInitiales).length > 0) purgerFichesUpsellLocales();
      return;
    }
    setFiches(decision.fiches);
    void Promise.all(
      Object.entries(decision.fiches).map(([upsellId, fiche]) =>
        sauverFicheUpsellDistante({ data: { upsellId, fiche } }),
      ),
    ).then((resultats) => {
      if (resultats.every((res) => res.ok)) purgerFichesUpsellLocales();
    });
  }, [fichesInitiales, peutEcrire]);

  const lignes = session.parametrage.upsells;
  const visibles = useMemo(
    () => filtrerUpsells(lignes, fiches, recherche),
    [lignes, fiches, recherche],
  );
  const typesExistants = useMemo(() => {
    const s = new Set<string>(["Service", "Ménage", "Transport", "Restauration", "Équipement"]);
    for (const u of lignes) {
      const f = ficheEffective(u.id, fiches[u.id]);
      if (f.type) s.add(f.type);
    }
    return [...s];
  }, [lignes, fiches]);

  const pjOuverte = lignes.find((u) => u.id === apercuPj) ?? null;

  const majExtras = (id: string, valeur: ExtrasLocaux) => {
    setExtras((prev) => {
      const next = { ...prev, [id]: valeur };
      sauverExtrasLocaux(next);
      return next;
    });
  };

  const ouvrirEdition = (upsell?: UpsellParam) => {
    setErreur("");
    if (!upsell) {
      setBrouillon(VIDE);
      setEdition("nouveau");
      return;
    }
    const fiche = ficheEffective(upsell.id, fiches[upsell.id]);
    const ex = extras[upsell.id];
    const estSurDevis = ex?.surDevis ?? upsell.prix <= 0;
    setBrouillon({
      ...fiche,
      ville: fiche.ville || "Tous les logements",
      nom: upsell.nom,
      prix: estSurDevis ? "" : String(upsell.prix),
      description: ex?.description ?? "",
      telephone: ex?.telephone ?? "",
      email: ex?.email ?? "",
      note: ex?.note ?? "",
      surDevis: estSurDevis,
    });
    setEdition(upsell.id);
  };

  const basculerActif = (id: string, actif: boolean) => {
    modifierSession((s) => ({
      ...s,
      parametrage: {
        ...s.parametrage,
        upsells: s.parametrage.upsells.map((u) => (u.id === id ? { ...u, actif } : u)),
      },
    }));
  };

  const modifierPrixInline = (id: string, brut: string) => {
    const vide = brut.trim() === "";
    const parsed = Number(brut.replace(",", "."));
    if (!vide && (!Number.isFinite(parsed) || parsed < 0)) return;
    const ex = extras[id] ?? { description: "", telephone: "", email: "", note: "" };
    majExtras(id, { ...ex, surDevis: vide });
    modifierSession((s) => ({
      ...s,
      parametrage: {
        ...s.parametrage,
        upsells: s.parametrage.upsells.map((u) =>
          u.id === id ? { ...u, prix: vide ? 0 : parsed } : u,
        ),
      },
    }));
  };

  const enregistrer = (e: React.FormEvent) => {
    e.preventDefault();
    const nom = brouillon.nom.trim();
    if (!nom) {
      setErreur("Indiquez une désignation pour cet upsell.");
      return;
    }
    const prixVide = brouillon.prix.trim() === "";
    const prix = prixVide ? 0 : Number(brouillon.prix.replace(",", "."));
    if (!prixVide && (!Number.isFinite(prix) || prix < 0)) {
      setErreur("Indiquez un tarif positif ou laissez vide pour « sur devis ».");
      return;
    }
    const id = edition && edition !== "nouveau" ? edition : `u-${Date.now()}`;
    const fiche: FicheUpsell = {
      code: brouillon.code.trim() || `${lignes.length + 1}-01-S`,
      type: brouillon.type.trim() || "Service",
      prestataire: brouillon.prestataire.trim(),
      ville: brouillon.ville.trim() || "Tous les logements",
      pieceJointe: brouillon.pieceJointe.trim(),
    };
    const nextExtras: ExtrasLocaux = {
      description: brouillon.description.trim(),
      telephone: brouillon.telephone.trim(),
      email: brouillon.email.trim(),
      note: brouillon.note.trim(),
      surDevis: prixVide,
    };

    const appliquerLocal = () => {
      setFiches((courantes) => ({ ...courantes, [id]: fiche }));
      majExtras(id, nextExtras);
      modifierSession((s) => {
        const existe = s.parametrage.upsells.some((u) => u.id === id);
        const upsells = existe
          ? s.parametrage.upsells.map((u) => (u.id === id ? { ...u, nom, prix } : u))
          : [...s.parametrage.upsells, { id, nom, prix, actif: true }];
        return { ...s, parametrage: { ...s.parametrage, upsells } };
      });
      setEdition(null);
      toastOk(edition === "nouveau" ? "Upsell créé." : "Upsell mis à jour.");
    };

    if (!peutEcrire) {
      appliquerLocal();
      return;
    }

    setEnCours(true);
    void sauverFicheUpsellDistante({ data: { upsellId: id, fiche } })
      .then((res) => {
        if (!res.ok) {
          toastErreur(res.raison || "L'upsell n'a pas été enregistré.");
          return;
        }
        appliquerLocal();
      })
      .catch(() => {
        toastErreur("L'upsell n'a pas été enregistré.");
      })
      .finally(() => setEnCours(false));
  };

  const supprimer = (upsell: UpsellParam) => {
    if (!confirmer(`Supprimer l'upsell « ${upsell.nom} » ?`)) return;
    const retirerLocal = () => {
      setFiches((courantes) => {
        const copie = { ...courantes };
        delete copie[upsell.id];
        return copie;
      });
      modifierSession((s) => ({
        ...s,
        parametrage: {
          ...s.parametrage,
          upsells: s.parametrage.upsells.filter((u) => u.id !== upsell.id),
        },
      }));
      if (edition === upsell.id) setEdition(null);
      if (apercuPj === upsell.id) setApercuPj(null);
      toastOk("Upsell supprimé.");
    };

    if (!peutEcrire) {
      retirerLocal();
      return;
    }

    setEnCours(true);
    void retirerFicheUpsellDistante({ data: { upsellId: upsell.id } })
      .then((res) => {
        if (!res.ok) {
          toastErreur(res.raison || "L'upsell n'a pas été supprimé.");
          return;
        }
        retirerLocal();
      })
      .catch(() => {
        toastErreur("L'upsell n'a pas été supprimé.");
      })
      .finally(() => setEnCours(false));
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] font-bold leading-tight text-[#151a33]">
            Outils - Upsells
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#646a8a]">
            Options proposées à l&rsquo;occupant au moment de son check-in dans l&rsquo;application
            mobile.
          </p>
        </div>

        <div className="flex w-full flex-col items-start gap-2.5 sm:w-auto sm:flex-row sm:items-center">
          <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-[12px] border border-[#e3e6ef] bg-white px-3 sm:w-[280px]">
            <Search className="size-4 shrink-0 text-[#646a8a]" aria-hidden />
            <span className="sr-only">Rechercher un upsell</span>
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Upsell, prestataire…"
              aria-label="Rechercher un upsell"
              className="h-full w-full min-w-0 bg-transparent text-sm text-[#151a33] outline-none placeholder:text-[#646a8a]"
            />
          </label>
          <button
            type="button"
            onClick={() => ouvrirEdition()}
            className="inline-flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
          >
            <Plus className="size-4" aria-hidden />
            Créer un upsell
          </button>
        </div>
      </header>

      <section
        aria-label="Outils de gestion"
        className="rounded-[16px] border border-[#e3e6ef] bg-white p-4 sm:p-5"
      >
        <OngletsOutilsNav actif="upsells" />

        <div className="mt-4">
          {visibles.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#646a8a]">Aucun upsell.</p>
          ) : (
            <div className="space-y-2.5">
              {visibles.map((u) => {
                const fiche = ficheEffective(u.id, fiches[u.id]);
                const ex = extras[u.id];
                const estSurDevis = ex?.surDevis ?? u.prix <= 0;
                const desc = ex?.description || "Pas de description.";
                return (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center gap-3 rounded-[12px] border border-[#e3e6ef] bg-white px-4 py-3 transition-colors hover:border-[#c8d0e5]"
                  >
                    <button
                      type="button"
                      onClick={() => ouvrirEdition(u)}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#151a33]">{u.nom}</span>
                        <span className="inline-flex items-center rounded-full border border-[#e3e6ef] bg-[#f7f8fc] px-2 py-0.5 text-[11px] font-semibold text-[#151a33]">
                          {fiche.type || "—"}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#646a8a]">{desc}</p>
                      <p className="mt-0.5 text-xs text-[#646a8a]">
                        {estSurDevis ? "Sur devis" : formatEur(u.prix)} · 0 demande(s) ce mois
                        {fiche.prestataire ? ` · ${fiche.prestataire}` : ""}
                      </p>
                    </button>

                    <div className="flex flex-wrap items-center gap-3">
                      {fiche.pieceJointe ? (
                        <button
                          type="button"
                          onClick={() => setApercuPj(u.id)}
                          title={`Voir la pièce jointe : ${fiche.pieceJointe}`}
                          className="inline-flex h-10 max-w-[140px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#e3e6ef] bg-[#f7f8fc] px-2.5 text-xs font-medium text-[#151a33] hover:border-[#002fa7]"
                        >
                          <Paperclip className="size-3.5 shrink-0 text-[#002fa7]" aria-hidden />
                          <span className="truncate">{fiche.pieceJointe}</span>
                        </button>
                      ) : (
                        <span className="inline-flex h-10 items-center rounded-[10px] border border-dashed border-[#e3e6ef] px-2.5 text-xs text-[#94a3b8]">
                          Pas de PJ
                        </span>
                      )}

                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          placeholder="Devis"
                          value={estSurDevis ? "" : String(u.prix)}
                          onChange={(e) => modifierPrixInline(u.id, e.target.value)}
                          aria-label={`Prix de ${u.nom}`}
                          className="h-9 w-20 rounded-[8px] border border-[#e3e6ef] bg-white px-2 text-right text-sm text-[#151a33] outline-none focus:border-[#002fa7]"
                        />
                        <span className="text-sm font-medium text-[#646a8a]">€</span>
                      </div>

                      <Switch
                        checked={u.actif}
                        onCheckedChange={(actif) => basculerActif(u.id, actif)}
                        aria-label={`Activer ${u.nom}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="mt-3 rounded-[10px] border border-[#e3e6ef] bg-[#f7f8fc] px-3.5 py-2.5 text-xs text-[#646a8a]">
            Laissez le prix vide pour « sur devis » : vous fixerez le tarif à chaque demande.
            Cliquez sur un upsell pour voir sa fiche.
          </p>
        </div>
      </section>

      {/* Modale Création / Fiche Upsell (maquette upFormHTML) */}
      <Dialog open={edition !== null} onOpenChange={(o) => !o && setEdition(null)}>
        <DialogContent className="max-w-2xl rounded-2xl bg-white p-6">
          <DialogTitle className="text-lg font-bold text-[#151a33]">
            {edition === "nouveau" ? "Créer un upsell" : brouillon.nom || "Modifier l'upsell"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Fiche de paramétrage d&rsquo;un upsell proposé au voyageur lors du check-in.
          </DialogDescription>

          <form onSubmit={enregistrer} noValidate className="mt-3 space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_190px]">
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
                    <span>Désignation</span>
                    <input
                      value={brouillon.nom}
                      onChange={(e) => setBrouillon({ ...brouillon, nom: e.target.value })}
                      placeholder="ex. Transfert aéroport"
                      className="h-10 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                    />
                  </label>
                  <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
                    <span>Type</span>
                    <input
                      list="up-types"
                      value={brouillon.type}
                      onChange={(e) => setBrouillon({ ...brouillon, type: e.target.value })}
                      placeholder="ex. Transport"
                      className="h-10 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                    />
                    <datalist id="up-types">
                      {typesExistants.map((t) => (
                        <option key={t} value={t} />
                      ))}
                    </datalist>
                  </label>
                </div>

                <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
                  <span>Description (visible par l&rsquo;occupant)</span>
                  <input
                    value={brouillon.description}
                    onChange={(e) => setBrouillon({ ...brouillon, description: e.target.value })}
                    placeholder="Une ligne qui décrit l'upsell"
                    className="h-10 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                  />
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
                    <span>Prestataire</span>
                    <input
                      value={brouillon.prestataire}
                      onChange={(e) => setBrouillon({ ...brouillon, prestataire: e.target.value })}
                      className="h-10 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                    />
                  </label>
                  <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
                    <span>Téléphone</span>
                    <input
                      value={brouillon.telephone}
                      onChange={(e) => setBrouillon({ ...brouillon, telephone: e.target.value })}
                      className="h-10 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
                    <span>E-mail</span>
                    <input
                      type="email"
                      value={brouillon.email}
                      onChange={(e) => setBrouillon({ ...brouillon, email: e.target.value })}
                      className="h-10 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                    />
                  </label>
                  <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
                    <span>Localisation des prestations</span>
                    <input
                      value={brouillon.ville}
                      onChange={(e) => setBrouillon({ ...brouillon, ville: e.target.value })}
                      className="h-10 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                    />
                  </label>
                </div>

                <label className="block max-w-[240px] space-y-1 text-xs font-semibold text-[#151a33]">
                  <span>Tarif indicatif (€) · vide = sur devis</span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={brouillon.prix}
                    onChange={(e) => setBrouillon({ ...brouillon, prix: e.target.value })}
                    className="h-10 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                  />
                </label>
              </div>

              <div className="flex flex-col items-center justify-between gap-2 rounded-xl border border-[#e3e6ef] bg-[#f7f8fc] p-3 text-center">
                <span className="text-xs font-bold uppercase tracking-wide text-[#646a8a]">PJ</span>
                {brouillon.pieceJointe ? (
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="flex size-12 items-center justify-center rounded-xl bg-white text-[#002fa7] shadow-xs">
                      <FileText className="size-6" aria-hidden />
                    </div>
                    <p className="max-w-[150px] truncate text-xs font-medium text-[#151a33]">
                      {brouillon.pieceJointe}
                    </p>
                    <button
                      type="button"
                      onClick={() => setBrouillon({ ...brouillon, pieceJointe: "" })}
                      className="text-xs font-semibold text-[#dc2626] hover:underline"
                    >
                      Retirer
                    </button>
                  </div>
                ) : (
                  <p className="py-4 text-xs text-[#646a8a]">Carte de visite, menu, brochure…</p>
                )}
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-xs font-semibold text-[#151a33] hover:bg-[#f0f3fc]">
                  <Upload className="size-3.5" aria-hidden />
                  {brouillon.pieceJointe ? "Remplacer" : "Joindre un fichier"}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setBrouillon({ ...brouillon, pieceJointe: f.name });
                    }}
                  />
                </label>
              </div>
            </div>

            <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
              <span>Note interne</span>
              <textarea
                rows={3}
                value={brouillon.note}
                onChange={(e) => setBrouillon({ ...brouillon, note: e.target.value })}
                className="w-full rounded-[10px] border border-[#e3e6ef] p-3 text-sm font-normal outline-none focus:border-[#002fa7]"
              />
            </label>

            {erreur ? <p className="text-xs font-semibold text-[#dc2626]">{erreur}</p> : null}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="submit"
                disabled={enCours}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] bg-[#002fa7] px-5 text-sm font-semibold text-white hover:bg-[#002382] disabled:opacity-50"
              >
                {edition === "nouveau" ? "Créer l'upsell" : "Enregistrer"}
              </button>
              {edition && edition !== "nouveau" ? (
                <button
                  type="button"
                  disabled={enCours}
                  onClick={() => {
                    const cible = lignes.find((u) => u.id === edition);
                    if (cible) supprimer(cible);
                  }}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-semibold text-[#dc2626] hover:bg-[#fef2f2]"
                >
                  Supprimer
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setEdition(null)}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
              >
                Fermer
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modale Aperçu pièce jointe / aperçu voyageur */}
      <Dialog open={pjOuverte !== null} onOpenChange={(o) => !o && setApercuPj(null)}>
        <DialogContent className="max-w-md rounded-2xl bg-white p-6">
          <DialogTitle className="text-lg font-bold text-[#151a33]">
            {pjOuverte ? `Pièce jointe · ${pjOuverte.nom}` : "Pièce jointe"}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#646a8a]">
            Document visible par le voyageur sur la fiche de cet upsell.
          </DialogDescription>
          {pjOuverte ? (
            <div className="mt-3 rounded-xl border border-[#e3e6ef] bg-[#f7f8fc] p-4 text-center">
              <FileText className="mx-auto size-10 text-[#002fa7]" aria-hidden />
              <p className="mt-2 text-sm font-bold text-[#151a33]">
                {ficheEffective(pjOuverte.id, fiches[pjOuverte.id]).pieceJointe}
              </p>
              <p className="mt-1 text-xs text-[#646a8a]">
                {ficheEffective(pjOuverte.id, fiches[pjOuverte.id]).prestataire || "Prestataire"} ·{" "}
                {pjOuverte.prix > 0 ? formatEur(pjOuverte.prix) : "Sur devis"}
              </p>
            </div>
          ) : null}
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setApercuPj(null)}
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
