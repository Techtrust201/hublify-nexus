import {
  Copy,
  Download,
  Eye,
  FileText,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BadgeType, BtnNavy, BtnOutline, Champ, Chip } from "@/components/documents/ui";
import { Switch } from "@/components/ui/switch";
import { ScrollHint } from "@/components/layout/ScrollHint";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { type ModeleDoc } from "@/data/documents-mo1";
import { idNouveau, poserCollection, useSession } from "@/data/session";
import { confirmer, telechargerDemo, telechargerPdf, toastErreur, toastOk } from "@/lib/feedback";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { cn } from "@/lib/utils";

const CATEGORIES = ["Tous", "Général", "Locataires", "Voyageurs", "Prestataires", "Propriétaires"];
const TYPES = [
  "Facture",
  "Devis",
  "Quittance",
  "Bail",
  "Contrat",
  "Avis échéance",
  "Attestation",
  "État des lieux",
  "Autre",
];

function contenuModele(m: ModeleDoc) {
  return [
    `Modèle Hücasa — ${m.designation}`,
    `Type : ${m.type}`,
    `Catégorie : ${m.categorie}`,
    `Référence : ${m.reference}`,
    `Dernière utilisation : ${m.derniere}`,
    `Utilisations : ${m.utilisations}`,
    "",
    "Corps du modèle (à personnaliser à chaque génération).",
  ].join("\n");
}

