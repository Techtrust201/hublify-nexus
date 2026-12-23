import {
  AlertTriangle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileText,
  Home,
  KeyRound,
  Search,
  Trash2,
  Upload,
  User,
  Users,
  Wrench,
} from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  PRESTATIONS_PHOTOS,
  type DocMo1,
  type OngletResident,
  type VueDocuments,
} from "@/data/documents-mo1";
import {
  choisirFichierComplet,
  confirmer,
  exporterFichier,
  telechargerDemo,
  telechargerPdf,
  toastOk,
} from "@/lib/feedback";
import { useSession } from "@/data/session";
import { documentsObligatoiresManquants } from "@/lib/documents-obligatoires";
import { ScrollHint } from "@/components/layout/ScrollHint";
import { cn } from "@/lib/utils";
import { ajouterDocument, retirerDocuments, useDocuments } from "@/data/documents-store";
import {
  FicheInterventionDialog,
  FiltreLogementDialog,
  GenerateAvisDialog,
  GenerateQuittanceDialog,
  PhotosPreuvesDialog,
} from "./Dialogs";
import { VueSyndic } from "@/components/documents/VueSyndic";
import { ApercuDocumentDialog, contexteDoc } from "@/components/documents/ApercuDocument";
import { docsRecentsParmi, marquerDocRecent } from "@/lib/docs-recents";
import { DOSSIERS_HUB } from "./dossiers-hub";
import { MenuCreer } from "./MenuCreer";
import { RapportPrestation } from "./RapportPrestation";
import { BadgeType, BtnNavy, BtnOutline, Chip } from "./ui";
import {
  correspondFiltreDocument,
  libelleOccupant,
  referenceDocument,
} from "@/lib/filtres-documents";

const FILTRES_LOGEMENT = [
  "Tous",
  "Fiche logement",
  "Factures entretien",
  "Diagnostics",
  "Syndic — Appels de fonds",
  "Syndic — RIB",
  "Divers courriers",
  "États des lieux",
  "Inventaire",
];

const FILTRES_OCCUPANTS = [
  "Tous",
  "Fiche Locataire",
  "Fiche Voyageur",
  "Bail",
  "Quittances de loyer",
  "Appels de loyer",
  "Factures voyageur",
  "Autres",
];

const FILTRES_PRESTATAIRES = [
  "Tous",
  "Fiche prestataire",
  "Rapport de prestation",
  "Factures",
  "Contrats de prestation",
  "Autres",
];

const FILTRES_PROPRIO = [
  "Tous",
  "Fiche propriétaire",
  "Attestation de propriété",
  "Contrats de gestion",
  "Justificatifs",
  "RIB",
];

const FILTRES_ACCES = ["Tous", "Fiche d'accès", "Clés", "Badges"];

