import { Fragment, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Camera, Download, FileText, Search, Trash2, Upload } from "lucide-react";
import { useAuth } from "@/auth/auth-context";
import { retirerDocuments } from "@/data/documents-store";
import { poserCollection, useSession } from "@/data/session";
import { toastOk } from "@/lib/feedback";
import {
  ANNEES_GESTION,
  CONFIG_CATEGORIES_GESTION,
  MOIS_GESTION,
  construireLignesGestion,
  decalerMoisGestion,
  filtrerEtTrierLignesGestion,
  type CategorieGestionDetail,
  type LigneGestion,
} from "./gestion-rows";
import {
  GestionModals,
  telechargerTexteDocument,
  texteApercuLigne,
  type ModaleGestion,
} from "./GestionModals";
import { PageClesBadges, PageCreerEdl } from "./GestionCreationPages";

const BTN_PRIMARY =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#002fa7] px-4 py-2.5 text-[15px] font-bold text-white transition hover:bg-[#00238a] disabled:cursor-not-allowed disabled:opacity-50";
const BTN_GHOST =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[#e3e7f0] bg-white px-4 py-2.5 text-[15px] font-bold text-[#0f172a] transition hover:bg-[#f6f8fd]";
const CTRL_BASE =
  "inline-flex h-9 cursor-pointer items-center justify-center rounded-[9px] border border-[#e3e7f0] bg-white px-3 text-[13px] font-medium text-[#0f172a] transition hover:bg-[#f6f8fd]";
const CTRL_ACTIVE =
  "inline-flex h-9 cursor-pointer items-center justify-center rounded-[9px] border border-[#002fa7] bg-[#002fa7] px-3 text-[13px] font-semibold text-white transition hover:bg-[#00238a]";

/** Bandeau d'aide (.tips de la maquette) : même rendu que l'encart d'aide du hub Gestion. */
export function BandeauAstuceGestion() {
  return (
    <div className="relative z-[5] -mt-9 !mb-5 flex w-full items-center gap-3.5 rounded-[16px] border border-[#e3e6ef] bg-white px-6 py-5 text-left text-sm text-[#646a8a] shadow-[0_8px_24px_rgba(20,30,80,0.06)]">
      <svg viewBox="0 0 24 24" className="size-[30px] shrink-0 text-[#2c45d1]" aria-hidden="true">
        <path
          d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        />
      </svg>
      <span className="min-w-0 flex-1">
        <b className="block text-sm font-semibold text-[#151a33]">
          Aide, tips de fonctionnement et infos divers
        </b>
        <span className="mt-0.5 block text-sm leading-[21px]">
          Ajoutez les diagnostics manquants depuis l’alerte rouge : ils disparaissent dès qu’un
          document est déposé.
        </span>
      </span>
    </div>
  );
}

export function GestionSubPage({
  categorie,
  logementFiltre,
}: {
  categorie: CategorieGestionDetail;
  logementFiltre?: string;
}) {
  const session = useSession();
  const auth = useAuth();
  const config = CONFIG_CATEGORIES_GESTION[categorie];

  const aujourdHuiIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const auteurDefaut = [auth?.prenom, auth?.nom].filter(Boolean).join(" ") || "Gestionnaire";

  const [recherche, setRecherche] = useState(logementFiltre ?? "");
  const [filtresActifs, setFiltresActifs] = useState<string[]>([]);
  const [mois, setMois] = useState<string>("");
  const [annee, setAnnee] = useState<string>(aujourdHuiIso.slice(0, 4) || "2026");
  const [triDate, setTriDate] = useState<1 | -1>(1);
  const [selection, setSelection] = useState<string[]>([]);
  const [masques, setMasques] = useState<Set<string>>(() => new Set());
  const [modale, setModale] = useState<ModaleGestion>(null);

  const toutesLignes = useMemo(
    () => construireLignesGestion(categorie, session, aujourdHuiIso, auteurDefaut, masques),
    [categorie, session, aujourdHuiIso, auteurDefaut, masques],
  );

  const lignes = useMemo(
    () =>
      filtrerEtTrierLignesGestion(
        categorie,
        toutesLignes,
        { recherche, filtresActifs, mois, annee, triDate },
        aujourdHuiIso,
      ),
    [categorie, toutesLignes, recherche, filtresActifs, mois, annee, triDate, aujourdHuiIso],
  );

  const toggleFiltre = (cle: string) => {
    setFiltresActifs((prev) =>
      prev.includes(cle) ? prev.filter((k) => k !== cle) : [...prev, cle],
    );
  };

  const toggleSelect = (id: string) => {
    setSelection((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toutSelectionne = lignes.length > 0 && lignes.every((r) => selection.includes(r.id));

  const toggleSelectAll = () => {
    if (toutSelectionne) {
      setSelection([]);
    } else {
      setSelection(lignes.map((r) => r.id));
    }
  };

  const ouvrirActionCreer = () => {
    if (categorie === "occupants") setModale({ kind: "creer-occupant" });
    else if (categorie === "edl") setModale({ kind: "creer-edl" });
    else if (categorie === "logements") setModale({ kind: "ajout-doc", categorie: "logements" });
    else if (categorie === "prestataires") setModale({ kind: "creer-prestataire" });
    else if (categorie === "proprietaires") setModale({ kind: "creer-proprietaire" });
    else if (categorie === "acces") setModale({ kind: "creer-acces", onglet: "cles" });
  };

  const supprimerLigne = (ligne: LigneGestion) => {
    if (ligne.source.kind === "doc") {
      retirerDocuments([ligne.source.docId]);
    } else if (ligne.source.kind === "edl") {
      const targetId = ligne.source.edlId;
      poserCollection("edl", (liste) => liste.filter((e) => e.id !== targetId));
    } else {
      setMasques((prev) => {
        const next = new Set(prev);
        next.add(ligne.id);
        return next;
      });
    }
    setSelection((prev) => prev.filter((id) => id !== ligne.id));
    toastOk(`${ligne.nom} supprimé de la liste.`);
  };

  const colonnesMilieu: string[] =
    categorie === "prestataires"
      ? ["Prestataire", "Appartement", "Type", "Prestation"]
      : categorie === "logements"
        ? ["Type", "Nom du lieu", "Immeuble"]
        : categorie === "acces"
          ? ["Type", "Logement"]
          : categorie === "edl"
            ? ["Type", "Logement"]
            : [config.colonnePersonne, "Type", "Logement"];

  const colonneExtra =
    categorie === "logements" || categorie === "prestataires"
      ? "Montant"
      : categorie === "acces"
        ? "Photos"
        : null;

  const totalColonnes = 5 + colonnesMilieu.length + (colonneExtra ? 1 : 0);

  const comparerSelection = () => {
    const choisies = lignes.filter((r) => selection.includes(r.id));
    const [a, b] = choisies;
    if (a && b) {
      setModale({ kind: "comparer-edl", lignes: [a, b] });
    }
  };

  if (modale?.kind === "creer-edl") {
    return (
      <PageCreerEdl
        session={session}
        auteur={auteurDefaut}
        aujourdHuiIso={aujourdHuiIso}
        onRetour={() => setModale(null)}
      />
    );
  }
  if (modale?.kind === "creer-acces") {
    return (
      <PageClesBadges
        session={session}
        auteur={auteurDefaut}
        aujourdHuiIso={aujourdHuiIso}
        onRetour={() => setModale(null)}
      />
    );
  }

  return (
    <div className="space-y-3.5 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#0f172a]">
      {/* Bandeau d'aide (.tips) */}
      <BandeauAstuceGestion />

      {/* Barre supérieure (.gtop) */}
      <div
        className={`flex flex-wrap items-center gap-2 rounded-[14px] border border-[#e3e7f0] bg-white px-3.5 py-2.5 ${
          categorie === "occupants"
            ? "max-sm:flex-nowrap max-sm:gap-1.5 max-sm:px-2.5 max-[374px]:gap-1.5! max-[374px]:px-1.5!"
            : ""
        }`}
      >
        <Link
          to="/gestion"
          className={`${BTN_PRIMARY} ${
            categorie === "occupants"
              ? "max-sm:whitespace-nowrap max-sm:px-2.5 max-sm:text-[14px] max-[374px]:px-1.5!"
              : ""
          }`}
        >
          Retour
        </Link>
        <span className="flex-1" />
        <button
          type="button"
          onClick={ouvrirActionCreer}
          className={`${BTN_PRIMARY} ${
            categorie === "occupants"
              ? "max-sm:whitespace-nowrap max-sm:px-2.5 max-sm:text-[14px] max-[374px]:px-1.5!"
              : ""
          }`}
        >
          {config.boutonCreer}
        </button>
        {categorie === "occupants" ? (
          <button
            type="button"
            onClick={() => setModale({ kind: "importer-occupants" })}
            className={`${BTN_GHOST} max-sm:whitespace-nowrap max-sm:px-2.5 max-sm:text-[14px] max-[374px]:px-1.5!`}
          >
            <Upload className="size-4" aria-hidden />
            Importer
          </button>
        ) : null}
      </div>

      {/* En-tête de section (.pagehead) */}
      <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
        <div className="min-w-0">
          <h1 className="m-0 text-[clamp(26px,3vw,34px)] font-bold leading-[1.1] text-[#0f172a]">
            {config.titre}
          </h1>
          <p className="mb-0 mt-1 text-[14px] text-[#667085]">{config.sousTitre}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-[12px] border border-[#e3e7f0] bg-white px-3 text-[#667085] sm:w-[511px]">
            <Search className="size-4 shrink-0 text-[#667085]" aria-hidden />
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Appartement, locataire ou prestataire"
              aria-label="Rechercher"
              className="h-full w-full min-w-0 flex-1 bg-transparent py-[9px] text-[16px] text-[#0f172a] outline-none placeholder:text-[#667085]"
            />
          </label>
          <button
            type="button"
            onClick={() => setModale({ kind: "ajout-doc", categorie })}
            className={BTN_PRIMARY}
          >
            + Ajouter un document
          </button>
        </div>
      </div>

      {/* Panneau filtres + tableau (.panel) */}
      <div className="rounded-[16px] border border-[#e3e7f0] bg-white p-4">
        {/* Barre de filtres (.gfil) */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-label="Mois précédent"
            onClick={() => {
              const next = decalerMoisGestion(annee, mois, -1, aujourdHuiIso);
              setAnnee(next.annee);
              setMois(next.mois);
            }}
            className={CTRL_BASE}
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => {
              setAnnee(aujourdHuiIso.slice(0, 4));
              setMois(aujourdHuiIso.slice(5, 7));
            }}
            className={CTRL_BASE}
          >
            Ce mois
          </button>
          <button
            type="button"
            aria-label="Mois suivant"
            onClick={() => {
              const next = decalerMoisGestion(annee, mois, 1, aujourdHuiIso);
              setAnnee(next.annee);
              setMois(next.mois);
            }}
            className={CTRL_BASE}
          >
            ›
          </button>
          <select
            aria-label="Mois"
            value={mois}
            onChange={(e) => setMois(e.target.value)}
            className={CTRL_BASE}
          >
            {MOIS_GESTION.map((m) => (
              <option key={m.valeur || "all"} value={m.valeur}>
                {m.libelle}
              </option>
            ))}
          </select>
          <select
            aria-label="Année"
            value={annee}
            onChange={(e) => setAnnee(e.target.value)}
            className={CTRL_BASE}
          >
            {ANNEES_GESTION.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          {config.filtres.map((f) => {
            const actif = filtresActifs.includes(f.cle);
            return (
              <button
                key={f.cle}
                type="button"
                aria-pressed={actif}
                onClick={() => toggleFiltre(f.cle)}
                className={actif ? CTRL_ACTIVE : CTRL_BASE}
              >
                {f.libelle}
              </button>
            );
          })}
        </div>

        {/* Barre de comparaison EDL */}
        {categorie === "edl" ? (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px] text-[#667085]">
            <span>Cochez deux documents du même logement puis</span>
            <button
              type="button"
              disabled={selection.length !== 2}
              onClick={comparerSelection}
              className="inline-flex h-8 cursor-pointer items-center justify-center rounded-[8px] bg-[#002fa7] px-3 text-[12.5px] font-semibold text-white transition hover:bg-[#00238a] disabled:cursor-not-allowed disabled:opacity-45"
            >
              Comparer ⇄
            </button>
          </div>
        ) : null}

        {/* Tableau (.gtb) */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-[#e3e7f0] text-[12.5px] font-semibold text-[#344054]">
                <th className="w-8 py-2.5 pl-2 pr-1">
                  {categorie === "edl" ? null : (
                    <input
                      type="checkbox"
                      aria-label="Tout sélectionner"
                      checked={toutSelectionne}
                      onChange={toggleSelectAll}
                    />
                  )}
                </th>
                <th className="px-2 py-2.5 font-semibold">#</th>
                <th className="px-2 py-2.5 font-semibold">Référence</th>
                {colonnesMilieu.map((col) => (
                  <th key={col} className="px-2 py-2.5 font-semibold">
                    {col}
                  </th>
                ))}
                <th className="px-2 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => setTriDate((d) => (d === 1 ? -1 : 1))}
                    className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#344054] hover:text-[#002fa7]"
                  >
                    {categorie === "prestataires" ? "Date de la dernière facture" : "Date"}{" "}
                    {triDate > 0 ? "↓" : "↑"}
                  </button>
                </th>
                <th className="px-2 py-2.5 font-semibold">Modifié par</th>
                {colonneExtra ? (
                  <th
                    className={
                      colonneExtra === "Montant"
                        ? "px-2 py-2.5 text-right font-semibold"
                        : "px-2 py-2.5 font-semibold"
                    }
                  >
                    {colonneExtra}
                  </th>
                ) : null}
                <th className="px-2 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef1f8]">
              {lignes.length === 0 ? (
                <tr>
                  <td colSpan={totalColonnes} className="py-5 pl-2 text-[13.5px] text-[#667085]">
                    Aucun document pour ces filtres.
                  </td>
                </tr>
              ) : (
                lignes.map((r) => (
                  <Fragment key={r.id}>
                    {r.separateurBauxPasses ? (
                      <tr className="bg-[#f8f9fc]">
                        <td
                          colSpan={totalColonnes}
                          className="border-t-2 border-dashed border-[#98a2b3] px-2 py-2 text-[12px] font-medium text-[#667085]"
                        >
                          Baux passés
                        </td>
                      </tr>
                    ) : null}
                    <tr className="hover:bg-[#f8f9fc]">
                      <td className="py-2.5 pl-2 pr-1">
                        <input
                          type="checkbox"
                          aria-label={`Sélectionner ${r.nom}`}
                          checked={selection.includes(r.id)}
                          onChange={() => toggleSelect(r.id)}
                        />
                      </td>
                      <td className="whitespace-nowrap px-2 py-2.5 font-mono text-[11px] text-[#667085]">
                        {r.ref}
                      </td>
                      <td className="px-2 py-2.5">
                        <button
                          type="button"
                          onClick={() => setModale({ kind: "detail-ligne", ligne: r })}
                          className="inline-flex cursor-pointer items-center gap-2 text-left text-[#0f172a] hover:text-[#002fa7]"
                        >
                          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#f2f4fa] text-[#002fa7]">
                            <FileText className="size-3.5" aria-hidden />
                          </span>
                          <span className="font-semibold">{r.nom}</span>
                          {categorie === "edl" && r.who ? (
                            <span className="text-[12.5px] text-[#667085]">· {r.who}</span>
                          ) : null}
                        </button>
                      </td>

                      {categorie === "prestataires" ? (
                        <>
                          <td className="px-2 py-2.5 font-semibold text-[#0f172a]">{r.who}</td>
                          <td className="px-2 py-2.5 text-[12.5px] text-[#344054]">
                            {r.logement ? r.logement.toUpperCase() : "MULTI"}
                          </td>
                          <td className="px-2 py-2.5">
                            <span className="inline-flex rounded-full bg-[#f2f4fa] px-2.5 py-0.5 text-[12px] font-medium text-[#344054]">
                              {r.type}
                            </span>
                          </td>
                          <td className="px-2 py-2.5 text-[#344054]">{r.prestation || "—"}</td>
                        </>
                      ) : categorie === "logements" ? (
                        <>
                          <td className="px-2 py-2.5">
                            <span className="inline-flex rounded-full bg-[#f2f4fa] px-2.5 py-0.5 text-[12px] font-medium text-[#344054]">
                              {r.type}
                            </span>
                          </td>
                          <td className="px-2 py-2.5 text-[#0f172a]">{r.logement}</td>
                          <td className="px-2 py-2.5 text-[#667085]">{r.immeuble || "—"}</td>
                        </>
                      ) : categorie === "acces" || categorie === "edl" ? (
                        <>
                          <td className="px-2 py-2.5">
                            <span className="inline-flex rounded-full bg-[#f2f4fa] px-2.5 py-0.5 text-[12px] font-medium text-[#344054]">
                              {r.type}
                            </span>
                          </td>
                          <td className="px-2 py-2.5 text-[#0f172a]">{r.logement}</td>
                        </>
                      ) : (
                        <>
                          <td className="px-2 py-2.5 font-semibold text-[#0f172a]">
                            {r.who || "—"}
                          </td>
                          <td className="px-2 py-2.5">
                            <span className="inline-flex rounded-full bg-[#f2f4fa] px-2.5 py-0.5 text-[12px] font-medium text-[#344054]">
                              {r.type}
                            </span>
                          </td>
                          <td className="px-2 py-2.5 text-[#0f172a]">{r.logement}</td>
                        </>
                      )}

                      <td className="whitespace-nowrap px-2 py-2.5 text-[#344054]">
                        {r.dateAffiche}
                      </td>
                      <td className="px-2 py-2.5 text-[#344054]">{r.modifiePar}</td>

                      {categorie === "logements" || categorie === "prestataires" ? (
                        <td className="whitespace-nowrap px-2 py-2.5 text-right font-medium text-[#0f172a]">
                          {r.montant != null ? `${r.montant.toLocaleString("fr-FR")} €` : "—"}
                        </td>
                      ) : categorie === "acces" ? (
                        <td className="whitespace-nowrap px-2 py-2.5 text-[#344054]">
                          {r.photos && r.photos > 0 ? (
                            <span className="inline-flex items-center gap-1">
                              {r.photos}
                              <Camera className="size-3.5 text-[#667085]" aria-hidden />
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      ) : null}

                      <td className="px-2 py-2.5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Télécharger ${r.nom}`}
                            title="Télécharger"
                            onClick={() =>
                              telechargerTexteDocument(
                                `${r.nom.replace(/[^\wÀ-ÿ]+/g, "_")}.txt`,
                                texteApercuLigne(r, session),
                              )
                            }
                            className="grid size-8 cursor-pointer place-items-center rounded-[8px] text-[#475467] hover:bg-[#f2f4fa] hover:text-[#002fa7]"
                          >
                            <Download className="size-4" aria-hidden />
                          </button>
                          <button
                            type="button"
                            aria-label={`Supprimer ${r.nom}`}
                            title="Supprimer"
                            onClick={() => supprimerLigne(r)}
                            className="grid size-8 cursor-pointer place-items-center rounded-[8px] text-[#475467] hover:bg-[#fdecec] hover:text-[#d9442f]"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pied de tableau maquette */}
        <p className="mb-0 mt-2.5 text-[12px] text-[#667085]">
          {lignes.length} document{lignes.length > 1 ? "s" : ""}
        </p>
      </div>

      <GestionModals
        modale={modale}
        onClose={() => setModale(null)}
        onOpen={setModale}
        session={session}
        auteur={auteurDefaut}
        aujourdHuiIso={aujourdHuiIso}
      />
    </div>
  );
}
