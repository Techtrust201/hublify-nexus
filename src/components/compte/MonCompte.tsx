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
import type { PeriodeOffre } from "@/design/offres";
import {
  ABONNEMENT_VIDE,
  PLANS_COMPTE,
  formaterPrixEntier,
  planCompteParId,
  titreAbonnement,
  versIdPlanCompte,
  type AbonnementCompte,
  type IdPlanCompte,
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
          {onglet !== "paie" && <ZoneSensible />}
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

const USAGES_RIB = [
  "Versements et encaissements",
  "Abonnement Hücasa (prélèvement)",
  "Les deux",
] as const;

const SERVICES_PAIEMENT = [
  {
    id: "stripe",
    nom: "Stripe",
    detail:
      "Encaissement par carte, liens de paiement envoyés aux voyageurs et locataires, versements automatiques sur votre compte.",
    couleur: "#635bff",
  },
  {
    id: "gocardless",
    nom: "GoCardless",
    detail: "Prélèvements SEPA automatiques des loyers mensuels.",
    couleur: "#1c1c1c",
  },
  {
    id: "paypal",
    nom: "PayPal",
    detail: "Paiement alternatif pour les voyageurs internationaux.",
    couleur: "#003087",
  },
] as const;

const BANQUES_EN_LIGNE = [
  "Qonto",
  "BNP Paribas",
  "Crédit Agricole",
  "Société Générale",
  "LCL",
  "Boursorama",
  "Shine",
  "Caisse d’Épargne",
] as const;

type MetaPaiementLocale = {
  bic: string;
  usage: string;
  fichierRib: string;
  services: Record<string, { date: string }>;
  banques: Record<string, { date: string }>;
};

const CLE_META_PAIE = "hucasa.compte.paiement.v1";
const CLE_TWOFA = "hucasa.compte.twofa.v1";

function lireMetaPaiement(): MetaPaiementLocale {
  const defaut: MetaPaiementLocale = {
    bic: "",
    usage: USAGES_RIB[0],
    fichierRib: "",
    services: {},
    banques: {},
  };
  if (typeof localStorage === "undefined") return defaut;
  try {
    const brut = localStorage.getItem(CLE_META_PAIE);
    if (!brut) return defaut;
    const p = JSON.parse(brut) as Partial<MetaPaiementLocale>;
    return {
      bic: typeof p.bic === "string" ? p.bic : "",
      usage: typeof p.usage === "string" ? p.usage : USAGES_RIB[0],
      fichierRib: typeof p.fichierRib === "string" ? p.fichierRib : "",
      services: p.services && typeof p.services === "object" ? p.services : {},
      banques: p.banques && typeof p.banques === "object" ? p.banques : {},
    };
  } catch {
    return defaut;
  }
}

function sauverMetaPaiement(meta: MetaPaiementLocale) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(CLE_META_PAIE, JSON.stringify(meta));
  } catch {
    /* ignore */
  }
}