export function DocumentsApp({
  vue,
  onVue,
  logement,
  onglet: ongletUrl,
}: {
  vue: VueDocuments;
  onVue: (v: VueDocuments, onglet?: OngletResident) => void;
  logement?: string;
  onglet?: OngletResident;
}) {
  const navigate = useNavigate();
  const [recherche, setRecherche] = useState("");
  const [alerte, setAlerte] = useState(0);
  const [quittance, setQuittance] = useState(false);
  const [avis, setAvis] = useState(false);
  const [fiche, setFiche] = useState<DocMo1 | null>(null);
  const [photos, setPhotos] = useState<string | null>(null);
  const [apercu, setApercu] = useState<DocMo1 | null>(null);
  const [filtresOuverts, setFiltresOuverts] = useState(false);
  const [logementFiltre, setLogementFiltre] = useState(logement ?? "Tous");
  const [typeFiltre, setTypeFiltre] = useState("Tous");
  const [onglet, setOnglet] = useState<OngletResident>(ongletUrl ?? "locataires");
  const [rapport, setRapport] = useState<{ titre: string; logement: string } | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const documents = useDocuments();

  const logements = useMemo(
    () => [...new Set(documents.map((d) => d.logement))].sort(),
    [documents],
  );

  // Arrivée depuis « Voir docs » d'un lieu : on applique le filtre demandé.
  useEffect(() => {
    if (logement) {
      setLogementFiltre(logement);
    }
  }, [logement]);

  useEffect(() => {
    if (ongletUrl) setOnglet(ongletUrl);
  }, [ongletUrl]);

  const docsFiltres = useMemo(() => {
    let list = [...documents];
    if (vue === "etats") list = list.filter((d) => d.filtre === "États des lieux");
    else if (vue === "fiches")
      list = list.filter(
        (d) =>
          d.filtre === "Fiches accès" ||
          /accès|acces|clé|badge/i.test(`${d.filtre} ${d.type} ${d.titre}`),
      );
    else list = list.filter((d) => d.vue === vue);
    if (vue === "residents") {
      list = list.filter((d) => {
        if (onglet === "prestataires") return d.occupant === "prestataires";
        if (onglet === "voyageurs") return d.occupant === "voyageurs";
        return d.occupant === "locataires" || !d.occupant;
      });
    }
    if (vue === "logements") {
      list = list.filter(
        (d) =>
          !/bail/i.test(d.type) &&
          !/bail/i.test(d.filtre) &&
          d.filtre !== "Quittances" &&
          !/quittance/i.test(d.type),
      );
    }
    if (typeFiltre !== "Tous") {
      list = list.filter((d) => correspondFiltreDocument(d, typeFiltre));
    }
    if (logementFiltre !== "Tous") list = list.filter((d) => d.logement === logementFiltre);
    const q = recherche.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (d) =>
          d.titre.toLowerCase().includes(q) ||
          d.logement.toLowerCase().includes(q) ||
          d.modifiePar.toLowerCase().includes(q),
      );
    }
    return list;
  }, [vue, onglet, typeFiltre, logementFiltre, recherche, documents]);

  const aller = (v: VueDocuments, opts?: { garderRecherche?: boolean }) => {
    onVue(v);
    if (!opts?.garderRecherche) setRecherche("");
    setTypeFiltre("Tous");
    setLogementFiltre("Tous");
    setSelection([]);
  };

  const importerDoc = () => {
    choisirFichierComplet((fichier) => {
      const estBail =
        /bail/i.test(fichier.nom) || (typeFiltre !== "Tous" && /bail/i.test(typeFiltre));
      const filtre =
        vue === "etats"
          ? "États des lieux"
          : vue === "fiches"
            ? "Fiches accès"
            : typeFiltre !== "Tous"
              ? typeFiltre
              : estBail
                ? "Bail"
                : vue === "residents"
                  ? "Documents"
                  : "Courrier libre";
      const vueCible: DocMo1["vue"] = estBail
        ? "residents"
        : vue === "residents" || vue === "proprio" || vue === "logements" || vue === "syndic"
          ? vue
          : "logements";
      const ligne: DocMo1 = {
        id: `imp-${Date.now()}`,
        titre: fichier.nom,
        type: estBail ? "Bail" : "Import",
        filtre: estBail ? "Bail" : filtre,
        logement: logementFiltre === "Tous" ? "—" : logementFiltre,
        date: new Date().toLocaleDateString("fr-FR"),
        taille: fichier.taille,
        modifiePar: "Vous",
        photos: 0,
        vue: vueCible,
        fichier: { nom: fichier.nom, mime: fichier.mime, base64: fichier.base64 },
        ...(vueCible === "residents"
          ? { occupant: vue === "residents" ? onglet : "locataires" }
          : {}),
      };
      ajouterDocument(ligne);
      marquerDocRecent(ligne.id);
      toastOk(
        estBail
          ? `Bail enregistré une seule fois, côté locataire : ${fichier.nom}`
          : `Document ajouté : ${fichier.nom}`,
      );
      if (vue === "hub") aller(estBail ? "residents" : "logements");
    });
  };

  const voirDoc = (d: DocMo1) => {
    if (d.titre.toLowerCase().includes("intervention")) {
      setFiche(d);
      marquerDocRecent(d.id);
      return;
    }
    setApercu(d);
  };

  const telechargerDoc = (d: DocMo1) => {
    exporterFichier(d.fichier ?? { nom: d.titre }, contexteDoc(d));
  };

  const supprimerDocs = async (ids: string[]) => {
    if (ids.length === 0) return;
    const ok = await confirmer({
      titre: ids.length > 1 ? `Retirer ${ids.length} documents ?` : "Retirer ce document ?",
      description:
        "Les documents disparaissent de la GED. Les fichiers déjà téléchargés restent sur votre poste.",
      libelleConfirmer: "Retirer",
      danger: true,
    });
    if (!ok) return;
    retirerDocuments(ids);
    setSelection([]);
    toastOk(ids.length > 1 ? `${ids.length} documents retirés.` : "Document retiré.");
  };

  const extraireListe = (docs: DocMo1[]) => {
    const source = selection.length ? docs.filter((d) => selection.includes(d.id)) : docs;
    const lignes = [
      "Titre;Type;Logement;Date",
      ...source.map((d) => `${d.titre};${d.type};${d.logement};${d.date}`),
    ];
    telechargerDemo("documents-hucasa.csv", lignes.join("\n"));
  };

  const envoyerListe = (docs: DocMo1[]) => {
    const source = selection.length ? docs.filter((d) => selection.includes(d.id)) : docs;
    const corps = source.map((d) => `${d.titre} — ${d.logement} (${d.date})`).join("\n");
    window.location.href = `mailto:?subject=${encodeURIComponent("Documents Hücasa")}&body=${encodeURIComponent(corps)}`;
    toastOk("E-mail prêt à envoyer.");
  };

  return (
    <div>
      <FilAriane vue={vue} occupants={onglet !== "prestataires"} onHub={() => aller("hub")} />

      {vue === "hub" && (
        <Hub
          recherche={recherche}
          onRecherche={setRecherche}
          alerte={alerte}
          onAlerte={setAlerte}
          onAcceder={aller}
          docs={documents}
          onOuvrirDoc={(d) => voirDoc(d)}
          onOuvrirCarte={(c) => {
            if (c.onglet) setOnglet(c.onglet);
            if (c.href) void navigate({ to: c.href });
            else if (c.vue) onVue(c.vue, c.onglet);
          }}
        />
      )}

      {vue === "logements" && (
        <ListeDocs
          titre="Documents Logements"
          sousTitre="Tous les documents liés à vos logements"
          filtres={FILTRES_LOGEMENT}
          docs={docsFiltres}
          recherche={recherche}
          onRecherche={setRecherche}
          typeFiltre={typeFiltre}
          onType={setTypeFiltre}
          selection={selection}
          onSelection={setSelection}
          onFiltres={() => setFiltresOuverts(true)}
          logementActif={logementFiltre}
          onRetour={() => aller("hub")}
          actionsEntete={
            <>
              <BtnOutline onClick={importerDoc}>
                <Upload className="size-3" /> Importer
              </BtnOutline>
            </>
          }
          onVoir={voirDoc}
          onTelecharger={telechargerDoc}
          onSupprimer={supprimerDocs}
          onExtraire={() => extraireListe(docsFiltres)}
          onEnvoyer={() => envoyerListe(docsFiltres)}
        />
      )}

      {vue === "residents" && (
        <ListeDocs
          titre={onglet === "prestataires" ? "Prestataires" : "Dossier occupants logement"}
          sousTitre={
            onglet === "prestataires"
              ? "Fiche, rapport de prestation, factures et contrats"
              : "Fiches, baux, quittances, appels de loyer et factures"
          }
          filtres={onglet === "prestataires" ? FILTRES_PRESTATAIRES : FILTRES_OCCUPANTS}
          docs={docsFiltres}
          recherche={recherche}
          onRecherche={setRecherche}
          typeFiltre={typeFiltre}
          onType={setTypeFiltre}
          selection={selection}
          onSelection={setSelection}
          onFiltres={() => setFiltresOuverts(true)}
          logementActif={logementFiltre}
          onRetour={() => aller("hub")}
          montrerOccupant
          onglets={
            <div
              className="flex flex-wrap gap-2 border-b border-[#eef0f5] px-5 py-3"
              role="tablist"
            >
              {(
                [
                  ["locataires", "Locataires"],
                  ["voyageurs", "Voyageurs"],
                  ["prestataires", "Prestataires"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={onglet === id}
                  onClick={() => {
                    setOnglet(id);
                    setTypeFiltre("Tous");
                    setSelection([]);
                    onVue("residents", id);
                  }}
                  className={cn(
                    "h-9 rounded-full px-3 text-xs font-medium",
                    onglet === id ? "bg-ink text-white" : "border border-[#e3e6ef] text-[#151a33]",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          }
          bandeau={
            onglet === "prestataires"
              ? "Rapports de prestation, factures et contrats. Importez un fichier ou une photo, recto puis verso."
              : onglet === "voyageurs"
                ? "Contrats de séjour, factures et pièces des voyageurs. Distinct des baux locataires."
                : "Le bail n'est saisi qu'une fois, côté locataire. Importez un fichier ou une photo, recto puis verso."
          }
          actionsEntete={
            <>
              <MenuCreer
                onQuittance={() => setQuittance(true)}
                onAppel={() => setAvis(true)}
                onFacture={() => {
                  const doc: DocMo1 = {
                    id: `fac-${Date.now()}`,
                    titre: "Facture — à compléter",
                    type: "Facture",
                    filtre: onglet === "prestataires" ? "Factures" : "Factures",
                    logement: logementFiltre === "Tous" ? "—" : logementFiltre,
                    date: new Date().toLocaleDateString("fr-FR"),
                    taille: "—",
                    modifiePar: "Vous",
                    photos: 0,
                    vue: "residents",
                    occupant: onglet,
                  };
                  ajouterDocument(doc);
                  marquerDocRecent(doc.id);
                  toastOk("Facture créée. Complétez-la depuis l'aperçu.");
                }}
                onCourrier={() => {
                  const doc: DocMo1 = {
                    id: `cou-${Date.now()}`,
                    titre: "Courrier — à rédiger",
                    type: "Courrier",
                    filtre: "Courrier libre",
                    logement: logementFiltre === "Tous" ? "—" : logementFiltre,
                    date: new Date().toLocaleDateString("fr-FR"),
                    taille: "—",
                    modifiePar: "Vous",
                    photos: 0,
                    vue: "residents",
                    occupant: onglet === "prestataires" ? "prestataires" : onglet,
                  };
                  ajouterDocument(doc);
                  setTypeFiltre("Autres");
                  toastOk("Courrier ajouté dans Autres.");
                }}
                onRecherche={() => {
                  setTypeFiltre("Tous");
                  document.getElementById("recherche-documents")?.focus();
                }}
              />
              <BtnNavy onClick={importerDoc}>
                <Upload className="size-3" /> Importer
              </BtnNavy>
            </>
          }
          onVoir={voirDoc}
          onTelecharger={telechargerDoc}
          onSupprimer={supprimerDocs}
          onExtraire={() => extraireListe(docsFiltres)}
          onEnvoyer={() => envoyerListe(docsFiltres)}
        />
      )}

      {vue === "proprio" && (
        <ListeDocs
          titre="Propriétaires"
          sousTitre="Fiche, attestation de propriété, contrats de gestion"
          filtres={FILTRES_PROPRIO}
          docs={docsFiltres}
          recherche={recherche}
          onRecherche={setRecherche}
          typeFiltre={typeFiltre}
          onType={setTypeFiltre}
          selection={selection}
          onSelection={setSelection}
          onFiltres={() => setFiltresOuverts(true)}
          logementActif={logementFiltre}
          onRetour={() => aller("hub")}
          actionsEntete={
            <BtnOutline onClick={importerDoc}>
              <Upload className="size-3" /> Importer
            </BtnOutline>
          }
          onVoir={voirDoc}
          onTelecharger={telechargerDoc}
          onSupprimer={supprimerDocs}
          onExtraire={() => extraireListe(docsFiltres)}
          onEnvoyer={() => envoyerListe(docsFiltres)}
        />
      )}

      {vue === "inventaire-presta" &&
        (rapport ? (
          <RapportPrestation
            titre={rapport.titre}
            logement={rapport.logement}
            onFermer={() => setRapport(null)}
          />
        ) : (
          <InventairePresta
            onRetour={() => aller("hub")}
            onPhotos={(t) => setPhotos(t)}
            onRapport={(titre, logement) => setRapport({ titre, logement })}
          />
        ))}

      {(vue === "etats" || vue === "fiches") && (
        <ListeDocs
          titre={vue === "etats" ? "États des lieux, Inventaire" : "Gestion des accès"}
          sousTitre={
            vue === "etats"
              ? "Inventaire du logement et du mobilier, entrée et sortie. L'inventaire linge et consommables est l'outil conciergerie."
              : "Fiche d'accès, gestion des clés et des badges"
          }
          filtres={vue === "etats" ? ["Tous", "États des lieux", "Inventaire"] : FILTRES_ACCES}
          docs={docsFiltres}
          recherche={recherche}
          onRecherche={setRecherche}
          typeFiltre={typeFiltre}
          onType={setTypeFiltre}
          selection={selection}
          onSelection={setSelection}
          onFiltres={() => setFiltresOuverts(true)}
          logementActif={logementFiltre}
          onRetour={() => aller("hub")}
          actionsEntete={
            <>
              {vue === "etats" && (
                <BtnOutline onClick={() => void navigate({ to: "/outils/etats-des-lieux" })}>
                  Ouvrir l'outil
                </BtnOutline>
              )}
              <BtnOutline onClick={importerDoc}>
                <Upload className="size-3" /> Importer
              </BtnOutline>
            </>
          }
          onVoir={voirDoc}
          onTelecharger={telechargerDoc}
          onSupprimer={supprimerDocs}
          onExtraire={() => extraireListe(docsFiltres)}
          onEnvoyer={() => envoyerListe(docsFiltres)}
        />
      )}

      {vue === "factures" && (
        <section className="overflow-hidden rounded-2xl border border-[#e3e6ef] bg-white">
          <header className="flex items-center justify-between border-b border-[#eef0f5] px-5 py-4">
            <div>
              <p className="text-sm text-[#151a33]">Factures et comptabilité</p>
              <p className="text-xs text-[#646a8a]">Téléchargez les lots et exports comptables</p>
            </div>
            <button type="button" onClick={() => aller("hub")} className="text-xs text-[#151a33]">
              Retour
            </button>
          </header>
          <ul>
            {[
              { id: "f1", titre: "Facture gestion — mars 2026", montant: "1 280 €" },
              { id: "f2", titre: "Quittance groupée — Suzette", montant: "850 €" },
              { id: "f3", titre: "Export comptable Q1", montant: "—" },
            ].map((f) => (
              <li
                key={f.id}
                className="flex items-center justify-between border-b border-[#eef0f5] px-5 py-3 last:border-b-0"
              >
                <span className="text-sm text-[#151a33]">{f.titre}</span>
                <button
                  type="button"
                  className="text-xs font-medium text-[#002fa7]"
                  onClick={() =>
                    void telechargerPdf(f.titre, [f.titre, `Montant : ${f.montant}`], {
                      extra: [f.titre, `Montant : ${f.montant}`],
                    })
                  }
                >
                  Télécharger
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {vue === "syndic" && (
        <VueSyndic docs={docsFiltres} onRetour={() => aller("hub")} onImporter={importerDoc} />
      )}

      <GenerateQuittanceDialog
        ouvert={quittance}
        onClose={() => setQuittance(false)}
        onCree={(doc) => {
          ajouterDocument(doc);
          marquerDocRecent(doc.id);
          aller("residents");
        }}
      />
      <GenerateAvisDialog
        ouvert={avis}
        onClose={() => setAvis(false)}
        onCree={(doc) => {
          ajouterDocument(doc);
          marquerDocRecent(doc.id);
          aller("residents");
        }}
      />
      <FicheInterventionDialog
        ouvert={fiche !== null}
        onClose={() => setFiche(null)}
        {...(fiche ? { titre: fiche.titre, logement: fiche.logement, date: fiche.date } : {})}
      />
      <PhotosPreuvesDialog
        ouvert={photos !== null}
        onClose={() => setPhotos(null)}
        titre={photos ?? ""}
      />
      <ApercuDocumentDialog doc={apercu} onFermer={() => setApercu(null)} />
      <FiltreLogementDialog
        ouvert={filtresOuverts}
        onClose={() => setFiltresOuverts(false)}
        logements={logements}
        valeur={logementFiltre}
        onChange={setLogementFiltre}
      />
    </div>
  );
}

function FilAriane({
  vue,
  onHub,
  occupants,
}: {
  vue: VueDocuments;
  onHub: () => void;
  occupants?: boolean;
}) {
  const labels: Record<VueDocuments, string> = {
    hub: "Documents",
    logements: "Documents logements",
    residents: occupants ? "Dossier occupants logement" : "Prestataires",
    proprio: "Propriétaires",
    "inventaire-presta": "Rapports de prestation",
    etats: "États des lieux, Inventaire",
    fiches: "Gestion des accès",
    factures: "Factures et comptabilité",
    syndic: "Syndic / copropriété",
  };
  return (
    <p className="mb-4 flex items-center gap-2 text-xs text-[#646a8a]">
      <span>Tableau de bord</span>
      <ChevronRight className="size-3" />
      {vue === "hub" ? (
        <span className="text-[#646a8a]">Documents</span>
      ) : (
        <>
          <button
            type="button"
            onClick={onHub}
            className="inline-flex min-h-6 items-center hover:underline"
          >
            Documents
          </button>
          <ChevronRight className="size-3" />
          <span className="text-[#646a8a]">{labels[vue]}</span>
        </>
      )}
    </p>
  );
}

function Hub({
  recherche,
  onRecherche,
  alerte,
  onAlerte,
  onAcceder,
  onOuvrirCarte,
  docs,
  onOuvrirDoc,
}: {
  recherche: string;
  onRecherche: (v: string) => void;
  alerte: number;
  onAlerte: (n: number) => void;
  onAcceder: (v: VueDocuments) => void;
  onOuvrirCarte: (c: {
    vue?: VueDocuments;
    href?: "/outils/etats-des-lieux";
    onglet?: OngletResident;
  }) => void;
  docs: DocMo1[];
  onOuvrirDoc: (d: DocMo1) => void;
}) {
  const session = useSession();
  const manques = useMemo(
    () => documentsObligatoiresManquants(session.biens, session.documents),
    [session.biens, session.documents],
  );
  const q = recherche.trim().toLowerCase();
  const hits = q
    ? docs.filter(
        (d) =>
          d.titre.toLowerCase().includes(q) ||
          d.logement.toLowerCase().includes(q) ||
          d.type.toLowerCase().includes(q),
      )
    : [];
  const iconeDossier = (id: string) => {
    if (id === "occupants") return Users;
    if (id === "edl") return FileText;
    if (id === "prestataires") return Wrench;
    if (id === "proprietaires") return User;
    if (id === "acces") return KeyRound;
    return Home;
  };
  const cartesVisibles = q
    ? DOSSIERS_HUB.filter(
        (c) =>
          c.titre.toLowerCase().includes(q) ||
          c.desc.toLowerCase().includes(q) ||
          hits.some((d) =>
            c.vue === "etats"
              ? d.filtre === "États des lieux" || d.filtre === "Inventaire"
              : c.id === "prestataires"
                ? d.occupant === "prestataires"
                : c.id === "occupants"
                  ? d.vue === "residents" && d.occupant !== "prestataires"
                  : c.vue === "fiches"
                    ? d.filtre === "Fiches accès"
                    : d.vue === c.vue,
          ),
      )
    : DOSSIERS_HUB;

  return (
    <div className="space-y-4">
      {session.biens.length === 0 ? (
        <section
          aria-label="Documents obligatoires"
          className="rounded-2xl border border-[#bfe3c8] bg-white px-5 py-4 text-sm text-[#646a8a]"
        >
          Aucun logement pour l’instant. Les documents obligatoires s’afficheront ici dès qu’un bien
          sera enregistré.
        </section>
      ) : manques.length === 0 ? (
        <section
          aria-label="Documents obligatoires"
          className="rounded-2xl border border-[#bfe3c8] bg-white px-5 py-4 text-sm text-[#151a33]"
        >
          Tous les documents obligatoires de vos logements sont à jour.
        </section>
      ) : (
        <button
          type="button"
          onClick={() => onAcceder("logements")}
          className="flex w-full items-center gap-4 rounded-2xl border border-[#f3bdb3] bg-white px-5 py-4 text-left"
        >
          <span className="flex size-10 items-center justify-center rounded-[14px] bg-[#f6f7fb]">
            <AlertTriangle className="size-[18px] text-[#d9442f]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-[#151a33]">
              {manques.length} document{manques.length > 1 ? "s" : ""} obligatoire
              {manques.length > 1 ? "s" : ""} manquant{manques.length > 1 ? "s" : ""} ou expiré
              {manques.length > 1 ? "s" : ""}
            </span>
            <span className="block text-xs font-medium text-[#646a8a]">
              Cliquez pour voir et compléter par logement — DPE, CREP, électricité, gaz, risques,
              bruit
            </span>
          </span>
          <ChevronRight className="size-3.5 text-[#646a8a]" />
        </button>
      )}

      <label className="flex h-[50px] items-center gap-3 rounded-2xl border border-[#e3e6ef] bg-white px-5">
        <Search className="size-4 text-[#646a8a]" />
        <input
          value={recherche}
          onChange={(e) => onRecherche(e.target.value)}
          placeholder="Rechercher un document, un logement, un locataire…"
          className="h-full w-full bg-transparent text-sm text-[#151a33] outline-none placeholder:text-line-strong"
        />
      </label>

      {q && (
        <section className="rounded-2xl border border-[#e3e6ef] bg-white p-4">
          <p className="text-xs font-medium text-[#151a33]">
            {hits.length} document{hits.length > 1 ? "s" : ""} trouvé{hits.length > 1 ? "s" : ""}
          </p>
          {hits.length === 0 ? (
            <p className="mt-2 text-sm text-[#646a8a]">
              Aucun document ne correspond à « {recherche} ».
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-surface-soft">
              {hits.slice(0, 8).map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    onClick={() => onOuvrirDoc(d)}
                    className="flex w-full items-center justify-between gap-3 py-2 text-left"
                  >
                    <span>
                      <span className="block text-sm text-[#151a33]">{d.titre}</span>
                      <span className="text-xs text-[#646a8a]">
                        {d.logement} · {d.type}
                      </span>
                    </span>
                    <ChevronRight className="size-3.5 text-[#646a8a]" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cartesVisibles.map((c) => {
          const Icone = iconeDossier(c.id);
          return (
            <article key={c.id} className="pt-3">
              <button
                type="button"
                onClick={() => onOuvrirCarte(c)}
                className="w-full overflow-hidden rounded-2xl border border-[#e3e6ef] bg-white text-left shadow-[var(--shadow-carte)]"
              >
                <span className="block bg-[#f6f7fb] px-4 pb-2 pt-3">
                  <span className="block text-sm font-medium text-[#151a33]">{c.titre}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-[#646a8a]">{c.desc}</span>
                </span>
                <span className="flex h-32 items-center justify-center bg-gradient-to-b from-white to-surface-soft text-[#151a33]">
                  <Icone className="size-12 stroke-[1.25]" />
                </span>
                {c.badge ? (
                  <span className="block bg-gest-jaune py-2 text-center text-[11px] text-[#151a33]">
                    {c.badge}
                  </span>
                ) : null}
              </button>
            </article>
          );
        })}
      </div>
      <p className="text-[11px] text-[#646a8a]">
        Syndic et factures d'entretien sont dans Documents logements. L'inventaire linge et
        consommables est l'outil conciergerie, distinct de l'inventaire mobilier.
      </p>

      <section className="overflow-hidden rounded-2xl border border-[#e3e6ef] bg-white">
        <header className="flex items-center gap-3 border-b border-[#eef0f5] px-5 py-4">
          <span className="flex size-8 items-center justify-center rounded-2xl bg-[#f6f7fb]">
            <Clock className="size-3.5 text-[#151a33]" />
          </span>
          <div>
            <p className="text-sm text-[#151a33]">Activité récente</p>
            <p className="text-[10px] text-[#646a8a]">Derniers documents consultés ou modifiés</p>
          </div>
        </header>
        <ul>
          {docsRecentsParmi(docs)
            .filter(
              (d) =>
                !recherche.trim() || d.titre.toLowerCase().includes(recherche.trim().toLowerCase()),
            )
            .map((d) => (
              <li
                key={d.id}
                className="flex items-center gap-3 border-b border-[#eef0f5] px-5 py-3.5 last:border-b-0"
              >
                <span className="flex size-8 items-center justify-center rounded-2xl bg-[#f6f7fb]">
                  <FileText className="size-3.5 text-[#151a33]" />
                </span>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    className="text-left text-sm text-[#151a33] hover:underline"
                    onClick={() => onOuvrirDoc(d)}
                  >
                    {d.titre}
                  </button>
                  <p className="mt-0.5 text-xs text-[#646a8a]">
                    {d.logement} · {d.date}
                  </p>
                </div>
                <button
                  type="button"
                  className="-my-3 flex size-11 shrink-0 items-center justify-center text-[#646a8a] md:my-0 md:size-3.5"
                  aria-label={`Aperçu ${d.titre}`}
                  onClick={() => onOuvrirDoc(d)}
                >
                  <Eye className="size-3.5" />
                </button>
              </li>
            ))}
        </ul>
        {docsRecentsParmi(docs).length === 0 && (
          <p className="px-5 py-6 text-sm text-[#646a8a]">
            Aucun document consulté récemment. Ouvrez un document pour l’aperçu.
          </p>
        )}
      </section>
    </div>
  );
}

function ListeDocs({
  titre,
  sousTitre,
  filtres,
  docs,
  recherche,
  onRecherche,
  typeFiltre,
  onType,
  selection,
  onSelection,
  onFiltres,
  logementActif = "Tous",
  onRetour,
  actionsEntete,
  onglets,
  bandeau,
  montrerOccupant,
  onVoir,
  onTelecharger,
  onSupprimer,
  onExtraire,
  onEnvoyer,
}: {
  titre: string;
  sousTitre: string;
  filtres: string[];
  docs: DocMo1[];
  recherche: string;
  onRecherche: (v: string) => void;
  typeFiltre: string;
  onType: (v: string) => void;
  selection: string[];
  onSelection: (ids: string[]) => void;
  onFiltres: () => void;
  logementActif?: string;
  onRetour: () => void;
  actionsEntete: ReactNode;
  onglets?: ReactNode;
  bandeau?: string;
  montrerOccupant?: boolean;
  onVoir: (d: DocMo1) => void;
  onTelecharger: (d: DocMo1) => void;
  onSupprimer: (ids: string[]) => void;
  onExtraire: () => void;
  onEnvoyer: () => void;
}) {
  const toggle = (id: string) =>
    onSelection(selection.includes(id) ? selection.filter((x) => x !== id) : [...selection, id]);
  const tous = () => onSelection(selection.length === docs.length ? [] : docs.map((d) => d.id));
  const recents = docsRecentsParmi(docs);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onRetour}
            className="mt-1 flex size-11 items-center justify-center rounded-2xl border border-[#e3e6ef] text-[#151a33] md:size-8"
            aria-label="Retour"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <div>
            <h2 className="text-lg text-[#151a33]">{titre}</h2>
            <p className="text-xs text-[#646a8a]">{sousTitre}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">{actionsEntete}</div>
      </div>

      <div className="@container overflow-hidden rounded-2xl border border-[#e3e6ef] bg-white">
        {onglets}
        {bandeau && (
          <p className="border-b border-[#eef0f5] bg-[#f6f7fb]/60 px-5 py-2.5 text-xs text-[#646a8a]">
            {bandeau}
          </p>
        )}
        <div className="space-y-2 border-b border-[#eef0f5] p-4">
          <div className="flex gap-2">
            <BtnOutline onClick={onFiltres}>
              <Home className="size-2.5" />{" "}
              {logementActif === "Tous" ? "Tous les logements" : logementActif}
            </BtnOutline>
            <label className="flex h-11 flex-1 items-center gap-2 rounded-2xl border border-[#e3e6ef] px-3 md:h-[34px]">
              <Search className="size-3 text-[#646a8a]" />
              <input
                id="recherche-documents"
                value={recherche}
                onChange={(e) => onRecherche(e.target.value)}
                placeholder="Rechercher un document…"
                className="h-full w-full bg-transparent text-xs text-[#151a33] outline-none placeholder:text-[#646a8a]"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filtres.map((f) => (
              <Chip key={f} actif={typeFiltre === f} onClick={() => onType(f)}>
                {f}
              </Chip>
            ))}
          </div>
        </div>

        {recents.length > 0 && (
          <div className="border-b border-[#eef0f5] px-5 py-3">
            <p className="text-xs font-medium text-[#151a33]">Récents</p>
            <ul className="mt-2 space-y-1">
              {recents.slice(0, 5).map((d) => (
                <li key={`recent-${d.id}`}>
                  <button
                    type="button"
                    onClick={() => onVoir(d)}
                    className="text-left text-sm text-[#151a33] hover:underline"
                  >
                    {d.titre}
                  </button>
                  <span className="ml-2 text-[11px] text-[#646a8a]">
                    {d.logement} · {d.date}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {docs.length === 0 && (
          <p className="px-5 py-8 text-center text-sm text-[#646a8a]">
            Aucun document dans ce filtre. Importez un fichier ou changez de vue.
          </p>
        )}
        <div className="divide-y divide-surface-soft @min-[680px]:hidden">
          {docs.map((d) => (
            <article key={d.id} className="px-4 py-4">
              <div className="flex items-start justify-between gap-2">
                <label className="flex min-h-11 min-w-0 items-start gap-2">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={selection.includes(d.id)}
                    onChange={() => toggle(d.id)}
                    aria-label={d.titre}
                  />
                  <span>
                    <button
                      type="button"
                      onClick={() => onVoir(d)}
                      className="block text-left text-sm font-medium text-[#151a33] hover:underline"
                    >
                      {d.titre}
                    </button>
                    <span className="block text-xs text-[#646a8a]">
                      {d.logement} · {d.date}
                    </span>
                  </span>
                </label>
                <BadgeType>{d.type}</BadgeType>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onVoir(d)}
                  className="inline-flex h-11 items-center justify-center rounded-2xl border border-[#e3e6ef] text-xs font-medium text-[#151a33]"
                >
                  Aperçu
                </button>
                <button
                  type="button"
                  onClick={() => onTelecharger(d)}
                  className="inline-flex h-11 items-center justify-center rounded-2xl border border-[#e3e6ef] text-xs font-medium text-[#151a33]"
                >
                  Télécharger
                </button>
              </div>
            </article>
          ))}
        </div>

        <ScrollHint className="hidden @min-[680px]:block">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-[#eef0f5] text-[#646a8a]">
              <tr>
                <th className="w-10 px-3 py-3">
                  <label className="flex min-h-11 items-center md:min-h-0">
                    <input
                      type="checkbox"
                      checked={docs.length > 0 && selection.length === docs.length}
                      onChange={tous}
                      aria-label="Tout sélectionner"
                    />
                  </label>
                </th>
                <th className="px-2 py-3 font-medium">Référence</th>
                <th className="px-2 py-3 font-medium">Document</th>
                {montrerOccupant ? <th className="px-2 py-3 font-medium">Occupant</th> : null}
                <th className="px-2 py-3 font-medium">Type</th>
                <th className="px-2 py-3 font-medium">Logement</th>
                <th className="px-2 py-3 font-medium">Date</th>
                <th className="hidden px-2 py-3 font-medium xl:table-cell">Modifié par</th>
                <th className="px-2 py-3 font-medium">Aperçu</th>
                <th className="px-2 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id} className="border-b border-[#eef0f5] last:border-b-0">
                  <td className="px-3 py-3">
                    <label className="flex min-h-11 items-center md:min-h-0">
                      <input
                        type="checkbox"
                        checked={selection.includes(d.id)}
                        onChange={() => toggle(d.id)}
                        aria-label={d.titre}
                      />
                    </label>
                  </td>
                  <td className="px-2 py-3 font-mono text-[11px] text-[#646a8a]">
                    {referenceDocument(d.id)}
                  </td>
                  <td className="px-2 py-3">
                    <button
                      type="button"
                      onClick={() => onVoir(d)}
                      className="inline-flex items-center gap-2 text-left text-sm text-[#151a33] hover:underline"
                    >
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-[8px] bg-[#f6f7fb]">
                        <FileText className="size-3 text-[#151a33]" />
                      </span>
                      <span className="min-w-0 break-words">{d.titre}</span>
                    </button>
                  </td>
                  {montrerOccupant ? (
                    <td className="px-2 py-3 text-[#151a33]">{libelleOccupant(d.occupant)}</td>
                  ) : null}
                  <td className="px-2 py-3">
                    <BadgeType>{d.type}</BadgeType>
                  </td>
                  <td className="px-2 py-3 text-[#151a33]">{d.logement}</td>
                  <td className="whitespace-nowrap px-2 py-3 text-[#151a33]">{d.date}</td>
                  <td className="hidden px-2 py-3 text-[#151a33] xl:table-cell">{d.modifiePar}</td>
                  <td className="px-2 py-3">
                    <button
                      type="button"
                      onClick={() => onVoir(d)}
                      className="inline-flex items-center gap-1 whitespace-nowrap text-[#151a33] hover:underline"
                    >
                      <Eye className="size-3.5 shrink-0" /> Aperçu
                    </button>
                  </td>
                  <td className="px-2 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onTelecharger(d)}
                        className="flex size-11 items-center justify-center rounded-[8px] text-[#151a33] md:size-7"
                        aria-label="Télécharger"
                      >
                        <Download className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSupprimer([d.id])}
                        className="flex size-11 items-center justify-center rounded-[8px] text-[#151a33] md:size-7"
                        aria-label="Supprimer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollHint>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eef0f5] px-4 py-3">
          <div className="flex flex-wrap gap-2">
            <BtnOutline disabled={selection.length === 0} onClick={() => onSupprimer(selection)}>
              <Trash2 className="size-3" /> Supprimer ({selection.length})
            </BtnOutline>
            <BtnOutline onClick={onExtraire}>Extraire la liste</BtnOutline>
            <BtnOutline onClick={onEnvoyer}>Envoyer</BtnOutline>
          </div>
          <p className="text-xs text-[#646a8a]">{docs.length} documents</p>
        </footer>
      </div>
    </div>
  );
}

function InventairePresta({
  onRetour,
  onPhotos,
  onRapport,
}: {
  onRetour: () => void;
  onPhotos: (t: string) => void;
  onRapport: (titre: string, logement: string) => void;
}) {
  const [prestations, setPrestations] = useState(() => [...PRESTATIONS_PHOTOS]);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onRetour}
            className="mt-1 flex size-11 items-center justify-center rounded-2xl border border-[#e3e6ef] text-[#151a33] md:size-8"
            aria-label="Retour"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <div>
            <h2 className="text-lg text-[#151a33]">Inventaire des prestations</h2>
            <p className="text-xs text-[#646a8a]">
              Photos de preuve déposées par les prestataires après intervention
            </p>
          </div>
        </div>
        <BtnNavy
          onClick={() => {
            choisirFichierComplet((fichier) => {
              setPrestations((liste) => [
                {
                  id: `pr-${Date.now()}`,
                  titre: fichier.nom.replace(/\.[^.]+$/, ""),
                  lieu: "Nouveau dépôt",
                  statut: "Réalisé" as const,
                  deposant: "Vous",
                  initiales: "VO",
                  photos: 1,
                },
                ...liste,
              ]);
              toastOk(`Prestation ajoutée : ${fichier.nom}`);
              void telechargerPdf(`Photo 1 — ${fichier.nom}`, [], {
                extra: [`Légende : ${fichier.nom}`],
              });
            });
          }}
        >
          <Camera className="size-3" /> Nouvelle prestation
        </BtnNavy>
      </div>
      <p className="mb-4 flex items-start gap-2 rounded-2xl border border-[#e3e6ef] bg-white px-5 py-3 text-xs text-[#646a8a]">
        <FileText className="mt-0.5 size-3.5 shrink-0 text-[#646a8a]" />
        Chaque prestataire (ménage, plombier, jardinier…) dépose ici les photos de preuve de
        l'intervention réalisée.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {prestations.map((p) => (
          <article
            key={p.id}
            className="overflow-hidden rounded-2xl border border-[#e3e6ef] bg-white"
          >
            <div className="flex items-start justify-between p-4">
              <div>
                <p className="text-sm text-[#151a33]">{p.titre}</p>
                <p className="text-xs text-[#646a8a]">{p.lieu}</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded border border-[#e3e6ef] bg-[#f6f7fb] px-2 py-0.5 text-[10px] text-[#151a33]">
                {p.statut}
              </span>
            </div>
            <div className="flex items-center gap-2 border-t border-[#eef0f5] px-4 py-2.5 text-xs text-[#646a8a]">
              <span className="flex size-6 items-center justify-center rounded-full bg-line text-[10px]">
                {p.initiales}
              </span>
              Déposé par <span className="text-[#151a33]">{p.deposant}</span>
              <button
                type="button"
                onClick={() => onPhotos(p.titre)}
                className="ml-auto inline-flex items-center gap-1"
              >
                <Camera className="size-2.5" /> {p.photos} photos
              </button>
              <button
                type="button"
                onClick={() => onRapport(p.titre, p.lieu)}
                className="inline-flex min-h-11 items-center text-[#151a33] hover:underline md:min-h-0"
              >
                Rédiger
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1 p-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onPhotos(p.titre)}
                  className="aspect-square rounded-[8px] bg-[#f6f7fb]"
                  aria-label={`Photo ${i + 1}`}
                />
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
