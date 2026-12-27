import { useDroit } from "@/auth/auth-context";
import { useNavigate } from "@tanstack/react-router";
import { Building2, Search } from "lucide-react";
import { useMemo, useState, useEffect } from "react";
import { AlerteLieu } from "@/components/patrimoine/AlerteLieu";
import { BOUTON_PRIMAIRE_PATRIMOINE, CarteLogement } from "@/components/patrimoine/CarteLogement";
import { ContratGestionDialog } from "@/components/patrimoine/ContratGestionDialog";
import { ImmeubleModal, sauverImmeubleMeta } from "@/components/patrimoine/PatrimoineLieuModals";
import { formatAdresseComplete } from "@/components/patrimoine/lieu-maquette-const";
import { type LogementPatrimoine } from "@/data/documents-mo1";
import { AUJOURD_HUI_MO1 } from "@/data/planning-mo1";
import type { ImmeubleSession } from "@/data/etat-session";
import {
  alertesLieu,
  ficheEffective,
  libelleCourt,
  libelleUsage,
  useFichesLieu,
  type AccesSaisie,
} from "@/data/patrimoine-fiche";
import { chargerAccesLieux } from "@/data/session-remote";
import { idNouveau, poserCollection, useSession } from "@/data/session";
import { copierTexte, toastOk } from "@/lib/feedback";
import {
  BIENS_EN_PROPRE,
  TOUS_PROPRIETAIRES,
  estBienEnPropre,
  proprietairesDistincts,
  canauxDuLogement,
  caracteristiquesLogement,
  decorDuLogement,
  filtrerLogements,
  occupationDuMois,
  resumeParc,
} from "@/lib/patrimoine-cartes";
import { cn } from "@/lib/utils";
import { donneesCarteFiche } from "@/lib/patrimoine-donnees-carte";

