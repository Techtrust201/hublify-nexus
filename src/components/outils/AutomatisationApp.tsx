import {
  ArrowDownCircle,
  Copy,
  FileText,
  HelpCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "@/auth/auth-context";
import { useReglagesMessagerie } from "@/components/messagerie/useReglagesMessagerie";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useSession } from "@/data/session";
import { confirmer, toastOk } from "@/lib/feedback";
import { normaliserPaiementsDossier } from "@/lib/paiements-dossier";

type CanalRelance = "app" | "mail" | "app+mail";

type ReglageRelance = {
  on: boolean;
  j: number;
  rep?: number;
  max?: number;
  canal: CanalRelance;
  msg: string;
};

type RelancesState = {
  rp: ReglageRelance;
  loyer: ReglageRelance;
  fact: ReglageRelance;
};

type EtapeParcours = {
  id: string;
  nom: string;
  email: boolean;
  sms: boolean;
  trig: string;
  delai: string;
  txt: string;
  lien: string;
  doc: string;
  ext: string;
  copy: boolean;
};

type ParcoursMaquette = {
  id: string;
  ref: string;
  nom: string;
  date: string;
  by: string;
  lids: string[];
  ota: string[];
  steps: EtapeParcours[];
};

const RELV: ReadonlyArray<readonly [string, string]> = [
  ["{prénom}", "Prénom du destinataire"],
  ["{montant}", "Montant restant dû"],
  ["{logement}", "Nom du logement"],
  ["{échéance}", "Date d'échéance"],
  ["{lien}", "Lien de paiement"],
];

const TRIGGERS = [
  "Réservation",
  "Début du séjour",
  "Fin du séjour",
  "Annulation",
  "Paiement en retard",
];

const DELAIS = ["Instantané", "-72h", "-48h", "-24h", "-12h", "-2h", "+2h", "+12h", "+24h", "+48h"];

const LIENS = [
  "",
  "Lien de pré-check-in",
  "Lien téléchargement appli voyageur",
  "Lien de pré-check-in + Lien téléchargement appli voyageur",
  "Lien de paiement",
  "Lien d'avis",
];

const OTAS: ReadonlyArray<readonly [string, string]> = [
  ["A", "Airbnb"],
  ["B", "Booking"],
  ["E", "Expédia"],
  ["D", "Autre"],
];

const BALISES: ReadonlyArray<readonly [string, readonly string[]]> = [
  [
    "Les plus populaires",
    [
      "Prénom du voyageur",
      "Nom du voyageur",
      "Date d'arrivée",
      "Heure d'arrivée",
      "Date de départ",
      "Heure de départ",
      "Expériences locales",
      "Services locaux",
    ],
  ],
  [
    "Informations relatives au voyageur",
    ["Prénom du voyageur", "Nom du voyageur", "Ville du voyageur", "Pays du voyageur"],
  ],
  [
    "Informations relatives au voyage",
    [
      "Date d'arrivée",
      "Date de départ",
      "Heure d'arrivée",
      "Heure de départ",
      "Nombre de nuits",
      "Nombre de voyageurs",
      "Code de confirmation",
      "Prix total du voyage",
      "Code d'accès suggéré",
    ],
  ],
  [
    "Informations relatives au logement",
    [
      "Nom du logement",
      "Adresse complète",
      "Étage / porte",
      "Accès au logement",
      "Nom du Wi-Fi",
      "Mot de passe Wi-Fi",
      "Instructions de stationnement",
      "Instructions de départ",
    ],
  ],
  ["Liens", ["Lien de pré-check-in", "Lien appli voyageur", "Lien de paiement", "Lien d'avis"]],
];

const RELANCES_DEFAUT: RelancesState = {
  rp: {
    on: true,
    j: 3,
    canal: "app+mail",
    msg: "Bonjour {prénom},\nVotre arrivée à {logement} approche : il reste {montant} à régler avant le {échéance}. Vous pouvez payer en ligne ici : {lien}",
  },
  loyer: {
    on: true,
    j: 3,
    rep: 5,
    max: 3,
    canal: "app+mail",
    msg: "Bonjour {prénom},\nSauf erreur de notre part, le loyer de {logement} ({montant}, échéance du {échéance}) n'a pas encore été réglé. Lien de règlement : {lien}",
  },
  fact: {
    on: false,
    j: 7,
    rep: 7,
    max: 3,
    canal: "mail",
    msg: "Bonjour {prénom},\nLa facture de {montant} arrivée à échéance le {échéance} reste en attente de règlement : {lien}",
  },
};

