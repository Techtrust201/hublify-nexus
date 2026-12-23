import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, Building2, Gift, Upload, User } from "lucide-react";
import { useAuth } from "@/auth/auth-context";
import { FormulaireMotDePasse } from "@/components/compte/FormulaireMotDePasse";
import { OngletFidelite } from "@/components/compte/OngletFidelite";
import { OngletIa } from "@/components/compte/OngletIa";
import {
  messageCompte,
  siretValide,
  useCompteEntreprise,
  type CompteEntreprise,
} from "@/data/compte-gestionnaire";
import {
  chargerProfilDistant,
  sauverIdentiteDistante,
  type DocumentProfil,
} from "@/data/profil-remote";
import {
  verifierSiretRegistre,
  type ResultatRegistre,
} from "@/data/registre-entreprises.functions";
import { choisirAbonnement, chargerAbonnement } from "@/data/abonnement.functions";
import { useReglagesEtendus } from "@/data/reglages-etendus";
import {
  libelleAnnoncesIncluses,
  offreParId,
  OFFRES,
  REMISE_ANNUELLE,
  type IdOffre,
  type PeriodeOffre,
} from "@/design/offres";
import {
  ABONNEMENT_VIDE,
  periodeLibelle,
  prixAffiche,
  titreAbonnement,
  type AbonnementCompte,
} from "@/lib/abonnement";
import { formatJourFr, versIsoJour } from "@/data/reservations-mo1";
import { modifierSession, useSession } from "@/data/session";
import type { ParametrageSession } from "@/data/parametrage-mo1";
import { authClient } from "@/lib/auth-client";
import { deposerFichier, listerFichiers } from "@/lib/documents.functions";
import { confirmer, toastErreur, toastOk } from "@/lib/feedback";
import { preparerFichier } from "@/lib/fichiers-client";
import {
  carteProFormatValide,
  certification,
  decrireAppareil,
  descriptionEquipe,
  dirigeantConcordant,
  estSocieteInitial,
  formaterCartePro,
  masquerIban,
  ONGLETS_COMPTE,
  tvaDepuisSiren,
  type OngletCompte,
} from "@/lib/mon-compte";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/* Mesures de la maquette Claude « Mon compte » (styles .st, .st-card, .fld, .btn…). */
const CARTE = "rounded-2xl border border-[#e3e6ef] bg-white px-[22px] py-5";
const H3 = "m-0 text-[17px] font-bold text-[#151a33]";
const SOUS = "mt-1 text-[13px] text-[#646a8a]";
const LABEL = "text-[13px] font-semibold text-[#646a8a]";
const CHAMP =
  "min-h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-[#f3f4f8] px-[11px] py-[9px] text-base text-[#151a33] outline-none focus:border-[#002382] disabled:opacity-60";
const BTN =
  "inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#002fa7] px-4 py-2.5 text-[15px] font-bold text-white hover:bg-[#002382] disabled:cursor-not-allowed disabled:opacity-45";
const BTN_GHOST =
  "inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-4 py-2.5 text-[15px] font-bold text-[#151a33] hover:border-[#002382]";
const BTN_SM = "min-h-9 px-3 py-1.5 text-[13px]";
const NOTE = "mt-2 text-[13px] text-[#646a8a]";

