import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertCircle, Calendar, Home, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/auth/auth-context";
import { ajouterNotif, ajouterReservation, idNouveau, useSession } from "@/data/session";
import { AUJOURD_HUI_MO1, ajouterJours, isoJour } from "@/data/planning-mo1";
import { toastErreur, toastOk } from "@/lib/feedback";
import {
  messageChevauchement,
  trouverChevauchement,
  nuitsEntre,
  type PlateformeMo1,
  type TypeReservationMo1,
} from "@/data/reservations-mo1";
import { jourLocalIso } from "@/lib/jour-local";
import { cn } from "@/lib/utils";

type ModeReservation = "choix" | "sejour" | "bail";

type TypeBail = "meuble" | "etudiant" | "mobilite" | "vide";

const TYPES_BAIL: {
  id: TypeBail;
  titre: string;
  duree: string;
  libelleDossier: TypeReservationMo1;
  regle: string;
  depotMois: number;
  forceForfait?: boolean;
}[] = [
  {
    id: "meuble",
    titre: "Bail meublé",
    duree: "1 an renouvelable",
    libelleDossier: "Bail meublé",
    regle: "Résidence principale meublée · durée minimale 1 an · préavis locataire 1 mois.",
    depotMois: 2,
  },
  {
    id: "etudiant",
    titre: "Bail étudiant",
    duree: "9 mois non renouvelable",
    libelleDossier: "Bail étudiant",
    regle: "Réservé aux étudiants · durée fixe 9 mois sans tacite reconduction.",
    depotMois: 2,
  },
  {
    id: "mobilite",
    titre: "Bail mobilité",
    duree: "1 à 10 mois",
    libelleDossier: "Bail mobilité",
    regle:
      "Mobilité professionnelle ou études · charges obligatoirement au forfait · 0 € de dépôt de garantie.",
    depotMois: 0,
    forceForfait: true,
  },
  {
    id: "vide",
    titre: "Bail vide",
    duree: "3 ans renouvelable",
    libelleDossier: "Bail nu",
    regle: "Logement non meublé · durée minimale 3 ans · dépôt de garantie plafonné à 1 mois HC.",
    depotMois: 1,
  },
];

const CANAUX: { id: PlateformeMo1; label: string; commissionPct: number }[] = [
  { id: "Airbnb", label: "Airbnb", commissionPct: 15 },
  { id: "Booking.com", label: "Booking.com", commissionPct: 17 },
  { id: "Direct", label: "Direct", commissionPct: 0 },
  { id: "Autre", label: "Expedia / Autre", commissionPct: 18 },
];

const eurRecap = (n: number) => `${Math.round(n).toLocaleString("fr-FR")}\u00a0€`;

const MOIS_ABBR_RECAP = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