const PARCOURS_DEFAUT: ParcoursMaquette[] = [
  {
    id: "pa1",
    ref: "#AUTO0001",
    nom: "Automatisation standard",
    date: "10 mars 2026",
    by: "Équipe Hücasa",
    lids: [],
    ota: ["A", "B", "E", "D"],
    steps: [
      {
        id: "s1",
        nom: "Parcours classique",
        email: true,
        sms: true,
        trig: "Réservation",
        delai: "Instantané",
        txt: "Bonjour [Prénom du voyageur],\nMerci beaucoup pour votre réservation ! Nous sommes ravis de vous accueillir à [Nom du logement] du [Date d'arrivée] au [Date de départ].",
        lien: "",
        doc: "",
        ext: "",
        copy: true,
      },
      {
        id: "s2",
        nom: "Pré-check-in",
        email: true,
        sms: true,
        trig: "Début du séjour",
        delai: "-72h",
        txt: "Bonjour [Prénom du voyageur],\nVotre séjour à [Nom du logement] approche. Merci de compléter votre pré-check-in en ligne : [Lien de pré-check-in]",
        lien: "Lien de pré-check-in + Lien téléchargement appli voyageur",
        doc: "",
        ext: "",
        copy: true,
      },
      {
        id: "s3",
        nom: "Instructions d'accès",
        email: true,
        sms: true,
        trig: "Début du séjour",
        delai: "-12h",
        txt: "Bonjour [Prénom du voyageur],\nVotre arrivée à [Nom du logement] est prévue aujourd'hui ! Voici vos accès : [Accès au logement] · Wi-Fi : [Nom du Wi-Fi] / [Mot de passe Wi-Fi].",
        lien: "Lien téléchargement appli voyageur",
        doc: "",
        ext: "",
        copy: true,
      },
      {
        id: "s4",
        nom: "Consignes de départ",
        email: true,
        sms: false,
        trig: "Fin du séjour",
        delai: "-12h",
        txt: "Bonjour [Prénom du voyageur],\nPour votre départ avant [Heure de départ], merci de suivre les indications suivantes :\n[Instructions de départ]",
        lien: "",
        doc: "",
        ext: "",
        copy: true,
      },
      {
        id: "s5",
        nom: "Fin du voyage – demande de notation",
        email: true,
        sms: false,
        trig: "Fin du séjour",
        delai: "+24h",
        txt: "Bonjour [Prénom du voyageur],\nMerci d'avoir séjourné à [Nom du logement] ! Pourriez-vous prendre une minute pour noter votre séjour ? [Lien d'avis]",
        lien: "Lien d'avis",
        doc: "",
        ext: "",
        copy: true,
      },
    ],
  },
];

const CLE_RELANCES = "hublify.autos.relances.v1";
const CLE_PARCOURS = "hublify.autos.parcours.v1";

function lireRelances(): RelancesState {
  if (typeof localStorage === "undefined") return RELANCES_DEFAUT;
  try {
    const brut = localStorage.getItem(CLE_RELANCES);
    if (!brut) return RELANCES_DEFAUT;
    return { ...RELANCES_DEFAUT, ...(JSON.parse(brut) as Partial<RelancesState>) };
  } catch {
    return RELANCES_DEFAUT;
  }
}

function lireParcours(): ParcoursMaquette[] {
  if (typeof localStorage === "undefined") return PARCOURS_DEFAUT;
  try {
    const brut = localStorage.getItem(CLE_PARCOURS);
    if (!brut) return PARCOURS_DEFAUT;
    const parsed = JSON.parse(brut) as unknown;
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as ParcoursMaquette[])
      : PARCOURS_DEFAUT;
  } catch {
    return PARCOURS_DEFAUT;
  }
}

function remplirRelance(msg: string, cle: keyof RelancesState) {
  const auj = new Date().toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
  return msg
    .replaceAll("{prénom}", "Julie")
    .replaceAll("{montant}", cle === "loyer" ? "890 €" : "240 €")
    .replaceAll("{logement}", "Le Suquet")
    .replaceAll("{échéance}", auj)
    .replaceAll("{lien}", "pay.hucasa.com/…");
}

