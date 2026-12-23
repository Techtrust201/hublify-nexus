import { useState } from "react";
import { KeyRound, Lock } from "lucide-react";
import { toastOk } from "@/lib/feedback";
import { cn } from "@/lib/utils";

const CARTE = "rounded-2xl border border-[#e3e6ef] bg-white px-[22px] py-5";
const H3 = "m-0 text-[17px] font-bold text-[#151a33]";
const BTN_SM =
  "inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#002fa7] px-3 py-1.5 text-[13px] font-bold text-white hover:bg-[#002382]";

type FournisseurId = "claude" | "gpt" | "api";

const FOURNISSEURS: readonly {
  id: FournisseurId;
  nom: string;
  par: string;
  couleur: string;
  description: string;
  action: string;
}[] = [
  {
    id: "claude",
    nom: "Claude",
    par: "Anthropic",
    couleur: "#c4552e",
    description: "Abonnement Claude Pro, Max, Team ou Enterprise",
    action: "Connecter",
  },
  {
    id: "gpt",
    nom: "ChatGPT",
    par: "OpenAI",
    couleur: "#0e9f6e",
    description: "Abonnement ChatGPT Plus, Pro, Team ou Enterprise",
    action: "Connecter",
  },
  {
    id: "api",
    nom: "Autre IA",
    par: "Clé API",
    couleur: "#475467",
    description: "Mistral, Gemini, API Anthropic ou OpenAI… avec votre propre clé",
    action: "Ajouter une clé",
  },
];

const FONCTIONS_IA: readonly {
  cle: string;
  titre: string;
  detail: string;
  defaut: boolean;
}[] = [
  {
    cle: "msg",
    titre: "Suggestions de réponses dans la messagerie",
    detail: "L’IA propose un brouillon de réponse aux voyageurs, résidents et prestataires",
    defaut: true,
  },
  {
    cle: "tr",
    titre: "Traduction des messages",
    detail: "Traduit les messages reçus et vos réponses dans la langue de l’interlocuteur",
    defaut: true,
  },
  {
    cle: "res",
    titre: "Résumé des conversations",
    detail: "Un résumé en 3 lignes en tête des conversations longues",
    defaut: true,
  },
  {
    cle: "ann",
    titre: "Rédaction des annonces",
    detail: "Titre et description de l’annonce Market Place à partir de la fiche logement",
    defaut: true,
  },
  {
    cle: "doc",
    titre: "Aide à la création de documents",
    detail: "Complète les modèles de documents et reformule les clauses",
    defaut: true,
  },
  {
    cle: "ana",
    titre: "Analyse et conseils",
    detail: "Commentaires sur le taux d’occupation, les tarifs et les avis",
    defaut: false,
  },
];