export function MonCompte({
  onglet,
  onOnglet,
}: {
  onglet: OngletCompte;
  onOnglet: (o: OngletCompte) => void;
}) {
  const actifRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    // Sur mobile, le bandeau d'onglets défile : l'onglet ouvert reste visible.
    actifRef.current?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [onglet]);
  return (
    <div className="mx-auto w-full max-w-[1212px]">
      <div className="mb-4 mt-1">
        <h1 className="m-0 text-[clamp(26px,3vw,34px)] font-extrabold leading-[1.1] text-[#151a33]">
          Mon compte
        </h1>
        <p className="mt-1 text-[15px] text-[#646a8a]">
          Vos informations, votre statut, votre fidélité, vos notifications et votre abonnement
        </p>
      </div>
      <div className="grid items-start gap-4 md:grid-cols-[210px_minmax(0,1fr)] md:gap-[22px]">
        <nav
          aria-label="Rubriques du compte"
          className="flex flex-wrap gap-1 pb-1 md:sticky md:top-3 md:flex-col md:pb-0"
        >
          {ONGLETS_COMPTE.map((o) => (
            <button
              key={o.id}
              ref={onglet === o.id ? actifRef : undefined}
              type="button"
              aria-current={onglet === o.id ? "page" : undefined}
              onClick={() => onOnglet(o.id)}
              className={cn(
                "shrink-0 rounded-[10px] px-3.5 py-2.5 text-left text-sm text-[#151a33] hover:bg-[#eff1f7]",
                onglet === o.id && "bg-[#e3e9f8] font-bold text-[#002fa7] hover:bg-[#e3e9f8]",
              )}
            >
              {o.libelle}
            </button>
          ))}
        </nav>
        <div className="flex min-w-0 max-w-[980px] flex-col gap-4">
          {onglet === "infos" && <OngletInformations />}
          {onglet === "paie" && <OngletPaiement />}
          {onglet === "fidelite" && <OngletFidelite />}
          {onglet === "notif" && <OngletNotifications />}
          {onglet === "abo" && <OngletAbonnement />}
          {onglet === "secu" && <OngletSecurite />}
          {onglet === "ia" && <OngletIa />}
          <ZoneSensible />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Informations

function OngletInformations() {
  const auth = useAuth();
  const { compte, etendu, sauver } = useCompteEntreprise();
  const [brouillon, setBrouillon] = useState<CompteEntreprise>(compte);
  const [touche, setTouche] = useState(false);
  const [prenom, setPrenom] = useState(auth?.prenom ?? "");
  const [nom, setNom] = useState(auth?.nom ?? "");
  const email = auth?.email ?? "";
  const [tel1, setTel1] = useState("");
  const [tel2, setTel2] = useState("");
  const [naissance, setNaissance] = useState("");
  const [typePiece, setTypePiece] = useState("Carte nationale d’identité");
  const [docs, setDocs] = useState<DocumentProfil[]>([]);
  const [registre, setRegistre] = useState<ResultatRegistre | null>(null);
  const [verifEnCours, setVerifEnCours] = useState(false);
  const [carteVerifiee, setCarteVerifiee] = useState<boolean | null>(null);

  useEffect(() => {
    if (!touche) setBrouillon(compte);
  }, [compte, touche]);

  useEffect(() => {
    let vivant = true;
    void (async () => {
      const res = await chargerProfilDistant();
      if (!vivant) return;
      if (res.ok) {
        const { identite, documents } = res.profil;
        if (identite.prenom) setPrenom(identite.prenom);
        if (identite.nom) setNom(identite.nom);
        setTel1(identite.telephone1);
        setTel2(identite.telephone2);
        setNaissance(identite.naissance ? formatJourFr(identite.naissance) : "");
        setDocs(documents);
      }
      const fichiers = await listerFichiers({ data: { contexte: "profil" } });
      if (!vivant || !fichiers.ok || fichiers.fichiers.length === 0) return;
      const pieces: DocumentProfil[] = fichiers.fichiers.map((f) => ({
        id: f.id,
        titre: f.cote === "verso" ? "Carte d'identité — verso" : "Carte d'identité — recto",
        statut: "En attente",
        fichier: { nom: f.nom, mime: f.mime, base64: "" },
      }));
      setDocs((actuels) => [...actuels.filter((d) => !/recto|verso/i.test(d.titre)), ...pieces]);
    })();
    return () => {
      vivant = false;
    };
  }, []);

  const recto = docs.find((d) => /recto/i.test(d.titre));
  const verso = docs.find((d) => /verso/i.test(d.titre));
  const piece = recto ?? verso;
  const estSociete = estSocieteInitial(brouillon.estSociete, compte.raisonSociale, compte.siret);
  const etapes = certification({
    prenom,
    nom,
    telephone: tel1,
    recto: Boolean(piece),
    verso: Boolean(piece),
    estSociete,
    raisonSociale: compte.raisonSociale,
    siret: compte.siret,
    detenteurCarteT: compte.detenteurCarteT,
    numeroAgrement: compte.numeroAgrement,
  });

  const patch = (p: Partial<CompteEntreprise>) => {
    setTouche(true);
    setBrouillon((b) => ({ ...b, ...p }));
  };

  /**
   * `garderBrouillon` : la sauvegarde ne concerne qu'une partie de la page (réponse Oui/Non,
   * carte professionnelle, sortie d'équipe) ; les saisies en cours ailleurs ne sont pas effacées.
   */
  const enregistrerCompte = async (
    suivant: CompteEntreprise,
    message: string,
    garderBrouillon = false,
  ) => {
    const erreur = messageCompte(suivant);
    if (erreur) {
      toastErreur(erreur);
      return false;
    }
    const res = await sauver(suivant);
    if (!res.ok) {
      toastErreur(
        res.raison === "interdit"
          ? "Vos droits ne permettent pas de modifier le compte de la société."
          : "Le compte n'a pas pu être enregistré. Réessayez dans un instant.",
      );
      return false;
    }
    if (!garderBrouillon) setTouche(false);
    toastOk(message);
    return true;
  };

  const deposerPiece = (cote: "recto" | "verso", fichier: File) => {
    const titre = cote === "recto" ? "Carte d'identité — recto" : "Carte d'identité — verso";
    void (async () => {
      const prepare = await preparerFichier(fichier, "profil");
      if (!prepare.ok) {
        toastErreur(prepare.erreur);
        return;
      }
      const res = await deposerFichier({
        data: {
          contexte: "profil",
          refId: "identite",
          cote,
          nom: prepare.fichier.nom,
          mime: prepare.fichier.mime,
          base64: prepare.fichier.base64,
        },
      });
      if (!res.ok) {
        toastErreur(res.erreur);
        return;
      }
      const doc: DocumentProfil = {
        id: res.fichier.id,
        titre,
        statut: "En attente",
        fichier: { nom: res.fichier.nom, mime: res.fichier.mime, base64: "" },
      };
      setDocs((liste) => [...liste.filter((d) => d.titre !== titre), doc]);
      toastOk(`${titre} enregistrée.`);
    })();
  };

  const verifierSiret = async () => {
    if (!siretValide(brouillon.siret)) {
      setRegistre({ ok: false, raison: "invalide" });
      return;
    }
    setVerifEnCours(true);
    const res = await verifierSiretRegistre({ data: { siret: brouillon.siret } });
    setVerifEnCours(false);
    setRegistre(res);
    if (res.ok) {
      const e = res.entreprise;
      patch({
        raisonSociale: brouillon.raisonSociale.trim() || e.nom,
        adresse: brouillon.adresse.trim() || e.adresse,
        tvaIntra: brouillon.tvaIntra.trim() || tvaDepuisSiren(e.siren),
        representantLegal:
          brouillon.representantLegal.trim() ||
          (dirigeantConcordant(e.dirigeants, prenom, nom) ? `${prenom} ${nom}`.trim() : ""),
      });
    }
  };

  const statut = (
    <section
      aria-label="Statut du compte"
      className={cn(
        CARTE,
        "border-[#d9def0]",
        etapes.pro && "border-[#9fd5b2] bg-[linear-gradient(180deg,#f2fbf5,#fff)]",
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        <span
          className={cn(
            "self-start whitespace-nowrap rounded-[10px] px-3 py-2 text-[13px] font-bold",
            etapes.pro
              ? "bg-[#1e7b3a] text-white"
              : "border border-[#d7dcea] bg-[#eef1f7] text-[#3c4766]",
          )}
        >
          {etapes.pro ? "✓ Professionnel vérifié" : "Particulier"}
        </span>
        <div>
          <h2 className={H3}>Statut du compte</h2>
          <p className={SOUS}>
            {etapes.pro ? (
              <>
                Votre société est renseignée avec un SIRET valide : votre compte est au statut
                Professionnel vérifié.
                {etapes.cartePro
                  ? " Votre carte professionnelle est renseignée au format officiel."
                  : " Pour encaisser les loyers puis les reverser aux propriétaires, ajoutez votre carte professionnelle (section 3)."}
              </>
            ) : (
              <>
                Votre compte est au statut <b>Particulier</b>. Validez au minimum la section{" "}
                <b>Société</b> ci-dessous pour être certifié <b>Professionnel vérifié</b>.
              </>
            )}
          </p>
        </div>
      </div>
      <ol className="mt-3.5 grid list-none gap-2.5 p-0 md:grid-cols-3">
        {(
          [
            [etapes.identite, "Identité", "Recommandée · coordonnées et pièce d’identité"],
            [etapes.societe, "Société ou auto-entreprise", "Obligatoire · raison sociale et SIRET"],
            [
              etapes.cartePro,
              "Carte professionnelle",
              "Requise pour encaisser les loyers et paiements",
            ],
          ] as const
        ).map(([ok, titre, detail], i) => (
          <li
            key={titre}
            className="flex items-center gap-2.5 rounded-xl border border-[#e3e6ef] px-3 py-2.5"
          >
            <i
              aria-hidden
              className={cn(
                "grid size-[26px] flex-none place-items-center rounded-full text-[13px] font-bold not-italic",
                ok ? "bg-[#1e7b3a] text-white" : "bg-[#eef1f7] text-[#5b6687]",
              )}
            >
              {ok ? "✓" : i + 1}
            </i>
            <div>
              <b className="block text-[13px] text-[#151a33]">{titre}</b>
              <small
                className={cn("text-xs", ok ? "font-semibold text-[#1e7b3a]" : "text-[#646a8a]")}
              >
                {ok ? "Renseigné" : detail}
              </small>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );

  return (
    <>
      {statut}

      <section className={CARTE} aria-labelledby="mc-perso">
        <h2 id="mc-perso" className={H3}>
          <Num>1</Num>Vos informations personnelles
        </h2>
        <p className={SOUS}>
          Elles vous identifient sur Hücasa et servent à vérifier votre compte.
        </p>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!prenom.trim() || !nom.trim()) {
              toastErreur("Le prénom et le nom sont obligatoires.");
              return;
            }
            const naissanceIso = versIsoJour(naissance.trim());
            if (naissance.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(naissanceIso)) {
              toastErreur("Date de naissance attendue au format JJ/MM/AAAA.");
              return;
            }
            void sauverIdentiteDistante({
              data: {
                prenom: prenom.trim(),
                nom: nom.trim(),
                telephone1: tel1.trim(),
                telephone2: tel2.trim(),
                naissance: naissanceIso,
              },
            }).then((res) => {
              if (!res.ok) {
                toastErreur("Vos informations n'ont pas pu être enregistrées.");
                return;
              }
              toastOk("Informations personnelles enregistrées.");
            });
          }}
        >
          <div className="mt-3 grid gap-x-4 gap-y-1 md:grid-cols-2">
            <Fld id="me-pre" label="Prénom" value={prenom} onChange={setPrenom} />
            <Fld id="me-nom" label="Nom" value={nom} onChange={setNom} />
            <Fld id="me-tel" label="Téléphone" type="tel" value={tel1} onChange={setTel1} />
            <Fld id="me-mail" label="E-mail" type="email" value={email} readOnly />
          </div>
          <div
            className={cn(
              "mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[#bdcaec] px-3.5 py-3",
              piece && "border-solid border-[#a9d9b9] bg-[#f4fbf6]",
            )}
          >
            <span className="grid size-[38px] flex-none place-items-center rounded-[10px] bg-[#eef2fd] text-[#002fa7]">
              <User className="size-5" aria-hidden />
            </span>
            <div className="min-w-[220px] flex-1">
              <b className="text-[15px] text-[#151a33]">Pièce d’identité</b>
              {piece ? (
                <>
                  <small className="block text-xs text-[#646a8a]">
                    {typePiece}
                    {piece.fichier?.nom ? ` · ${piece.fichier.nom}` : ""}
                  </small>
                  <small className="block text-xs font-semibold text-[#1e7b3a]">
                    ✓ Pièce déposée
                  </small>
                </>
              ) : (
                <>
                  <small className="block text-xs text-[#646a8a]">
                    Carte d’identité, passeport ou titre de séjour en cours de validité (recto
                    verso, PDF ou photo).
                  </small>
                  <small className="block text-xs font-semibold text-[#b45309]">
                    À déposer pour vérifier votre compte
                  </small>
                </>
              )}
            </div>
            <select
              aria-label="Type de pièce"
              value={typePiece}
              onChange={(e) => setTypePiece(e.target.value)}
              className="min-h-10 max-w-[230px] rounded-[10px] border border-[#e3e6ef] bg-white px-3 py-1.5 text-sm text-[#151a33]"
            >
              <option value="Carte nationale d’identité">Carte nationale d’identité</option>
              <option value="Passeport">Passeport</option>
              <option value="Titre de séjour">Titre de séjour</option>
            </select>
            <label className={cn(piece ? BTN_GHOST : BTN, "cursor-pointer")}>
              <Upload className="size-4" aria-hidden /> {piece ? "Remplacer" : "Déposer la pièce"}
              <input
                type="file"
                accept="image/*,.pdf"
                className="sr-only"
                aria-label="Déposer la pièce d’identité"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) deposerPiece("recto", f);
                }}
              />
            </label>
          </div>
          <div className="mt-3 flex justify-end">
            <button type="submit" className={BTN}>
              Enregistrer
            </button>
          </div>
        </form>
      </section>

      <section className={CARTE} aria-labelledby="mc-soc">
        <h2 id="mc-soc" className={H3}>
          <Num>2</Num>Êtes-vous également une société ou un auto-entrepreneur ?
        </h2>
        <p className={SOUS}>Agence, conciergerie, société de gestion, SCI ou micro-entreprise.</p>
        <div
          role="group"
          aria-label="Société ou auto-entrepreneur"
          className="mt-2 flex max-w-[280px] gap-[3px] overflow-hidden rounded-[10px] border border-[#e3e6ef] bg-white p-[3px]"
        >
          {(
            [
              [true, "Oui"],
              [false, "Non"],
            ] as const
          ).map(([v, l]) => (
            <button
              key={l}
              type="button"
              aria-pressed={estSociete === v}
              onClick={() => {
                patch({ estSociete: v });
                if (etendu)
                  void enregistrerCompte(
                    { ...compte, estSociete: v },
                    "Réponse enregistrée.",
                    true,
                  );
              }}
              className={cn(
                "flex-1 rounded-lg p-2 text-sm font-bold text-[#151a33]",
                estSociete === v && "bg-[#002fa7] text-white",
              )}
            >
              {l}
            </button>
          ))}
        </div>
        {estSociete ? (
          <>
            <div className="mt-3.5 flex flex-wrap items-end gap-2.5">
              <div className="grid min-w-[240px] flex-1 gap-1">
                <label htmlFor="cv-siret" className={LABEL}>
                  Numéro SIRET (14 chiffres)
                </label>
                <input
                  id="cv-siret"
                  inputMode="numeric"
                  value={brouillon.siret}
                  onChange={(e) => {
                    patch({ siret: e.target.value });
                    setRegistre(null);
                  }}
                  placeholder="912 487 365 00013"
                  className={CHAMP}
                />
              </div>
              <button
                type="button"
                className={BTN}
                disabled={verifEnCours}
                onClick={() => void verifierSiret()}
              >
                {verifEnCours ? "Vérification en cours…" : "✓ Vérifier"}
              </button>
            </div>
            <p className={NOTE}>
              Hücasa interroge le registre public des entreprises (Sirene et RNE, via l’API
              Recherche d’entreprises de l’État) : la raison sociale, l’adresse du siège et la TVA
              sont proposées dans la fiche ci-dessous, puis nous contrôlons que{" "}
              <b>{`${prenom} ${nom}`.trim() || "vous"}</b> figure parmi les dirigeants.
            </p>
            <ResultatVerification resultat={registre} prenom={prenom} nom={nom} />
          </>
        ) : (
          <p className={NOTE}>
            Sans société, votre compte reste au statut Particulier : vos contrats et quittances sont
            établis à votre nom.
          </p>
        )}
      </section>

      {estSociete && (
        <section className={CARTE} aria-labelledby="mc-fiche">
          <h2 id="mc-fiche" className={H3}>
            Fiche de la société
          </h2>
          <p className={SOUS}>
            Remplie par la vérification, modifiable. Elle apparaît sur les contrats, factures,
            quittances et justificatifs.
          </p>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void enregistrerCompte(
                { ...brouillon, estSociete: true },
                "Fiche de la société enregistrée.",
              );
            }}
          >
            <div className="mt-3 grid gap-x-4 gap-y-1 md:grid-cols-2">
              <Fld
                id="co-nom"
                label="Raison sociale"
                value={brouillon.raisonSociale}
                onChange={(v) => patch({ raisonSociale: v })}
              />
              <Fld
                id="co-forme"
                label="Forme juridique et capital"
                value={brouillon.formeJuridique}
                onChange={(v) => patch({ formeJuridique: v })}
                disabled={!etendu}
              />
              <Fld
                id="co-adr"
                label="Adresse du siège"
                value={brouillon.adresse}
                onChange={(v) => patch({ adresse: v })}
                large
              />
              <Fld
                id="co-siret"
                label="SIRET"
                value={brouillon.siret}
                onChange={(v) => patch({ siret: v })}
                inputMode="numeric"
              />
              <Fld
                id="co-rcs"
                label="RCS"
                value={brouillon.rcs}
                onChange={(v) => patch({ rcs: v })}
                disabled={!etendu}
              />
              <Fld
                id="co-tva"
                label="N° TVA intracommunautaire"
                value={brouillon.tvaIntra}
                onChange={(v) => patch({ tvaIntra: v })}
                disabled={!etendu}
              />
              <Fld
                id="co-garant"
                label="Garantie financière"
                value={brouillon.garantieFinanciere}
                onChange={(v) => patch({ garantieFinanciere: v })}
                disabled={!etendu}
              />
              <Fld
                id="co-rcp"
                label="Assurance responsabilité civile professionnelle"
                value={brouillon.assuranceRcp}
                onChange={(v) => patch({ assuranceRcp: v })}
                disabled={!etendu}
                large
              />
              <Fld
                id="co-gerant"
                label="Représentant légal"
                value={brouillon.representantLegal}
                onChange={(v) => patch({ representantLegal: v })}
                disabled={!etendu}
              />
              <Fld
                id="co-tel"
                label="Téléphone"
                type="tel"
                value={brouillon.telephoneSociete}
                onChange={(v) => patch({ telephoneSociete: v })}
                disabled={!etendu}
              />
              <Fld
                id="co-mail"
                label="E-mail de contact"
                type="email"
                value={brouillon.emailSociete}
                onChange={(v) => patch({ emailSociete: v })}
                disabled={!etendu}
              />
              <Fld
                id="co-offre"
                label="Type d'offre commerciale"
                value={brouillon.offreCommerciale}
                onChange={(v) => patch({ offreCommerciale: v })}
              />
            </div>
            {!etendu && (
              <p className={NOTE} role="note">
                Les champs grisés seront enregistrables après la mise à jour de la base de données
                (migration 026). Raison sociale, adresse, SIRET et offre commerciale s’enregistrent
                déjà.
              </p>
            )}
            <p className={NOTE}>
              Intégrez votre propre site internet dans notre market place afin que les candidats
              locataires ainsi que les voyageurs puissent trouver vos annonces.{" "}
              <Link to="/assistance" className="font-bold text-[#002fa7] underline">
                Contactez-nous
              </Link>
            </p>
            <div className="mt-3 flex justify-end">
              <button type="submit" className={BTN}>
                Enregistrer
              </button>
            </div>
          </form>
        </section>
      )}

      <section className={CARTE} aria-labelledby="mc-cp">
        <h2 id="mc-cp" className={H3}>
          <Num>3</Num>Carte professionnelle
        </h2>
        <p className={SOUS}>
          Titulaire d’une carte professionnelle (loi Hoguet : gestion immobilière, transaction,
          syndic) ? Indiquez son numéro : il est rappelé dans vos baux et mandats.{" "}
          <b className="text-[#151a33]">
            Elle est obligatoire pour encaisser les loyers et les paiements des plateformes (Airbnb,
            Booking…) puis les reverser aux propriétaires.
          </b>
        </p>
        <label className="mt-3 flex min-h-11 items-start gap-2 text-sm text-[#151a33]">
          <input
            type="checkbox"
            className="mt-1"
            checked={brouillon.detenteurCarteT}
            onChange={(e) => patch({ detenteurCarteT: e.target.checked })}
          />
          Professionnel habilité à signer des baux (carte T ou agence immobilière)
        </label>
        <div className="mt-2 flex flex-wrap items-end gap-2.5">
          <div className="grid min-w-[240px] flex-1 gap-1">
            <label htmlFor="cp-num" className={LABEL}>
              N° de carte professionnelle
            </label>
            <input
              id="cp-num"
              value={brouillon.numeroAgrement}
              onChange={(e) => {
                patch({ numeroAgrement: e.target.value });
                setCarteVerifiee(null);
              }}
              placeholder="CPI 0605 2025 000 041 218"
              className={CHAMP}
            />
          </div>
          <button
            type="button"
            className={BTN_GHOST}
            onClick={() => setCarteVerifiee(carteProFormatValide(brouillon.numeroAgrement))}
          >
            ✓ Vérifier le format
          </button>
          <button
            type="button"
            className={BTN}
            onClick={() => {
              const numero = carteProFormatValide(brouillon.numeroAgrement)
                ? formaterCartePro(brouillon.numeroAgrement)
                : brouillon.numeroAgrement;
              void enregistrerCompte(
                { ...compte, detenteurCarteT: brouillon.detenteurCarteT, numeroAgrement: numero },
                "Carte professionnelle enregistrée.",
                true,
              ).then((ok) => {
                if (ok) patch({ numeroAgrement: numero });
              });
            }}
          >
            Enregistrer
          </button>
        </div>
        {carteVerifiee !== null && (
          <div className="mt-2.5 grid gap-1.5" role="status">
            <Controle ok={carteVerifiee}>
              {carteVerifiee
                ? "Numéro au format officiel (CPI + département + année + numéro d’ordre)"
                : "Format invalide : CPI suivi de 17 chiffres, ex. CPI 0605 2025 000 041 218"}
            </Controle>
          </div>
        )}
        <p className={NOTE}>
          Seul le format est contrôlé : le fichier des professionnels de l’immobilier de la{" "}
          <a
            href="https://www.cci.fr"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            CCI
          </a>{" "}
          n’offre pas d’accès automatique.
        </p>
      </section>

      <AutorisationsTierces />
    </>
  );
}