function initialesDe(nom: string) {
  return nom
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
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
  const { fiches, sauver } = useFichesLieu();
  const [contratOuvert, setContratOuvert] = useState(false);
  const immeubles = session.immeubles;
  const [recherche, setRecherche] = useState("");
  const [filtreProprietaire, setFiltreProprietaire] = useState(TOUS_PROPRIETAIRES);
  const [ajouterImm, setAjouterImm] = useState(false);
  const [immEdite, setImmEdite] = useState<ImmeubleSession | null>(null);
  const [vueImmeuble, setVueImmeuble] = useState(false);
  const [configs, setConfigs] = useState<Record<string, AccesSaisie>>({});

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
  const aDesBiensEnPropre = useMemo(() => logements.some(estBienEnPropre), [logements]);
  const couchages = useMemo(
    () =>
      logements.reduce((n, l) => n + donneesCarteFiche(fichesEffectives.get(l.id)).couchages, 0),
    [logements, fichesEffectives],
  );
  const visibles = filtrerLogements(logements, {
    recherche,
    proprietaire: filtreProprietaire,
  });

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
    requestAnimationFrame(() => {
      const el = document.getElementById(`lieu-${match.id}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }, [logementCible, logements, session.biens]);

  const ouvrirFiche = (id: string) => {
    void navigate({ to: "/patrimoines/$lieuId", params: { lieuId: id } });
  };

  const ouvrirNouveau = () => {
    void navigate({ to: "/patrimoines/nouveau" });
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

  const renderCarte = (l: LogementPatrimoine) => {
    const fiche = fichesEffectives.get(l.id);
    const donnees = donneesCarteFiche(fiche);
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
            voyageurs: donnees.couchages,
          }),
          note: bien?.note ?? null,
          photos: donnees.photos,
          couverture: donnees.couverture,
          enPropre: donnees.enPropre,
          modification: donnees.modification,
          decor: decorDuLogement(l.nom),
          occupation: occupationDuMois(session.reservationsDossier, l.id, AUJOURD_HUI_MO1),
          canaux: canauxDuLogement(session.reservationsDossier, l.id),
        }}
        alerte={
          <AlerteLieu
            nom={l.nom}
            alertes={alertesDe(l.id, l.nom)}
            onCompleter={() => ouvrirFiche(l.id)}
          />
        }
        onFiche={() => ouvrirFiche(l.id)}
        onConfig={() => ouvrirFiche(l.id)}
        onCopierAdresse={() => copierTexte(l.adresse, "Adresse copiée.")}
        onPlanning={() => void navigate({ to: "/reservations", search: { vue: "planning" } })}
      />
    );
  };

  return (
    <div className="space-y-4 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#0f172a]">
      {/* En-tête (.pagehead) */}
      <div className="flex flex-col items-start gap-3">
        <div>
          <h1 className="m-0 text-[clamp(26px,3vw,34px)] font-bold leading-[1.1] tracking-[-0.02em] text-[#0f172a]">
            Patrimoine
          </h1>
          <p className="mb-0 mt-1 text-[15px] text-[#667085]">
            {resumeParc(logements.length, couchages)}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3">
          <select
            aria-label="Filtrer par propriétaire"
            value={filtreProprietaire}
            onChange={(e) => setFiltreProprietaire(e.target.value)}
            className="h-11 min-w-0 rounded-[10px] border border-[#e3e7f0] bg-white px-3 text-[14px] text-[#151a33]"
          >
            <option value={TOUS_PROPRIETAIRES}>Tous les propriétaires</option>
            {aDesBiensEnPropre ? (
              <option value={BIENS_EN_PROPRE}>Mes biens en propre</option>
            ) : null}
            {proprietaires.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-[12px] border border-[#e3e7f0] bg-white px-3 sm:w-[417px]">
            <Search aria-hidden className="size-4 shrink-0 text-[#667085]" />
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Appartement, adresse ou ville"
              aria-label="Rechercher un logement"
              className="h-full w-full min-w-0 bg-transparent text-[16px] text-[#0f172a] outline-none placeholder:text-[#667085]"
            />
          </label>

          {vueImmeuble && peutMod && (
            <button
              type="button"
              onClick={() => {
                setImmEdite(null);
                setAjouterImm(true);
              }}
              className="inline-flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#e3e7f0] bg-white px-3.5 text-[14px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]"
            >
              + Créer un immeuble
            </button>
          )}

          <button
            type="button"
            aria-pressed={vueImmeuble}
            onClick={() => setVueImmeuble((v) => !v)}
            className={cn(
              "inline-flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] border px-3.5 text-[14px] font-semibold transition-colors",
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
              onClick={ouvrirNouveau}
              className={`${BOUTON_PRIMAIRE_PATRIMOINE} h-11 px-4 text-[15px]`}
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
                    onClick={ouvrirNouveau}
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
                    {peutMod ? (
                      <button
                        type="button"
                        onClick={() => {
                          setImmEdite(imm);
                          setAjouterImm(true);
                        }}
                        className="cursor-pointer border-0 bg-transparent text-[13px] font-bold text-[#002fa7] hover:underline"
                      >
                        Modifier
                      </button>
                    ) : null}
                  </div>
                  {ls.length > 0 ? (
                    <ul
                      aria-label={`Logements — ${imm.nom}`}
                      className="grid grid-cols-1 gap-[18px] md:grid-cols-2 lg:grid-cols-3"
                    >
                      {ls.map(renderCarte)}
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
                    {libres.map(renderCarte)}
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
            {visibles.map(renderCarte)}
          </ul>
        )}
      </section>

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

      <ImmeubleModal
        ouvert={ajouterImm}
        immeuble={immEdite}
        biens={session.biens}
        onFermer={() => {
          setAjouterImm(false);
          setImmEdite(null);
        }}
        onEnregistrer={(data) => {
          const immId = data.id ?? idNouveau("imm");
          const adresseComplete = formatAdresseComplete(data.adr, data.cp, data.ville);
          sauverImmeubleMeta(immId, {
            cp: data.cp,
            ville: data.ville,
            etages: data.etages,
            digi: data.digi,
            syndic: data.syndic,
            asc: data.asc,
          });
          majImmeubles((liste) => {
            if (data.id) {
              return liste.map((i) =>
                i.id === immId
                  ? {
                      ...i,
                      nom: data.nom,
                      adresse: adresseComplete,
                      logements: data.bienIds.length,
                    }
                  : i,
              );
            }
            return [
              {
                id: immId,
                nom: data.nom,
                proprietaire: "Vous",
                initiales: initialesDe(data.nom) || "??",
                logements: data.bienIds.length,
                adresse: adresseComplete,
                statut: "actif" as const,
              },
              ...liste,
            ];
          });
          poserCollection("biens", (liste) =>
            liste.map((b) => {
              if (data.bienIds.includes(b.id)) {
                return {
                  ...b,
                  immeubleId: immId,
                  ...(data.appliquerAdresse ? { adresse: adresseComplete } : {}),
                };
              }
              if (b.immeubleId === immId) {
                return { ...b, immeubleId: null };
              }
              return b;
            }),
          );
          setAjouterImm(false);
          setImmEdite(null);
          toastOk(data.id ? `${data.nom} enregistré.` : `${data.nom} ajouté.`);
        }}
        onSupprimer={(id) => {
          majImmeubles((liste) => liste.filter((i) => i.id !== id));
          poserCollection("biens", (liste) =>
            liste.map((b) => (b.immeubleId === id ? { ...b, immeubleId: null } : b)),
          );
          setAjouterImm(false);
          setImmEdite(null);
          toastOk("Immeuble supprimé, logements conservés.");
        }}
      />
    </div>
  );
}