export function ModelesApp() {
  const [recherche, setRecherche] = useState("");
  const [categorie, setCategorie] = useState("Tous");
  const [cartes, setCartes] = useState(false);
  const [formOuvert, setFormOuvert] = useState(false);
  const [edition, setEdition] = useState<ModeleDoc | null>(null);
  const [apercu, setApercu] = useState<ModeleDoc | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const modeles = useSession().modeles;
  const setModeles = (maj: (liste: ModeleDoc[]) => ModeleDoc[]) => poserCollection("modeles", maj);

  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) setCartes(true);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [categorie, recherche]);

  const list = useMemo(() => {
    let rows = modeles;
    if (categorie !== "Tous") rows = rows.filter((m) => m.categorie === categorie);
    const q = recherche.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (m) =>
          m.designation.toLowerCase().includes(q) ||
          m.reference.toLowerCase().includes(q) ||
          m.type.toLowerCase().includes(q),
      );
    }
    return rows;
  }, [modeles, categorie, recherche]);

  const favoris = modeles.filter((m) => m.favori);
  const parPage = 10;
  const pages = Math.max(1, Math.ceil(list.length / parPage));
  const pageSure = Math.min(page, pages);
  const pageListe = list.slice((pageSure - 1) * parPage, pageSure * parPage);

  const extraireTableau = () => {
    const source = selection.length ? modeles.filter((m) => selection.includes(m.id)) : list;
    const lignes = [
      "Designation;Type;Categorie;Reference;Utilisations",
      ...source.map(
        (m) => `${m.designation};${m.type};${m.categorie};${m.reference};${m.utilisations}`,
      ),
    ];
    telechargerDemo("modeles-hucasa.csv", lignes.join("\n"));
  };

  const ouvrirCreation = () => {
    setEdition(null);
    setFormOuvert(true);
  };

  const ouvrirEdition = (m: ModeleDoc) => {
    setEdition(m);
    setFormOuvert(true);
    setApercu(null);
  };

  const telecharger = (m: ModeleDoc) => {
    const lignes = contenuModele(m).split("\n");
    void telechargerPdf(m.designation, lignes, {
      identifiant: m.reference,
      extra: [`Type : Modèle`, ...lignes],
    });
  };

  const dupliquer = (m: ModeleDoc) => {
    const copie: ModeleDoc = {
      ...m,
      id: idNouveau("m"),
      designation: `${m.designation} (copie)`,
      reference: `INV-${Math.floor(1030 + Math.random() * 90)}`,
      utilisations: 0,
      derniere: "—",
      favori: false,
    };
    setModeles((prev) => [copie, ...prev]);
    toastOk("Modèle dupliqué.");
    setApercu(copie);
  };

  const supprimerIds = async (ids: string[]) => {
    if (ids.length === 0) return;
    const ok = await confirmer({
      titre: ids.length > 1 ? `Retirer ${ids.length} modèles ?` : "Retirer ce modèle ?",
      description: "Le modèle ne sera plus proposé à la génération de documents.",
      libelleConfirmer: "Retirer",
      danger: true,
    });
    if (!ok) return;
    setModeles((prev) => prev.filter((m) => !ids.includes(m.id)));
    setSelection((s) => s.filter((id) => !ids.includes(id)));
    setApercu((a) => (a && ids.includes(a.id) ? null : a));
    toastOk(ids.length > 1 ? `${ids.length} modèles retirés.` : "Modèle retiré.");
  };

  const basculerFavori = (m: ModeleDoc) => {
    setModeles((prev) => prev.map((x) => (x.id === m.id ? { ...x, favori: !x.favori } : x)));
    setApercu((a) => (a && a.id === m.id ? { ...a, favori: !a.favori } : a));
    toastOk(m.favori ? "Retiré des favoris." : "Ajouté aux favoris.");
  };

  const enregistrerModele = (m: ModeleDoc) => {
    setModeles((prev) => {
      const i = prev.findIndex((x) => x.id === m.id);
      if (i >= 0) return prev.map((x) => (x.id === m.id ? m : x));
      return [m, ...prev];
    });
    toastOk(edition ? "Modèle mis à jour." : "Modèle créé.");
  };

  const toggleSel = (id: string) =>
    setSelection((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const uniqueSelection =
    selection.length === 1 ? modeles.find((m) => m.id === selection[0]) : undefined;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
            Outils - Modèles de documents
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#646a8a]">
            Créez et gérez vos modèles de factures, devis, quittances, baux et tout document relatif
            à la gestion locative.
          </p>
        </div>
        <button
          type="button"
          onClick={ouvrirCreation}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
        >
          <Plus className="size-4" /> Créer un nouveau document
        </button>
      </header>

      <section className="rounded-2xl border border-[#e3e6ef] bg-white p-4 sm:p-5">
        <OngletsOutilsNav actif="modeles" />
        <div className="mt-4 space-y-6">
          <label className="flex h-[46px] items-center gap-3 rounded-[10px] border border-[#e3e6ef] bg-white px-4">
            <Search className="size-4 text-[#646a8a]" />
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher un modèle ou un document…"
              className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#646a8a]"
            />
          </label>

          <section>
            <p className="mb-2 flex items-center gap-2 text-sm text-[#151a33]">
              <Star className="size-3.5 fill-[#002fa7] text-[#151a33]" />
              Favoris
              <span className="rounded bg-[#f7f8fc] px-1.5 text-xs text-[#646a8a]">
                {favoris.length}
              </span>
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              {favoris.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center gap-2 rounded-[10px] border border-[#e3e6ef] bg-white pr-2"
                >
                  <button
                    type="button"
                    onClick={() => setApercu(m)}
                    className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-[8px] bg-[#f7f8fc]">
                      <FileText className="size-3.5 text-[#151a33]" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs text-[#151a33]">{m.designation}</span>
                      <span className="block text-[10px] text-[#646a8a]">
                        {m.type} · {m.reference}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => basculerFavori(m)}
                    aria-label={`Retirer ${m.designation} des favoris`}
                    className="flex size-11 shrink-0 items-center justify-center rounded-[10px] text-[#151a33] md:size-8"
                  >
                    <Star className="size-3.5 fill-[#002fa7] text-[#151a33]" />
                  </button>
                </div>
              ))}
              {favoris.length === 0 && (
                <p className="text-xs text-[#646a8a]">
                  Marquez un modèle d'une étoile pour le retrouver ici.
                </p>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-[#e3e6ef] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e3e6ef] px-4 py-3">
              <div className="flex flex-wrap gap-1">
                {CATEGORIES.map((c) => (
                  <Chip key={c} actif={categorie === c} onClick={() => setCategorie(c)}>
                    {c}
                  </Chip>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <BtnOutline onClick={ouvrirCreation}>
                  <Plus className="size-3" /> Ajouter
                </BtnOutline>
                {selection.length > 0 && (
                  <BtnOutline
                    disabled={!uniqueSelection}
                    onClick={() => uniqueSelection && ouvrirEdition(uniqueSelection)}
                  >
                    <Pencil className="size-3" /> Modifier
                  </BtnOutline>
                )}
                {selection.length > 0 && (
                  <BtnOutline onClick={() => supprimerIds(selection)}>
                    <Trash2 className="size-3" /> Supprimer
                  </BtnOutline>
                )}
                <BtnOutline onClick={extraireTableau}>
                  <Download className="size-3" /> Télécharger modèle
                </BtnOutline>
                <button
                  type="button"
                  onClick={() => setCartes((v) => !v)}
                  className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-[#e3e6ef] text-[#151a33] md:size-8"
                  aria-label={cartes ? "Vue liste" : "Vue cartes"}
                >
                  {cartes ? <List className="size-3.5" /> : <LayoutGrid className="size-3.5" />}
                </button>
              </div>
            </div>

            <div
              className={cn("grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3", !cartes && "md:hidden")}
            >
              {pageListe.map((m) => (
                <article
                  key={m.id}
                  className={cn(
                    "rounded-[10px] border bg-white p-4",
                    selection.includes(m.id) ? "border-ink" : "border-[#e3e6ef]",
                  )}
                >
                  <div className="flex items-start justify-between">
                    <span className="flex size-8 items-center justify-center rounded-[8px] bg-[#f7f8fc]">
                      <FileText className="size-3.5 text-[#151a33]" />
                    </span>
                    <label className="-my-1 flex min-h-11 min-w-11 items-center justify-end md:my-0 md:min-h-0 md:min-w-0">
                      <input
                        type="checkbox"
                        checked={selection.includes(m.id)}
                        onChange={() => toggleSel(m.id)}
                        aria-label={`Sélectionner ${m.designation}`}
                      />
                    </label>
                  </div>
                  <p className="mt-3 text-sm text-[#151a33]">{m.designation}</p>
                  <p className="mt-1 text-xs text-[#646a8a]">
                    {m.type} · {m.categorie}
                  </p>
                  <p className="mt-1 text-xs text-[#646a8a]">
                    {m.derniere} · {m.utilisations} utilisations
                  </p>
                  <ActionsModele
                    modele={m}
                    onApercu={() => setApercu(m)}
                    onFavori={() => basculerFavori(m)}
                    onTelecharger={() => telecharger(m)}
                    onDupliquer={() => dupliquer(m)}
                    onSupprimer={() => supprimerIds([m.id])}
                  />
                </article>
              ))}
              {pageListe.length === 0 && (
                <p className="py-10 text-center text-sm text-[#646a8a] sm:col-span-2 lg:col-span-3">
                  Aucun modèle pour cette recherche.
                </p>
              )}
            </div>
            {!cartes && (
              <ScrollHint className="hidden md:block">
                <table className="w-full min-w-[620px] text-left text-xs">
                  <thead className="border-b border-[#e3e6ef] text-[#646a8a]">
                    <tr>
                      <th className="w-12 px-4 py-4" />
                      <th className="px-2 py-4 text-[11px] font-medium tracking-wide">
                        DÉSIGNATION
                      </th>
                      <th className="px-2 py-4 text-[11px] font-medium tracking-wide">TYPE</th>
                      <th className="px-2 py-4 text-[11px] font-medium tracking-wide">CATÉGORIE</th>
                      <th className="max-w-[5.5rem] px-2 py-4 text-[11px] font-medium leading-4">
                        Dernière utilisation
                      </th>
                      <th className="hidden px-2 py-4 text-center text-[11px] font-medium tracking-wide xl:table-cell">
                        Utilisations
                      </th>
                      <th className="hidden px-2 py-4 text-[11px] font-medium tracking-wide xl:table-cell">
                        RÉFÉRENCE
                      </th>
                      <th className="px-2 py-4 text-right text-[11px] font-medium tracking-wide">
                        ACTIONS
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageListe.map((m) => (
                      <tr key={m.id} className="border-b border-[#e3e6ef] last:border-b-0">
                        <td className="px-4 py-3">
                          <label className="flex min-h-11 items-center md:min-h-0">
                            <input
                              type="checkbox"
                              checked={selection.includes(m.id)}
                              onChange={() => toggleSel(m.id)}
                              aria-label={`Sélectionner ${m.designation}`}
                            />
                          </label>
                        </td>
                        <td className="px-2 py-3">
                          <button
                            type="button"
                            onClick={() => setApercu(m)}
                            className="inline-flex min-h-11 items-center gap-2 text-sm text-[#151a33] md:min-h-0"
                          >
                            {m.favori ? (
                              <Star
                                className="size-3 shrink-0 fill-[#002fa7] text-[#151a33]"
                                aria-hidden
                              />
                            ) : null}
                            <span className="flex size-7 items-center justify-center rounded-[8px] bg-[#f7f8fc]">
                              <FileText className="size-3.5 text-[#151a33]" />
                            </span>
                            {m.designation}
                          </button>
                        </td>
                        <td className="px-2 py-3">
                          <BadgeType>{m.type}</BadgeType>
                        </td>
                        <td className="px-2 py-3 text-[#151a33]">{m.categorie}</td>
                        <td className="whitespace-nowrap px-2 py-3 text-[#151a33]">{m.derniere}</td>
                        <td className="hidden px-2 py-3 text-center text-[#151a33] xl:table-cell">
                          {m.utilisations}
                        </td>
                        <td className="hidden px-2 py-3 text-[#151a33] xl:table-cell">
                          {m.reference}
                        </td>
                        <td className="px-2 py-3">
                          <ActionsModele
                            modele={m}
                            compact
                            onApercu={() => setApercu(m)}
                            onFavori={() => basculerFavori(m)}
                            onTelecharger={() => telecharger(m)}
                            onDupliquer={() => dupliquer(m)}
                            onSupprimer={() => supprimerIds([m.id])}
                          />
                        </td>
                      </tr>
                    ))}
                    {pageListe.length === 0 && (
                      <tr>
                        <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#646a8a]">
                          Aucun modèle pour cette recherche.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </ScrollHint>
            )}
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e3e6ef] px-4 py-3 text-xs text-[#646a8a]">
              <span>
                {list.length} modèle{list.length > 1 ? "s" : ""}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={extraireTableau}
                  className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2 text-[#151a33] hover:bg-[#f7f8fc]"
                >
                  <Download className="size-3" /> Extraire le tableau
                </button>
                <button
                  type="button"
                  aria-label="Page précédente"
                  disabled={pageSure <= 1}
                  onClick={() => setPage(pageSure - 1)}
                  className="flex size-8 items-center justify-center rounded-full border border-[#e3e6ef] disabled:opacity-40"
                >
                  ‹
                </button>
                {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Page ${n}`}
                    aria-current={n === pageSure ? "page" : undefined}
                    onClick={() => setPage(n)}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-full text-xs",
                      n === pageSure ? "bg-[#002fa7] text-white" : "text-[#151a33]",
                    )}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="Page suivante"
                  disabled={pageSure >= pages}
                  onClick={() => setPage(pageSure + 1)}
                  className="flex size-8 items-center justify-center rounded-full border border-[#e3e6ef] disabled:opacity-40"
                >
                  ›
                </button>
              </div>
            </footer>
          </section>
        </div>
      </section>

      <CreateModeleDialog
        ouvert={formOuvert}
        edition={edition}
        onClose={() => {
          setFormOuvert(false);
          setEdition(null);
        }}
        onEnregistrer={enregistrerModele}
      />
      <PreviewModeleDialog
        modele={apercu}
        onClose={() => setApercu(null)}
        onTelecharger={() => apercu && telecharger(apercu)}
        onDupliquer={() => apercu && dupliquer(apercu)}
      />
    </div>
  );
}

function ActionsModele({
  modele,
  compact,
  onApercu,
  onFavori,
  onTelecharger,
  onDupliquer,
  onSupprimer,
}: {
  modele: ModeleDoc;
  compact?: boolean;
  onApercu: () => void;
  onFavori: () => void;
  onTelecharger: () => void;
  onDupliquer: () => void;
  onSupprimer: () => void;
}) {
  return (
    <div className={cn("flex gap-1", compact ? "justify-end" : "mt-3")}>
      <BoutonIcone
        label={`Aperçu ${modele.designation}`}
        onClick={onApercu}
        compact={Boolean(compact)}
      >
        <Eye className="size-3.5 text-[#151a33]" />
      </BoutonIcone>
      <BoutonIcone
        label={
          modele.favori
            ? `Retirer ${modele.designation} des favoris`
            : `Ajouter ${modele.designation} aux favoris`
        }
        onClick={onFavori}
        compact={Boolean(compact)}
      >
        <Star
          className={cn(
            "size-3.5",
            modele.favori ? "fill-[#002fa7] text-[#151a33]" : "text-[#151a33]",
          )}
        />
      </BoutonIcone>
      <BoutonIcone
        label={`Télécharger ${modele.designation}`}
        onClick={onTelecharger}
        compact={Boolean(compact)}
      >
        <Download className="size-3.5 text-[#151a33]" />
      </BoutonIcone>
      <BoutonIcone
        label={`Dupliquer ${modele.designation}`}
        onClick={onDupliquer}
        compact={Boolean(compact)}
      >
        <Copy className="size-3.5 text-[#151a33]" />
      </BoutonIcone>
      <BoutonIcone
        label={`Supprimer ${modele.designation}`}
        onClick={onSupprimer}
        compact={Boolean(compact)}
      >
        <Trash2 className="size-3.5 text-[#151a33]" />
      </BoutonIcone>
    </div>
  );
}

function BoutonIcone({
  label,
  onClick,
  compact,
  children,
}: {
  label: string;
  onClick: () => void;
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={
        compact
          ? "-my-3 flex size-11 shrink-0 items-center justify-center rounded-[10px] hover:bg-[#f7f8fc] md:my-0 md:size-8"
          : "flex size-11 items-center justify-center rounded-[10px] border border-[#e3e6ef] md:size-8"
      }
    >
      {children}
    </button>
  );
}

function CreateModeleDialog({
  ouvert,
  edition,
  onClose,
  onEnregistrer,
}: {
  ouvert: boolean;
  edition: ModeleDoc | null;
  onClose: () => void;
  onEnregistrer: (m: ModeleDoc) => void;
}) {
  const [nom, setNom] = useState("");
  const [type, setType] = useState("Facture");
  const [categorie, setCategorie] = useState("Général");
  const [favori, setFavori] = useState(false);
  const [fichier, setFichier] = useState("");

  useEffect(() => {
    if (!ouvert) return;
    if (edition) {
      setNom(edition.designation);
      setType(edition.type);
      setCategorie(edition.categorie);
      setFavori(Boolean(edition.favori));
    } else {
      setNom("");
      setType("Facture");
      setCategorie("Général");
      setFavori(false);
    }
    setFichier("");
  }, [ouvert, edition]);

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[480px] rounded-[10px] border-[#e3e6ef] p-0">
        <DialogHeader className="border-b border-[#e3e6ef] px-6 py-5">
          <DialogTitle className="text-base font-medium text-[#151a33]">
            {edition ? "Modifier le modèle" : "Créer un nouveau modèle"}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#646a8a]">
            Ce modèle sera archivé et disponible depuis la bibliothèque.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 px-6 py-4">
          <div>
            <p className="text-sm text-[#151a33]">Importer document</p>
            <p className="text-[11px] text-[#646a8a]">
              (possible d'importer : word, pdf… et des fichiers rendus éditables)
            </p>
            <label className="mt-2 flex h-10 cursor-pointer items-center justify-between rounded-[10px] border border-dashed border-[#e3e6ef] px-3 text-xs text-[#151a33]">
              <span className="truncate">{fichier || "Choisir un fichier"}</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt,.odt"
                className="sr-only"
                onChange={(e) => {
                  const choisi = e.target.files?.[0];
                  if (!choisi) return;
                  setFichier(choisi.name);
                  setNom((actuel) => actuel.trim() || choisi.name.replace(/\.[^.]+$/, ""));
                }}
              />
            </label>
          </div>
          <Champ
            label="Nom du modèle *"
            value={nom}
            onChange={setNom}
            placeholder="Ex : Modèle de quittance mensuelle"
          />
          <div>
            <p className="mb-2 text-xs text-[#646a8a]">Type de document</p>
            <div className="flex flex-wrap gap-1.5">
              {TYPES.map((t) => (
                <Chip key={t} actif={type === t} onClick={() => setType(t)}>
                  {t}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs text-[#646a8a]">Catégorie</p>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.filter((c) => c !== "Tous").map((c) => (
                <Chip key={c} actif={categorie === c} onClick={() => setCategorie(c)}>
                  {c}
                </Chip>
              ))}
            </div>
          </div>
          <label className="flex items-center justify-between gap-3 text-sm text-[#151a33]">
            <span>Ajouter aux favoris</span>
            <Switch checked={favori} onCheckedChange={setFavori} aria-label="Ajouter aux favoris" />
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-[#e3e6ef] px-6 py-4">
          <BtnOutline onClick={onClose}>Annuler</BtnOutline>
          <BtnNavy
            onClick={() => {
              if (!nom.trim()) {
                toastErreur("Indiquez le nom du modèle.");
                return;
              }
              onEnregistrer({
                id: edition?.id ?? idNouveau("m"),
                designation: nom.trim(),
                type,
                categorie,
                derniere: edition?.derniere ?? "—",
                utilisations: edition?.utilisations ?? 0,
                reference: edition?.reference ?? `INV-${Math.floor(1030 + Math.random() * 50)}`,
                ...(favori ? { favori: true } : {}),
              });
              onClose();
            }}
          >
            {edition ? "Enregistrer" : "Créer le modèle"}
          </BtnNavy>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PreviewModeleDialog({
  modele,
  onClose,
  onTelecharger,
  onDupliquer,
}: {
  modele: ModeleDoc | null;
  onClose: () => void;
  onTelecharger: () => void;
  onDupliquer: () => void;
}) {
  return (
    <Dialog open={modele !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[620px] gap-0 overflow-hidden rounded-2xl border-[#e3e6ef] p-0">
        <DialogHeader className="border-b border-[#e3e6ef] px-6 py-4">
          <DialogTitle className="text-base font-normal text-[#151a33]">
            {modele?.designation}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#646a8a]">
            {modele?.reference} · {modele?.type} · {modele?.categorie}
          </DialogDescription>
        </DialogHeader>
        <div className="bg-[#f7f8fc] px-6 py-6">
          <div className="flex flex-col gap-5 rounded-[14px] border border-[#e3e6ef] bg-white px-8 py-8">
            <div className="flex items-start justify-between">
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-[#151a33]">{modele?.designation}</p>
                <p className="text-xs text-[#646a8a]">{modele?.type}</p>
                <p className="text-xs text-[#646a8a]">{modele?.categorie}</p>
              </div>
              <p className="text-sm font-medium text-[#151a33]">{modele?.reference}</p>
            </div>
            <p className="text-xs leading-5 text-[#151a33]">
              Document type prêt à personnaliser. Téléchargez-le ou dupliquez-le pour une variante.
            </p>
            <div className="overflow-hidden rounded-[10px] border border-[#e3e6ef] text-xs">
              <div className="grid grid-cols-2 gap-3 bg-[#f7f8fc] px-4 py-2 font-medium text-[#646a8a] sm:grid-cols-4">
                <span>Désignation</span>
                <span className="hidden sm:inline">Type</span>
                <span className="hidden sm:inline">Catégorie</span>
                <span>Réf.</span>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-[#e3e6ef] px-4 py-2 text-[#151a33] sm:grid-cols-4">
                <span>{modele?.designation}</span>
                <span className="hidden sm:inline">{modele?.type}</span>
                <span className="hidden sm:inline">{modele?.categorie}</span>
                <span>{modele?.reference}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-[#e3e6ef] px-6 py-4">
          <div className="flex gap-2">
            <BtnOutline onClick={onTelecharger}>
              <Download className="size-3" /> Télécharger
            </BtnOutline>
            <BtnOutline onClick={onDupliquer}>
              <Copy className="size-3" /> Dupliquer
            </BtnOutline>
          </div>
          <BtnNavy onClick={onClose}>Fermer</BtnNavy>
        </div>
      </DialogContent>
    </Dialog>
  );
}
