import { useDroit } from "@/auth/auth-context";
import { useNavigate } from "@tanstack/react-router";
import {
  Building2,
  Copy,
  Download,
  Home,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { useMemo, useState, useEffect } from "react";
import { AlerteLieu } from "@/components/patrimoine/AlerteLieu";
import {
  BOUTON_PRIMAIRE_PATRIMOINE,
  CARTE_PATRIMOINE,
  CarteLogement,
} from "@/components/patrimoine/CarteLogement";
import { ContratGestionDialog } from "@/components/patrimoine/ContratGestionDialog";
import { ConfigLieuDialog } from "@/components/patrimoine/ConfigLieuDialog";
import { FicheLieuDialog } from "@/components/patrimoine/FicheLieuDialog";
import { ScrollHint } from "@/components/layout/ScrollHint";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { type LogementPatrimoine } from "@/data/documents-mo1";
import { AUJOURD_HUI_MO1 } from "@/data/planning-mo1";
import type { ImmeubleSession } from "@/data/etat-session";
import {
  USAGES,
  accesVide,
  alertesLieu,
  ficheEffective,
  ficheVierge,
  libelleCourt,
  libelleUsage,
  patchBienDepuisFiche,
  useFichesLieu,
  type AccesSaisie,
  type UsageLieu,
} from "@/data/patrimoine-fiche";
import { chargerAccesLieux, sauverAccesLieu } from "@/data/session-remote";
import { ajouterBien, idNouveau, poserCollection, retirerBien, useSession } from "@/data/session";
import { copierTexte, confirmer, telechargerDemo, toastErreur, toastOk } from "@/lib/feedback";
import {
  exporterAnnonces,
  ficheDepuisOccupation,
  importerAnnonces,
  type OccupationLieu,
} from "@/lib/gestionnaire-planning";
import {
  TOUS_PROPRIETAIRES,
  canauxDuLogement,
  caracteristiquesLogement,
  decorDuLogement,
  filtrerLogements,
  occupationDuMois,
  proprietairesDistincts,
  resumeParc,
} from "@/lib/patrimoine-cartes";
import { cn } from "@/lib/utils";

type FiltreStatut = "tous" | "loué" | "libre" | "en travaux";

function initialesDe(nom: string) {
  return nom
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function BadgeStatut({ statut }: { statut: string }) {
  if (statut === "loué" || statut === "actif") {
    return <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs text-white">{statut}</span>;
  }
  if (statut === "libre") {
    return (
      <span className="rounded-full border border-line px-2.5 py-0.5 text-xs text-ink">
        {statut}
      </span>
    );
  }
  return (
    <span className="rounded-full bg-surface-soft px-2.5 py-0.5 text-xs text-ink-body">
      {statut}
    </span>
  );
}

export function PatrimoineApp({
  logementCible,
  edition,
}: {
  logementCible?: string;
  /** Force l'édition (aperçu). À défaut, le droit « mod-biens » décide. */
  edition?: boolean;
}) {
  const navigate = useNavigate();
  const session = useSession();
  const peutModDroit = useDroit("mod-biens");
  const peutMod = edition ?? peutModDroit;
  const { fiches, typesPerso, sauver, retirer, ajouterType } = useFichesLieu();
  const [selLog, setSelLog] = useState<string[]>([]);
  const [selImm, setSelImm] = useState<string[]>([]);
  const [ficheId, setFicheId] = useState<string | null>(null);
  const [sectionFiche, setSectionFiche] = useState<"welcome" | "cles" | null>(null);
  const [contratOuvert, setContratOuvert] = useState(false);
  const immeubles = session.immeubles;
  const [filtreStatut, setFiltreStatut] = useState<FiltreStatut>("tous");
  const [filtreUsage, setFiltreUsage] = useState<"tous" | UsageLieu>("tous");
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [filtreProprietaire, setFiltreProprietaire] = useState(TOUS_PROPRIETAIRES);
  const [creerConfig, setCreerConfig] = useState(false);
  const [configId, setConfigId] = useState<string | null>(null);
  const [ajouterImm, setAjouterImm] = useState(false);
  const [vueImmeuble, setVueImmeuble] = useState(false);
  const [nomImm, setNomImm] = useState("");
  const [adresseImm, setAdresseImm] = useState("");
  const [configs, setConfigs] = useState<Record<string, AccesSaisie>>({});

  // Le bien porte toute sa fiche : plus de fusion par nom avec un jeu de maquette.
  const logements = useMemo<LogementPatrimoine[]>(() => {
    const nomImmeuble = new Map(session.immeubles.map((i) => [i.id, i.nom]));
    return session.biens.map((b) => ({
      id: b.id,
      nom: b.nom,
      typologie: b.typologie || "Logement",
      surface: b.surface || "—",
      meuble: b.meuble ?? true,
      proprietaire: b.proprietaire || "—",
      initiales: b.initiales || initialesDe(b.nom) || "??",
      immeuble: (b.immeubleId ? nomImmeuble.get(b.immeubleId) : undefined) ?? "—",
      adresse: b.adresse || "—",
      note: b.note ?? 5,
      statut: b.statut ?? "libre",
    }));
  }, [session.biens, session.immeubles]);

  const fichesEffectives = useMemo(() => {
    const map = new Map<string, ReturnType<typeof ficheEffective>>();
    for (const b of session.biens) map.set(b.id, ficheEffective(b, fiches));
    return map;
  }, [session.biens, fiches]);

  const proprietaires = useMemo(() => proprietairesDistincts(logements), [logements]);
  const couchages = useMemo(
    () => logements.reduce((n, l) => n + (fichesEffectives.get(l.id)?.occupantsMax ?? 0), 0),
    [logements, fichesEffectives],
  );
  const visibles = filtrerLogements(logements, {
    recherche,
    proprietaire: filtreProprietaire,
  }).filter((l) => {
    if (filtreStatut !== "tous" && l.statut !== filtreStatut) return false;
    if (filtreUsage === "tous") return true;
    return fichesEffectives.get(l.id)?.usage === filtreUsage;
  });
  const bienFiche = session.biens.find((b) => b.id === ficheId) ?? null;

  // Les codes d'accès sont chiffrés en base : ils arrivent par le serveur, pas
  // par le rendu initial.
  useEffect(() => {
    let vivant = true;
    void chargerAccesLieux().then((res) => {
      if (!vivant || !res.ok) return;
      const parBien: Record<string, AccesSaisie> = {};
      for (const a of res.acces) {
        parBien[a.bienId] = {
          codeCles: a.codeCles,
          wifi: a.wifi,
          wifiMdp: a.wifiMdp,
          alarme: a.alarme,
          consignes: a.consignes,
        };
      }
      setConfigs(parBien);
    });
    return () => {
      vivant = false;
    };
  }, []);

  useEffect(() => {
    if (!logementCible) return;
    const match = logements.find(
      (l) =>
        l.id === logementCible ||
        session.biens.some(
          (b) => b.id === logementCible && b.nom.toLowerCase() === l.nom.toLowerCase(),
        ),
    );
    if (!match) return;
    setSelLog([match.id]);
    requestAnimationFrame(() => {
      const el = document.getElementById(`lieu-${match.id}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }, [logementCible, logements, session.biens]);

  const ouvrirFiche = (id: string, section: "welcome" | "cles" | null = null) => {
    setSectionFiche(section);
    setFicheId(id);
  };

  const gestionnaires = useMemo(() => {
    const noms = new Set<string>();
    for (const m of session.membres) {
      const nom = `${m.prenom} ${m.nom}`.trim();
      if (nom) noms.add(nom);
    }
    for (const l of logements) {
      if (l.proprietaire && l.proprietaire !== "—") noms.add(l.proprietaire);
    }
    return [...noms];
  }, [session.membres, logements]);

  const alertesDe = (id: string, nom: string) => {
    const fiche = fichesEffectives.get(id);
    if (!fiche) return [];
    return alertesLieu({
      nom,
      fiche,
      codeCles: configs[id]?.codeCles ?? "",
      edl: session.edl,
      documents: session.documents,
    });
  };

  const majImmeubles = (maj: (liste: ImmeubleSession[]) => ImmeubleSession[]) =>
    poserCollection("immeubles", maj);

  const enregistrerConfig = (saisie: {
    id: string | null;
    nom: string;
    adresse: string;
    typologie: string;
    proprietaire: string;
    fiche: ReturnType<typeof ficheEffective>;
  }) => {
    if (!saisie.nom) {
      toastErreur("Donnez un nom au lieu.");
      return;
    }
    const homonyme = logements.some(
      (l) => l.nom.toLowerCase() === saisie.nom.toLowerCase() && l.id !== saisie.id,
    );
    if (homonyme) {
      toastErreur("Un lieu porte déjà ce nom.");
      return;
    }
    if (saisie.id) {
      const bien = session.biens.find((b) => b.id === saisie.id);
      if (!bien) return;
      const patch = patchBienDepuisFiche(bien, saisie);
      sauver(saisie.id, saisie.fiche);
      poserCollection("biens", (liste) =>
        liste.map((b) => (b.id === saisie.id ? { ...b, ...patch, id: b.id } : b)),
      );
      setConfigId(null);
      toastOk("Lieu enregistré.");
      return;
    }
    const id = idNouveau("bien");
    const patch = patchBienDepuisFiche({ statut: "libre", meuble: true }, saisie);
    ajouterBien({ id, baseNuit: 100, ...patch });
    sauver(id, saisie.fiche);
    setCreerConfig(false);
    toastOk(`${saisie.nom} ajouté au parc.`);
  };

  const supprimerLogements = async (ids: string[]) => {
    if (!peutMod) return;
    // Le bien est référencé en base : la suppression emporte ce qui en dépend.
    const resas = session.reservationsDossier.filter((r) => ids.includes(r.bienId)).length;
    const missions = session.missions.filter((m) => ids.includes(m.bienId)).length;
    const ok = await confirmer({
      titre: ids.length > 1 ? "Retirer ces lieux du parc ?" : "Retirer ce lieu du parc ?",
      description:
        resas + missions > 0
          ? `Cette suppression emporte aussi ${resas} réservation(s) et ${missions} mission(s) rattachées. Elle est définitive.`
          : "Le lieu disparaît du parc et des listes de sélection.",
      libelleConfirmer: "Retirer",
      danger: true,
    });
    if (!ok) return;
    ids.forEach((id) => retirerBien(id));
    retirer(ids);
    setSelLog([]);
    toastOk(ids.length > 1 ? `${ids.length} lieux retirés.` : "Lieu retiré.");
  };

  const supprimerImmeubles = async (ids: string[]) => {
    if (!peutMod || ids.length === 0) return;
    const ok = await confirmer({
      titre: ids.length > 1 ? "Retirer ces immeubles ?" : "Retirer cet immeuble ?",
      description: "Les logements rattachés restent dans le parc, sans immeuble de référence.",
      libelleConfirmer: "Retirer",
      danger: true,
    });
    if (!ok) return;
    majImmeubles((liste) => liste.filter((i) => !ids.includes(i.id)));
    setSelImm((s) => s.filter((id) => !ids.includes(id)));
    toastOk(ids.length > 1 ? `${ids.length} immeubles retirés.` : "Immeuble retiré.");
  };

  const occupationDe = (meuble: boolean, statut: string, type: string): OccupationLieu => {
    if (statut === "en travaux") return "Travaux";
    if (type.toLowerCase().includes("événement")) return "Événement";
    return meuble ? "Meublé" : "Vide";
  };

  const exporterAnnonce = () => {
    telechargerDemo(
      "annonces-hucasa.csv",
      exporterAnnonces(
        visibles.map((l) => ({
          nom: l.nom,
          type: l.typologie,
          occupation: occupationDe(l.meuble, l.statut, l.typologie),
          adresse: l.adresse,
          note: l.note,
        })),
      ),
    );
  };

  const exporterNotation = () => {
    const lignes = ["Nom;Note", ...visibles.map((l) => `${l.nom};${l.note.toFixed(1)}`)];
    telechargerDemo("notations-hucasa.csv", lignes.join("\n"));
    toastOk("Notation extraite du parc Hücasa. Les notes OTA ne sont pas lues sans API.");
  };

  const importerAnnonce = async (fichier: File) => {
    const { lignes, ignorees } = importerAnnonces(await fichier.text());
    let ajoutees = 0;
    for (const ligne of lignes) {
      if (session.biens.some((b) => b.nom.toLowerCase() === ligne.nom.toLowerCase())) continue;
      const fiche = ficheDepuisOccupation(ligne.type, ligne.occupation);
      ajouterBien({
        id: idNouveau("bien"),
        nom: ligne.nom,
        baseNuit: 100,
        typologie: fiche.typologie,
        statut: fiche.statut,
        meuble: fiche.meuble,
        note: ligne.note,
        initiales: initialesDe(ligne.nom) || "??",
        ...(ligne.adresse ? { adresse: ligne.adresse } : {}),
      });
      ajoutees += 1;
    }
    toastOk(
      `${ajoutees} annonce${ajoutees > 1 ? "s" : ""} importée${ajoutees > 1 ? "s" : ""}${ignorees ? `, ${ignorees} ligne${ignorees > 1 ? "s" : ""} ignorée${ignorees > 1 ? "s" : ""}` : ""}.`,
    );
  };

  const exporterLogements = () => {
    const lignes = [
      "Nom;Typologie;Adresse;Statut;Proprietaire",
      ...visibles.map((l) => `${l.nom};${l.typologie};${l.adresse};${l.statut};${l.proprietaire}`),
    ];
    telechargerDemo("lieux-hucasa.csv", lignes.join("\n"));
  };

  const BOUTON_SECONDAIRE =
    "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[13px] font-semibold text-[#151a33] hover:bg-[#f0f3fc] disabled:opacity-40";

  return (
    <div className="space-y-4 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#0f172a]">
      {/* En-tête (.pagehead) */}
      <div className="flex flex-col items-start gap-3">
        <div>
          <h1 className="m-0 text-[clamp(26px,3vw,34px)] font-bold leading-[1.1] tracking-[-0.02em] text-[#0f172a]">
            Patrimoine
          </h1>
          <p className="mb-0 mt-1 text-[14px] text-[#667085]">
            {resumeParc(logements.length, couchages)}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2.5">
          <select
            aria-label="Propriétaire"
            value={filtreProprietaire}
            onChange={(e) => setFiltreProprietaire(e.target.value)}
            className="h-10 w-full min-w-0 rounded-[10px] border border-[#e3e7f0] bg-white px-3 text-[13.5px] text-[#0f172a] sm:w-auto"
          >
            <option value={TOUS_PROPRIETAIRES}>Tous les propriétaires</option>
            {proprietaires.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <label className="flex h-10 w-full min-w-0 items-center gap-2 rounded-[10px] border border-[#e3e7f0] bg-white px-3 sm:w-auto sm:min-w-[260px]">
            <Search aria-hidden className="size-4 shrink-0 text-[#667085]" />
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Appartement, adresse ou ville"
              aria-label="Rechercher un logement"
              className="h-full w-full min-w-0 bg-transparent text-[14px] text-[#0f172a] outline-none placeholder:text-[#667085]"
            />
          </label>

          {vueImmeuble && peutMod && (
            <button
              type="button"
              onClick={() => setAjouterImm(true)}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#e3e7f0] bg-white px-3.5 text-[13.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]"
            >
              + Créer un immeuble
            </button>
          )}

          <button
            type="button"
            aria-pressed={vueImmeuble}
            onClick={() => setVueImmeuble((v) => !v)}
            className={cn(
              "inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] border px-3.5 text-[13.5px] font-semibold transition-colors",
              vueImmeuble
                ? "border-[#002fa7] bg-[#002fa7] text-white"
                : "border-[#e3e7f0] bg-white text-[#0f172a] hover:bg-[#f6f8fd]",
            )}
          >
            <Building2 aria-hidden className="size-4" />
            Immeuble
          </button>

          {peutMod && (
            <button
              type="button"
              onClick={() => setCreerConfig(true)}
              className={`${BOUTON_PRIMAIRE_PATRIMOINE} h-10 px-4 text-[14px]`}
            >
              + Ajouter un logement
            </button>
          )}
        </div>
      </div>

      {/* Grille logements (.grid3.pg) ou regroupement par immeuble */}
      <section aria-label="Logements">
        {visibles.length === 0 ? (
          <div className="rounded-[16px] border border-dashed border-[#d0d7e8] bg-white px-6 py-10 text-center text-[14px] text-[#667085]">
            {logements.length === 0 ? (
              <>
                <b className="block text-[17px] text-[#0f172a]">Aucun logement pour l’instant</b>
                <p className="mt-1">
                  Créez votre premier logement : informations, composition, paramétrage saisonnier
                  ou bail, propriétaire.
                </p>
                {peutMod && (
                  <button
                    type="button"
                    onClick={() => setCreerConfig(true)}
                    className={`${BOUTON_PRIMAIRE_PATRIMOINE} mt-3.5 h-10 px-4 text-[14px]`}
                  >
                    + Ajouter un logement
                  </button>
                )}
              </>
            ) : (
              "Aucun logement ne correspond."
            )}
          </div>
        ) : vueImmeuble ? (
          <div className="space-y-6">
            {immeubles.map((imm) => {
              const ls = visibles.filter((l) => l.immeuble === imm.nom);
              return (
                <div key={imm.id} className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="m-0 flex items-center gap-2 text-[17px] font-bold text-[#0f172a]">
                      <Building2 className="size-[18px] text-[#002fa7]" aria-hidden />
                      {imm.nom}
                    </h2>
                    <span className="text-[13px] text-[#667085]">
                      {imm.adresse} · {ls.length} logement{ls.length > 1 ? "s" : ""}
                    </span>
                  </div>
                  {ls.length > 0 ? (
                    <ul
                      aria-label={`Logements — ${imm.nom}`}
                      className="grid grid-cols-1 gap-[18px] md:grid-cols-2 lg:grid-cols-3"
                    >
                      {ls.map((l) => {
                        const fiche = fichesEffectives.get(l.id);
                        const usage = fiche?.usage ?? (l.meuble ? "meublé" : "vide");
                        const bien = session.biens.find((b) => b.id === l.id);
                        return (
                          <CarteLogement
                            key={l.id}
                            logement={{
                              id: l.id,
                              nom: l.nom,
                              adresse: l.adresse,
                              proprietaire: l.proprietaire,
                              immeuble: l.immeuble,
                              statut: l.statut,
                              usage,
                              libelleUsage: libelleUsage(usage),
                              caracteristiques: caracteristiquesLogement({
                                typologie: libelleCourt(l.typologie),
                                surface: l.surface,
                                voyageurs: fiche?.occupantsMax ?? 0,
                              }),
                              note: bien?.note ?? null,
                              photos: fiche?.photos.length ?? 0,
                              decor: decorDuLogement(l.nom),
                              occupation: occupationDuMois(
                                session.reservationsDossier,
                                l.id,
                                AUJOURD_HUI_MO1,
                              ),
                              canaux: canauxDuLogement(session.reservationsDossier, l.id),
                            }}
                            alerte={
                              <AlerteLieu
                                nom={l.nom}
                                alertes={alertesDe(l.id, l.nom)}
                                onCompleter={(section) => ouvrirFiche(l.id, section)}
                              />
                            }
                            onFiche={() => ouvrirFiche(l.id)}
                            onConfig={() => setConfigId(l.id)}
                            onCopierAdresse={() => copierTexte(l.adresse, "Adresse copiée.")}
                            onPlanning={() =>
                              void navigate({ to: "/reservations", search: { vue: "planning" } })
                            }
                          />
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="text-[13.5px] text-[#667085]">Aucun logement rattaché.</p>
                  )}
                </div>
              );
            })}
            {(() => {
              const libres = visibles.filter((l) => l.immeuble === "—");
              if (libres.length === 0) return null;
              return (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="m-0 text-[17px] font-bold text-[#0f172a]">
                      Logements hors immeuble
                    </h2>
                    <span className="text-[13px] text-[#667085]">
                      {libres.length} logement{libres.length > 1 ? "s" : ""}
                    </span>
                  </div>
                  <ul
                    aria-label="Logements hors immeuble"
                    className="grid grid-cols-1 gap-[18px] md:grid-cols-2 lg:grid-cols-3"
                  >
                    {libres.map((l) => {
                      const fiche = fichesEffectives.get(l.id);
                      const usage = fiche?.usage ?? (l.meuble ? "meublé" : "vide");
                      const bien = session.biens.find((b) => b.id === l.id);
                      return (
                        <CarteLogement
                          key={l.id}
                          logement={{
                            id: l.id,
                            nom: l.nom,
                            adresse: l.adresse,
                            proprietaire: l.proprietaire,
                            immeuble: l.immeuble,
                            statut: l.statut,
                            usage,
                            libelleUsage: libelleUsage(usage),
                            caracteristiques: caracteristiquesLogement({
                              typologie: libelleCourt(l.typologie),
                              surface: l.surface,
                              voyageurs: fiche?.occupantsMax ?? 0,
                            }),
                            note: bien?.note ?? null,
                            photos: fiche?.photos.length ?? 0,
                            decor: decorDuLogement(l.nom),
                            occupation: occupationDuMois(
                              session.reservationsDossier,
                              l.id,
                              AUJOURD_HUI_MO1,
                            ),
                            canaux: canauxDuLogement(session.reservationsDossier, l.id),
                          }}
                          alerte={
                            <AlerteLieu
                              nom={l.nom}
                              alertes={alertesDe(l.id, l.nom)}
                              onCompleter={(section) => ouvrirFiche(l.id, section)}
                            />
                          }
                          onFiche={() => ouvrirFiche(l.id)}
                          onConfig={() => setConfigId(l.id)}
                          onCopierAdresse={() => copierTexte(l.adresse, "Adresse copiée.")}
                          onPlanning={() =>
                            void navigate({ to: "/reservations", search: { vue: "planning" } })
                          }
                        />
                      );
                    })}
                  </ul>
                </div>
              );
            })()}
          </div>
        ) : (
          <ul
            aria-label="Liste des logements"
            className="grid grid-cols-1 gap-[18px] md:grid-cols-2 lg:grid-cols-3"
          >
            {visibles.map((l) => {
              const fiche = fichesEffectives.get(l.id);
              const usage = fiche?.usage ?? (l.meuble ? "meublé" : "vide");
              const bien = session.biens.find((b) => b.id === l.id);
              return (
                <CarteLogement
                  key={l.id}
                  logement={{
                    id: l.id,
                    nom: l.nom,
                    adresse: l.adresse,
                    proprietaire: l.proprietaire,
                    immeuble: l.immeuble,
                    statut: l.statut,
                    usage,
                    libelleUsage: libelleUsage(usage),
                    caracteristiques: caracteristiquesLogement({
                      typologie: libelleCourt(l.typologie),
                      surface: l.surface,
                      voyageurs: fiche?.occupantsMax ?? 0,
                    }),
                    note: bien?.note ?? null,
                    photos: fiche?.photos.length ?? 0,
                    decor: decorDuLogement(l.nom),
                    occupation: occupationDuMois(
                      session.reservationsDossier,
                      l.id,
                      AUJOURD_HUI_MO1,
                    ),
                    canaux: canauxDuLogement(session.reservationsDossier, l.id),
                  }}
                  alerte={
                    <AlerteLieu
                      nom={l.nom}
                      alertes={alertesDe(l.id, l.nom)}
                      onCompleter={(section) => ouvrirFiche(l.id, section)}
                    />
                  }
                  onFiche={() => ouvrirFiche(l.id)}
                  onConfig={() => setConfigId(l.id)}
                  onCopierAdresse={() => copierTexte(l.adresse, "Adresse copiée.")}
                  onPlanning={() =>
                    void navigate({ to: "/reservations", search: { vue: "planning" } })
                  }
                />
              );
            })}
          </ul>
        )}
      </section>

      <FicheLieuDialog
        ouvert={Boolean(bienFiche)}
        bien={bienFiche}
        fiche={
          bienFiche
            ? (fichesEffectives.get(bienFiche.id) ?? ficheEffective(bienFiche, fiches))
            : ficheVierge()
        }
        acces={ficheId ? (configs[ficheId] ?? accesVide()) : accesVide()}
        immeubles={session.immeubles}
        gestionnaires={gestionnaires}
        typesPerso={typesPerso}
        peutMod={peutMod}
        section={sectionFiche}
        onFermer={() => setFicheId(null)}
        onAjouterType={ajouterType}
        onEnregistrer={(saisie) => {
          if (!ficheId || !bienFiche) return;
          const patch = patchBienDepuisFiche(bienFiche, {
            nom: saisie.nom,
            typologie: saisie.typologie,
            adresse: saisie.adresse,
            proprietaire: saisie.proprietaire,
            fiche: saisie.fiche,
          });
          sauver(ficheId, saisie.fiche);
          poserCollection("biens", (liste) =>
            liste.map((b) => (b.id === ficheId ? { ...b, ...patch, id: b.id } : b)),
          );
          void sauverAccesLieu({ data: { bienId: ficheId, ...saisie.acces } }).then((res) => {
            if (!res.ok) {
              toastErreur(
                res.raison === "non_configure"
                  ? "Fiche enregistrée. Les codes ne le sont pas : le chiffrement n'est pas configuré."
                  : "Fiche enregistrée. Les codes ne le sont pas : la base est injoignable.",
              );
            } else {
              toastOk("Lieu enregistré.");
            }
            setConfigs((c) => ({ ...c, [ficheId]: saisie.acces }));
          });
          setFicheId(null);
        }}
      />

      <ContratGestionDialog
        ouvert={contratOuvert}
        logements={logements}
        gestionnaires={gestionnaires}
        onFermer={() => setContratOuvert(false)}
        onEnregistrer={(bienId, mandat) => {
          const bien = session.biens.find((b) => b.id === bienId);
          if (!bien) return;
          const actuelle = ficheEffective(bien, fiches);
          sauver(bienId, {
            ...actuelle,
            gestionnaire: mandat.gestionnaire,
            mandat,
            accesProprietaire: mandat.signe
              ? { financier: false, calendrier: false, messagerie: false, documents: false }
              : actuelle.accesProprietaire,
          });
          poserCollection("biens", (liste) =>
            liste.map((b) =>
              b.id === bienId
                ? {
                    ...b,
                    proprietaire: mandat.proprietaire,
                    initiales: initialesDe(mandat.proprietaire),
                  }
                : b,
            ),
          );
          setContratOuvert(false);
          toastOk(
            mandat.signe
              ? "Mandat signé. L'accès se limite au gestionnaire en charge."
              : "Contrat de gestion enregistré.",
          );
        }}
      />

      <ConfigLieuDialog
        ouvert={creerConfig || Boolean(configId)}
        bien={configId ? (session.biens.find((b) => b.id === configId) ?? null) : null}
        fiches={fiches}
        immeubles={session.immeubles}
        onFermer={() => {
          setCreerConfig(false);
          setConfigId(null);
        }}
        onEnregistrer={enregistrerConfig}
      />

      <Dialog open={ajouterImm} onOpenChange={(o) => !o && setAjouterImm(false)}>
        <DialogContent className="max-w-md rounded-2xl border-[#e3e6ef] bg-white sm:rounded-2xl">
          <DialogTitle className="text-lg font-bold text-[#151a33]">
            Ajouter un immeuble
          </DialogTitle>
          <DialogDescription className="text-sm text-[#646a8a]">
            Regroupe plusieurs logements à la même adresse.
          </DialogDescription>
          <label className="mt-3 block text-xs font-medium text-[#646a8a]">
            Nom
            <input
              value={nomImm}
              onChange={(e) => setNomImm(e.target.value)}
              placeholder="Ex. Résidence Les Mimosas"
              className="mt-1 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-[#f8f9fc] px-3 text-sm text-[#151a33] outline-none focus:border-[#002fa7] focus:bg-white"
            />
          </label>
          <label className="mt-3 block text-xs font-medium text-[#646a8a]">
            Adresse
            <input
              value={adresseImm}
              onChange={(e) => setAdresseImm(e.target.value)}
              placeholder="Saisir l'adresse de l'immeuble"
              className="mt-1 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-[#f8f9fc] px-3 text-sm text-[#151a33] outline-none focus:border-[#002fa7] focus:bg-white"
            />
          </label>
          <button
            type="button"
            className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
            onClick={() => {
              const nom = nomImm.trim();
              if (!nom) {
                toastErreur("Donnez un nom à l'immeuble.");
                return;
              }
              majImmeubles((liste) => [
                {
                  id: idNouveau("imm"),
                  nom,
                  proprietaire: "Vous",
                  initiales: initialesDe(nom) || "??",
                  logements: 0,
                  adresse: adresseImm.trim() || "—",
                  statut: "actif" as const,
                },
                ...liste,
              ]);
              setNomImm("");
              setAdresseImm("");
              setAjouterImm(false);
              toastOk("Immeuble ajouté.");
            }}
          >
            Enregistrer
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