export function AutomatisationApp() {
  const session = useSession();
  const auth = useAuth();
  const [, mettreAJourReglages] = useReglagesMessagerie();

  const [recherche, setRecherche] = useState("");
  const [relances, setRelances] = useState<RelancesState>(() => lireRelances());
  const [parcours, setParcours] = useState<ParcoursMaquette[]>(() => lireParcours());
  const [parcoursActifId, setParcoursActifId] = useState<string | null>(null);
  const [apercuId, setApercuId] = useState<string | null>(null);
  const [afficherConseils, setAfficherConseils] = useState(true);
  const [baliseEtapeIdx, setBaliseEtapeIdx] = useState<number | null>(null);

  const sauverRelances = (next: RelancesState) => {
    setRelances(next);
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(CLE_RELANCES, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  };

  const sauverParcours = (next: ParcoursMaquette[]) => {
    setParcours(next);
    if (typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(CLE_PARCOURS, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  };

  // Compteurs réels depuis la session (0 sur base vide — zéro fausse donnée)
  const nbRp = useMemo(
    () =>
      session.reservationsDossier.filter(
        (r) =>
          r.statut !== "Annulé" &&
          normaliserPaiementsDossier(r.paiements).reduce((acc, p) => acc + p.montant, 0) <
            r.montant,
      ).length,
    [session.reservationsDossier],
  );
  const nbLoyer = useMemo(
    () =>
      session.reservationsDossier.filter(
        (r) =>
          r.statut !== "Annulé" &&
          (r.plateforme ?? "").toLowerCase().includes("bail") &&
          normaliserPaiementsDossier(r.paiements).reduce((acc, p) => acc + p.montant, 0) <
            r.montant,
      ).length,
    [session.reservationsDossier],
  );
  const nbFact = 0;

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    if (!q) return parcours;
    return parcours.filter(
      (p) => p.nom.toLowerCase().includes(q) || p.ref.toLowerCase().includes(q),
    );
  }, [parcours, recherche]);

  const parcoursActif = parcours.find((p) => p.id === parcoursActifId) ?? null;
  const parcoursApercu = parcours.find((p) => p.id === apercuId) ?? null;

  const majRelance = (cle: keyof RelancesState, patch: Partial<ReglageRelance>) => {
    sauverRelances({ ...relances, [cle]: { ...relances[cle], ...patch } });
  };

  const creerAutomatisation = () => {
    const num = String(parcours.length + 1).padStart(4, "0");
    const auj = new Date().toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const nouveau: ParcoursMaquette = {
      id: `pa-${Date.now()}`,
      ref: `#AUTO${num}`,
      nom: "Nouvelle automatisation",
      date: auj,
      by: auth?.nom || "Gestionnaire",
      lids: [],
      ota: ["A", "B", "E", "D"],
      steps: [
        {
          id: `s-${Date.now()}`,
          nom: "Parcours classique",
          email: true,
          sms: false,
          trig: "Réservation",
          delai: "Instantané",
          txt: "Bonjour [Prénom du voyageur],\n",
          lien: "",
          doc: "",
          ext: "",
          copy: true,
        },
      ],
    };
    const next = [...parcours, nouveau];
    sauverParcours(next);
    setParcoursActifId(nouveau.id);
    setBaliseEtapeIdx(null);
    // Synchronise aussi le réglage messagerie
    mettreAJourReglages((r) => ({ ...r }));
    toastOk("Nouvelle automatisation créée.");
  };

  const dupliquerParcours = (p: ParcoursMaquette) => {
    const num = String(parcours.length + 1).padStart(4, "0");
    const copie: ParcoursMaquette = {
      ...p,
      id: `pa-${Date.now()}`,
      ref: `#AUTO${num}`,
      nom: `${p.nom} (copie)`,
      steps: p.steps.map((s, idx) => ({ ...s, id: `s-${Date.now()}-${idx}` })),
    };
    sauverParcours([...parcours, copie]);
    toastOk("Parcours dupliqué.");
  };

  const supprimerParcours = (p: ParcoursMaquette) => {
    if (!confirmer(`Supprimer le parcours « ${p.nom} » ?`)) return;
    sauverParcours(parcours.filter((x) => x.id !== p.id));
    if (parcoursActifId === p.id) setParcoursActifId(null);
    if (apercuId === p.id) setApercuId(null);
    toastOk("Parcours supprimé.");
  };

  const majParcoursActif = (updater: (p: ParcoursMaquette) => ParcoursMaquette) => {
    if (!parcoursActif) return;
    sauverParcours(parcours.map((p) => (p.id === parcoursActif.id ? updater(p) : p)));
  };

  const insererBalise = (tag: string) => {
    if (baliseEtapeIdx == null || !parcoursActif) return;
    majParcoursActif((p) => ({
      ...p,
      steps: p.steps.map((s, idx) =>
        idx === baliseEtapeIdx ? { ...s, txt: `${s.txt}[${tag}]` } : s,
      ),
    }));
  };

  const assignationTxt = (lids: string[]) => {
    if (lids.length === 0 || lids.length >= session.biens.length) return "TOUS";
    return lids
      .map((id) => session.biens.find((b) => b.id === id)?.nom.toUpperCase() || id)
      .join(", ");
  };

  const carteRelance = (
    cle: keyof RelancesState,
    titre: string,
    sousTitre: string,
    nb: number,
    regle: React.ReactNode,
  ) => {
    const r = relances[cle];
    const nomObjet =
      cle === "fact"
        ? nb > 1
          ? "factures concernées"
          : "facture concernée"
        : cle === "loyer"
          ? nb > 1
            ? "loyers concernés"
            : "loyer concerné"
          : nb > 1
            ? "réservations concernées"
            : "réservation concernée";

    return (
      <div
        key={cle}
        className={`flex flex-col justify-between rounded-[14px] border border-[#e3e6ef] bg-white p-4 transition-opacity ${
          r.on ? "" : "opacity-75"
        }`}
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#151a33]">{titre}</p>
              <p className="mt-0.5 text-xs text-[#646a8a]">{sousTitre}</p>
            </div>
            <Switch
              checked={r.on}
              onCheckedChange={(on) => majRelance(cle, { on })}
              aria-label={`Activer ${titre}`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[#151a33]">
            <div className="flex flex-wrap items-center gap-1.5 leading-relaxed">{regle}</div>
          </div>

          <div>
            <select
              value={r.canal}
              onChange={(e) => majRelance(cle, { canal: e.target.value as CanalRelance })}
              aria-label={`Canal pour ${titre}`}
              className="h-9 w-full rounded-[8px] border border-[#e3e6ef] bg-white px-2.5 text-xs font-medium text-[#151a33] outline-none focus:border-[#002fa7]"
            >
              <option value="app">Messagerie de l&rsquo;application</option>
              <option value="mail">E-mail</option>
              <option value="app+mail">Application et e-mail</option>
            </select>
          </div>

          <details className="rounded-[10px] border border-[#e3e6ef] bg-[#f7f8fc] px-3 py-2 text-xs">
            <summary className="cursor-pointer font-semibold text-[#151a33]">
              Message de la relance
            </summary>
            <div className="mt-2 space-y-2">
              <textarea
                rows={4}
                value={r.msg}
                onChange={(e) => majRelance(cle, { msg: e.target.value })}
                className="w-full rounded-[8px] border border-[#e3e6ef] bg-white p-2 text-xs text-[#151a33] outline-none focus:border-[#002fa7]"
              />
              <div className="flex flex-wrap gap-1">
                {RELV.map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    title={label}
                    onClick={() => majRelance(cle, { msg: `${r.msg} ${v}` })}
                    className="cursor-pointer rounded-md border border-[#e3e6ef] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#002fa7] hover:bg-[#e6edff]"
                  >
                    {v}
                  </button>
                ))}
              </div>
              <div className="rounded-[8px] border border-[#e3e6ef] bg-white p-2 text-[11px] text-[#646a8a]">
                <span className="mb-1 block font-bold uppercase tracking-wide text-[#151a33]">
                  Aperçu
                </span>
                <p className="whitespace-pre-line">{remplirRelance(r.msg, cle)}</p>
              </div>
            </div>
          </details>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#eef0f6] pt-3">
          <span
            className={
              nb > 0
                ? "inline-flex items-center rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[11px] font-semibold text-[#92400e]"
                : "inline-flex items-center rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-semibold text-[#646a8a]"
            }
          >
            {nb} {nomObjet} aujourd&rsquo;hui
          </span>
          {r.on && nb > 0 ? (
            <button
              type="button"
              onClick={() => toastOk(`${nb} relance(s) envoyée(s).`)}
              className="inline-flex h-8 cursor-pointer items-center rounded-[8px] border border-[#e3e6ef] bg-white px-2.5 text-xs font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
            >
              Envoyer maintenant
            </button>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] font-bold leading-tight text-[#151a33]">
            Outils - Automatisation des messages
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#646a8a]">
            Créez des processus d&rsquo;automatisation des messages destinés aux voyageurs.
          </p>
        </div>

        <div className="flex w-full flex-col items-start gap-2.5 sm:w-auto sm:flex-row sm:items-center">
          <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-[12px] border border-[#e3e6ef] bg-white px-3 sm:w-[280px]">
            <Search className="size-4 shrink-0 text-[#646a8a]" aria-hidden />
            <span className="sr-only">Rechercher une automatisation</span>
            <input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Automatisation…"
              aria-label="Rechercher une automatisation"
              className="h-full w-full min-w-0 bg-transparent text-sm text-[#151a33] outline-none placeholder:text-[#646a8a]"
            />
          </label>
          <button
            type="button"
            onClick={creerAutomatisation}
            className="inline-flex h-11 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
          >
            <Plus className="size-4" aria-hidden />
            Créer une automatisation
          </button>
        </div>
      </header>

      <section
        aria-label="Outils de gestion"
        className="rounded-[16px] border border-[#e3e6ef] bg-white p-4 sm:p-5"
      >
        <OngletsOutilsNav actif="automatisation" />

        {/* BLOC 1 : Relances et rappels de paiement (maquette relHTML) */}
        <div className="mt-4 space-y-3 rounded-[16px] border border-[#e3e6ef] bg-[#f7f8fc] p-4">
          <div>
            <h2 className="text-base font-bold text-[#151a33]">Relances et rappels de paiement</h2>
            <p className="mt-0.5 text-xs text-[#646a8a]">
              Envoyés automatiquement chaque matin à 9 h, dans la messagerie de l&rsquo;occupant
              et/ou par e-mail. Une relance s&rsquo;arrête dès que le paiement est reçu.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {carteRelance(
              "rp",
              "Rappel de paiement avant l'arrivée",
              "Séjours : solde non réglé avant l'arrivée",
              nbRp,
              <>
                <span>Envoyer</span>
                <input
                  type="number"
                  min={0}
                  value={relances.rp.j}
                  onChange={(e) =>
                    majRelance("rp", { j: Math.max(0, Number(e.target.value) || 0) })
                  }
                  aria-label="Jours avant l'arrivée"
                  className="h-8 w-14 rounded-[8px] border border-[#e3e6ef] bg-white px-2 text-center text-xs font-semibold"
                />
                <span>jours avant l&rsquo;arrivée</span>
              </>,
            )}

            {carteRelance(
              "loyer",
              "Relance automatique d'appel de loyer",
              "Baux : loyer non réglé à l'échéance",
              nbLoyer,
              <>
                <span>Première relance</span>
                <input
                  type="number"
                  min={0}
                  value={relances.loyer.j}
                  onChange={(e) =>
                    majRelance("loyer", { j: Math.max(0, Number(e.target.value) || 0) })
                  }
                  aria-label="Jours après échéance loyer"
                  className="h-8 w-14 rounded-[8px] border border-[#e3e6ef] bg-white px-2 text-center text-xs font-semibold"
                />
                <span>jours après l&rsquo;échéance, puis tous les</span>
                <input
                  type="number"
                  min={1}
                  value={relances.loyer.rep ?? 5}
                  onChange={(e) =>
                    majRelance("loyer", { rep: Math.max(1, Number(e.target.value) || 1) })
                  }
                  aria-label="Fréquence relance loyer"
                  className="h-8 w-14 rounded-[8px] border border-[#e3e6ef] bg-white px-2 text-center text-xs font-semibold"
                />
                <span>jours,</span>
                <input
                  type="number"
                  min={1}
                  value={relances.loyer.max ?? 3}
                  onChange={(e) =>
                    majRelance("loyer", { max: Math.max(1, Number(e.target.value) || 1) })
                  }
                  aria-label="Maximum relances loyer"
                  className="h-8 w-12 rounded-[8px] border border-[#e3e6ef] bg-white px-2 text-center text-xs font-semibold"
                />
                <span>fois maximum</span>
              </>,
            )}

            {carteRelance(
              "fact",
              "Relance automatique de facture",
              "Factures émises restées impayées",
              nbFact,
              <>
                <span>Première relance</span>
                <input
                  type="number"
                  min={0}
                  value={relances.fact.j}
                  onChange={(e) =>
                    majRelance("fact", { j: Math.max(0, Number(e.target.value) || 0) })
                  }
                  aria-label="Jours après échéance facture"
                  className="h-8 w-14 rounded-[8px] border border-[#e3e6ef] bg-white px-2 text-center text-xs font-semibold"
                />
                <span>jours après l&rsquo;échéance, puis tous les</span>
                <input
                  type="number"
                  min={1}
                  value={relances.fact.rep ?? 7}
                  onChange={(e) =>
                    majRelance("fact", { rep: Math.max(1, Number(e.target.value) || 1) })
                  }
                  aria-label="Fréquence relance facture"
                  className="h-8 w-14 rounded-[8px] border border-[#e3e6ef] bg-white px-2 text-center text-xs font-semibold"
                />
                <span>jours,</span>
                <input
                  type="number"
                  min={1}
                  value={relances.fact.max ?? 3}
                  onChange={(e) =>
                    majRelance("fact", { max: Math.max(1, Number(e.target.value) || 1) })
                  }
                  aria-label="Maximum relances facture"
                  className="h-8 w-12 rounded-[8px] border border-[#e3e6ef] bg-white px-2 text-center text-xs font-semibold"
                />
                <span>fois maximum</span>
              </>,
            )}
          </div>

          <p className="text-xs text-[#646a8a]">
            Le portail voyageur (check-in en ligne, codes d&rsquo;accès, livret, upsells)
            s&rsquo;active logement par logement : Patrimoine › Fiche logement › Saisonnier.
          </p>
        </div>

        {/* BLOC 2 : Parcours de messages (maquette otBody autos) */}
        <h2 className="mb-2 mt-5 text-base font-bold text-[#151a33]">Parcours de messages</h2>

        <div className="overflow-x-auto">
          <table className="otb-stack w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e3e6ef] text-xs font-bold text-[#151a33]">
                <th className="py-2.5 pr-3">#</th>
                <th className="px-3 py-2.5">Référence</th>
                <th className="px-3 py-2.5">Aperçu</th>
                <th className="px-3 py-2.5">Date</th>
                <th className="px-3 py-2.5">Modifié par</th>
                <th className="px-3 py-2.5">Assignation</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef0f6]">
              {visibles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-[#646a8a]">
                    Aucun parcours trouvé.
                  </td>
                </tr>
              ) : (
                visibles.map((p) => {
                  const sel = parcoursActifId === p.id;
                  return (
                    <tr key={p.id} className={sel ? "bg-[#f0f3fc]" : "hover:bg-[#f7f8fc]"}>
                      <td
                        data-l="#"
                        className="whitespace-nowrap py-3 pr-3 font-mono text-xs text-[#646a8a]"
                      >
                        {p.ref}
                      </td>
                      <td data-l="Référence" className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setParcoursActifId(sel ? null : p.id);
                            setBaliseEtapeIdx(null);
                          }}
                          className="inline-flex cursor-pointer items-center gap-2 text-left font-bold text-[#151a33] hover:text-[#002fa7]"
                        >
                          <FileText className="size-4 shrink-0 text-[#646a8a]" aria-hidden />
                          <span>{p.nom}</span>
                        </button>{" "}
                        <span className="ml-1 text-xs text-[#646a8a]">
                          {p.steps.length} étape{p.steps.length > 1 ? "s" : ""}
                        </span>
                      </td>
                      <td data-l="Aperçu" className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => setApercuId(p.id)}
                          className="inline-flex h-8 cursor-pointer items-center rounded-[8px] border border-[#e3e6ef] bg-white px-3 text-xs font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
                        >
                          Aperçu
                        </button>
                      </td>
                      <td
                        data-l="Date"
                        className="whitespace-nowrap px-3 py-3 text-xs text-[#646a8a]"
                      >
                        {p.date}
                      </td>
                      <td
                        data-l="Modifié par"
                        className="whitespace-nowrap px-3 py-3 text-xs text-[#151a33]"
                      >
                        {p.by}
                      </td>
                      <td
                        data-l="Assignation"
                        className="px-3 py-3 text-xs font-semibold text-[#646a8a]"
                      >
                        {assignationTxt(p.lids)}
                      </td>
                      <td data-l="Actions" className="py-3 pl-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setParcoursActifId(sel ? null : p.id);
                              setBaliseEtapeIdx(null);
                            }}
                            aria-label="Modifier le parcours"
                            title="Modifier le parcours"
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-[#e3e6ef] bg-white text-[#151a33] hover:bg-[#f0f3fc]"
                          >
                            <Pencil className="size-3.5" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => dupliquerParcours(p)}
                            aria-label="Dupliquer"
                            title="Dupliquer"
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-[#e3e6ef] bg-white text-[#151a33] hover:bg-[#f0f3fc]"
                          >
                            <Copy className="size-3.5" aria-hidden />
                          </button>
                          <button
                            type="button"
                            onClick={() => supprimerParcours(p)}
                            aria-label="Supprimer"
                            title="Supprimer"
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-[#e3e6ef] bg-white text-[#dc2626] hover:bg-[#fef2f2]"
                          >
                            <Trash2 className="size-3.5" aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Éditeur inline de parcours (maquette paEditor) */}
        {parcoursActif ? (
          <div className="mt-5 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
            <div className="rounded-[14px] border border-[#e3e6ef] bg-white p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <input
                    value={parcoursActif.nom}
                    onChange={(e) => majParcoursActif((p) => ({ ...p, nom: e.target.value }))}
                    aria-label="Nom du parcours"
                    className="w-full max-w-md border-b border-dashed border-[#c8d0e5] bg-transparent pb-0.5 text-lg font-bold text-[#151a33] outline-none focus:border-[#002fa7]"
                  />
                  <p className="mt-1 text-xs text-[#646a8a]">
                    Créez ici le parcours d&rsquo;automatisation des messages
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAfficherConseils((v) => !v)}
                  aria-label="Conseils"
                  title="Conseils"
                  className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-[#e3e6ef] text-[#646a8a] hover:bg-[#f0f3fc]"
                >
                  <HelpCircle className="size-4" aria-hidden />
                </button>
              </div>

              <p className="mb-2 text-xs text-[#646a8a]">
                Certaines plateformes disposent de réglementations particulières, vous pouvez
                assigner des parcours différents en fonction des plateformes.
              </p>

              <div className="mb-4 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    majParcoursActif((p) => ({
                      ...p,
                      ota: p.ota.length === 4 ? [] : ["A", "B", "E", "D"],
                    }))
                  }
                  className={`h-8 cursor-pointer rounded-[8px] border px-3 text-xs font-semibold ${
                    parcoursActif.ota.length === 4
                      ? "border-[#002fa7] bg-[#002fa7] text-white"
                      : "border-[#e3e6ef] bg-white text-[#151a33]"
                  }`}
                >
                  Tout
                </button>
                {OTAS.map(([code, label]) => {
                  const on = parcoursActif.ota.includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        majParcoursActif((p) => ({
                          ...p,
                          ota: on ? p.ota.filter((x) => x !== code) : [...p.ota, code],
                        }))
                      }
                      className={`h-8 cursor-pointer rounded-[8px] border px-3 text-xs font-semibold ${
                        on
                          ? "border-[#002fa7] bg-[#e6edff] text-[#002fa7]"
                          : "border-[#e3e6ef] bg-white text-[#151a33]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
                <span className="ml-auto text-xs text-[#646a8a]">
                  Logements : <b className="text-[#151a33]">Tous les logements</b>
                </span>
              </div>

              {/* Étapes du parcours */}
              <div className="space-y-3">
                {parcoursActif.steps.map((s, idx) => (
                  <div key={s.id}>
                    {idx > 0 ? (
                      <div className="my-2 flex justify-center">
                        <ArrowDownCircle className="size-7 text-[#002fa7]" aria-hidden />
                      </div>
                    ) : null}
                    <div className="space-y-3 rounded-[12px] border border-[#e3e6ef] bg-[#f7f8fc] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          {idx > 0 ? (
                            <span className="shrink-0 text-xs font-bold text-[#151a33]">
                              Étape {idx + 1} ·
                            </span>
                          ) : null}
                          <input
                            value={s.nom}
                            onChange={(e) =>
                              majParcoursActif((p) => ({
                                ...p,
                                steps: p.steps.map((st, i) =>
                                  i === idx ? { ...st, nom: e.target.value } : st,
                                ),
                              }))
                            }
                            placeholder={idx === 0 ? "Nom de l'étape" : "renommer"}
                            aria-label={`Nom de l'étape ${idx + 1}`}
                            className="w-full max-w-sm rounded-[8px] border border-[#e3e6ef] bg-white px-2.5 py-1 text-xs font-bold text-[#151a33] outline-none focus:border-[#002fa7]"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            majParcoursActif((p) => ({
                              ...p,
                              steps: p.steps.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Supprimer l'étape"
                          className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[8px] border border-[#e3e6ef] bg-white text-[#dc2626] hover:bg-[#fef2f2]"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <button
                          type="button"
                          aria-pressed={s.email}
                          onClick={() =>
                            majParcoursActif((p) => ({
                              ...p,
                              steps: p.steps.map((st, i) =>
                                i === idx ? { ...st, email: !st.email } : st,
                              ),
                            }))
                          }
                          className={`h-7 cursor-pointer rounded-full border px-3 text-xs font-semibold ${
                            s.email
                              ? "border-[#002fa7] bg-[#002fa7] text-white"
                              : "border-[#e3e6ef] bg-white text-[#646a8a]"
                          }`}
                        >
                          email
                        </button>
                        <button
                          type="button"
                          aria-pressed={s.sms}
                          onClick={() =>
                            majParcoursActif((p) => ({
                              ...p,
                              steps: p.steps.map((st, i) =>
                                i === idx ? { ...st, sms: !st.sms } : st,
                              ),
                            }))
                          }
                          className={`h-7 cursor-pointer rounded-full border px-3 text-xs font-semibold ${
                            s.sms
                              ? "border-[#002fa7] bg-[#002fa7] text-white"
                              : "border-[#e3e6ef] bg-white text-[#646a8a]"
                          }`}
                        >
                          sms
                        </button>

                        <label className="inline-flex items-center gap-1.5 text-[#646a8a]">
                          <span>Déclencheur :</span>
                          <select
                            value={s.trig}
                            onChange={(e) =>
                              majParcoursActif((p) => ({
                                ...p,
                                steps: p.steps.map((st, i) =>
                                  i === idx ? { ...st, trig: e.target.value } : st,
                                ),
                              }))
                            }
                            className="h-8 rounded-[8px] border border-[#e3e6ef] bg-white px-2 text-xs font-medium text-[#151a33]"
                          >
                            {TRIGGERS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="inline-flex items-center gap-1.5 text-[#646a8a]">
                          <span>Délai :</span>
                          <select
                            value={s.delai}
                            onChange={(e) =>
                              majParcoursActif((p) => ({
                                ...p,
                                steps: p.steps.map((st, i) =>
                                  i === idx ? { ...st, delai: e.target.value } : st,
                                ),
                              }))
                            }
                            className="h-8 rounded-[8px] border border-[#e3e6ef] bg-white px-2 text-xs font-medium text-[#151a33]"
                          >
                            {DELAIS.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="space-y-2">
                        <textarea
                          rows={5}
                          value={s.txt}
                          onChange={(e) =>
                            majParcoursActif((p) => ({
                              ...p,
                              steps: p.steps.map((st, i) =>
                                i === idx ? { ...st, txt: e.target.value } : st,
                              ),
                            }))
                          }
                          aria-label={`Message de l'étape ${idx + 1}`}
                          className="w-full rounded-[10px] border border-[#e3e6ef] bg-white p-3 text-xs leading-relaxed text-[#151a33] outline-none focus:border-[#002fa7]"
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setBaliseEtapeIdx(idx)}
                            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] bg-[#002fa7] px-3 text-xs font-semibold text-white hover:bg-[#002382]"
                          >
                            + Ajouter Balise
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <label className="block space-y-1 text-xs text-[#646a8a]">
                          <span>Ajouter un lien :</span>
                          <select
                            value={s.lien}
                            onChange={(e) =>
                              majParcoursActif((p) => ({
                                ...p,
                                steps: p.steps.map((st, i) =>
                                  i === idx ? { ...st, lien: e.target.value } : st,
                                ),
                              }))
                            }
                            className="h-9 w-full rounded-[8px] border border-[#e3e6ef] bg-white px-2.5 text-xs text-[#151a33]"
                          >
                            {LIENS.map((l) => (
                              <option key={l || "vide"} value={l}>
                                {l || "—"}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block space-y-1 text-xs text-[#646a8a]">
                          <span>Ajouter un lien externe :</span>
                          <input
                            value={s.ext}
                            onChange={(e) =>
                              majParcoursActif((p) => ({
                                ...p,
                                steps: p.steps.map((st, i) =>
                                  i === idx ? { ...st, ext: e.target.value } : st,
                                ),
                              }))
                            }
                            placeholder="https://…"
                            className="h-9 w-full rounded-[8px] border border-[#e3e6ef] bg-white px-2.5 text-xs text-[#151a33] outline-none focus:border-[#002fa7]"
                          />
                        </label>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1 text-xs text-[#151a33]">
                        <span>
                          Envoyer en copie sur la messagerie de l&rsquo;OTA de référence de la
                          réservation
                        </span>
                        <Switch
                          checked={s.copy}
                          onCheckedChange={(copy) =>
                            majParcoursActif((p) => ({
                              ...p,
                              steps: p.steps.map((st, i) => (i === idx ? { ...st, copy } : st)),
                            }))
                          }
                          aria-label="Copie sur la messagerie OTA"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="my-3 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    majParcoursActif((p) => ({
                      ...p,
                      steps: [
                        ...p.steps,
                        {
                          id: `s-${Date.now()}`,
                          nom: "",
                          email: true,
                          sms: false,
                          trig: "Début du séjour",
                          delai: "-24h",
                          txt: "Bonjour [Prénom du voyageur],\n",
                          lien: "",
                          doc: "",
                          ext: "",
                          copy: true,
                        },
                      ],
                    }))
                  }
                  aria-label="Ajouter une étape"
                  className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-[#002fa7] text-lg font-bold text-white hover:bg-[#002382]"
                >
                  +
                </button>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#eef0f6] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setParcoursActifId(null);
                    setBaliseEtapeIdx(null);
                  }}
                  className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-semibold text-[#151a33] hover:bg-[#f0f3fc]"
                >
                  Fermer
                </button>
                <button
                  type="button"
                  onClick={() => setApercuId(parcoursActif.id)}
                  className="inline-flex h-10 cursor-pointer items-center rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
                >
                  Aperçu des messages
                </button>
              </div>
            </div>

            {/* Colonne droite : Conseils & Balises */}
            <div className="space-y-3">
              {afficherConseils ? (
                <div className="space-y-2 rounded-[14px] border border-[#e3e6ef] bg-[#f7f8fc] p-4 text-xs text-[#646a8a]">
                  <p className="font-bold text-[#151a33]">Conseils</p>
                  <p>
                    Vous pouvez ajouter des informations personnalisées qui s&rsquo;adapteront à la
                    réservation dans vos messages.
                  </p>
                  <p>
                    Tapez votre texte et, à l&rsquo;endroit où vous désirez inscrire une information
                    personnalisée, cliquez sur « + Ajouter Balise ».
                  </p>
                  <button
                    type="button"
                    onClick={() => setAfficherConseils(false)}
                    className="inline-flex h-8 cursor-pointer items-center rounded-[8px] bg-[#002fa7] px-3 text-xs font-semibold text-white hover:bg-[#002382]"
                  >
                    Fermer
                  </button>
                </div>
              ) : null}

              {baliseEtapeIdx != null ? (
                <div className="space-y-3 rounded-[14px] border border-[#002fa7] bg-white p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-wide text-[#002fa7]">BALISE</span>
                    <button
                      type="button"
                      onClick={() => setBaliseEtapeIdx(null)}
                      aria-label="Fermer les balises"
                      className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-[#646a8a] hover:bg-[#f0f3fc]"
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                  </div>
                  <p className="text-[#646a8a]">
                    Insertion dans l&rsquo;étape {baliseEtapeIdx + 1}.
                  </p>
                  <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
                    {BALISES.map(([groupe, items]) => (
                      <div key={groupe}>
                        <p className="mb-1 text-[11px] font-bold text-[#151a33]">{groupe}</p>
                        <div className="flex flex-wrap gap-1">
                          {items.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => insererBalise(tag)}
                              className="cursor-pointer rounded-md border border-[#e3e6ef] bg-[#f7f8fc] px-2 py-1 text-[11px] font-medium text-[#151a33] hover:border-[#002fa7] hover:bg-[#e6edff]"
                            >
                              {tag}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setBaliseEtapeIdx(null)}
                      className="inline-flex h-8 cursor-pointer items-center rounded-[8px] bg-[#002fa7] px-3 text-xs font-semibold text-white hover:bg-[#002382]"
                    >
                      Terminé
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>

      {/* Modale Aperçu des messages du parcours */}
      <Dialog open={parcoursApercu !== null} onOpenChange={(o) => !o && setApercuId(null)}>
        <DialogContent className="max-w-xl rounded-2xl bg-white p-6">
          <DialogTitle className="text-lg font-bold text-[#151a33]">
            {parcoursApercu ? `Aperçu · ${parcoursApercu.nom}` : "Aperçu"}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#646a8a]">
            {parcoursApercu
              ? `${parcoursApercu.ref} · ${parcoursApercu.steps.length} étape(s)`
              : ""}
          </DialogDescription>
          {parcoursApercu ? (
            <div className="mt-3 max-h-[60vh] space-y-3 overflow-y-auto pr-1">
              {parcoursApercu.steps.map((s, idx) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-[#e3e6ef] bg-[#f7f8fc] p-3.5 text-xs"
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <b className="text-[#151a33]">
                      Étape {idx + 1}
                      {s.nom ? ` · ${s.nom}` : ""}
                    </b>
                    <span className="rounded-full bg-[#e6edff] px-2 py-0.5 text-[11px] font-semibold text-[#002fa7]">
                      {s.trig} ({s.delai})
                    </span>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed text-[#151a33]">{s.txt}</p>
                </div>
              ))}
            </div>
          ) : null}
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => setApercuId(null)}
              className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] bg-[#002fa7] px-5 text-sm font-semibold text-white hover:bg-[#002382]"
            >
              Fermer
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
