import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, KeyRound, PenLine, Search, ShieldCheck, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ajouterDocument } from "@/data/documents-store";
import type { EtatSession } from "@/data/etat-session";
import {
  ajouterPrestataire,
  enregistrerEncaissement,
  idNouveau,
  marquerQuittance,
  poserCollection,
  upsertOccupant,
  validerLoyer,
} from "@/data/session";
import type { CategoriePrestataire } from "@/data/types";
import { toastErreur, toastInfo, toastOk } from "@/lib/feedback";
import {
  CONFIG_CATEGORIES_GESTION,
  formaterDateGestion,
  type CategorieGestionDetail,
  type LigneGestion,
} from "./gestion-rows";

export type ModaleGestion =
  | null
  | { kind: "ajout-doc"; categorie: CategorieGestionDetail }
  | { kind: "creer-occupant" }
  | { kind: "importer-occupants" }
  | { kind: "creer-edl" }
  | { kind: "comparer-edl"; lignes: [LigneGestion, LigneGestion] }
  | { kind: "creer-prestataire" }
  | { kind: "creer-proprietaire" }
  | { kind: "creer-acces"; onglet?: "instructions" | "cles"; logementInit?: string }
  | { kind: "detail-ligne"; ligne: LigneGestion }
  | {
      kind: "encaissement";
      reservationId?: string;
      loyerId?: string;
      nom: string;
      montantInit: number;
    };

const INPUT_CLS =
  "mt-1 h-10 w-full rounded-[10px] border border-[#e3e7f0] bg-white px-3 text-[14px] text-[#0f172a] outline-none placeholder:text-[#667085] focus:border-[#002fa7]";
