import { Link } from "@tanstack/react-router";
import { Copy, FileText, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ModeleDoc } from "@/data/documents-mo1";
import { idNouveau, poserCollection, useSession } from "@/data/session";
import { confirmer, telechargerPdf, toastOk } from "@/lib/feedback";

const MOIS_FR = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];
const MOIS_INDEX: Record<string, number> = {
  jan: 0,
  janv: 0,
  fev: 1,
  fév: 1,
  fevr: 1,
  févr: 1,
  mar: 2,
  mars: 2,
  avr: 3,
  mai: 4,
  juin: 5,
  juil: 6,
  jul: 6,
  aou: 7,
  août: 7,
  sep: 8,
  sept: 8,
  oct: 9,
  nov: 10,
  dec: 11,
  déc: 11,
};

/** « 08 Fév 2026 » ou « 08 févr. 2026 » → « 08 février 2026 » (mois français complet, maquette). */
function formaterDateModele(valeur: string | undefined): string {
  const v = (valeur ?? "").trim();
  if (!v) return "—";
  const fmt = (j: number, mois: number, a: number) =>
    `${String(j).padStart(2, "0")} ${MOIS_FR[mois]} ${a}`;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (iso) return fmt(Number(iso[3]), Number(iso[2]) - 1, Number(iso[1]));
  const mot = /^(\d{1,2})\s+([^\s\d]+)\s+(\d{4})$/.exec(v);
  if (mot) {
    const cle = mot[2]!.toLowerCase().replace(/\.$/, "");
    const mois = MOIS_INDEX[cle];
    if (mois != null) return fmt(Number(mot[1]), mois, Number(mot[3]));
  }
  return v;
}

const CATEGORIES = ["Général", "Locataires", "Voyageurs", "Prestataires", "Propriétaires"];
const TYPES = [
  "Contrat",
  "Bail",
  "Attestation",
  "État des lieux",
  "Facture",
  "Quittance",
  "Appel de loyer",
  "Relance",
  "Devis",
  "Rapport",
  "Autre",
];

function contexteUtilisation(m: ModeleDoc): string {
  const nom = m.designation.toLowerCase();
  if (m.type === "Bail") return "Réservations · bail";
  if (nom.includes("mandant") || nom.includes("mandat")) return "Patrimoine · mandat de gestion";
  if (nom.includes("assurance")) return "Gestion · documents logements";
  if (nom.includes("état des lieux") && nom.includes("sortie")) return "Réservations · check-out";
  if (nom.includes("état des lieux")) return "Réservations · check-in";
  if (nom.includes("inventaire")) return "Réservations · état des lieux";
  if (nom.includes("quittance")) return "Réservations · Éditer quittance";
  if (nom.includes("facture") && nom.includes("séjour")) return "Réservations · Éditer facture";
  if (m.type === "Facture") return "Upsells · facturation";
  if (m.type === "Devis") return "Prestations · devis";
  if (m.type === "Contrat" && m.categorie === "Prestataires") return "Market Place · prestataires";
  if (m.type === "Contrat" && m.categorie === "Voyageurs") return "Réservations · séjour";
  if (nom.includes("charges")) return "Fiche logement · bail";
  if (nom.includes("relevé de gestion")) return "Analyse · relevé mensuel";
  if (nom.includes("caution")) return "Réservations · remboursement";
  if (nom.includes("caf") || nom.includes("loyer")) return "Réservations · bail";
  return `${m.categorie} · ${m.type.toLowerCase()}`;
}

function contenuModele(m: ModeleDoc, utiliseDans: string) {
  return [
    `Modèle Hücasa — ${m.designation}`,
    `Référence : ${m.reference}`,
    `Type : ${m.type}`,
    `Catégorie : ${m.categorie}`,
    `Utilisé dans : ${utiliseDans}`,
    `Dernière mise à jour : ${formaterDateModele(m.derniere)}`,
    "",
    "Corps du modèle personnalisable (variables automatiques : [Nom du logement], [Prénom du voyageur], [Date d'arrivée], [Date de départ]).",
  ].join("\n");
}

const CLE_USAGES = "hublify.modeles.usages.v1";

function lireUsages(): Record<string, string> {
  if (typeof localStorage === "undefined") return {};
  try {
    const brut = localStorage.getItem(CLE_USAGES);
    if (!brut) return {};
    const parsed = JSON.parse(brut) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

function sauverUsages(usages: Record<string, string>) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(CLE_USAGES, JSON.stringify(usages));
  } catch {
    // Stockage local indisponible.
  }
}