function ResultatVerification({
  resultat,
  prenom,
  nom,
}: {
  resultat: ResultatRegistre | null;
  prenom: string;
  nom: string;
}) {
  if (!resultat) return null;
  if (!resultat.ok) {
    const textes = {
      invalide: "Le SIRET doit comporter 14 chiffres et une clé valide.",
      introuvable: "SIRET introuvable au registre des entreprises : vérifiez le numéro.",
      indisponible:
        "Le registre des entreprises ne répond pas pour le moment. Vous pouvez remplir la fiche à la main.",
      non_authentifie: "Votre session a expiré : reconnectez-vous.",
    } as const;
    return (
      <p role="alert" className="mt-2 text-[13px] font-semibold text-[#b42318]">
        {textes[resultat.raison]}
      </p>
    );
  }
  const e = resultat.entreprise;
  const rep = dirigeantConcordant(e.dirigeants, prenom, nom);
  const le = new Date(resultat.le).toLocaleString("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Paris",
  });
  return (
    <div className="mt-3 rounded-xl border border-[#e3e6ef] bg-[#f8f9fc] p-4" role="status">
      <h3 className="m-0 text-base font-bold text-[#151a33]">{e.nom || "—"}</h3>
      {e.creation && (
        <p className="mb-2 mt-0.5 text-[13px] text-[#646a8a]">
          Créée le {formatJourFr(e.creation)}
        </p>
      )}
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-[#646a8a]">Raison sociale</dt>
        <dd className="m-0 font-semibold">{e.nom || "—"}</dd>
        <dt className="text-[#646a8a]">Adresse du siège</dt>
        <dd className="m-0 font-semibold">{e.adresse || "—"}</dd>
        <dt className="text-[#646a8a]">TVA intracommunautaire</dt>
        <dd className="m-0 font-semibold">{tvaDepuisSiren(e.siren)}</dd>
        <dt className="text-[#646a8a]">Activité (NAF)</dt>
        <dd className="m-0 font-semibold">{e.naf || "—"}</dd>
        <dt className="text-[#646a8a]">Dirigeants</dt>
        <dd className="m-0 font-semibold">{e.dirigeants.join(", ") || "—"}</dd>
      </dl>
      <div className="mt-2.5 grid gap-1.5">
        <Controle ok={Boolean(e.siret)}>
          {e.siret
            ? "SIRET trouvé au registre des entreprises"
            : "SIREN trouvé, mais cet établissement n’apparaît pas : vérifiez les 5 derniers chiffres"}
        </Controle>
        <Controle ok={e.active}>
          {e.active ? "Entreprise active" : "Entreprise fermée ou radiée"}
        </Controle>
        <Controle ok={rep}>
          {rep
            ? `${prenom} ${nom} figure parmi les dirigeants`
            : `${`${prenom} ${nom}`.trim() || "Votre nom"} ne figure pas parmi les dirigeants déclarés : vérifiez votre nom dans la section 1`}
        </Controle>
      </div>
      <p className={NOTE}>
        Données officielles récupérées le {le} (registre Sirene et RNE). Les champs vides de la
        fiche ont été pré-remplis : vérifiez-les puis enregistrez.
      </p>
    </div>
  );
}