function OngletPaiement() {
  const { compte, sauver } = useCompteEntreprise();
  const [meta, setMeta] = useState<MetaPaiementLocale>(() => lireMetaPaiement());
  const [titulaire, setTitulaire] = useState("");
  const [usage, setUsage] = useState<string>(USAGES_RIB[0]);
  const [iban, setIban] = useState("");
  const [bic, setBic] = useState("");
  const [nomFichierRib, setNomFichierRib] = useState("");
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    setTitulaire(compte.titulaireRib || compte.raisonSociale);
  }, [compte.titulaireRib, compte.raisonSociale]);

  const mettreAJourMeta = (suivant: MetaPaiementLocale) => {
    setMeta(suivant);
    sauverMetaPaiement(suivant);
  };

  const enregistrer = async (
    suivant: CompteEntreprise,
    message: string,
    metaSuivante?: MetaPaiementLocale,
  ) => {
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
    if (metaSuivante) mettreAJourMeta(metaSuivante);
    setErreur("");
    toastOk(message);
    return true;
  };

  const carteProVerifiee = compte.detenteurCarteT && carteProFormatValide(compte.numeroAgrement);

  return (
    <>
      <section className={CARTE} aria-labelledby="mc-rib">
        <div className="mb-3">
          <h2 id="mc-rib" className={H3}>
            Comptes bancaires (RIB)
          </h2>
          <p className={SOUS}>
            Utilisés pour recevoir vos versements Hücasa,{" "}
            {carteProVerifiee
              ? "les loyers et paiements encaissés pour le compte de vos propriétaires, "
              : ""}
            et pour régler votre abonnement.
          </p>
        </div>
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
              <small className="block text-xs text-[#646a8a]">
                {masquerIban(compte.iban)}
                {meta.bic ? ` · BIC ${meta.bic}` : ""}
              </small>
              <small className="block text-xs text-[#646a8a]">
                {meta.fichierRib ? `RIB joint : ${meta.fichierRib} · ` : ""}
                usage : {meta.usage || USAGES_RIB[0]}
              </small>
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
                  if (ok) {
                    void enregistrer({ ...compte, iban: "", titulaireRib: "" }, "RIB retiré.", {
                      ...meta,
                      bic: "",
                      fichierRib: "",
                    });
                  }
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
              {
                ...meta,
                bic: bic.trim().toUpperCase(),
                usage,
                fichierRib: nomFichierRib || meta.fichierRib,
              },
            ).then((ok) => {
              if (ok) {
                setIban("");
                setBic("");
                setNomFichierRib("");
              }
            });
          }}
        >
          <div className="grid gap-x-4 gap-y-2 md:grid-cols-2">
            <Fld id="rb-t" label="Titulaire du compte" value={titulaire} onChange={setTitulaire} />
            <div className="my-2.5 flex flex-col gap-1">
              <label htmlFor="rb-u" className={LABEL}>
                Usage
              </label>
              <select
                id="rb-u"
                value={usage}
                onChange={(e) => setUsage(e.target.value)}
                className={CHAMP}
              >
                {USAGES_RIB.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <Fld
                id="rb-i"
                label="IBAN"
                value={iban}
                onChange={setIban}
                placeholder="FR76 3000 4000 0312 3456 7890 143"
                autoComplete="off"
              />
            </div>
            <Fld
              id="rb-b"
              label="BIC (facultatif)"
              value={bic}
              onChange={setBic}
              placeholder="BNPAFRPPXXX"
              autoComplete="off"
            />
            <div className="my-2.5 flex flex-col gap-1">
              <span className={LABEL}>RIB au format PDF ou photo (facultatif)</span>
              <label className={cn(BTN_GHOST, "cursor-pointer justify-center font-semibold")}>
                <Upload className="size-4" aria-hidden />
                <span>{nomFichierRib || "Joindre le RIB"}</span>
                <input
                  type="file"
                  id="rb-f"
                  accept="image/*,.pdf"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setNomFichierRib(f.name);
                  }}
                />
              </label>
            </div>
          </div>
          {erreur && (
            <p role="alert" className="text-[13px] font-semibold text-[#b42318]">
              {erreur}
            </p>
          )}
          <div className="mt-2 flex justify-end">
            <button type="submit" className={BTN}>
              Ajouter ce compte
            </button>
          </div>
        </form>
      </section>

      <section className={CARTE} aria-labelledby="mc-services-paie">
        <div className="mb-3">
          <h2 id="mc-services-paie" className={H3}>
            Services de paiement
          </h2>
          <p className={SOUS}>
            Rattachez vos services pour encaisser en ligne et suivre les paiements automatiquement.
            {!carteProVerifiee && (
              <>
                {" "}
                <strong className="font-semibold text-[#151a33]">
                  Sans carte professionnelle vérifiée
                </strong>
                , les encaissements pour le compte des propriétaires restent désactivés.
              </>
            )}
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          {SERVICES_PAIEMENT.map((srv) => {
            const conn = meta.services[srv.id];
            return (
              <div
                key={srv.id}
                className={cn(
                  "flex flex-wrap items-center gap-3 rounded-xl border border-[#e3e6ef] bg-white px-3.5 py-3",
                  conn && "border-[#bfe6cf] bg-[#f7fcf9]",
                )}
              >
                <span
                  aria-hidden
                  className="grid size-10 flex-none place-items-center rounded-[10px] text-base font-extrabold text-white"
                  style={{ backgroundColor: srv.couleur }}
                >
                  {srv.nom[0]}
                </span>
                <div className="min-w-[200px] flex-1">
                  <b className="text-[15px] font-semibold text-[#151a33]">{srv.nom}</b>
                  <small className="mt-0.5 block text-[12.5px] text-[#646a8a]">{srv.detail}</small>
                  {conn && (
                    <small className="mt-0.5 block text-xs font-semibold text-[#1f7a55]">
                      ✓ Connecté le {conn.date}
                    </small>
                  )}
                </div>
                <button
                  type="button"
                  className={cn(conn ? BTN_GHOST : BTN, BTN_SM)}
                  onClick={() => {
                    const nextServices = { ...meta.services };
                    if (conn) {
                      delete nextServices[srv.id];
                      mettreAJourMeta({ ...meta, services: nextServices });
                      toastOk(`${srv.nom} déconnecté.`);
                    } else {
                      const auj = new Date().toLocaleDateString("fr-FR");
                      nextServices[srv.id] = { date: auj };
                      mettreAJourMeta({ ...meta, services: nextServices });
                      toastOk(`${srv.nom} connecté.`);
                    }
                  }}
                >
                  {conn ? "Déconnecter" : "Connecter"}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className={CARTE} aria-labelledby="mc-banques-ligne">
        <div className="mb-3">
          <h2 id="mc-banques-ligne" className={H3}>
            Banques en ligne
          </h2>
          <p className={SOUS}>
            Synchronisez vos comptes (connexion sécurisée DSP2, en lecture seule) pour rapprocher
            automatiquement les loyers, virements des plateformes et reversements. Le consentement
            est valable 180 jours et révocable à tout moment.
          </p>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {BANQUES_EN_LIGNE.map((banque) => {
            const conn = meta.banques[banque];
            return (
              <button
                key={banque}
                type="button"
                onClick={() => {
                  const nextBanques = { ...meta.banques };
                  if (conn) {
                    delete nextBanques[banque];
                    mettreAJourMeta({ ...meta, banques: nextBanques });
                    toastOk(`${banque} déconnectée.`);
                  } else {
                    const auj = new Date().toLocaleDateString("fr-FR");
                    nextBanques[banque] = { date: auj };
                    mettreAJourMeta({ ...meta, banques: nextBanques });
                    toastOk(`${banque} synchronisée.`);
                  }
                }}
                className={cn(
                  "flex flex-col items-start gap-0.5 rounded-xl border border-[#e3e6ef] bg-white px-3.5 py-3 text-left transition hover:border-[#002fa7]",
                  conn && "border-[#bfe6cf] bg-[#f7fcf9]",
                )}
              >
                <b className="text-sm font-semibold text-[#151a33]">{banque}</b>
                <small
                  className={cn(
                    "text-xs",
                    conn ? "font-semibold text-[#1f7a55]" : "text-[#646a8a]",
                  )}
                >
                  {conn ? "✓ Synchronisé" : "Connecter"}
                </small>
              </button>
            );
          })}
        </div>
        <p className={NOTE}>
          La connexion s’ouvre sur la page sécurisée du prestataire ou de votre banque. Hücasa ne
          voit ni ne stocke vos identifiants bancaires.
        </p>
      </section>
    </>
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
          detail="Réservations, annulations, documents manquants, stock bas, remarques d’état des lieux"
          actif={parametrage.notifAlertes}
          onChange={(v) => basculer("notifAlertes", v)}
        />
        <Bascule
          libelle="Nouveaux paiements reçus"
          detail="Loyers, séjours, cautions et upsells encaissés"
          actif={parametrage.notifLoyer}
          onChange={(v) => basculer("notifLoyer", v)}
        />
        <Bascule
          libelle="Aide et suivi"
          detail="Conseils de prise en main et nouveautés de Hücasa"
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
      </section>
      <p className={NOTE}>
        Les relances automatiques (loyers, factures, rappels de paiement) et le portail voyageur se
        règlent dans Outils › Automatisation des messages et dans la fiche de chaque logement.
      </p>
    </>
  );
}

// ---------------------------------------------------------------- Abonnement

function OngletAbonnement() {
  const { reglages } = useReglagesEtendus();
  const { biens } = useSession();
  const [etat, setEtat] = useState<{ disponible: boolean; abonnement: AbonnementCompte } | null>(
    null,
  );
  const [periode, setPeriode] = useState<PeriodeOffre>("annuel");
  const [enCours, setEnCours] = useState(false);
  const [aConfirmer, setAConfirmer] = useState<IdPlanCompte | null>(null);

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
  const planActuelId = versIdPlanCompte(abonnement.offre);
  const planActuel = planActuelId ? planCompteParId(planActuelId) : null;
  const periodeActuelle: PeriodeOffre = abonnement.periode ?? periode;

  // Ouvre la modale de confirmation ; rien n’est écrit en base avant « Confirmer ».
  function demanderChangement(id: IdPlanCompte) {
    if (enCours || (id === planActuelId && periode === abonnement.periode)) return;
    setAConfirmer(id);
  }

  async function choisir(id: IdPlanCompte) {
    if (enCours || (id === planActuelId && periode === abonnement.periode)) return;
    setEnCours(true);
    try {
      const res = await choisirAbonnement({ data: { offre: id, periode } });
      if (res.ok) {
        setEtat({ disponible: true, abonnement: res.abonnement });
        setPeriode(res.abonnement.periode ?? periode);
        toastOk(`Formule ${planCompteParId(id).nom} enregistrée. Aucun prélèvement n'est lancé.`);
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
          <small className="text-[#dfe8ff]">Votre abonnement actuel</small>
          <h2 className="my-1 text-[22px] font-bold text-white">
            {planActuel
              ? `Hücasa ${planActuel.nom} · ${periodeActuelle === "annuel" ? "annuel" : "mensuel"}`
              : titreAbonnement(abonnement)}
          </h2>
          <p className="text-[13px] text-[#dfe8ff]">
            {planActuel
              ? `${planActuel.detail} · ${biens.length} logement${biens.length > 1 ? "s" : ""} actif${biens.length > 1 ? "s" : ""}`
              : "Choisissez une formule ci-dessous : elle est enregistrée sur votre compte."}
          </p>
          {!reglages.abonnementActif && (
            <p className="mt-1 text-[13px] text-[#dfe8ff]">
              <span className="rounded-full bg-[#fff4e5] px-2 py-0.5 text-xs font-bold text-[#8a4b00]">
                Résiliation demandée
              </span>
            </p>
          )}
        </div>
        {planActuel && (
          <div className="text-left sm:text-right">
            <b className="block text-[30px] leading-none text-white">
              {formaterPrixEntier(
                periodeActuelle === "annuel" ? planActuel.prixAnnuel : planActuel.prixMensuel,
              )}
            </b>
            <span className="mt-1 block text-[13px] text-[#dfe8ff]">
              {periodeActuelle === "annuel" ? "par an (2 mois offerts)" : "par mois"}
            </span>
          </div>
        )}
      </section>
      <section className={CARTE} aria-labelledby="mc-abo">
        <h2 id="mc-abo" className={H3}>
          Modifier mon abonnement
        </h2>
        <div
          role="group"
          aria-label="Période de facturation"
          className="mb-3.5 mt-2.5 inline-grid max-w-[340px] grid-cols-2 rounded-[10px] border border-[#e3e6ef] bg-[#f3f4f8] p-1"
        >
          {(["mensuel", "annuel"] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={periode === p}
              onClick={() => setPeriode(p)}
              className={cn(
                "min-h-9 rounded-[8px] px-3 text-[13px] font-semibold transition",
                periode === p
                  ? "bg-white text-[#151a33] shadow-sm"
                  : "text-[#646a8a] hover:text-[#151a33]",
              )}
            >
              {p === "mensuel" ? "Mensuel" : "Annuel · 2 mois offerts"}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Formules" className="grid gap-3 md:grid-cols-3">
          {PLANS_COMPTE.map((p) => {
            const actuelle = p.id === planActuelId;
            const montant = periode === "annuel" ? p.prixAnnuel : p.prixMensuel;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={actuelle}
                disabled={enCours || (etat !== null && !etat.disponible)}
                onClick={() => demanderChangement(p.id)}
                className={cn(
                  "flex flex-col gap-1 rounded-[14px] border-[1.5px] border-[#e3e6ef] bg-white p-4 text-left text-[#151a33] transition hover:border-[#002fa7] disabled:opacity-60",
                  actuelle && "border-[#002fa7] bg-[#f3f6ff]",
                )}
              >
                <b className="text-[15px] font-bold text-[#151a33]">{p.nom}</b>
                <span className="text-[12.5px] text-[#646a8a]">{p.detail}</span>
                <em className="mt-1.5 not-italic text-[20px] font-extrabold text-[#151a33]">
                  {formaterPrixEntier(montant)}
                  <small className="text-xs font-medium text-[#646a8a]">
                    {periode === "annuel" ? " / an" : " / mois"}
                  </small>
                </em>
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
      <Dialog
        open={aConfirmer !== null}
        onOpenChange={(o) => {
          if (!o && !enCours) setAConfirmer(null);
        }}
      >
        <DialogContent className="max-w-md rounded-2xl border-[#e3e6ef] bg-white p-6 sm:rounded-2xl">
          <DialogTitle className="text-lg font-bold text-[#151a33]">
            Confirmer le changement de formule
          </DialogTitle>
          <DialogDescription className="mt-3 text-sm leading-relaxed text-[#383e5c]">
            {aConfirmer && (
              <>
                {planActuel ? (
                  <>
                    Votre formule actuelle est{" "}
                    <b className="text-[#151a33]">
                      Hücasa {planActuel.nom} ·{" "}
                      {periodeActuelle === "annuel" ? "annuel" : "mensuel"}
                    </b>
                    .{" "}
                  </>
                ) : null}
                Vous allez passer à{" "}
                <b className="text-[#151a33]">
                  Hücasa {planCompteParId(aConfirmer).nom} ·{" "}
                  {periode === "annuel" ? "annuel" : "mensuel"}
                </b>{" "}
                (
                {formaterPrixEntier(
                  periode === "annuel"
                    ? planCompteParId(aConfirmer).prixAnnuel
                    : planCompteParId(aConfirmer).prixMensuel,
                )}
                {periode === "annuel" ? " / an" : " / mois"}). La nouvelle formule n’est enregistrée
                qu’après confirmation. Aucun prélèvement n’est lancé.
              </>
            )}
          </DialogDescription>
          <div className="mt-5 flex flex-col-reverse gap-2">
            <button
              type="button"
              disabled={enCours}
              onClick={() => setAConfirmer(null)}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb] disabled:opacity-60"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={enCours}
              onClick={async () => {
                if (!aConfirmer) return;
                await choisir(aConfirmer);
                setAConfirmer(null);
              }}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-[10px] bg-[#002fa7] px-4 text-sm font-bold text-white hover:bg-[#00258a] disabled:opacity-60"
            >
              {enCours ? "Enregistrement…" : "Confirmer le changement de formule"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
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

function lireTwofa(): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    return localStorage.getItem(CLE_TWOFA) === "1";
  } catch {
    return false;
  }
}

function OngletSecurite() {
  const auth = useAuth();
  const { compte } = useCompteEntreprise();
  const [mdpOuvert, setMdpOuvert] = useState(false);
  const [twofa, setTwofa] = useState<boolean>(() => lireTwofa());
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

  const basculerTwofa = (actif: boolean) => {
    setTwofa(actif);
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(CLE_TWOFA, actif ? "1" : "0");
      } catch {
        /* ignore */
      }
    }
    toastOk(actif ? "Double authentification activée." : "Double authentification désactivée.");
  };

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
        <div className="flex items-center justify-between gap-4 border-b border-[#e3e6ef] py-3">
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
        <Bascule
          libelle="Double authentification"
          detail={
            compte.telephoneSociete
              ? `Un code envoyé par SMS au ${compte.telephoneSociete} est demandé à chaque nouvelle connexion`
              : "Un code envoyé par SMS est demandé à chaque nouvelle connexion"
          }
          actif={twofa}
          onChange={basculerTwofa}
        />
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
        Deux actions distinctes, chacune confirmée en deux étapes.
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