export function OngletIa() {
  const [ton, setTon] = useState("pro");
  const connectee = false;

  return (
    <>
      <section className={CARTE}>
        <h3 className={H3}>Connecter votre IA</h3>
        <p className="mt-1 text-[13px] text-[#646a8a]">
          Utilisez votre propre assistant IA dans Hücasa. Si vous avez déjà un abonnement Claude ou
          ChatGPT, autorisez Hücasa à l’utiliser : les réponses sont générées avec votre compte,
          sans abonnement IA supplémentaire.
        </p>

        <div className="mt-3 grid gap-2.5">
          {FOURNISSEURS.map((f) => (
            <div
              key={f.id}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-[#e3e6ef] bg-white px-4 py-3.5"
            >
              <span
                className="grid size-[38px] flex-none place-items-center rounded-[10px] text-base font-bold text-white"
                style={{ backgroundColor: f.couleur }}
                aria-hidden
              >
                {f.id === "api" ? <KeyRound className="size-[18px]" /> : f.nom[0]}
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-[15px] text-[#151a33]">
                  {f.nom} <small className="font-normal text-[#646a8a]">· {f.par}</small>
                </b>
                <small className="mt-0.5 block text-[12.5px] text-[#646a8a]">{f.description}</small>
              </div>
              <button
                type="button"
                className={BTN_SM}
                onClick={() =>
                  toastOk(`La connexion à ${f.nom} sera bientôt disponible sur votre espace.`)
                }
              >
                {f.action}
              </button>
            </div>
          ))}
        </div>

        <p className="mt-3 flex items-start gap-1.5 text-[12.5px] text-[#646a8a]">
          <Lock className="mt-0.5 size-3.5 flex-none" aria-hidden />
          <span>
            Hücasa ne voit jamais votre mot de passe : l’autorisation se fait sur la page de
            connexion du fournisseur et peut être révoquée à tout moment, ici ou depuis votre compte
            Claude ou ChatGPT.
          </span>
        </p>
      </section>

      <section className={CARTE}>
        <h3 className={cn(H3, !connectee && "opacity-70")}>Paramètres de l’IA</h3>
        {!connectee ? (
          <p className="mt-1 text-[13px] text-[#646a8a]">
            Connectez une IA pour activer ces réglages.
          </p>
        ) : null}

        <div className="flex items-center justify-between gap-4 border-b border-[#e3e6ef] py-3">
          <div>
            <b className="text-[15px] font-semibold text-[#151a33]">IA utilisée par défaut</b>
            <small className="mt-0.5 block text-[12.5px] text-[#646a8a]">
              Utilisée pour toutes les fonctions ci-dessous
            </small>
          </div>
          <select
            aria-label="IA utilisée par défaut"
            disabled={!connectee}
            className="min-h-10 rounded-[10px] border border-[#e3e6ef] bg-[#f3f4f8] px-3 py-1.5 text-sm text-[#151a33] disabled:opacity-60"
          >
            <option>Aucune IA connectée</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-4 border-b border-[#e3e6ef] py-3">
          <div>
            <b className="text-[15px] font-semibold text-[#151a33]">Ton des réponses</b>
            <small className="mt-0.5 block text-[12.5px] text-[#646a8a]">
              Appliqué aux brouillons de messages et aux annonces
            </small>
          </div>
          <select
            aria-label="Ton des réponses"
            value={ton}
            onChange={(e) => setTon(e.target.value)}
            disabled={!connectee}
            className="min-h-10 rounded-[10px] border border-[#e3e6ef] bg-[#f3f4f8] px-3 py-1.5 text-sm text-[#151a33] disabled:opacity-60"
          >
            <option value="pro">Professionnel</option>
            <option value="chal">Chaleureux</option>
            <option value="conc">Concis</option>
          </select>
        </div>

        <h4 className="mb-1 mt-[18px] text-[13px] font-bold uppercase tracking-[0.04em] text-[#646a8a]">
          Fonctions activées
        </h4>
        <div>
          {FONCTIONS_IA.map((fn) => (
            <BasculeIa
              key={fn.cle}
              titre={fn.titre}
              detail={fn.detail}
              actif={fn.defaut}
              desactive={!connectee}
            />
          ))}
        </div>

        <h4 className="mb-1 mt-[18px] text-[13px] font-bold uppercase tracking-[0.04em] text-[#646a8a]">
          Contrôle et confidentialité
        </h4>
        <div>
          <BasculeIa
            titre="Validation avant envoi"
            detail="Aucun message rédigé par l’IA n’est envoyé sans votre validation"
            actif
            desactive={!connectee}
          />
          <BasculeIa
            titre="Masquer les données personnelles"
            detail="Téléphones, e-mails et coordonnées bancaires sont retirés avant l’envoi à l’IA"
            actif
            desactive={!connectee}
          />
        </div>
      </section>
    </>
  );
}

function BasculeIa({
  titre,
  detail,
  actif,
  desactive,
}: {
  titre: string;
  detail: string;
  actif: boolean;
  desactive: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 border-b border-[#e3e6ef] py-3 last:border-b-0",
        desactive && "opacity-50",
      )}
    >
      <div>
        <b className="text-[15px] font-semibold text-[#151a33]">{titre}</b>
        <small className="mt-0.5 block text-[12.5px] text-[#646a8a]">{detail}</small>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={actif}
        aria-label={titre}
        disabled={desactive}
        className={cn(
          "relative h-[22px] w-[38px] flex-none rounded-xl transition-colors",
          actif ? "bg-[#002fa7]" : "bg-[#cfd3df]",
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