function AutorisationsTierces() {
  const auth = useAuth();
  if (!auth) return null;
  const equipe = descriptionEquipe(auth);
  return (
    <section className={CARTE} aria-labelledby="mc-tiers">
      <h2 id="mc-tiers" className={H3}>
        Mes autorisations tierces
      </h2>
      <p className="mt-2 text-sm text-[#151a33]">{equipe.texte}</p>
      {equipe.gereEquipe ? (
        <Link to="/team" className="mt-2 inline-flex text-sm font-bold text-[#002fa7] underline">
          Gérer l’équipe et les droits d’accès
        </Link>
      ) : (
        <p className={NOTE}>
          Vos droits d’accès sont réglés par l’administrateur de l’espace, dans Gérer l’équipe.
        </p>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- Paiement

function OngletPaiement() {
  const { compte, sauver } = useCompteEntreprise();
  const [titulaire, setTitulaire] = useState("");
  const [iban, setIban] = useState("");
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    setTitulaire(compte.titulaireRib || compte.raisonSociale);
  }, [compte.titulaireRib, compte.raisonSociale]);

  const enregistrer = async (suivant: CompteEntreprise, message: string) => {
    const err = messageCompte(suivant);
    if (err) {
      setErreur(err);
      return false;
    }
    const res = await sauver(suivant);
    if (!res.ok) {
      setErreur(
        res.raison === "interdit"
          ? "Vos droits ne permettent pas de modifier le RIB de la société."
          : "Le RIB n'a pas pu être enregistré. Réessayez dans un instant.",
      );
      return false;
    }
    setErreur("");
    toastOk(message);
    return true;
  };

  return (
    <section className={CARTE} aria-labelledby="mc-rib">
      <h2 id="mc-rib" className={H3}>
        Compte bancaire
      </h2>
      <p className={SOUS}>
        Le RIB sur lequel sont versés les encaissements de vos réservations et de vos loyers.
      </p>
      {compte.iban ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-[#e3e6ef] px-3.5 py-3">
          <span className="grid size-[38px] flex-none place-items-center rounded-[10px] bg-[#eef2fd] text-[#002fa7]">
            <Building2 className="size-5" aria-hidden />
          </span>
          <div className="min-w-[200px] flex-1">
            <b className="text-[15px] text-[#151a33]">
              {compte.titulaireRib || "Titulaire non renseigné"}{" "}
              <span className="ml-1 rounded-full bg-[#e7f6ec] px-2 py-0.5 text-xs font-bold text-[#1d6630]">
                Par défaut
              </span>
            </b>
            <small className="block text-xs text-[#646a8a]">{masquerIban(compte.iban)}</small>
          </div>
          <button
            type="button"
            className={cn(BTN_GHOST, BTN_SM)}
            onClick={() => {
              void confirmer({
                titre: "Retirer ce RIB ?",
                description: "Le compte bancaire est retiré de votre compte Hücasa.",
                libelleConfirmer: "Retirer",
                danger: true,
              }).then((ok) => {
                if (ok) void enregistrer({ ...compte, iban: "", titulaireRib: "" }, "RIB retiré.");
              });
            }}
          >
            Retirer
          </button>
        </div>
      ) : (
        <p className="mt-3 text-[13px] text-[#646a8a]">Aucun RIB enregistré pour le moment.</p>
      )}
      <form
        noValidate
        className="mt-4 border-t border-[#e3e6ef] pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!iban.trim()) {
            setErreur("Saisissez l'IBAN du compte.");
            return;
          }
          void enregistrer(
            { ...compte, titulaireRib: titulaire.trim(), iban: iban.trim() },
            compte.iban ? "RIB remplacé." : "RIB enregistré.",
          ).then((ok) => {
            if (ok) setIban("");
          });
        }}
      >
        <div className="grid gap-x-4 gap-y-1 md:grid-cols-2">
          <Fld id="rb-t" label="Titulaire du compte" value={titulaire} onChange={setTitulaire} />
          <Fld
            id="rb-i"
            label="IBAN"
            value={iban}
            onChange={setIban}
            placeholder="FR76 3000 4000 0312 3456 7890 143"
            autoComplete="off"
          />
        </div>
        {erreur && (
          <p role="alert" className="text-[13px] font-semibold text-[#b42318]">
            {erreur}
          </p>
        )}
        <div className="mt-2 flex justify-end">
          <button type="submit" className={BTN}>
            {compte.iban ? "Remplacer ce compte" : "Ajouter ce compte"}
          </button>
        </div>
      </form>
    </section>
  );
}