export function ModelesApp() {
  const session = useSession();
  const modeles = session.modeles;
  const setModeles = (maj: (liste: ModeleDoc[]) => ModeleDoc[]) => poserCollection("modeles", maj);

  const [recherche, setRecherche] = useState("");
  const [triAsc, setTriAsc] = useState(true);
  const [usages, setUsages] = useState<Record<string, string>>(() => lireUsages());
  const [formOuvert, setFormOuvert] = useState(false);
  const [edition, setEdition] = useState<ModeleDoc | null>(null);
  const [apercu, setApercu] = useState<ModeleDoc | null>(null);
  const [creationDoc, setCreationDoc] = useState<ModeleDoc | null>(null);
  const [designation, setDesignation] = useState("");
  const [typeDoc, setTypeDoc] = useState("Contrat");
  const [categorieDoc, setCategorieDoc] = useState("Général");
  const [utiliseDans, setUtiliseDans] = useState("");
  const [erreur, setErreur] = useState("");

  const nbLogements = session.biens.length;

  const usageDe = (m: ModeleDoc) => usages[m.id] || contexteUtilisation(m);

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    const filtres = q
      ? modeles.filter((m) => {
          const u = usages[m.id] || contexteUtilisation(m);
          return [m.designation, m.reference, m.type, m.categorie, u]
            .join(" ")
            .toLowerCase()
            .includes(q);
        })
      : modeles;
    return [...filtres].sort(
      (a, b) => (triAsc ? 1 : -1) * a.designation.localeCompare(b.designation, "fr"),
    );
  }, [modeles, recherche, triAsc, usages]);

  const ouvrirForm = (modele: ModeleDoc | null) => {
    setErreur("");
    setEdition(modele);
    if (modele) {
      setDesignation(modele.designation);
      setTypeDoc(modele.type);
      setCategorieDoc(modele.categorie);
      setUtiliseDans(usageDe(modele));
    } else {
      setDesignation("");
      setTypeDoc("Contrat");
      setCategorieDoc("Général");
      setUtiliseDans("");
    }
    setFormOuvert(true);
  };

  const enregistrerForm = (e: React.FormEvent) => {
    e.preventDefault();
    const nom = designation.trim();
    if (!nom) {
      setErreur("Indiquez une désignation pour ce modèle.");
      return;
    }
    const aujourdHui = new Date().toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    if (edition) {
      setModeles((liste) =>
        liste.map((m) =>
          m.id === edition.id
            ? {
                ...m,
                designation: nom,
                type: typeDoc,
                categorie: categorieDoc,
                derniere: aujourdHui,
              }
            : m,
        ),
      );
      if (utiliseDans.trim()) {
        setUsages((prev) => {
          const next = { ...prev, [edition.id]: utiliseDans.trim() };
          sauverUsages(next);
          return next;
        });
      }
      toastOk("Modèle mis à jour.");
    } else {
      const id = idNouveau("md");
      const ref = `MOD-${String(modeles.length + 1).padStart(3, "0")}`;
      const nouveau: ModeleDoc = {
        id,
        designation: nom,
        type: typeDoc,
        categorie: categorieDoc,
        derniere: aujourdHui,
        utilisations: 0,
        reference: ref,
        favori: false,
      };
      setModeles((liste) => [nouveau, ...liste]);
      if (utiliseDans.trim()) {
        setUsages((prev) => {
          const next = { ...prev, [id]: utiliseDans.trim() };
          sauverUsages(next);
          return next;
        });
      }
      toastOk("Modèle ajouté.");
    }
    setFormOuvert(false);
  };

  const dupliquer = (m: ModeleDoc) => {
    const id = idNouveau("md");
    const copie: ModeleDoc = {
      ...m,
      id,
      designation: `${m.designation} (copie)`,
      reference: `DUP-${m.reference}`,
      utilisations: 0,
    };
    setModeles((liste) => [copie, ...liste]);
    toastOk("Modèle dupliqué.");
  };

  const supprimer = (m: ModeleDoc) => {
    if (!confirmer(`Supprimer le modèle « ${m.designation} » ?`)) return;
    setModeles((liste) => liste.filter((x) => x.id !== m.id));
    if (apercu?.id === m.id) setApercu(null);
    toastOk("Modèle supprimé.");
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] font-bold leading-tight text-[#151a33]">
            Outils - Modèle de documents
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#646a8a]">
            Tous les documents utilisés dans votre espace sur la plateforme, vous pouvez les
            personnaliser ici.
          </p>
        </div>

        <div className="flex w-full flex-col items-start gap-2.5 sm:w-auto sm:flex-row sm:items-center">
          <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-[12px] border border-[#e3e6ef] bg-white px-3 sm:w-[280px]">
            <Search className="size-4 shrink-0 text-[#646a8a]" aria-hidden />
            <span className="sr-only">Rechercher un modèle</span>
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Contrat, attestation…"
              aria-label="Rechercher un modèle de document"
              className="h-full w-full min-w-0 bg-transparent text-sm text-[#151a33] outline-none placeholder:text-[#646a8a]"
            />
          </label>
          <button
            type="button"
            onClick={() => ouvrirForm(null)}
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
        <OngletsOutilsNav actif="modeles" />

        <div className="mt-4 overflow-x-auto">
          <table className="otb-stack w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e3e6ef] text-xs font-bold text-[#151a33]">
                <th className="py-2.5 pr-3">Référence</th>
                <th className="px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => setTriAsc((prev) => !prev)}
                    className="inline-flex cursor-pointer items-center gap-1 font-bold text-[#151a33] hover:text-[#002fa7]"
                  >
                    Désignation {triAsc ? "↑" : "↓"}
                  </button>
                </th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5">Catégorie</th>
                <th className="px-3 py-2.5">Aperçu</th>
                <th className="px-3 py-2.5">Utilisé dans</th>
                <th className="px-3 py-2.5">Dernière mise à jour</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f6]">
              {visibles.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-[#646a8a]">
                    Aucun modèle de document trouvé.
                  </td>
                </tr>
              ) : (
                visibles.map((m) => (
                  <tr key={m.id} className="hover:bg-[#f7f8fc]">
                    <td
                      data-l="Référence"
                      className="whitespace-nowrap py-3 pr-3 font-mono text-xs text-[#646a8a]"
                    >
                      {m.reference}
                    </td>
                    <td data-l="Désignation" className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <FileText className="size-4 shrink-0 text-[#646a8a]" aria-hidden />
                        <span className="font-bold text-[#151a33]">{m.designation}</span>
                      </div>
                    </td>
                    <td data-l="Type" className="whitespace-nowrap px-3 py-3">
                      <span className="inline-flex items-center rounded-full border border-[#e3e6ef] bg-[#f7f8fc] px-2.5 py-0.5 text-xs font-medium text-[#151a33]">
                        {m.type}
                      </span>
                    </td>
                    <td
                      data-l="Catégorie"
                      className="whitespace-nowrap px-3 py-3 text-xs text-[#151a33]"
                    >
                      {m.categorie}
                    </td>
                    <td data-l="Aperçu" className="whitespace-nowrap px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setApercu(m)}
                          className="inline-flex h-8 cursor-pointer items-center rounded-[8px] border border-[#e3e6ef] bg-white px-3 text-xs font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
                        >
                          Aperçu
                        </button>
                        {m.type === "Bail" ? (
                          <Link
                            to="/outils/baux"
                            className="inline-flex h-8 items-center rounded-[8px] bg-[#002fa7] px-3 text-xs font-semibold text-white hover:bg-[#002382]"
                          >
                            Créer
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCreationDoc(m)}
                            className="inline-flex h-8 cursor-pointer items-center rounded-[8px] bg-[#002fa7] px-3 text-xs font-semibold text-white hover:bg-[#002382]"
                          >
                            Créer
                          </button>
                        )}
                      </div>
                    </td>
                    <td data-l="Utilisé dans" className="px-3 py-3 text-xs text-[#646a8a]">
                      {m.type === "Bail" ? (
                        <span>
                          {nbLogements} logement{nbLogements > 1 ? "s" : ""} attribué
                          {nbLogements > 1 ? "s" : ""} ·{" "}
                          <Link
                            to="/outils/baux"
                            className="font-semibold text-[#002fa7] hover:underline"
                          >
                            Attribuer
                          </Link>
                        </span>
                      ) : (
                        usageDe(m)
                      )}
                    </td>
                    <td
                      data-l="Dernière mise à jour"
                      className="whitespace-nowrap px-3 py-3 text-xs text-[#646a8a]"
                    >
                      {formaterDateModele(m.derniere)}
                    </td>
                    <td data-l="Actions" className="py-3 pl-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => ouvrirForm(m)}
                          aria-label="Modifier"
                          title="Modifier"
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-[#e3e6ef] bg-white text-[#151a33] hover:bg-[#f0f3fc]"
                        >
                          <Pencil className="size-3.5" aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => dupliquer(m)}
                          aria-label="Dupliquer"
                          title="Dupliquer"
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-[#e3e6ef] bg-white text-[#151a33] hover:bg-[#f0f3fc]"
                        >
                          <Copy className="size-3.5" aria-hidden />
                        </button>
                        <button
                          type="button"
                          onClick={() => supprimer(m)}
                          aria-label="Supprimer"
                          title="Supprimer"
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-[#e3e6ef] bg-white text-[#dc2626] hover:bg-[#fef2f2]"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modale Ajouter / Modifier un modèle (maquette mdFormHTML) */}
      <Dialog open={formOuvert} onOpenChange={setFormOuvert}>
        <DialogContent className="max-w-lg rounded-2xl bg-white p-6">
          <DialogTitle className="text-lg font-bold text-[#151a33]">
            {edition ? "Modifier le modèle" : "Ajouter un modèle de document"}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#646a8a]">
            {edition ? edition.reference : "Personnalisez les métadonnées de votre modèle."}
          </DialogDescription>

          <form onSubmit={enregistrerForm} noValidate className="mt-3 space-y-3">
            <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
              <span>Désignation</span>
              <input
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="ex. Attestation de loyer"
                className="h-10 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
                <span>Type</span>
                <select
                  value={typeDoc}
                  onChange={(e) => setTypeDoc(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                >
                  {TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
                <span>Catégorie</span>
                <select
                  value={categorieDoc}
                  onChange={(e) => setCategorieDoc(e.target.value)}
                  className="h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1 text-xs font-semibold text-[#151a33]">
              <span>Utilisé dans</span>
              <input
                value={utiliseDans}
                onChange={(e) => setUtiliseDans(e.target.value)}
                placeholder="ex. Réservations · bail"
                className="h-10 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm font-normal outline-none focus:border-[#002fa7]"
              />
            </label>

            {erreur ? <p className="text-xs font-semibold text-[#dc2626]">{erreur}</p> : null}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormOuvert(false)}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] bg-[#002fa7] px-5 text-sm font-semibold text-white hover:bg-[#002382]"
              >
                {edition ? "Enregistrer" : "Ajouter"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modale Aperçu modèle */}
      <Dialog open={apercu !== null} onOpenChange={(o) => !o && setApercu(null)}>
        <DialogContent className="max-w-lg rounded-2xl bg-white p-6">
          <DialogTitle className="text-lg font-bold text-[#151a33]">
            {apercu ? apercu.designation : "Aperçu"}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#646a8a]">
            {apercu ? `${apercu.reference} · ${apercu.type} · ${apercu.categorie}` : ""}
          </DialogDescription>
          {apercu ? (
            <pre className="mt-3 max-h-[55vh] overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#e3e6ef] bg-[#f7f8fc] p-4 font-sans text-xs leading-relaxed text-[#151a33]">
              {contenuModele(apercu, usageDe(apercu))}
            </pre>
          ) : null}
          <div className="mt-3 flex justify-end gap-2">
            {apercu ? (
              <button
                type="button"
                onClick={() => {
                  telechargerPdf(
                    `${apercu.reference.toLowerCase()}.pdf`,
                    contenuModele(apercu, usageDe(apercu)).split("\n"),
                  );
                }}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
              >
                Télécharger PDF
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setApercu(null)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] bg-[#002fa7] px-5 text-sm font-semibold text-white hover:bg-[#002382]"
            >
              Fermer
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modale Créer un document depuis le modèle */}
      <Dialog open={creationDoc !== null} onOpenChange={(o) => !o && setCreationDoc(null)}>
        <DialogContent className="max-w-lg rounded-2xl bg-white p-6">
          <DialogTitle className="text-lg font-bold text-[#151a33]">
            {creationDoc ? `Créer · ${creationDoc.designation}` : "Créer un document"}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#646a8a]">
            Générez un document prêt à l&rsquo;envoi à partir de ce modèle.
          </DialogDescription>
          {creationDoc ? (
            <div className="mt-3 space-y-3 text-xs text-[#646a8a]">
              <p>
                Modèle sélectionné : <b className="text-[#151a33]">{creationDoc.designation}</b> (
                {creationDoc.reference})
              </p>
              <p>
                Contexte : <b className="text-[#151a33]">{usageDe(creationDoc)}</b>
              </p>
            </div>
          ) : null}
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreationDoc(null)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
            >
              Annuler
            </button>
            {creationDoc ? (
              <button
                type="button"
                onClick={() => {
                  telechargerPdf(
                    `${creationDoc.reference.toLowerCase()}-genere.pdf`,
                    contenuModele(creationDoc, usageDe(creationDoc)).split("\n"),
                  );
                  toastOk(`Document généré à partir de « ${creationDoc.designation} ».`);
                  setCreationDoc(null);
                }}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] bg-[#002fa7] px-5 text-sm font-semibold text-white hover:bg-[#002382]"
              >
                Générer le PDF
              </button>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