const LABEL_CLS = "block text-[12.5px] font-semibold text-[#0f172a]";
const BTN_PRIMARY =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#002fa7] px-4 text-[14px] font-semibold text-white transition hover:bg-[#00238a] disabled:cursor-not-allowed disabled:opacity-50";
const BTN_GHOST =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-[#e3e7f0] bg-white px-4 text-[14px] font-semibold text-[#0f172a] transition hover:bg-[#f6f8fd]";

function initialesDe(nom: string): string {
  const parts = nom.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "OC";
  const premier = parts[0] ?? "OC";
  if (parts.length === 1) return premier.slice(0, 2).toUpperCase();
  const dernier = parts[parts.length - 1] ?? premier;
  return ((premier[0] ?? "O") + (dernier[0] ?? "C")).toUpperCase();
}

export function telechargerTexteDocument(nomFichier: string, contenu: string) {
  const blob = new Blob([contenu], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomFichier;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  toastOk(`Téléchargement : ${nomFichier}`);
}

export function texteApercuLigne(ligne: LigneGestion, session: EtatSession): string {
  const entete = [
    `RÉFÉRENCE : ${ligne.ref}`,
    `DOCUMENT : ${ligne.nom}`,
    `TYPE : ${ligne.type}`,
    ligne.who ? `INTERLOCUTEUR : ${ligne.who}` : null,
    `LOGEMENT : ${ligne.logement}`,
    ligne.immeuble && ligne.immeuble !== "—" ? `IMMEUBLE : ${ligne.immeuble}` : null,
    `DATE : ${ligne.dateAffiche}`,
    `MODIFIÉ PAR : ${ligne.modifiePar}`,
    ligne.montant != null ? `MONTANT : ${ligne.montant.toLocaleString("fr-FR")} €` : null,
  ].filter(Boolean);

  if (ligne.source.kind === "edl") {
    const targetEdlId = ligne.source.edlId;
    const edl = session.edl.find((e) => e.id === targetEdlId);
    if (edl) {
      const pieces =
        edl.pieces.length > 0
          ? edl.pieces
              .map((p) => `- ${p.nom} : ${p.etat}${p.commentaire ? " — " + p.commentaire : ""}`)
              .join("\n")
          : "Aucune pièce détaillée pour le moment.";
      return `${entete.join("\n")}\n\nPIÈCES CONSTATÉES :\n${pieces}`;
    }
  }

  return `${entete.join("\n")}\n\nDocument archivé dans votre espace Gestion Hücasa.`;
}

export function GestionModals({
  modale,
  onClose,
  onOpen,
  session,
  auteur,
  aujourdHuiIso,
}: {
  modale: ModaleGestion;
  onClose: () => void;
  onOpen: (m: ModaleGestion) => void;
  session: EtatSession;
  auteur: string;
  aujourdHuiIso: string;
}) {
  // Ajout document
  const [docNom, setDocNom] = useState("");
  const [docCat, setDocCat] = useState<CategorieGestionDetail>("occupants");
  const [docLogement, setDocLogement] = useState("");
  const [docType, setDocType] = useState("");

  // Occupant
  const [occNom, setOccNom] = useState("");
  const [occType, setOccType] = useState<"Locataire" | "Voyageur">("Locataire");
  const [occEmail, setOccEmail] = useState("");
  const [occTel, setOccTel] = useState("");
  const [occErreur, setOccErreur] = useState("");
  const [occRechercheLien, setOccRechercheLien] = useState(false);

  // EDL
  const [edlKind, setEdlKind] = useState<"ee" | "es" | "il" | "im">("ee");
  const [edlLogement, setEdlLogement] = useState("");
  const [edlOcc, setEdlOcc] = useState("");
  const [edlDate, setEdlDate] = useState(aujourdHuiIso);

  // Prestataire
  const [prestaNom, setPrestaNom] = useState("");
  const [prestaMetier, setPrestaMetier] = useState<string>("Ménage");
  const [prestaEmail, setPrestaEmail] = useState("");
  const [prestaTel, setPrestaTel] = useState("");
  const [prestaRythme, setPrestaRythme] = useState("Mensuel (fin de mois)");
  const [prestaErreur, setPrestaErreur] = useState("");

  // Propriétaire
  const [proprioSearchMail, setProprioSearchMail] = useState("");
  const [proprioNom, setProprioNom] = useState("");
  const [proprioEmail, setProprioEmail] = useState("");
  const [proprioBiensIds, setProprioBiensIds] = useState<string[]>([]);
  const [proprioErreur, setProprioErreur] = useState("");

  // Accès / Clés & Badges
  const [accesMode, setAccesMode] = useState<"instructions" | "cles">("instructions");
  const [accesLogement, setAccesLogement] = useState("");
  const [accesDigicode, setAccesDigicode] = useState("");
  const [accesBoite, setAccesBoite] = useState("");
  const [accesEtapes, setAccesEtapes] = useState("");
  const [cleType, setCleType] = useState<
    "Clé" | "Badge" | "Boîte à clés" | "Télécommande" | "Bip parking"
  >("Clé");
  const [cleNumero, setCleNumero] = useState("");
  const [cleEmplacement, setCleEmplacement] = useState("");
  const [clePhotos, setClePhotos] = useState("1");

  // Encaissement rapide
  const [encMontant, setEncMontant] = useState("");
  const [encMethode, setEncMethode] = useState("Virement");
  const [encRef, setEncRef] = useState("");

  const logementDefaut = session.biens[0]?.nom ?? "Général";

  const handleOpenChange = (open: boolean) => {
    if (!open) onClose();
  };

  if (!modale) return null;

  if (modale.kind === "ajout-doc") {
    const catActuelle = docNom ? docCat : modale.categorie;
    const logVal = docLogement;
    const filtresCat = CONFIG_CATEGORIES_GESTION[catActuelle].filtres;
    const typeVal = filtresCat[0]?.libelle || "Document";

    return (
      <Dialog open onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-lg rounded-[16px] border border-[#e3e7f0] bg-white p-6 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#0f172a] shadow-xl">
          <DialogTitle className="text-[18px] font-bold text-[#0f172a]">
            Ajouter un document
          </DialogTitle>
          <button
            type="button"
            onClick={() => toastInfo("Modèles de documents : Outils › Modèles.")}
            className="mt-3 flex w-full cursor-pointer items-center gap-3 rounded-[12px] border border-[#c7d2f5] bg-[#f2f5fe] px-4 py-3.5 text-left"
          >
            <span className="grid size-[38px] shrink-0 place-items-center rounded-[10px] bg-[#002fa7] text-white">
              <PenLine className="size-[18px]" aria-hidden />
            </span>
            <span>
              <b className="block text-[#002fa7]">Créer un document à partir d’un modèle</b>
              <small className="text-[#667085]">
                Attestation de loyer CAF, quittance, contrat… prérempli avec le dossier
              </small>
            </span>
          </button>
          <div className="mt-3 flex items-center gap-2.5 text-[12px] text-[#667085] before:h-px before:flex-1 before:bg-[#e3e7f0] after:h-px after:flex-1 after:bg-[#e3e7f0]">
            ou importer un document existant
          </div>
          <div className="mt-3 space-y-3">
            <label className={LABEL_CLS}>
              Nom du document
              <input
                value={docNom}
                onChange={(e) => {
                  if (!docNom) setDocCat(modale.categorie);
                  setDocNom(e.target.value);
                }}
                placeholder="ex. Bail - Prénom Nom.pdf"
                className={INPUT_CLS}
              />
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={LABEL_CLS}>
                Catégorie
                <select
                  aria-label="Catégorie"
                  value={catActuelle}
                  onChange={(e) => {
                    const next = e.target.value as CategorieGestionDetail;
                    setDocCat(next);
                    setDocType("");
                  }}
                  className={INPUT_CLS}
                >
                  <option value="occupants">Occupants logements</option>
                  <option value="edl">États des lieux, Inventaire</option>
                  <option value="logements">Documents logements</option>
                  <option value="prestataires">Prestataires</option>
                  <option value="proprietaires">Propriétaires</option>
                  <option value="acces">Gestion des accès</option>
                </select>
              </label>
              <label className={LABEL_CLS}>
                Logement
                <select
                  aria-label="Logement"
                  value={logVal}
                  onChange={(e) => setDocLogement(e.target.value)}
                  className={INPUT_CLS}
                >
                  <option value="">Tous les logements</option>
                  {session.biens.map((b) => (
                    <option key={b.id} value={b.nom}>
                      {b.nom}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className={LABEL_CLS}>
              Fichier (facultatif)
              <input
                type="file"
                aria-label="Fichier (facultatif)"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f && !docNom) {
                    setDocCat(modale.categorie);
                    setDocNom(f.name);
                  }
                }}
                className="mt-1 block w-full text-[14px] text-[#0f172a] file:mr-2 file:rounded-[4px] file:border file:border-[#c7c7c7] file:bg-[#f0f0f0] file:px-2 file:py-0.5"
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!docNom.trim()}
              onClick={() => {
                const vue =
                  catActuelle === "occupants" || catActuelle === "prestataires"
                    ? "residents"
                    : catActuelle === "proprietaires"
                      ? "proprio"
                      : "logements";
                ajouterDocument({
                  id: idNouveau("doc"),
                  titre: docNom.trim(),
                  type: typeVal,
                  filtre: typeVal,
                  logement: logVal || "Multi",
                  date: aujourdHuiIso,
                  taille: "—",
                  modifiePar: auteur,
                  photos: 0,
                  vue,
                  ...(catActuelle === "occupants"
                    ? { occupant: "locataires" as const }
                    : catActuelle === "prestataires"
                      ? { occupant: "prestataires" as const }
                      : {}),
                });
                toastOk(`Document « ${docNom.trim()} » ajouté.`);
                setDocNom("");
                setDocType("");
                setDocLogement("");
                onClose();
              }}
              className={BTN_PRIMARY}
            >
              Ajouter
            </button>
            <button type="button" onClick={onClose} className={BTN_GHOST}>
              Annuler
            </button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (modale.kind === "creer-occupant") {
    return (
      <Dialog open onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-lg rounded-[16px] border border-[#e3e7f0] bg-white p-6 text-[#0f172a] shadow-xl">
          <DialogTitle className="text-[18px] font-bold text-[#0f172a]">
            Créer un occupant
          </DialogTitle>
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!occNom.trim()) {
                setOccErreur("Indiquez le nom et le prénom de l’occupant.");
                return;
              }
              upsertOccupant({
                id: idNouveau("occ"),
                nom: occNom.trim(),
                initiales: initialesDe(occNom),
                type: occType,
                logement: logementDefaut,
                telephone: occTel.trim(),
                email: occEmail.trim(),
                arrivee: aujourdHuiIso,
                statut: "Actif",
              });
              toastOk(`Fiche occupant créée pour ${occNom.trim()}.`);
              setOccNom("");
              setOccEmail("");
              setOccTel("");
              setOccErreur("");
              onClose();
            }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={LABEL_CLS}>
                Nom, prénom
                <input
                  value={occNom}
                  onChange={(e) => {
                    setOccNom(e.target.value);
                    setOccErreur("");
                  }}
                  placeholder="ex. Claire Martin"
                  className={INPUT_CLS}
                />
              </label>
              <label className={LABEL_CLS}>
                Type
                <select
                  aria-label="Type"
                  value={occType}
                  onChange={(e) => setOccType(e.target.value as "Locataire" | "Voyageur")}
                  className={INPUT_CLS}
                >
                  <option value="Locataire">Locataire (bail)</option>
                  <option value="Voyageur">Voyageur</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={LABEL_CLS}>
                E-mail
                <input
                  type="email"
                  value={occEmail}
                  onChange={(e) => setOccEmail(e.target.value)}
                  placeholder="nom@exemple.fr"
                  className={INPUT_CLS}
                />
              </label>
              <label className={LABEL_CLS}>
                Téléphone
                <input
                  value={occTel}
                  onChange={(e) => setOccTel(e.target.value)}
                  placeholder="+33 6 00 00 00 00"
                  className={INPUT_CLS}
                />
              </label>
            </div>
            <div className="rounded-[12px] border border-[#e3e7f0] bg-[#f8f9fc] p-3">
              <button
                type="button"
                onClick={() => setOccRechercheLien((v) => !v)}
                className={BTN_GHOST}
              >
                <Search className="size-4" aria-hidden />
                Rechercher et associer l’occupant
              </button>
              <p className="mt-1.5 text-[12px] text-[#667085]">
                Si l’occupant a déjà un compte Hücasa, il reçoit une demande d’ajout qu’il peut
                accepter ou refuser.
              </p>
              {occRechercheLien ? (
                <p className="mt-2 text-[12.5px] font-medium text-[#002fa7]">
                  {occEmail.includes("@")
                    ? `Une demande d’association pourra être envoyée à ${occEmail}.`
                    : "Saisissez d’abord l’adresse e-mail de l’occupant ci-dessus."}
                </p>
              ) : null}
            </div>
            {occErreur ? (
              <p className="text-[12.5px] font-medium text-[#d9442f]">{occErreur}</p>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className={BTN_GHOST}>
                Annuler
              </button>
              <button type="submit" className={BTN_PRIMARY}>
                Créer la fiche
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    );
  }

  if (modale.kind === "importer-occupants") {
    return (
      <Dialog open onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-md rounded-[16px] border border-[#e3e7f0] bg-white p-6 text-[#0f172a] shadow-xl">
          <DialogTitle className="text-[18px] font-bold text-[#0f172a]">Importer</DialogTitle>
          <p className="mt-1 text-[13px] text-[#667085]">Depuis un fichier ou une plateforme</p>
          <div className="mt-4 space-y-2.5">
            {["Fichier Excel / CSV d’occupants", "Airbnb", "Booking.com"].map((source) => (
              <div
                key={source}
                className="flex items-center justify-between rounded-[12px] border border-[#e3e7f0] px-3.5 py-2.5"
              >
                <b className="text-[13.5px] font-semibold text-[#0f172a]">{source}</b>
                <button
                  type="button"
                  onClick={() => {
                    toastInfo(
                      `Import « ${source} » prêt : connectez ou sélectionnez votre export.`,
                    );
                    onClose();
                  }}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#e3e7f0] bg-white px-3 text-[12.5px] font-semibold text-[#0f172a] hover:bg-[#f6f8fd]"
                >
                  <Upload className="size-3.5" aria-hidden />
                  Importer
                </button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (modale.kind === "creer-edl") {
    const logVal = edlLogement || logementDefaut;
    return (
      <Dialog open onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-lg rounded-[16px] border border-[#e3e7f0] bg-white p-6 text-[#0f172a] shadow-xl">
          <DialogTitle className="text-[18px] font-bold text-[#0f172a]">
            Créer un état des lieux ou inventaire
          </DialogTitle>
          <p className="mt-1 text-[13px] text-[#667085]">
            Choisissez le type de constat, le logement et l’occupant concerné.
          </p>
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={LABEL_CLS}>
                Type de document
                <select
                  aria-label="Type de document"
                  value={edlKind}
                  onChange={(e) => setEdlKind(e.target.value as "ee" | "es" | "il" | "im")}
                  className={INPUT_CLS}
                >
                  <option value="ee">EDL entrée</option>
                  <option value="es">EDL sortie</option>
                  <option value="il">Inventaire logement</option>
                  <option value="im">Inventaire mobilier</option>
                </select>
              </label>
              <label className={LABEL_CLS}>
                Date
                <input
                  type="date"
                  value={edlDate}
                  onChange={(e) => setEdlDate(e.target.value)}
                  className={INPUT_CLS}
                />
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={LABEL_CLS}>
                Logement
                <select
                  aria-label="Logement"
                  value={logVal}
                  onChange={(e) => setEdlLogement(e.target.value)}
                  className={INPUT_CLS}
                >
                  {session.biens.length === 0 ? (
                    <option value="Général">Général</option>
                  ) : (
                    session.biens.map((b) => (
                      <option key={b.id} value={b.nom}>
                        {b.nom}
                      </option>
                    ))
                  )}
                </select>
              </label>
              <label className={LABEL_CLS}>
                Occupant
                <input
                  value={edlOcc}
                  onChange={(e) => setEdlOcc(e.target.value)}
                  placeholder="Nom de l’occupant (optionnel)"
                  className={INPUT_CLS}
                />
              </label>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <Link
              to="/outils/etats-des-lieux"
              onClick={onClose}
              className="text-[13px] font-semibold text-[#002fa7] hover:underline"
            >
              Ouvrir l’éditeur complet EDL →
            </Link>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className={BTN_GHOST}>
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  if (edlKind === "ee" || edlKind === "es") {
                    const typeEdl = edlKind === "ee" ? "Entrée" : "Sortie";
                    poserCollection("edl", (liste) => [
                      {
                        id: idNouveau("edl"),
                        logement: logVal,
                        type: typeEdl,
                        occupant: edlOcc.trim(),
                        date: edlDate || aujourdHuiIso,
                        pieces: [],
                      },
                      ...liste,
                    ]);
                    toastOk(`État des lieux (${typeEdl}) créé pour ${logVal}.`);
                  } else {
                    const lib = edlKind === "il" ? "Inventaire logement" : "Inventaire mobilier";
                    ajouterDocument({
                      id: idNouveau("doc"),
                      titre: `${lib} — ${logVal}`,
                      type: lib,
                      filtre: lib,
                      logement: logVal,
                      date: edlDate || aujourdHuiIso,
                      taille: "—",
                      modifiePar: auteur,
                      photos: 0,
                      vue: "logements",
                    });
                    toastOk(`${lib} créé pour ${logVal}.`);
                  }
                  setEdlOcc("");
                  onClose();
                }}
                className={BTN_PRIMARY}
              >
                Créer
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (modale.kind === "comparer-edl") {
    const [a, b] = modale.lignes;
    const memeLogement = a.logement.toLowerCase() === b.logement.toLowerCase();
    return (
      <Dialog open onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-2xl rounded-[16px] border border-[#e3e7f0] bg-white p-6 text-[#0f172a] shadow-xl">
          <DialogTitle className="text-[18px] font-bold text-[#0f172a]">
            Comparaison d’états des lieux ⇄
          </DialogTitle>
          {!memeLogement ? (
            <p className="mt-2 rounded-[10px] border border-[#f5d0a9] bg-[#fff8ef] px-3 py-2 text-[13px] text-[#9a4d00]">
              Attention : ces deux documents concernent des logements différents ({a.logement} et{" "}
              {b.logement}).
            </p>
          ) : null}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[a, b].map((item) => (
              <div
                key={item.id}
                className="rounded-[12px] border border-[#e3e7f0] bg-[#f8f9fc] p-3.5 text-[13px]"
              >
                <p className="font-mono text-[11px] text-[#667085]">{item.ref}</p>
                <p className="mt-0.5 font-bold text-[#0f172a]">{item.nom}</p>
                <p className="mt-1 text-[#667085]">Logement : {item.logement}</p>
                <p className="text-[#667085]">Date : {item.dateAffiche}</p>
                {item.who ? <p className="text-[#667085]">Occupant : {item.who}</p> : null}
              </div>
            ))}
          </div>
          <div className="mt-5 flex justify-end">
            <button type="button" onClick={onClose} className={BTN_PRIMARY}>
              Fermer
            </button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (modale.kind === "creer-prestataire") {
    return (
      <Dialog open onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-lg rounded-[16px] border border-[#e3e7f0] bg-white p-6 text-[#0f172a] shadow-xl">
          <DialogTitle className="text-[18px] font-bold text-[#0f172a]">
            Créer un prestataire
          </DialogTitle>
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!prestaNom.trim()) {
                setPrestaErreur("Indiquez le nom ou la société du prestataire.");
                return;
              }
              const catMap: Record<string, CategoriePrestataire> = {
                Ménage: "Ménage",
                Plomberie: "Maintenance",
                Électricité: "Maintenance",
                Maintenance: "Maintenance",
                "Check-in": "Accueil",
                Travaux: "Maintenance",
              };
              ajouterPrestataire({
                nom: prestaNom.trim(),
                categorie: catMap[prestaMetier] ?? "Maintenance",
                telephone: prestaTel.trim(),
                email: prestaEmail.trim(),
                ville: "",
                actif: true,
                note: 5,
              });
              toastOk(`Prestataire « ${prestaNom.trim()} » créé (${prestaRythme}).`);
              setPrestaNom("");
              setPrestaEmail("");
              setPrestaTel("");
              setPrestaErreur("");
              onClose();
            }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={LABEL_CLS}>
                Nom ou société
                <input
                  value={prestaNom}
                  onChange={(e) => {
                    setPrestaNom(e.target.value);
                    setPrestaErreur("");
                  }}
                  placeholder="ex. Clean Riviera"
                  className={INPUT_CLS}
                />
              </label>
              <label className={LABEL_CLS}>
                Métier
                <select
                  aria-label="Métier"
                  value={prestaMetier}
                  onChange={(e) => setPrestaMetier(e.target.value)}
                  className={INPUT_CLS}
                >
                  {["Ménage", "Plomberie", "Électricité", "Maintenance", "Check-in", "Travaux"].map(
                    (m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ),
                  )}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={LABEL_CLS}>
                E-mail
                <input
                  type="email"
                  value={prestaEmail}
                  onChange={(e) => setPrestaEmail(e.target.value)}
                  placeholder="contact@societe.fr"
                  className={INPUT_CLS}
                />
              </label>
              <label className={LABEL_CLS}>
                Téléphone
                <input
                  value={prestaTel}
                  onChange={(e) => setPrestaTel(e.target.value)}
                  placeholder="+33 6 00 00 00 00"
                  className={INPUT_CLS}
                />
              </label>
            </div>
            <label className={LABEL_CLS}>
              Rythme de facturation et de paiement
              <select
                aria-label="Rythme de facturation et de paiement"
                value={prestaRythme}
                onChange={(e) => setPrestaRythme(e.target.value)}
                className={INPUT_CLS}
              >
                <option>À la mission</option>
                <option>Hebdomadaire</option>
                <option>Mensuel (fin de mois)</option>
              </select>
              <small className="mt-1 block font-normal text-[#667085]">
                Les missions réalisées sont regroupées en une seule facture par période.
              </small>
            </label>
            {prestaErreur ? (
              <p className="text-[12.5px] font-medium text-[#d9442f]">{prestaErreur}</p>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className={BTN_GHOST}>
                Annuler
              </button>
              <button type="submit" className={BTN_PRIMARY}>
                Créer et inviter
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    );
  }

  if (modale.kind === "creer-proprietaire") {
    return (
      <Dialog open onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-lg rounded-[16px] border border-[#e3e7f0] bg-white p-6 text-[#0f172a] shadow-xl">
          <DialogTitle className="text-[18px] font-bold text-[#0f172a]">
            Créer propriétaire
          </DialogTitle>
          <p className="mt-2 text-[13px] text-[#0f172a]">
            Ajouter un compte existant sur la plateforme (rechercher par adresse mail et faire une
            demande de rattachement)
          </p>
          <div className="mt-2 flex gap-2">
            <input
              type="email"
              value={proprioSearchMail}
              onChange={(e) => setProprioSearchMail(e.target.value)}
              placeholder="Rechercher un compte déjà existant – adresse mail"
              className="h-10 min-w-0 flex-1 rounded-[10px] border border-[#e3e7f0] bg-white px-3 text-[13.5px] text-[#0f172a] outline-none placeholder:text-[#667085] focus:border-[#002fa7]"
            />
            <button
              type="button"
              onClick={() => {
                if (!proprioSearchMail.includes("@")) {
                  toastErreur("Saisissez une adresse e-mail valide.");
                  return;
                }
                toastOk(
                  `Demande de rattachement envoyée à ${proprioSearchMail}. Le propriétaire choisira les logements à vous confier.`,
                );
                setProprioSearchMail("");
                onClose();
              }}
              className={BTN_PRIMARY}
            >
              Demander l’ajout
            </button>
          </div>
          <p className="mt-1 text-[12px] text-[#667085]">
            Si l’adresse mail est rattachée, le propriétaire recevra votre demande d’ajout et
            choisira les logements qu’il vous confie.
          </p>

          <hr className="my-4 border-t border-[#e3e7f0]" />

          <p className="text-[13px] text-[#0f172a]">
            Créer un compte pour un tiers : le propriétaire délègue la création de son espace et de
            ses annonces ; il disposera de ses propres identifiants, envoyés sur son adresse mail.
          </p>
          <form
            className="mt-3 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!proprioNom.trim()) {
                setProprioErreur("Indiquez le nom, prénom ou la société du propriétaire.");
                return;
              }
              if (proprioBiensIds.length > 0) {
                poserCollection("biens", (liste) =>
                  liste.map((b) =>
                    proprioBiensIds.includes(b.id) ? { ...b, proprietaire: proprioNom.trim() } : b,
                  ),
                );
              } else {
                ajouterDocument({
                  id: idNouveau("doc"),
                  titre: `Fiche propriétaire — ${proprioNom.trim()}`,
                  type: "Fiche propriétaire",
                  filtre: "Propriétaire",
                  logement: logementDefaut,
                  date: aujourdHuiIso,
                  taille: "—",
                  modifiePar: auteur,
                  photos: 0,
                  vue: "proprio",
                });
              }
              toastOk(`Propriétaire « ${proprioNom.trim()} » enregistré.`);
              setProprioNom("");
              setProprioEmail("");
              setProprioBiensIds([]);
              setProprioErreur("");
              onClose();
            }}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={LABEL_CLS}>
                Nom, prénom ou société
                <input
                  value={proprioNom}
                  onChange={(e) => {
                    setProprioNom(e.target.value);
                    setProprioErreur("");
                  }}
                  placeholder="ex. SCI Riviera"
                  className={INPUT_CLS}
                />
              </label>
              <label className={LABEL_CLS}>
                E-mail
                <input
                  type="email"
                  value={proprioEmail}
                  onChange={(e) => setProprioEmail(e.target.value)}
                  placeholder="proprietaire@exemple.fr"
                  className={INPUT_CLS}
                />
              </label>
            </div>
            <div>
              <span className={LABEL_CLS}>Logements à rattacher</span>
              {session.biens.length === 0 ? (
                <p className="mt-1 text-[12.5px] text-[#667085]">
                  Aucun logement enregistré pour le moment.
                </p>
              ) : (
                <div className="mt-1.5 max-h-36 space-y-1.5 overflow-y-auto rounded-[10px] border border-[#e3e7f0] p-2.5">
                  {session.biens.map((b) => {
                    const checked = proprioBiensIds.includes(b.id);
                    return (
                      <label key={b.id} className="flex items-center gap-2 text-[13px]">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setProprioBiensIds((prev) =>
                              checked ? prev.filter((id) => id !== b.id) : [...prev, b.id],
                            )
                          }
                        />
                        <span>{b.nom}</span>
                        {b.proprietaire ? (
                          <small className="text-[#667085]">· actuel : {b.proprietaire}</small>
                        ) : null}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            {proprioErreur ? (
              <p className="text-[12.5px] font-medium text-[#d9442f]">{proprioErreur}</p>
            ) : null}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className={BTN_GHOST}>
                Annuler
              </button>
              <button type="submit" className={BTN_PRIMARY}>
                Créer le compte
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    );
  }

  if (modale.kind === "creer-acces") {
    const logVal = accesLogement || modale.logementInit || logementDefaut;
    const mode = modale.onglet ?? accesMode;
    return (
      <Dialog open onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-lg rounded-[16px] border border-[#e3e7f0] bg-white p-6 text-[#0f172a] shadow-xl">
          <DialogTitle className="flex items-center gap-2 text-[18px] font-bold text-[#0f172a]">
            <KeyRound className="size-5 text-[#002fa7]" aria-hidden />
            Gestion des accès
          </DialogTitle>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setAccesMode("instructions")}
              className={mode === "instructions" ? BTN_PRIMARY : BTN_GHOST}
            >
              Instructions d’accès
            </button>
            <button
              type="button"
              onClick={() => setAccesMode("cles")}
              className={mode === "cles" ? BTN_PRIMARY : BTN_GHOST}
            >
              Clés &amp; Badges
            </button>
          </div>
          <div className="mt-4 space-y-3">
            <label className={LABEL_CLS}>
              Logement
              <select
                aria-label="Logement"
                value={logVal}
                onChange={(e) => setAccesLogement(e.target.value)}
                className={INPUT_CLS}
              >
                {session.biens.length === 0 ? (
                  <option value="Général">Général</option>
                ) : (
                  session.biens.map((b) => (
                    <option key={b.id} value={b.nom}>
                      {b.nom}
                    </option>
                  ))
                )}
              </select>
            </label>
            {mode === "instructions" ? (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className={LABEL_CLS}>
                    Digicode immeuble
                    <input
                      value={accesDigicode}
                      onChange={(e) => setAccesDigicode(e.target.value)}
                      placeholder="ex. 4829A"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className={LABEL_CLS}>
                    Code boîte à clés
                    <input
                      value={accesBoite}
                      onChange={(e) => setAccesBoite(e.target.value)}
                      placeholder="ex. 1904"
                      className={INPUT_CLS}
                    />
                  </label>
                </div>
                <label className={LABEL_CLS}>
                  Étapes d’arrivée (affichées au résident)
                  <textarea
                    rows={3}
                    value={accesEtapes}
                    onChange={(e) => setAccesEtapes(e.target.value)}
                    placeholder="1. Entrez par le portail principal… 2. Boîte à clés à gauche…"
                    className="mt-1 w-full rounded-[10px] border border-[#e3e7f0] bg-white p-3 text-[13.5px] text-[#0f172a] outline-none placeholder:text-[#667085] focus:border-[#002fa7]"
                  />
                </label>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className={LABEL_CLS}>
                    Type d’accès
                    <select
                      aria-label="Type d’accès"
                      value={cleType}
                      onChange={(e) =>
                        setCleType(
                          e.target.value as
                            "Clé" | "Badge" | "Boîte à clés" | "Télécommande" | "Bip parking",
                        )
                      }
                      className={INPUT_CLS}
                    >
                      <option value="Clé">Clé</option>
                      <option value="Badge">Badge</option>
                      <option value="Boîte à clés">Boîte à clés</option>
                      <option value="Télécommande">Télécommande</option>
                      <option value="Bip parking">Bip parking</option>
                    </select>
                  </label>
                  <label className={LABEL_CLS}>
                    Numéro / Référence
                    <input
                      value={cleNumero}
                      onChange={(e) => setCleNumero(e.target.value)}
                      placeholder="ex. VG-4821"
                      className={INPUT_CLS}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className={LABEL_CLS}>
                    Emplacement
                    <input
                      value={cleEmplacement}
                      onChange={(e) => setCleEmplacement(e.target.value)}
                      placeholder="ex. Porte d’entrée / Armoire A"
                      className={INPUT_CLS}
                    />
                  </label>
                  <label className={LABEL_CLS}>
                    Nombre de photos
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={clePhotos}
                      onChange={(e) => setClePhotos(e.target.value)}
                      className={INPUT_CLS}
                    />
                  </label>
                </div>
              </>
            )}
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={onClose} className={BTN_GHOST}>
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                if (mode === "instructions") {
                  ajouterDocument({
                    id: idNouveau("doc"),
                    titre: `Instructions d’accès — ${logVal}`,
                    type: "Instructions d’accès",
                    filtre: "Instructions d’accès",
                    logement: logVal,
                    date: aujourdHuiIso,
                    taille: "—",
                    modifiePar: auteur,
                    photos: 0,
                    vue: "logements",
                  });
                  toastOk(`Instructions d’accès enregistrées pour ${logVal}.`);
                } else {
                  const estBadge = cleType === "Badge";
                  ajouterDocument({
                    id: idNouveau("doc"),
                    titre: `Gestion ${estBadge ? "badges" : "clés"} — ${logVal}${cleNumero ? " (" + cleNumero + ")" : ""}`,
                    type: estBadge ? "Gestion des badges" : "Gestion des clés",
                    filtre: estBadge ? "Gestion des badges" : "Gestion des clés",
                    logement: logVal,
                    date: aujourdHuiIso,
                    taille: "—",
                    modifiePar: auteur,
                    photos: Math.max(0, Number(clePhotos) || 0),
                    vue: "logements",
                  });
                  toastOk(`${cleType} enregistré(e) pour ${logVal}.`);
                }
                onClose();
              }}
              className={BTN_PRIMARY}
            >
              Enregistrer
            </button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (modale.kind === "encaissement") {
    const montantVal = encMontant || String(modale.montantInit || "");
    return (
      <Dialog open onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-md rounded-[16px] border border-[#e3e7f0] bg-white p-6 text-[#0f172a] shadow-xl">
          <DialogTitle className="text-[18px] font-bold text-[#0f172a]">
            Enregistrer un encaissement
          </DialogTitle>
          <p className="mt-1 text-[13px] text-[#667085]">{modale.nom}</p>
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className={LABEL_CLS}>
                Montant (€)
                <input
                  type="number"
                  min={0}
                  value={montantVal}
                  onChange={(e) => setEncMontant(e.target.value)}
                  className={INPUT_CLS}
                />
              </label>
              <label className={LABEL_CLS}>
                Moyen de paiement
                <select
                  aria-label="Moyen de paiement"
                  value={encMethode}
                  onChange={(e) => setEncMethode(e.target.value)}
                  className={INPUT_CLS}
                >
                  <option>Virement</option>
                  <option>Carte bancaire</option>
                  <option>Prélèvement</option>
                  <option>Chèque</option>
                  <option>Espèces</option>
                </select>
              </label>
            </div>
            <label className={LABEL_CLS}>
              Référence (optionnel)
              <input
                value={encRef}
                onChange={(e) => setEncRef(e.target.value)}
                placeholder="ex. VIR-2026-12"
                className={INPUT_CLS}
              />
            </label>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={onClose} className={BTN_GHOST}>
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                const m = Math.max(0, Number(montantVal) || 0);
                if (modale.loyerId) {
                  validerLoyer(modale.loyerId, {
                    methode: encMethode,
                    reference: encRef.trim() || `ENC-${Date.now().toString().slice(-4)}`,
                  });
                  toastOk(`Loyer validé (${m.toLocaleString("fr-FR")} € · ${encMethode}).`);
                } else if (modale.reservationId) {
                  const res = session.reservationsDossier.find(
                    (r) => r.id === modale.reservationId,
                  );
                  enregistrerEncaissement(modale.reservationId, (res?.paye ?? 0) + m, {
                    methode: encMethode,
                    reference: encRef.trim(),
                    ajoutePar: auteur,
                  });
                  toastOk(`Encaissement de ${m.toLocaleString("fr-FR")} € enregistré.`);
                }
                setEncMontant("");
                setEncRef("");
                onClose();
              }}
              className={BTN_PRIMARY}
            >
              Valider l’encaissement
            </button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // detail-ligne
  const { ligne } = modale;
  const texte = texteApercuLigne(ligne, session);
  const sourceLigne = ligne.source;
  const loyerLie =
    sourceLigne.kind === "loyer"
      ? session.loyers.find((l) => l.id === sourceLigne.loyerId)
      : undefined;
  const resaLiee =
    sourceLigne.kind === "reservation"
      ? session.reservationsDossier.find((r) => r.id === sourceLigne.reservationId)
      : undefined;

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-xl rounded-[16px] border border-[#e3e7f0] bg-white p-6 text-[#0f172a] shadow-xl">
        <DialogTitle className="text-[18px] font-bold text-[#0f172a]">
          {ligne.nom}
          {ligne.who ? ` · ${ligne.who}` : ""}
        </DialogTitle>
        <p className="mt-0.5 text-[12.5px] text-[#667085]">
          <span className="font-mono">{ligne.ref}</span> · {ligne.logement} ·{" "}
          {formaterDateGestion(ligne.dateIso, ligne.dateAffiche)}
        </p>

        <pre className="mt-4 max-h-72 overflow-y-auto whitespace-pre-wrap rounded-[12px] border border-[#e3e7f0] bg-[#f8f9fc] p-4 font-sans text-[13px] leading-relaxed text-[#0f172a]">
          {texte}
        </pre>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {loyerLie && !loyerLie.valide ? (
              <button
                type="button"
                onClick={() =>
                  onOpen({
                    kind: "encaissement",
                    loyerId: loyerLie.id,
                    nom: `${loyerLie.locataire} · ${loyerLie.bienNom}`,
                    montantInit: loyerLie.montant,
                  })
                }
                className={BTN_GHOST}
              >
                Enregistrer un encaissement
              </button>
            ) : null}
            {loyerLie && !loyerLie.quittance ? (
              <button
                type="button"
                onClick={() => {
                  marquerQuittance(loyerLie.id);
                  toastOk(`Quittance émise pour ${loyerLie.locataire}.`);
                  onClose();
                }}
                className={BTN_GHOST}
              >
                <ShieldCheck className="size-4 text-[#002fa7]" aria-hidden />
                Émettre la quittance
              </button>
            ) : null}
            {resaLiee && resaLiee.paye < resaLiee.montant ? (
              <button
                type="button"
                onClick={() =>
                  onOpen({
                    kind: "encaissement",
                    reservationId: resaLiee.id,
                    nom: `${resaLiee.occupant} · ${ligne.logement}`,
                    montantInit: Math.max(0, resaLiee.montant - resaLiee.paye),
                  })
                }
                className={BTN_GHOST}
              >
                Enregistrer un encaissement
              </button>
            ) : null}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                telechargerTexteDocument(`${ligne.nom.replace(/[^\wÀ-ÿ]+/g, "_")}.txt`, texte)
              }
              className={BTN_PRIMARY}
            >
              <Download className="size-4" aria-hidden />
              Télécharger
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