// ---------------------------------------------------------------- Notifications

function OngletNotifications() {
  const auth = useAuth();
  const { parametrage } = useSession();
  const basculer = (cle: keyof ParametrageSession, valeur: boolean) => {
    modifierSession((e) => ({ ...e, parametrage: { ...e.parametrage, [cle]: valeur } }));
    toastOk("Préférence enregistrée.");
  };
  return (
    <>
      <section className={CARTE} aria-labelledby="mc-notif">
        <h2 id="mc-notif" className={H3}>
          Ce qui vous est notifié
        </h2>
        <Bascule
          libelle="Nouvelles notifications et alertes"
          detail="Arrivées, réservations, événements à venir et plus encore"
          actif={parametrage.notifAlertes}
          onChange={(v) => basculer("notifAlertes", v)}
        />
        <Bascule
          libelle="Nouveaux paiements reçus"
          detail="Loyers, cautions, arrhes et paiements reçus"
          actif={parametrage.notifLoyer}
          onChange={(v) => basculer("notifLoyer", v)}
        />
        <Bascule
          libelle="Aide et suivi"
          detail="Conseils de prise en main et infobulles"
          actif={parametrage.notifAide}
          onChange={(v) => basculer("notifAide", v)}
        />
      </section>
      <section className={CARTE} aria-labelledby="mc-canaux">
        <h2 id="mc-canaux" className={H3}>
          Canaux
        </h2>
        <Bascule
          libelle="E-mail"
          detail={auth?.email ?? "Recevoir les notifications par e-mail"}
          actif={parametrage.notifsEmail}
          onChange={(v) => basculer("notifsEmail", v)}
        />
        <Bascule
          libelle="Push navigateur"
          detail="Notification sur cet ordinateur, même quand l’onglet est en arrière-plan"
          actif={parametrage.notifsPush}
          onChange={(v) => basculer("notifsPush", v)}
        />
        <Bascule
          libelle="SMS"
          detail="Alertes urgentes (loyers, missions du jour)"
          actif={parametrage.notifsSms}
          onChange={(v) => basculer("notifsSms", v)}
        />
      </section>
      <p className={NOTE}>
        Les relances automatiques (loyers, factures, rappels de paiement) et le portail voyageur se
        règlent dans{" "}
        <Link to="/parametrage" className="font-bold text-[#002fa7] underline">
          Paramétrage
        </Link>{" "}
        et dans la fiche de chaque logement.
      </p>
    </>
  );
}

// ---------------------------------------------------------------- Abonnement