function ajouterMoisIso(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

function joursEntreIso(a: string, b: string) {
  return Math.round(
    (new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 864e5,
  );
}

/** Durée d'un bail comme la maquette (durTxt) : « 12 mois », « 09 mois 05 nuits »… */
function dureeBailTexte(s: string, e: string) {
  if (!s || !e || e <= s) return "";
  let m = 0;
  while (ajouterMoisIso(s, m + 1) <= e) m++;
  const n = joursEntreIso(ajouterMoisIso(s, m), e);
  const p2 = (x: number) => String(x).padStart(2, "0");
  return [m ? `${p2(m)} mois` : "", n ? `${p2(n)} nuit${n > 1 ? "s" : ""}` : ""]
    .filter(Boolean)
    .join(" ");
}

function jourCourtTexte(iso: string) {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${d.getUTCDate()} ${MOIS_ABBR_RECAP[d.getUTCMonth()]}`;
}

/** Ligne du récapitulatif, fidèle à `.fr` de la maquette. */
function LigneRecap({
  libelle,
  detail,
  valeur,
  variante,
}: {
  libelle: string;
  detail?: string | undefined;
  valeur: number;
  variante?: "tot" | "big" | "net" | "cau";
}) {
  return (
    <div
      className={cn(
        "flex justify-between gap-3 py-1",
        variante === "tot" && "mt-1 border-t border-[#e3e6ef] pt-[7px] font-bold",
        variante === "big" && "mt-1 border-t border-[#e3e6ef] pt-[7px] font-bold",
        variante === "net" && "font-semibold text-[#1f7a55]",
        variante === "cau" && "mt-1 border-t border-dashed border-[#e3e6ef] pt-1.5",
      )}
    >
      <span>
        {libelle}
        {detail ? <small className="text-[11px] text-[#646a8a]"> {detail}</small> : null}
      </span>
      <b
        className={cn(
          "font-bold",
          variante === "big" && "text-[17px] text-[#002fa7]",
          variante === "cau" && "text-[#8a5a00]",
        )}
      >
        {valeur < 0 ? "− " : ""}
        {eurRecap(Math.abs(valeur))}
      </b>
    </div>
  );
}

function BlocBail({
  numero,
  titre,
  propre,
  children,
}: {
  numero: number;
  titre: string;
  propre?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "mt-2.5 rounded-[12px] border border-[#e3e6ef] px-3 py-2.5",
        propre ? "bg-[#ecf0fa]" : "bg-white",
      )}
    >
      <div className="mb-1.5 flex items-center gap-2 text-[13.5px] font-bold text-[#002fa7]">
        <span className="grid size-[22px] place-items-center rounded-full bg-[#002fa7] text-[12px] text-white">
          {numero}
        </span>
        {titre}
      </div>
      {children}
    </div>
  );
}

export function ModalNouvelleReservation({
  ouvert,
  onOpenChange,
  onCree,
  initial,
}: {
  ouvert: boolean;
  onOpenChange: (v: boolean) => void;
  onCree?: (reservationId: string) => void;
  initial?:
    { bienId?: string | undefined; arrivee: string; depart?: string | undefined } | undefined;
}) {
  const session = useSession();
  const auth = useAuth();
  const aujourdhui = jourLocalIso() || AUJOURD_HUI_MO1;
  const dansDeuxJours = isoJour(ajouterJours(new Date(`${aujourdhui}T12:00:00`), 2));
  const dansUnAn = isoJour(ajouterJours(new Date(`${aujourdhui}T12:00:00`), 365));

  const [mode, setMode] = useState<ModeReservation>("sejour");
  const [bienId, setBienId] = useState("");
  const [typeBail, setTypeBail] = useState<TypeBail>("meuble");
  const [occupant, setOccupant] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [arrivee, setArrivee] = useState(aujourdhui);
  const [depart, setDepart] = useState(dansDeuxJours);
  const [adultes, setAdultes] = useState(2);
  const [enfants, setEnfants] = useState(0);
  const [canal, setCanal] = useState<PlateformeMo1>("Airbnb");
  const [prixNuit, setPrixNuit] = useState("120");
  const [loyerHc, setLoyerHc] = useState("950");
  const [charges, setCharges] = useState("80");
  const [typeLoyer, setTypeLoyer] = useState<"Forfaitaire" | "Provision">("Forfaitaire");
  const [paiementRecu, setPaiementRecu] = useState(false);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    if (!ouvert) return;
    setMode("sejour");
    setErreur("");
    setOccupant("");
    setEmail("");
    setTelephone("");
    setPaiementRecu(false);
    const premierBien =
      (initial?.bienId ? session.biens.find((b) => b.id === initial.bienId) : undefined) ??
      session.biens[0];
    if (premierBien) {
      setBienId(premierBien.id);
      setPrixNuit(String(premierBien.baseNuit || 120));
    }
    if (initial) {
      setArrivee(initial.arrivee);
      setDepart(
        initial.depart ?? isoJour(ajouterJours(new Date(initial.arrivee + "T12:00:00"), 2)),
      );
    }
  }, [ouvert, session.biens, initial]);

  const bienActuel = useMemo(
    () => session.biens.find((b) => b.id === bienId) ?? session.biens[0],
    [session.biens, bienId],
  );

  useEffect(() => {
    if (bienActuel?.baseNuit) {
      setPrixNuit(String(bienActuel.baseNuit));
    }
  }, [bienActuel?.id, bienActuel?.baseNuit]);

  const occupantsConnus = useMemo(() => {
    const noms = new Set<string>();
    for (const o of session.occupants) {
      if (o.nom) noms.add(o.nom);
    }
    for (const r of session.reservationsDossier) {
      if (r.occupant) noms.add(r.occupant);
    }
    return [...noms];
  }, [session.occupants, session.reservationsDossier]);

  const bailInfo = useMemo(
    () => TYPES_BAIL.find((b) => b.id === typeBail) ?? TYPES_BAIL[0]!,
    [typeBail],
  );

  const choisirMode = (m: "sejour" | "bail") => {
    setMode(m);
    setErreur("");
    setArrivee(aujourdhui);
    setDepart(m === "bail" ? dansUnAn : dansDeuxJours);
  };

  const nuits = useMemo(() => {
    if (!arrivee || !depart || depart <= arrivee) return 0;
    return nuitsEntre(arrivee, depart);
  }, [arrivee, depart]);

  const apercuSejour = useMemo(() => {
    const tarif = Math.max(0, Number(prixNuit.replace(",", ".")) || 0);
    const loyer = Math.round(tarif * nuits * 100) / 100;
    const canalObj = CANAUX.find((c) => c.id === canal) ?? CANAUX[0]!;
    const commissionOta = Math.round(((loyer * canalObj.commissionPct) / 100) * 100) / 100;
    const taxeSejour = Math.round(nuits * Math.max(1, adultes) * 2.6 * 100) / 100;
    const netEstime = Math.max(0, Math.round((loyer - commissionOta) * 100) / 100);
    return {
      tarif,
      loyer,
      commissionPct: canalObj.commissionPct,
      commissionOta,
      taxeSejour,
      netEstime,
    };
  }, [prixNuit, nuits, canal, adultes]);

  const apercuBail = useMemo(() => {
    const hc = Math.max(0, Number(loyerHc.replace(",", ".")) || 0);
    const ch = Math.max(0, Number(charges.replace(",", ".")) || 0);
    const cc = hc + ch;
    const depot = Math.round(hc * bailInfo.depotMois);
    const mois = Math.max(1, Math.round(nuits / 30));
    return { hc, ch, cc, depot, mois };
  }, [loyerHc, charges, bailInfo.depotMois, nuits]);

  // Premier paiement du bail au prorata, comme la maquette (finBailHTML).
  const prorataBail = useMemo(() => {
    const d = new Date(`${arrivee || "1970-01-01"}T00:00:00Z`);
    const dim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    const d0 = d.getUTCDate();
    const nd = dim - d0 + 1;
    const pr = d0 === 1 ? 1 : nd / dim;
    return {
      dim,
      d0,
      nd,
      m1h: Math.round(apercuBail.hc * pr * 100) / 100,
      m1c: Math.round(apercuBail.ch * pr * 100) / 100,
    };
  }, [arrivee, apercuBail.hc, apercuBail.ch]);

  // Récapitulatif « Configuration des tarifs » (maquette : .nbfin). Aucun contrat de gestion
  // n'existe en base : frais de gestion, commissions gestionnaire, caution saisonnière = 0 €
  // (on n'applique pas les valeurs par défaut de la maquette : 20 %, 350 €…).
  const bienEnPropre = useMemo(() => {
    const nom = (bienActuel?.proprietaire ?? "").trim();
    return !nom || nom === "—";
  }, [bienActuel?.proprietaire]);
  const nomSociete = auth?.orgNom?.trim() ?? "";
  const configTarifs = bienEnPropre
    ? `bien en propre${nomSociete ? ` (${nomSociete})` : ""}, sans contrat de gestion`
    : "contrat de gestion (conditions par défaut)";

  const soumettre = (e: React.FormEvent) => {
    e.preventDefault();
    setErreur("");
    if (!bienActuel) {
      setErreur("Sélectionnez un logement.");
      return;
    }
    if (!occupant.trim()) {
      setErreur("Indiquez le nom de l'occupant.");
      return;
    }
    if (!arrivee || !depart || depart <= arrivee) {
      setErreur("La date de départ doit être postérieure à la date d'arrivée.");
      return;
    }
    const collision = trouverChevauchement(session.reservationsDossier, {
      bienId: bienActuel.id,
      arrivee,
      depart,
    });
    if (collision) {
      const msg = messageChevauchement(collision);
      setErreur(msg);
      toastErreur(msg);
      return;
    }

    const estBail = mode === "bail";
    const total = estBail ? apercuBail.cc : apercuSejour.loyer;
    if (total <= 0) {
      setErreur(
        estBail
          ? "Indiquez un loyer mensuel supérieur à 0 €."
          : "Indiquez un tarif par nuit supérieur à 0 €.",
      );
      return;
    }

    const paye = paiementRecu ? total : 0;
    const id = idNouveau("r");
    const initiales =
      occupant
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .join("") || "??";

    ajouterReservation({
      dossier: {
        id,
        bienId: bienActuel.id,
        occupant: occupant.trim(),
        initiales,
        email: email.trim(),
        telephone: telephone.trim(),
        arrivee,
        depart,
        heureArrivee: session.parametrage.heureCheckIn || "15:00",
        heureDepart: session.parametrage.heureCheckOut || "11:00",
        plateforme: estBail ? "Direct" : canal,
        voyageurs: Math.max(1, adultes + enfants),
        adultes: Math.max(1, adultes),
        enfants: Math.max(0, enfants),
        montant: total,
        paye,
        ...(paye > 0
          ? {
              paiements: [
                {
                  id: idNouveau("pay"),
                  date: aujourdhui,
                  montant: paye,
                  methode: estBail ? "Virement" : "Plateforme",
                  reference: "",
                  ajoutePar: auth ? `${auth.prenom} ${auth.nom}` : "Gestionnaire",
                },
              ],
            }
          : {}),
        statut: "Confirmé",
        couleur: estBail ? "#002fa7" : "#1d4ed8",
        type: estBail ? bailInfo.libelleDossier : "Location saisonnière",
        services: [],
        upsellIds: [],
        taxeSejour: estBail ? 0 : apercuSejour.taxeSejour,
        commissionPourcent: estBail ? 0 : apercuSejour.commissionPct,
        commissionMontant: estBail ? 0 : apercuSejour.commissionOta,
        caution: estBail ? apercuBail.depot : 0,
        fraisMenage: 0,
        reductionPourcent: 0,
        reductionMontant: 0,
        fraisPlateforme: estBail ? 0 : apercuSejour.commissionOta,
        montantVoyageur: estBail ? apercuBail.cc : apercuSejour.loyer + apercuSejour.taxeSejour,
        attributionCommission: "",
      },
      calendrier: {
        id: `cal-${id}`,
        bienId: bienActuel.id,
        voyageur: occupant.trim(),
        arrivee,
        depart,
      },
    });

    ajouterNotif({
      titre: estBail ? "Nouveau bail enregistré" : "Nouvelle réservation enregistrée",
      detail: `${occupant.trim()} · ${bienActuel.nom} · ${arrivee} → ${depart}`,
      href: `/reservations?vue=liste&resa=${encodeURIComponent(id)}`,
    });

    toastOk(estBail ? "Bail créé avec succès." : "Réservation créée avec succès.");
    onOpenChange(false);
    onCree?.(id);
  };

  return (
    <Dialog open={ouvert} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-[580px] overflow-y-auto rounded-2xl border-[#e3e6ef] bg-white p-6 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#151a33] sm:rounded-2xl">
        <DialogClose
          aria-label="Fermer"
          className="absolute right-4 top-4 hidden size-9 cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white text-[#383e5c] hover:bg-[#f6f7fb] lg:flex"
        >
          <X className="size-4" aria-hidden />
        </DialogClose>
        {mode === "choix" ? (
          <div>
            <DialogTitle className="text-[22px] font-extrabold leading-tight text-[#151a33]">
              Nouvelle réservation
            </DialogTitle>
            <DialogDescription className="mt-1 text-[15px] text-[#646a8a]">
              Que souhaitez-vous créer ?
            </DialogDescription>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                data-testid="choix-sejour-courte-duree"
                onClick={() => choisirMode("sejour")}
                className="flex w-full cursor-pointer items-start gap-3.5 rounded-[14px] border-2 border-[#002fa7] bg-[#f1f5ff] p-4 text-left transition-colors hover:bg-[#e6eeff]"
              >
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#002fa7] text-white">
                  <Calendar className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-[15.5px] font-bold text-[#151a33]">
                    Séjour courte durée
                  </strong>
                  <small className="mt-0.5 block text-[13.5px] leading-snug text-[#646a8a]">
                    Réservation saisonnière (Airbnb, Booking, Expedia ou direct), calcul à la nuitée
                    et aperçu tarifaire immédiat.
                  </small>
                </span>
              </button>

              <button
                type="button"
                data-testid="choix-bail-longue-duree"
                onClick={() => choisirMode("bail")}
                className="flex w-full cursor-pointer items-start gap-3.5 rounded-[14px] border border-[#e3e6ef] bg-white p-4 text-left transition-colors hover:border-[#002fa7] hover:bg-[#f8faff]"
              >
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#ecf0fa] text-[#002fa7]">
                  <Home className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-[15.5px] font-bold text-[#151a33]">
                    Bail / longue durée
                  </strong>
                  <small className="mt-0.5 block text-[13.5px] leading-snug text-[#646a8a]">
                    Bail meublé, étudiant, mobilité ou vide avec loyer mensuel, charges, conditions
                    légales et dépôt de garantie.
                  </small>
                </span>
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={soumettre} noValidate>
            <DialogTitle className="text-[22px] font-extrabold leading-tight text-[#151a33]">
              {mode === "bail" ? "Nouveau bail" : "Nouvelle réservation saisonnière"}
            </DialogTitle>
            <DialogDescription className="sr-only">Nouvelle réservation</DialogDescription>

            <div className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="nb-logement"
                  className="mb-1 block text-[13px] font-semibold text-[#383e5c]"
                >
                  Logement
                </label>
                <select
                  id="nb-logement"
                  value={bienId}
                  onChange={(e) => setBienId(e.target.value)}
                  className="h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[14.5px] text-[#151a33] focus:border-[#002fa7] focus:outline-none"
                >
                  {session.biens.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.nom} · {b.typologie || "Logement"}
                    </option>
                  ))}
                </select>
              </div>

              {mode === "bail" ? (
                <div className="space-y-2.5">
                  <span className="block text-[13px] font-semibold text-[#383e5c]">
                    1. Type de bail souhaité
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {TYPES_BAIL.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setTypeBail(b.id);
                          if (b.forceForfait) setTypeLoyer("Forfaitaire");
                        }}
                        className={cn(
                          "rounded-[10px] border p-2.5 text-left transition-colors",
                          typeBail === b.id
                            ? "border-[#002fa7] bg-[#f1f5ff]"
                            : "border-[#e3e6ef] bg-white hover:border-[#c3cce8]",
                        )}
                      >
                        <strong className="block text-[13.5px] font-bold text-[#151a33]">
                          {b.titre}
                        </strong>
                        <small className="block text-[12px] text-[#646a8a]">{b.duree}</small>
                      </button>
                    ))}
                  </div>
                  <div className="flex items-start gap-2 rounded-[10px] border border-[#d6def3] bg-[#f5f8ff] p-2.5 text-[12.5px] text-[#383e5c]">
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#002fa7]" aria-hidden />
                    <div>
                      <strong className="font-bold text-[#151a33]">Conditions légales : </strong>
                      {bailInfo.regle}
                    </div>
                  </div>
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="nb-occupant"
                  className="mb-1 block text-[13px] font-semibold text-[#383e5c]"
                >
                  Nom de l&rsquo;occupant
                </label>
                <input
                  id="nb-occupant"
                  list="nb-occupants-connus"
                  value={occupant}
                  onChange={(e) => setOccupant(e.target.value)}
                  placeholder="Tapez un nom : voyageurs et locataires connus proposés"
                  className="h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[14.5px] text-[#151a33] placeholder:text-[#646a8a] focus:border-[#002fa7] focus:outline-none"
                />
                <datalist id="nb-occupants-connus">
                  {occupantsConnus.map((nom) => (
                    <option key={nom} value={nom} />
                  ))}
                </datalist>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="nb-arrivee"
                    className="mb-1 block text-[13px] font-semibold text-[#383e5c]"
                  >
                    Arrivée
                  </label>
                  <input
                    id="nb-arrivee"
                    type="date"
                    value={arrivee}
                    onChange={(e) => setArrivee(e.target.value)}
                    className="h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[14.5px] text-[#151a33]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="nb-depart"
                    className="mb-1 block text-[13px] font-semibold text-[#383e5c]"
                  >
                    Départ
                  </label>
                  <input
                    id="nb-depart"
                    type="date"
                    value={depart}
                    onChange={(e) => setDepart(e.target.value)}
                    className="h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[14.5px] text-[#151a33]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="nb-adultes"
                    className="mb-1 block text-[13px] font-semibold text-[#383e5c]"
                  >
                    Adultes
                  </label>
                  <input
                    id="nb-adultes"
                    type="number"
                    min={1}
                    value={adultes}
                    onChange={(e) => setAdultes(Math.max(1, Number(e.target.value) || 1))}
                    className="h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[14.5px] text-[#151a33]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="nb-enfants"
                    className="mb-1 block text-[13px] font-semibold text-[#383e5c]"
                  >
                    Enfants
                  </label>
                  <input
                    id="nb-enfants"
                    type="number"
                    min={0}
                    value={enfants}
                    onChange={(e) => setEnfants(Math.max(0, Number(e.target.value) || 0))}
                    className="h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[14.5px] text-[#151a33]"
                  />
                </div>
              </div>

              {mode === "sejour" ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="nb-canal"
                      className="mb-1 block text-[13px] font-semibold text-[#383e5c]"
                    >
                      Canal
                    </label>
                    <select
                      id="nb-canal"
                      value={canal}
                      onChange={(e) => setCanal(e.target.value as PlateformeMo1)}
                      className="h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[14.5px] text-[#151a33]"
                    >
                      {CANAUX.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="rounded-[12px] border border-[#e3e6ef] bg-[#fafbfe] p-3.5">
                  <p className="mb-2 text-[13px] font-bold text-[#151a33]">Loyer mensuel</p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="nb-loyer-hc"
                        className="mb-1 block text-[12px] font-semibold text-[#646a8a]"
                      >
                        Hors charges (€)
                      </label>
                      <input
                        id="nb-loyer-hc"
                        type="number"
                        min={0}
                        value={loyerHc}
                        onChange={(e) => setLoyerHc(e.target.value)}
                        className="h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 text-[14px]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="nb-charges"
                        className="mb-1 block text-[12px] font-semibold text-[#646a8a]"
                      >
                        Charges (€)
                      </label>
                      <input
                        id="nb-charges"
                        type="number"
                        min={0}
                        value={charges}
                        onChange={(e) => setCharges(e.target.value)}
                        className="h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 text-[14px]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="nb-type-loyer"
                        className="mb-1 block text-[12px] font-semibold text-[#646a8a]"
                      >
                        Type
                      </label>
                      <select
                        id="nb-type-loyer"
                        value={typeLoyer}
                        disabled={bailInfo.forceForfait}
                        onChange={(e) =>
                          setTypeLoyer(e.target.value as "Forfaitaire" | "Provision")
                        }
                        className="h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-2.5 text-[13.5px] disabled:opacity-60"
                      >
                        <option value="Forfaitaire">Forfaitaire</option>
                        <option value="Provision">Provision</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2 text-[14px] font-medium text-[#151a33]">
                <input
                  type="checkbox"
                  checked={paiementRecu}
                  onChange={(e) => setPaiementRecu(e.target.checked)}
                  className="size-4 accent-[#002fa7]"
                />
                Paiement déjà reçu
              </label>

              {/* Récapitulatif tarifaire (fidèle à .tot / .promo-l / .nbfin de la maquette) */}
              {nuits > 0 ? (
                <>
                  <p
                    className="my-1 text-[15px] font-bold text-[#151a33]"
                    data-testid="total-reservation"
                  >
                    {mode === "bail"
                      ? `${bailInfo.titre} · ${dureeBailTexte(arrivee, depart)} · ${eurRecap(apercuBail.cc)}/mois charges comprises`
                      : `${nuits} nuit${nuits > 1 ? "s" : ""} · ${eurRecap(apercuSejour.loyer)}`}
                  </p>
                  <div
                    data-testid="apercu-tarifaire-reservation"
                    className="mt-2.5 rounded-[12px] border border-[#e3e6ef] bg-[#f3f4f8] px-4 py-3.5 text-[14px] text-[#151a33]"
                  >
                    <div className="text-[13px] font-semibold text-[#646a8a]">
                      Configuration des tarifs · {configTarifs}
                    </div>
                    {mode === "sejour" ? (
                      <>
                        <div className="mt-2.5">
                          <LigneRecap
                            libelle={`Paiement de la location (${nuits} nuit${nuits > 1 ? "s" : ""})`}
                            valeur={apercuSejour.loyer}
                          />
                          <LigneRecap libelle="Charges" valeur={0} />
                          <LigneRecap
                            libelle={`Commission OTA${
                              apercuSejour.commissionPct > 0
                                ? ` · ${canal === "Booking.com" ? "Booking" : canal === "Autre" ? "Expedia" : canal} ${apercuSejour.commissionPct} %`
                                : ""
                            }`}
                            valeur={-apercuSejour.commissionOta}
                          />
                          <LigneRecap libelle="Taxe de séjour" valeur={apercuSejour.taxeSejour} />
                          <LigneRecap libelle="Frais ménage voyageur" valeur={0} />
                          <LigneRecap
                            libelle="Total location"
                            valeur={
                              apercuSejour.loyer -
                              apercuSejour.commissionOta +
                              apercuSejour.taxeSejour
                            }
                            variante="tot"
                          />
                          <LigneRecap
                            libelle="Caution"
                            detail="empreinte bancaire, débitée seulement en cas de dommage · restituée après le départ"
                            valeur={0}
                            variante="cau"
                          />
                        </div>
                        <div className="mt-2.5 text-[13px] font-semibold text-[#646a8a]">
                          Frais de gestion
                        </div>
                        <LigneRecap libelle="• Frais fixes" valeur={0} />
                        <LigneRecap libelle="• Gestion du linge" valeur={0} />
                        <LigneRecap libelle="• Consommables" valeur={0} />
                        <LigneRecap libelle="Total frais de gestion" valeur={0} variante="tot" />
                        <LigneRecap libelle="Upsells" valeur={0} />
                        <LigneRecap libelle="Total upsells" valeur={0} variante="tot" />
                        <LigneRecap
                          libelle="Commission gestionnaire"
                          detail={
                            bienEnPropre
                              ? "Bien en propre · sans commission contractuel"
                              : "contractuel"
                          }
                          valeur={0}
                          variante="big"
                        />
                        <LigneRecap
                          libelle="Net propriétaire estimé"
                          detail="loyer − commission OTA − commission − frais"
                          valeur={apercuSejour.loyer - apercuSejour.commissionOta}
                          variante="net"
                        />
                      </>
                    ) : (
                      <>
                        <BlocBail numero={1} titre="Chaque mois, le locataire paie">
                          <LigneRecap libelle="Loyer hors charges" valeur={apercuBail.hc} />
                          <LigneRecap
                            libelle={
                              typeLoyer === "Forfaitaire"
                                ? "Charges forfaitaires"
                                : "Provision sur charges"
                            }
                            detail={
                              typeLoyer === "Forfaitaire"
                                ? "montant fixe, sans régularisation"
                                : "régularisée une fois par an sur les dépenses réelles"
                            }
                            valeur={apercuBail.ch}
                          />
                          <LigneRecap
                            libelle="Total mensuel dû par le locataire"
                            valeur={apercuBail.cc}
                            variante="big"
                          />
                        </BlocBail>
                        <BlocBail numero={2} titre="Premier paiement, à l’entrée dans les lieux">
                          <LigneRecap
                            libelle={
                              prorataBail.d0 === 1
                                ? "1er loyer (mois complet)"
                                : `1er loyer au prorata (${prorataBail.nd} jour${prorataBail.nd > 1 ? "s" : ""} sur ${prorataBail.dim})`
                            }
                            detail={
                              prorataBail.d0 === 1
                                ? undefined
                                : `du ${jourCourtTexte(arrivee)} à la fin du mois`
                            }
                            valeur={prorataBail.m1h}
                          />
                          <LigneRecap
                            libelle={
                              typeLoyer === "Forfaitaire"
                                ? "Charges forfaitaires (prorata)"
                                : "Provision sur charges (prorata)"
                            }
                            valeur={prorataBail.m1c}
                          />
                          <LigneRecap
                            libelle="Frais de dossier"
                            detail="part locataire, plafonnée par la loi"
                            valeur={0}
                          />
                          <LigneRecap
                            libelle="Frais d’état des lieux et d’inventaire"
                            detail="part locataire, 3 €/m² maximum"
                            valeur={0}
                          />
                          <LigneRecap libelle="Upsells" detail="aucun pour l’instant" valeur={0} />
                          <LigneRecap
                            libelle="Dépôt de garantie"
                            detail={
                              apercuBail.depot
                                ? "restitué en fin de bail"
                                : "interdit pour ce type de bail"
                            }
                            valeur={apercuBail.depot}
                          />
                          <LigneRecap
                            libelle="Total du premier paiement"
                            valeur={prorataBail.m1h + prorataBail.m1c + apercuBail.depot}
                            variante="big"
                          />
                        </BlocBail>
                        <BlocBail numero={3} titre="Frais de gestion, côté propriétaire" propre>
                          <LigneRecap
                            libelle="Commission gestionnaire"
                            detail={`${bienEnPropre ? "Bien en propre · sans honoraires" : ""} · par mois`.replace(
                              /^ · /,
                              "",
                            )}
                            valeur={0}
                          />
                          <LigneRecap
                            libelle="Net mensuel estimé pour le propriétaire"
                            detail="loyers charges comprises − commission"
                            valeur={apercuBail.cc}
                            variante="net"
                          />
                        </BlocBail>
                      </>
                    )}
                  </div>
                </>
              ) : null}

              {erreur ? (
                <p role="alert" className="text-[13px] font-semibold text-[#e2412e]">
                  {erreur}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="submit"
                  className="inline-flex h-11 items-center rounded-[10px] bg-[#002fa7] px-5 text-[15px] font-bold text-white hover:bg-[#002382]"
                >
                  Créer
                </button>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  className="inline-flex h-11 items-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-[14px] font-semibold text-[#383e5c] hover:bg-[#f6f7fb]"
                >
                  Annuler
                </button>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