function OngletAbonnement() {
  const { reglages } = useReglagesEtendus();
  const [etat, setEtat] = useState<{ disponible: boolean; abonnement: AbonnementCompte } | null>(
    null,
  );
  const [periode, setPeriode] = useState<PeriodeOffre>("mensuel");
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    let actif = true;
    void chargerAbonnement().then((res) => {
      if (!actif) return;
      if (res.ok) {
        setEtat({ disponible: res.disponible, abonnement: res.abonnement });
        if (res.abonnement.periode) setPeriode(res.abonnement.periode);
      } else {
        setEtat({ disponible: false, abonnement: ABONNEMENT_VIDE });
      }
    });
    return () => {
      actif = false;
    };
  }, []);

  const abonnement = etat?.abonnement ?? ABONNEMENT_VIDE;
  const offre = abonnement.offre ? offreParId(abonnement.offre) : null;

  async function choisir(id: IdOffre) {
    if (enCours || (id === abonnement.offre && periode === abonnement.periode)) return;
    setEnCours(true);
    try {
      const res = await choisirAbonnement({ data: { offre: id, periode } });
      if (res.ok) {
        setEtat({ disponible: true, abonnement: res.abonnement });
        setPeriode(res.abonnement.periode ?? "mensuel");
        toastOk(
          `Formule ${offreParId(id).titreLanding} enregistrée. Aucun prélèvement n'est lancé.`,
        );
      } else {
        toastErreur(
          res.raison === "interdit"
            ? "Seul un gestionnaire peut changer la formule."
            : "Enregistrement impossible pour le moment.",
        );
      }
    } finally {
      setEnCours(false);
    }
  }

  return (
    <>
      <section
        aria-label="Votre abonnement actuel"
        className="flex flex-col gap-3 rounded-2xl bg-[linear-gradient(135deg,#002fa7,#3b4fc4)] px-[22px] py-5 text-white sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <small className="text-[#dfe4ff]">Votre abonnement actuel</small>
          <h2 className="my-1 text-[22px] font-bold text-white">{titreAbonnement(abonnement)}</h2>
          <p className="text-[13px] text-[#dfe4ff]">
            {offre && abonnement.offre
              ? `${prixAffiche(abonnement.offre, abonnement.periode ?? "mensuel", abonnement.devis)}${offre.annonces != null ? ` · ${libelleAnnoncesIncluses(offre.annonces)}` : ""}`
              : "Choisissez une formule ci-dessous : elle est enregistrée sur votre compte."}
          </p>
          <p className="mt-1 text-[13px] text-[#dfe4ff]">
            {reglages.abonnementActif ? (
              <>
                {offre ? periodeLibelle(abonnement.periode) : null}
                {reglages.abonnementRef !== "HUB-000000" && (
                  <> · Référence {reglages.abonnementRef}</>
                )}
              </>
            ) : (
              <span className="rounded-full bg-[#fff4e5] px-2 py-0.5 text-xs font-bold text-[#8a4b00]">
                Résiliation demandée
              </span>
            )}
          </p>
        </div>
      </section>
      <section className={CARTE} aria-labelledby="mc-abo">
        <h2 id="mc-abo" className={H3}>
          Modifier mon abonnement
        </h2>
        <p className={SOUS}>
          Le changement de formule est enregistré sur votre compte. Le paiement en ligne n’est pas
          encore relié : aucun prélèvement n’est modifié d’ici.
        </p>
        {etat && !etat.disponible ? (
          <p className="mt-3 text-[13px] text-[#8a4b00]" role="status">
            L’enregistrement des formules n’est pas encore ouvert sur ce compte.
          </p>
        ) : null}
        <div role="group" aria-label="Période de facturation" className="mt-3.5 flex gap-2">
          {(["mensuel", "annuel"] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={periode === p}
              onClick={() => setPeriode(p)}
              className={cn(
                "min-h-10 rounded-[10px] border-[1.5px] border-[#e3e6ef] bg-white px-3.5 text-[13.5px] font-semibold text-[#151a33]",
                periode === p && "border-[#002fa7] bg-[#f3f5ff] text-[#002fa7]",
              )}
            >
              {p === "mensuel" ? "Mensuel" : `Annuel (−${Math.round(REMISE_ANNUELLE * 100)} %)`}
            </button>
          ))}
        </div>
        <div
          role="group"
          aria-label="Formules"
          className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4"
        >
          {OFFRES.map((o) => {
            const actuelle = o.id === abonnement.offre;
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={actuelle}
                disabled={enCours || (etat !== null && !etat.disponible)}
                onClick={() => void choisir(o.id)}
                className={cn(
                  "flex flex-col gap-1 rounded-[14px] border-[1.5px] border-[#e3e6ef] bg-white p-4 text-left text-[#151a33] disabled:opacity-60",
                  actuelle && "border-[#002fa7] bg-[#f3f5ff]",
                )}
              >
                <b>{o.titreLanding}</b>
                <span className="text-[12.5px] text-[#646a8a]">{o.detailChoix}</span>
                <span className="text-[12.5px] font-semibold text-[#151a33]">
                  {prixAffiche(o.id, periode, o.id === "professionnel")}
                </span>
                {actuelle && (
                  <i className="text-[11.5px] font-bold not-italic text-[#002fa7]">
                    Formule actuelle
                  </i>
                )}
              </button>
            );
          })}
        </div>
      </section>
      <section className={cn(CARTE, "flex flex-wrap items-center justify-between gap-4")}>
        <div>
          <h2 className={H3}>Parrainage</h2>
          <p className={SOUS}>1 mois offert pour vous et pour votre filleul.</p>
        </div>
        <Link to="/parrainage" className={BTN_GHOST}>
          <Gift className="size-4" aria-hidden /> Parrainer
        </Link>
      </section>
    </>
  );
}

// ---------------------------------------------------------------- Sécurité

type SessionActive = {
  id: string;
  token: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  updatedAt: string | Date;
  createdAt: string | Date;
};

function OngletSecurite() {
  const auth = useAuth();
  const [mdpOuvert, setMdpOuvert] = useState(false);
  const [sessions, setSessions] = useState<SessionActive[] | null>(null);
  const [actuelle, setActuelle] = useState<string | null>(null);

  const charger = async () => {
    const [liste, courante] = await Promise.all([
      authClient.listSessions(),
      authClient.getSession(),
    ]);
    setSessions((liste.data as SessionActive[] | null) ?? []);
    setActuelle(courante.data?.session.token ?? null);
  };

  useEffect(() => {
    void charger();
  }, []);

  return (
    <>
      <section className={CARTE} aria-labelledby="mc-cnx">
        <h2 id="mc-cnx" className={H3}>
          Connexion
        </h2>
        <div className="flex items-center justify-between gap-4 border-b border-[#e3e6ef] py-3">
          <div>
            <b className="text-[15px] font-semibold">Identifiant</b>
            <small className="mt-0.5 block text-[12.5px] text-[#646a8a]">
              {auth?.email ?? "—"}
            </small>
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 py-3">
          <div>
            <b className="text-[15px] font-semibold">Mot de passe</b>
            <small className="mt-0.5 block text-[12.5px] text-[#646a8a]">
              Au moins 10 caractères, avec un chiffre et un caractère spécial
            </small>
          </div>
          <button
            type="button"
            aria-expanded={mdpOuvert}
            className={cn(BTN_GHOST, BTN_SM)}
            onClick={() => setMdpOuvert((v) => !v)}
          >
            {mdpOuvert ? "Fermer" : "Modifier"}
          </button>
        </div>
        {mdpOuvert && <FormulaireMotDePasse />}
      </section>
      <section className={CARTE} aria-labelledby="mc-sess">
        <h2 id="mc-sess" className={H3}>
          Sessions actives
        </h2>
        {sessions === null ? (
          <p className={SOUS}>Chargement…</p>
        ) : sessions.length === 0 ? (
          <p className={SOUS}>Aucune session active trouvée.</p>
        ) : (
          [...sessions]
            .sort((a, b) => {
              if (a.token === actuelle) return -1;
              if (b.token === actuelle) return 1;
              return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
            })
            .slice(0, 5)
            .map((s) => {
              const courante = s.token === actuelle;
              const depuis = new Date(s.updatedAt).toLocaleString("fr-FR", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Europe/Paris",
              });
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-4 border-b border-[#e3e6ef] py-3 last:border-b-0"
                >
                  <div>
                    <b className="text-[15px] font-semibold">{decrireAppareil(s.userAgent)}</b>
                    <small className="mt-0.5 block text-[12.5px] text-[#646a8a]">
                      {courante ? "Actif maintenant" : `Dernière activité le ${depuis}`}
                    </small>
                  </div>
                  {courante ? (
                    <span className="rounded-full bg-[#e7f6ec] px-2.5 py-1 text-xs font-bold text-[#1d6630]">
                      Session actuelle
                    </span>
                  ) : (
                    <button
                      type="button"
                      className={cn(BTN_GHOST, BTN_SM)}
                      onClick={() => {
                        void authClient.revokeSession({ token: s.token }).then((r) => {
                          if (r.error) {
                            toastErreur("La session n'a pas pu être déconnectée.");
                            return;
                          }
                          toastOk("Session déconnectée.");
                          void charger();
                        });
                      }}
                    >
                      Déconnecter
                    </button>
                  )}
                </div>
              );
            })
        )}
        {sessions && sessions.length > 1 && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#e3e6ef] pt-3">
            <small className="text-[12.5px] text-[#646a8a]">
              {sessions.length > 5
                ? `${sessions.length} sessions ouvertes, les 5 plus récentes sont affichées.`
                : `${sessions.length} sessions ouvertes.`}
            </small>
            <button
              type="button"
              className={cn(BTN_GHOST, BTN_SM)}
              onClick={() => {
                void authClient.revokeOtherSessions().then((r) => {
                  if (r.error) {
                    toastErreur("Les autres sessions n'ont pas pu être déconnectées.");
                    return;
                  }
                  toastOk("Les autres sessions sont déconnectées.");
                  void charger();
                });
              }}
            >
              Déconnecter les autres sessions
            </button>
          </div>
        )}
      </section>
    </>
  );
}

// ---------------------------------------------------------------- Zone sensible

function ZoneSensible() {
  const session = useSession();
  const [modale, setModale] = useState<null | "unsub-1" | "unsub-2" | "del-1" | "del-2">(null);
  const [motif, setMotif] = useState("Je n’en ai plus besoin");
  const [saisieConfirm, setSaisieConfirm] = useState("");
  const [erreurConfirm, setErreurConfirm] = useState("");
  const [resiliationDemandee, setResiliationDemandee] = useState(false);

  const fermer = () => {
    setModale(null);
    setSaisieConfirm("");
    setErreurConfirm("");
  };

  const exporterDonnees = () => {
    const payload = {
      dateExport: new Date().toISOString(),
      logements: session.biens.length,
      reservations: session.reservationsDossier.length,
      biens: session.biens,
      reservationsDossier: session.reservationsDossier,
      occupants: session.occupants,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hucasa-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toastOk("Export complet téléchargé (JSON).");
  };

  const confirmerResiliation = () => {
    const val = saisieConfirm.trim().toUpperCase();
    if (val !== "RÉSILIER" && val !== "RESILIER") {
      setErreurConfirm("Tapez RÉSILIER pour confirmer.");
      return;
    }
    setResiliationDemandee(true);
    fermer();
    toastOk(
      "Demande de résiliation enregistrée. Notre équipe vous confirme la date de fin d’échéance.",
    );
  };

  const confirmerSuppression = () => {
    const val = saisieConfirm.trim().toUpperCase();
    if (val !== "SUPPRIMER") {
      setErreurConfirm("Tapez SUPPRIMER pour confirmer.");
      return;
    }
    fermer();
    toastOk(
      "Demande d’effacement RGPD enregistrée. Un conseiller vous confirme la suppression sous 48 h.",
    );
  };

  return (
    <section
      aria-labelledby="mc-danger"
      className="rounded-2xl border-[1.5px] border-[#f3c2bb] bg-[#fff8f7] px-[22px] py-[18px]"
    >
      <h2
        id="mc-danger"
        className="m-0 flex items-center gap-2 text-[17px] font-bold text-[#b42318]"
      >
        <AlertTriangle className="size-[18px]" aria-hidden /> Zone sensible
      </h2>
      <p className="mb-2 mt-1 text-[13px] text-[#646a8a]">
        Actions sensibles sur votre abonnement ou vos données personnelles, confirmées en deux
        étapes.
      </p>
      <div className="flex flex-col gap-3 border-t border-[#f3d6d1] py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        <div>
          <b className="text-[15px] text-[#151a33]">Me désabonner</b>
          <small className="mt-0.5 block max-w-[620px] text-[12.5px] text-[#646a8a]">
            L’abonnement s’arrête à la prochaine échéance. Vos données restent accessibles
            jusque-là, puis sont conservées 30 jours si vous changez d’avis.
          </small>
        </div>
        <button
          type="button"
          disabled={resiliationDemandee}
          onClick={() => {
            setSaisieConfirm("");
            setErreurConfirm("");
            setModale("unsub-1");
          }}
          className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-[10px] border-[1.5px] border-[#b42318] bg-white px-4 py-2.5 text-[14px] font-bold text-[#b42318] hover:bg-[#fef2f2] disabled:opacity-50"
        >
          {resiliationDemandee ? "Résiliation enregistrée" : "Me désabonner"}
        </button>
      </div>
      <div className="flex flex-col gap-3 border-t border-[#f3d6d1] py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        <div>
          <b className="text-[15px] text-[#151a33]">Supprimer mes données</b>
          <small className="mt-0.5 block max-w-[620px] text-[12.5px] text-[#646a8a]">
            Effacement définitif de tous vos logements, réservations, documents et contacts (droit à
            l’effacement, RGPD). Irréversible : un export complet vous est proposé avant.
          </small>
        </div>
        <button
          type="button"
          onClick={() => {
            setSaisieConfirm("");
            setErreurConfirm("");
            setModale("del-1");
          }}
          className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-[10px] bg-[#b42318] px-4 py-2.5 text-[14px] font-bold text-white hover:bg-[#912018]"
        >
          Supprimer mes données
        </button>
      </div>

      <Dialog open={modale !== null} onOpenChange={(o) => !o && fermer()}>
        <DialogContent className="max-w-md rounded-2xl border-[#e3e6ef] bg-white p-6 sm:rounded-2xl">
          {modale === "unsub-1" && (
            <>
              <DialogTitle className="text-lg font-bold text-[#151a33]">Me désabonner</DialogTitle>
              <DialogDescription className="text-xs font-medium text-[#646a8a]">
                Étape 1 sur 2
              </DialogDescription>
              <p className="mt-3 text-sm leading-relaxed text-[#383e5c]">
                Votre abonnement s’arrêtera à la prochaine échéance. Jusque-là, tout reste
                accessible. Vos données ne sont <b className="text-[#151a33]">pas</b> supprimées.
              </p>
              <label className="mt-4 block text-xs font-medium text-[#646a8a]">
                Pourquoi partez-vous ? (facultatif)
                <select
                  value={motif}
                  onChange={(e) => setMotif(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-[#f8f9fc] px-3 text-sm text-[#151a33] outline-none focus:border-[#002fa7] focus:bg-white"
                >
                  <option>Je n’en ai plus besoin</option>
                  <option>Trop cher</option>
                  <option>Il manque une fonctionnalité</option>
                  <option>Je passe à un autre outil</option>
                  <option>Autre</option>
                </select>
              </label>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={fermer}
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
                >
                  Garder mon abonnement
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSaisieConfirm("");
                    setErreurConfirm("");
                    setModale("unsub-2");
                  }}
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-[10px] bg-[#b42318] px-4 text-sm font-semibold text-white hover:bg-[#912018]"
                >
                  Continuer
                </button>
              </div>
            </>
          )}

          {modale === "unsub-2" && (
            <>
              <DialogTitle className="text-lg font-bold text-[#151a33]">
                Confirmer la résiliation
              </DialogTitle>
              <DialogDescription className="text-xs font-medium text-[#646a8a]">
                Étape 2 sur 2
              </DialogDescription>
              <p className="mt-3 text-sm text-[#383e5c]">
                Pour confirmer, tapez <b className="text-[#151a33]">RÉSILIER</b>.
              </p>
              <input
                value={saisieConfirm}
                onChange={(e) => {
                  setSaisieConfirm(e.target.value);
                  setErreurConfirm("");
                }}
                placeholder="RÉSILIER"
                autoComplete="off"
                aria-label="Confirmation de résiliation"
                className="mt-2 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-[#f8f9fc] px-3 text-sm text-[#151a33] outline-none focus:border-[#002fa7] focus:bg-white"
              />
              {erreurConfirm && (
                <p className="mt-1.5 text-xs font-medium text-[#b42318]">{erreurConfirm}</p>
              )}
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={fermer}
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={confirmerResiliation}
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-[10px] bg-[#b42318] px-4 text-sm font-semibold text-white hover:bg-[#912018]"
                >
                  Confirmer la résiliation
                </button>
              </div>
            </>
          )}

          {modale === "del-1" && (
            <>
              <DialogTitle className="text-lg font-bold text-[#151a33]">
                Supprimer mes données
              </DialogTitle>
              <DialogDescription className="text-xs font-medium text-[#646a8a]">
                Étape 1 sur 2
              </DialogDescription>
              <p className="mt-3 text-sm leading-relaxed text-[#383e5c]">
                Cette action efface définitivement{" "}
                <b className="text-[#151a33]">{session.biens.length} logement(s)</b>,{" "}
                <b className="text-[#151a33]">
                  {session.reservationsDossier.length} réservation(s)
                </b>
                , les documents et les contacts. Elle est{" "}
                <b className="text-[#151a33]">irréversible</b> et met fin à l’abonnement.
              </p>
              <p className="mt-2 text-sm text-[#646a8a]">
                Avant de continuer, téléchargez une copie complète de vos données.
              </p>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={exporterDonnees}
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
                >
                  Exporter mes données
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSaisieConfirm("");
                    setErreurConfirm("");
                    setModale("del-2");
                  }}
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-[10px] bg-[#b42318] px-4 text-sm font-semibold text-white hover:bg-[#912018]"
                >
                  Continuer
                </button>
              </div>
            </>
          )}

          {modale === "del-2" && (
            <>
              <DialogTitle className="text-lg font-bold text-[#151a33]">
                Suppression définitive
              </DialogTitle>
              <DialogDescription className="text-xs font-medium text-[#646a8a]">
                Étape 2 sur 2
              </DialogDescription>
              <p className="mt-3 text-sm text-[#383e5c]">
                Pour confirmer, tapez <b className="text-[#151a33]">SUPPRIMER</b>. Vous pouvez aussi
                écrire à notre support depuis{" "}
                <Link
                  to="/assistance"
                  onClick={fermer}
                  className="font-semibold text-[#002fa7] underline"
                >
                  Assistance
                </Link>
                .
              </p>
              <input
                value={saisieConfirm}
                onChange={(e) => {
                  setSaisieConfirm(e.target.value);
                  setErreurConfirm("");
                }}
                placeholder="SUPPRIMER"
                autoComplete="off"
                aria-label="Confirmation de suppression définitive"
                className="mt-2 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-[#f8f9fc] px-3 text-sm text-[#151a33] outline-none focus:border-[#002fa7] focus:bg-white"
              />
              {erreurConfirm && (
                <p className="mt-1.5 text-xs font-medium text-[#b42318]">{erreurConfirm}</p>
              )}
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={fermer}
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb]"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={confirmerSuppression}
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-[10px] bg-[#b42318] px-4 text-sm font-semibold text-white hover:bg-[#912018]"
                >
                  Supprimer définitivement
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

// ---------------------------------------------------------------- Briques

function Num({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden
      className="mr-2 inline-grid size-6 place-items-center rounded-full bg-[#002fa7] align-[1px] text-xs text-white"
    >
      {children}
    </span>
  );
}

function Fld({
  id,
  label,
  value,
  onChange,
  type = "text",
  readOnly,
  disabled,
  large,
  aide,
  placeholder,
  inputMode,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange?: (v: string) => void;
  type?: string;
  readOnly?: boolean;
  disabled?: boolean;
  large?: boolean;
  aide?: string;
  placeholder?: string;
  inputMode?: "numeric" | "text";
  autoComplete?: string;
}) {
  return (
    <div className={cn("mb-2.5 grid gap-1", large && "md:col-span-2")}>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        readOnly={readOnly}
        disabled={disabled}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        onChange={(e) => onChange?.(e.target.value)}
        className={cn(CHAMP, readOnly && "text-[#646a8a]")}
      />
      {aide && <small className="text-xs text-[#646a8a]">{aide}</small>}
    </div>
  );
}

function Controle({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 text-[13.5px]">
      <i
        aria-hidden
        className={cn(
          "grid size-5 flex-none place-items-center rounded-full text-xs font-extrabold not-italic",
          ok ? "bg-[#e7f6ec] text-[#1d6630]" : "bg-[#fde4e1] text-[#b3271a]",
        )}
      >
        {ok ? "✓" : "!"}
      </i>
      <span>{children}</span>
    </div>
  );
}

function Bascule({
  libelle,
  detail,
  actif,
  onChange,
}: {
  libelle: string;
  detail: string;
  actif: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[#e3e6ef] py-3 last:border-b-0">
      <div>
        <b className="text-[15px] font-semibold">{libelle}</b>
        <small className="mt-0.5 block text-[12.5px] text-[#646a8a]">{detail}</small>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={actif}
        aria-label={libelle}
        onClick={() => onChange(!actif)}
        className={cn(
          "relative h-[22px] w-[38px] flex-none rounded-xl transition-colors",
          actif ? "bg-[#1f2f9c]" : "bg-[#cfd3df]",
        )}
      >
        <span
          className={cn(
            "absolute top-[3px] size-4 rounded-full bg-white transition-all",
            actif ? "left-[19px]" : "left-[3px]",
          )}
        />
      </button>
    </div>
  );
}
