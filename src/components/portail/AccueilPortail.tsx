import { useNavigate } from "@tanstack/react-router";
import {
  Briefcase,
  Calendar,
  ChevronRight,
  Clock,
  Copy,
  FileText,
  KeyRound,
  Lock,
  MapPin,
  MessageSquare,
  Plus,
  UserRound,
  Wifi,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { chargerAccesLieux } from "@/data/session-remote";
import { useAuth } from "@/auth/auth-context";
import { EcranFrame, EtapesSejour } from "@/components/portail/EcransHd";
import { AutourDeMoi, OffreDetail, RechercheBail } from "@/components/portail/RecherchePortail";
import { Bouton, Carte, Cloche, Ecran, Entete, usePortailUi } from "@/components/portail/chrome";
import {
  ecrirePin,
  ecrireWebAuthnId,
  lirePin,
  lireWebAuthnId,
} from "@/components/portail/etat-local";
import { usePortailDonnees } from "@/components/portail/etat-portail";
import { useAncre } from "@/components/portail/use-ancre";
import { useSession } from "@/data/session";
import {
  afficherAnneeSejour,
  dateSejour,
  dureeSejour,
  estLongSejour,
  villeAdresse,
} from "@/lib/duree-sejour";
import {
  appliquerDecisionDemande,
  joursAutour,
  tachesDuJour,
  trierTaches,
  TACHES_DEMO_PRESTATAIRE,
  TACHES_DEMO_RESIDENT,
  type TachePortail,
} from "@/lib/portail-mobile";
import { toastErreur, toastOk } from "@/lib/feedback";

function tachesAffichees(params: {
  vide: boolean;
  prestataire: boolean;
  proprietaire: boolean;
  missions: { id: string; titre: string; date: string; heure: string }[];
  loyers: { id: string; echeance: string; bienNom: string; valide: boolean }[];
  reservations: { id: string; occupant: string; arrivee: string; precheckinStatut?: string }[];
}) {
  if (params.prestataire) {
    if (params.vide || params.missions.length === 0) return TACHES_DEMO_PRESTATAIRE;
    return trierTaches(
      params.missions.map((m) => ({
        id: m.id,
        categorie: "Mission" as const,
        titre: m.titre,
        quand: `${m.date}T${(m.heure || "09:00").slice(0, 5)}:00`,
        heureLabel: m.heure || "09:00",
        route: "/espace/missions" as const,
        hash: "",
      })),
    );
  }
  if (params.proprietaire) {
    const finance: TachePortail[] = params.loyers
      .filter((l) => !l.valide)
      .map((l) => ({
        id: l.id,
        categorie: "Finance" as const,
        titre: `Loyer à suivre — ${l.echeance} — ${l.bienNom}`,
        quand: `${l.echeance}T10:00:00`,
        heureLabel: l.echeance,
        route: "/espace/documents" as const,
        hash: "quittances",
      }));
    const sejours: TachePortail[] = params.reservations.map((r) => ({
      id: `sej-${r.id}`,
      categorie: "Action" as const,
      titre: `Séjour — ${r.occupant}`,
      quand: `${r.arrivee}T10:00:00`,
      heureLabel: r.arrivee,
      route: "/espace/calendrier" as const,
      hash: "",
    }));
    const taches = trierTaches([...finance, ...sejours]);
    return taches.length > 0
      ? taches
      : [
          {
            id: "proprio-vide",
            categorie: "Action" as const,
            titre: "Aucun séjour à signaler sur vos biens",
            quand: new Date().toISOString(),
            heureLabel: "Aujourd'hui",
            route: "/espace/documents" as const,
            hash: "",
          },
        ];
  }
  if (params.vide) return TACHES_DEMO_RESIDENT;
  const finance: TachePortail[] = params.loyers
    .filter((l) => !l.valide)
    .map((l) => ({
      id: l.id,
      categorie: "Finance" as const,
      titre: `Appel de loyer — ${l.echeance} — ${l.bienNom}`,
      quand: "2026-05-01T10:00:00",
      heureLabel: l.echeance,
      route: "/espace/documents" as const,
      hash: "paiement",
    }));
  const checkins: TachePortail[] = params.reservations
    .filter((r) => r.precheckinStatut !== "fait")
    .map((r) => ({
      id: `ck-${r.id}`,
      categorie: "Action" as const,
      titre: `Formulaire de check-in — ${r.occupant}`,
      quand: `${r.arrivee}T10:00:00`,
      heureLabel: r.arrivee,
      route: "/espace/precheckin" as const,
      hash: "",
    }));
  return trierTaches([...finance, ...checkins]);
}

function isoLocal(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function etiquetteLocale(date: Date) {
  return {
    mois: date.toLocaleDateString("fr-FR", { month: "short" }).replace(".", ""),
    numero: String(date.getDate()),
    semaine: date.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", ""),
    iso: isoLocal(date),
  };
}

function heureDouze(iso: string, repli: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return repli;
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function centreFrise() {
  return new Date();
}

export function AccueilPortail() {
  const ancre = useAncre();
  const auth = useAuth();
  const session = useSession();
  const vide =
    session.biens.length === 0 && session.missions.length === 0 && session.loyers.length === 0;

  if (ancre === "taches") return <ToutesLesTaches vide={vide} />;
  if (ancre === "demande") return <DemandeAcces />;
  if (ancre === "intervention") return <Intervention />;
  if (ancre === "acces") return <FicheAcces />;
  if (ancre === "autour") return <AutourDeMoi />;
  if (ancre === "autour-resultats") return <AutourDeMoi resultats />;
  if (ancre === "recherche") return <RechercheBail />;
  if (ancre.startsWith("offre-")) return <OffreDetail id={ancre.slice("offre-".length)} />;
  if (ancre === "etapes") return <EtapesSejour />;
  if (ancre.startsWith("f-")) return <EcranFrame id={ancre.slice(2)} />;

  const prestataire = auth?.roleId === "prestataire";
  const taches = tachesAffichees({
    vide,
    prestataire,
    proprietaire: auth?.roleId === "proprietaire",
    missions: session.missions,
    loyers: session.loyers,
    reservations: session.reservationsDossier,
  });
  const duJour = tachesDuJour(taches, isoLocal(new Date()));
  return (
    <Journee
      prenom={auth?.prenom?.trim() || "vous"}
      initiales={`${auth?.prenom?.[0] ?? "H"}${auth?.nom?.[0] ?? ""}`.toUpperCase()}
      taches={prestataire ? taches : duJour}
      total={taches.length}
      prestataire={prestataire}
    />
  );
}

function Journee({
  prenom,
  initiales,
  taches,
  total,
  prestataire,
}: {
  prenom: string;
  initiales: string;
  taches: TachePortail[];
  total: number;
  prestataire: boolean;
}) {
  const navigate = useNavigate();
  const centre = centreFrise();
  const [selection, setSelection] = useState(isoLocal(centre));
  const bandeau = joursAutour(centre);
  const duJour = taches.filter((t) => t.quand.slice(0, 10) === selection);
  const ouvrir = (t: TachePortail) =>
    void navigate({ to: t.route, ...(t.hash ? { hash: t.hash } : {}) });

  if (prestataire) {
    return (
      <Ecran className="gap-5">
        <div className="grid grid-cols-[1fr_auto] items-start">
          <div className="pt-2 text-center">
            <h1 className="font-display text-[32px] font-normal leading-none text-[var(--portail-encre)]">
              Ma Journée
            </h1>
            <span data-testid="role-portail" data-role="prestataire" className="sr-only">
              Prestataire
            </span>
          </div>
          <Cloche />
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {bandeau.map((date) => {
            const e = etiquetteLocale(date);
            const on = e.iso === selection;
            return (
              <button
                key={e.iso}
                type="button"
                aria-pressed={on}
                onClick={() => setSelection(e.iso)}
                className={`flex h-[78px] flex-col items-center justify-center rounded-2xl text-[11px] capitalize shadow-[0_4px_12px_rgba(0,0,0,0.08)] ${
                  on
                    ? "bg-[var(--portail-sarcelle)] text-white"
                    : "bg-white text-[var(--portail-encre)]"
                }`}
              >
                <span>{e.mois}</span>
                <span className="text-lg font-semibold leading-none">{e.numero}</span>
                <span className="capitalize">{e.semaine}</span>
              </button>
            );
          })}
        </div>
        <ul className="relative ml-2 space-y-3 border-l-2 border-[#1d2939] py-1 pl-5">
          {duJour.length === 0 && (
            <li className="rounded-2xl bg-white px-4 py-3 text-sm text-[var(--portail-encre-douce)] shadow-[var(--portail-ombre)]">
              Rien de prévu ce jour. Choisissez un autre jour ou ouvrez les missions.
            </li>
          )}
          {duJour.map((t, index) => {
            const [titre, ...reste] = t.titre.split(" — ");
            const lieu = reste.join(" — ");
            const actif = index === Math.floor(duJour.length / 2);
            return (
              <li key={t.id} className="relative">
                <span
                  className="absolute -left-[27px] top-5 size-3 rounded-full bg-[#c5c8ce] ring-4 ring-[#e6e3db]"
                  aria-hidden
                />
                <button
                  type="button"
                  onClick={() => ouvrir(t)}
                  className={`w-full rounded-2xl px-4 py-3 text-left shadow-[var(--portail-ombre)] ${
                    actif ? "bg-white" : "bg-[#f3f0f5]"
                  }`}
                >
                  <span className="flex items-center gap-1 text-sm font-semibold text-[var(--portail-lilas)]">
                    <Clock className="size-3.5" fill="currentColor" />
                    {heureDouze(t.quand, t.heureLabel)}
                  </span>
                  <span className="mt-0.5 block text-[15px] font-semibold text-[var(--portail-encre)]">
                    {titre}
                  </span>
                  {lieu && (
                    <span className="block text-sm text-[var(--portail-encre-douce)]">{lieu}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </Ecran>
    );
  }

  return (
    <AccueilResident
      prenom={prenom}
      initiales={initiales}
      taches={taches}
      total={total}
      ouvrir={ouvrir}
    />
  );
}

function statutSejour(
  arrivee?: string,
  depart?: string,
): {
  label: string;
  badgeCls: string;
  compteRebours: string;
} {
  if (!arrivee || !depart) {
    return {
      label: "Aucun séjour",
      badgeCls: "bg-[#f2f4f7] text-[#475467]",
      compteRebours: "Aucun séjour actif enregistré",
    };
  }
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12).getTime();
  const a = new Date(`${arrivee.slice(0, 10)}T12:00:00`).getTime();
  const b = new Date(`${depart.slice(0, 10)}T12:00:00`).getTime();
  const total = Math.max(1, Math.round((b - a) / 86_400_000));
  if (today < a) {
    const j = Math.round((a - today) / 86_400_000);
    return {
      label: "À venir",
      badgeCls: "bg-[#fef3c7] text-[#92400e]",
      compteRebours: j === 1 ? "Arrivée demain" : `Arrivée dans ${j} jours`,
    };
  }
  if (today <= b) {
    const nuit = Math.min(total, Math.max(1, Math.round((today - a) / 86_400_000) + 1));
    const reste = Math.max(0, Math.round((b - today) / 86_400_000));
    return {
      label: "En cours",
      badgeCls: "bg-[#dcfce7] text-[#166534]",
      compteRebours:
        reste === 0
          ? `Nuit ${nuit}/${total} · départ aujourd'hui`
          : `Nuit ${nuit}/${total} · départ dans ${reste} jour${reste > 1 ? "s" : ""}`,
    };
  }
  return {
    label: "Terminé",
    badgeCls: "bg-[#f2f4f7] text-[#475467]",
    compteRebours: "Séjour terminé",
  };
}

function AccueilResident({
  prenom,
  initiales,
  taches,
  total,
  ouvrir,
}: {
  prenom: string;
  initiales: string;
  taches: TachePortail[];
  total: number;
  ouvrir: (t: TachePortail) => void;
}) {
  const navigate = useNavigate();
  const auth = useAuth();
  const session = useSession();

  const rang = (r: { arrivee: string; depart: string }) => {
    const label = statutSejour(r.arrivee, r.depart).label;
    return label === "En cours" ? 0 : label === "À venir" ? 1 : 2;
  };
  const sejours = session.reservationsDossier
    .filter((r) => r.statut !== "Annulé")
    .slice()
    .sort((x, y) => {
      const rx = rang(x),
        ry = rang(y);
      if (rx !== ry) return rx - ry;
      if (rx === 2) return y.depart.localeCompare(x.depart);
      return x.arrivee.localeCompare(y.arrivee);
    });
  const [stayId, setStayId] = useState<string>(() => sejours[0]?.id ?? "");
  const [modale, setModale] = useState<"wifi" | "code" | "upsells" | "sejours" | null>(null);
  const [acces, setAcces] = useState<{
    wifi: string;
    wifiMdp: string;
    codeCles: string;
    consignes: string;
  } | null>(null);

  const sejourActif = sejours.find((r) => r.id === stayId) ?? sejours[0] ?? null;
  const bienActif = sejourActif
    ? (session.biens.find((b) => b.id === sejourActif.bienId) ?? null)
    : (session.biens[0] ?? null);

  useEffect(() => {
    let vivant = true;
    const bienId = bienActif?.id;
    setAcces(null);
    if (!bienId) {
      setAcces(null);
      return;
    }
    void chargerAccesLieux()
      .then((res) => {
        if (!vivant) return;
        if (res.ok && res.acces.length > 0) {
          const item = res.acces.find((a) => a.bienId === bienId);
          setAcces({
            wifi: item?.wifi ?? "",
            wifiMdp: item?.wifiMdp ?? "",
            codeCles: item?.codeCles ?? "",
            consignes: item?.consignes ?? "",
          });
        } else {
          setAcces(null);
        }
      })
      .catch(() => {
        if (vivant) setAcces(null);
      });
    return () => {
      vivant = false;
    };
  }, [bienActif?.id]);

  const dateDuJour = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const roleLabel =
    auth?.roleId === "proprietaire"
      ? "Mode Propriétaire"
      : auth?.roleId === "voyageur"
        ? "Mode Voyageur"
        : "Mode Résident";

  const statut = statutSejour(sejourActif?.arrivee, sejourActif?.depart);
  const avecAnnee = afficherAnneeSejour(sejourActif?.arrivee, sejourActif?.depart);
  const ville = villeAdresse(bienActif?.adresse);
  const nomLogement = bienActif?.nom ?? "Aucun logement rattaché";
  const adresse = bienActif?.adresse?.trim() || "";
  const mapsUrl = adresse
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}`
    : undefined;
  const wifiNom = acces?.wifi?.trim() || "";
  const wifiMdp = acces?.wifiMdp?.trim() || "";
  const codeAcces = acces?.codeCles?.trim() || "";
  const COULEURS_PUCE = ["#4a75e3", "#2f9e63", "#e2412e", "#7c3aed"];

  const copier = (texte: string, label: string) => {
    if (!texte) return;
    void navigator.clipboard?.writeText(texte);
    toastOk(`${label} copié`);
  };

  return (
    <Ecran className="gap-3.5">
      {/* Bandeau terracotta maquette */}
      <div className="-mx-4 rounded-b-[26px] bg-[var(--portail-bandeau)] px-4 pb-8 pt-2.5 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
            {roleLabel}
          </span>
          <div className="flex items-center gap-1">
            <Cloche clair />
            <button
              type="button"
              aria-label="Mon profil"
              onClick={() => void navigate({ to: "/espace/dossier" })}
              className="grid size-9 place-items-center rounded-full bg-white/20 text-xs font-semibold text-white hover:bg-white/30"
            >
              {initiales}
            </button>
          </div>
        </div>
        <h1 className="mt-2 font-display text-[21px] font-bold leading-tight text-white">
          Bonjour {prenom},
        </h1>
        <p className="mt-0.5 text-xs text-white/90">{dateDuJour}</p>
      </div>

      {/* Cartes de séjour horizontales */}
      <div
        role="region"
        aria-label="Mes séjours"
        tabIndex={0}
        className="-mx-4 -mt-9 flex w-[calc(100%+2rem)] min-w-0 snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto overscroll-x-contain px-4 pb-3 pt-2"
      >
        {sejours.length > 0 ? (
          sejours.map((r, i) => {
            const b = session.biens.find((x) => x.id === r.bienId);
            const on = r.id === (sejourActif?.id ?? "");
            const st = statutSejour(r.arrivee, r.depart);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setStayId(r.id)}
                aria-pressed={on}
                className={`flex shrink-0 snap-start items-center gap-2 rounded-2xl border-[1.5px] bg-white px-3 py-2 text-left shadow-[0_4px_14px_#002fa722] transition ${
                  on ? "border-[#002fa7]" : "border-transparent"
                }`}
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: COULEURS_PUCE[i % COULEURS_PUCE.length] }}
                  aria-hidden
                />
                <span className="min-w-0">
                  <span className="block whitespace-nowrap text-[12.5px] font-semibold text-[#101828]">
                    {b ? b.nom.replace(/^Appartement /, "Appt ") : "Logement non renseigné"}
                  </span>
                  <span className="block whitespace-nowrap text-[10.5px] text-[#646a8a]">
                    {st.label} · {dateSejour(r.arrivee, afficherAnneeSejour(r.arrivee, r.depart))} →{" "}
                    {dateSejour(r.depart, afficherAnneeSejour(r.arrivee, r.depart))}
                    {estLongSejour(r.arrivee, r.depart)
                      ? " · " + dureeSejour(r.arrivee, r.depart)
                      : ""}
                  </span>
                </span>
              </button>
            );
          })
        ) : (
          <div className="flex shrink-0 items-center gap-2.5 rounded-2xl border border-[#e8ebf2] bg-white px-3.5 py-2.5 shadow-sm">
            <span className="size-2.5 rounded-full bg-[#98a2b3]" aria-hidden />
            <div>
              <p className="text-[13px] font-semibold text-[#101828]">{nomLogement}</p>
              <p className="text-[11px] text-[#667085]">Aucun séjour actif enregistré</p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setModale("sejours")}
          className="flex shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-2xl border-[1.5px] border-[#e3e6ef] bg-white px-3 py-2 text-left text-[12.5px] font-semibold text-[#151a33] shadow-[0_4px_14px_#002fa722]"
        >
          <Calendar className="size-[18px] text-[#151a33]" />
          <span>Tous mes séjours</span>
        </button>
      </div>

      {/* Carte séjour principal */}
      <Carte className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-[18px] font-bold text-[#101828]">{nomLogement}</h2>
            <p className="text-xs text-[#667085]">
              {[ville, sejourActif?.type].filter(Boolean).join(" · ") ||
                (bienActif
                  ? bienActif.adresse || "Adresse non renseignée"
                  : "Espace locataire Hücasa")}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statut.badgeCls}`}
          >
            {statut.label}
          </span>
        </div>

        <div
          data-testid="statut-sejour"
          className="flex items-center justify-center gap-2 rounded-xl bg-[#e6edff] px-2.5 py-1.5 text-[13px] font-semibold text-[#002fa7]"
        >
          <Calendar className="size-4 shrink-0" />
          <span>{statut.compteRebours}</span>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-[#f2f4f7] pt-3">
          <div>
            <p className="text-[11px] text-[#667085]">Arrivée</p>
            <p
              className={
                avecAnnee
                  ? "text-[15px] font-bold text-[#101828] min-[380px]:text-[17px]"
                  : "text-[18px] font-bold text-[#101828]"
              }
            >
              {dateSejour(sejourActif?.arrivee, avecAnnee)}
            </p>
            <p className="text-xs text-[#667085]">{sejourActif?.heureArrivee || "—"}</p>
          </div>
          <div className="text-center text-xs text-[#667085]">
            <ChevronRight className="mx-auto size-4 text-[#002fa7]" />
            <span className="font-bold text-[#002fa7]">
              {dureeSejour(sejourActif?.arrivee, sejourActif?.depart)}
            </span>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-[#667085]">Départ</p>
            <p
              className={
                avecAnnee
                  ? "text-[15px] font-bold text-[#101828] min-[380px]:text-[17px]"
                  : "text-[18px] font-bold text-[#101828]"
              }
            >
              {dateSejour(sejourActif?.depart, avecAnnee)}
            </p>
            <p className="text-xs text-[#667085]">{sejourActif?.heureDepart || "—"}</p>
          </div>
        </div>
      </Carte>

      {/* Carte adresse, Wi-Fi, code d'accès, livret */}
      <Carte className="space-y-3">
        {mapsUrl ? (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-xl text-left transition hover:bg-[#f8f9fc]"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e8eefb] text-[#002fa7]">
              <MapPin className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] text-[#667085]">
                Adresse · itinéraire Google Maps
              </span>
              <span className="block text-[13px] font-semibold text-[#101828]">{adresse}</span>
            </span>
            <svg
              viewBox="0 0 44 44"
              className="size-11 shrink-0 rounded-[10px] border border-[#e3e6ef]"
              aria-hidden="true"
              data-testid="mini-carte-adresse"
            >
              <rect width="44" height="44" fill="#e9efe3" />
              <path d="M0 30c8-4 14 2 22-2s14 0 22-3v19H0z" fill="#bfe0f2" />
              <path
                d="M8 0l10 44M0 16l44-6M30 0l6 44"
                stroke="#fff"
                strokeWidth="2.5"
                fill="none"
              />
              <path d="M22 10c-4 0-7 3-7 7 0 5 7 12 7 12s7-7 7-12c0-4-3-7-7-7z" fill="#e2412e" />
              <circle cx="22" cy="17" r="2.6" fill="#fff" />
            </svg>
          </a>
        ) : (
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f2f4f7] text-[#667085]">
              <MapPin className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-[#667085]">Adresse du logement</p>
              <p className="text-[13px] font-semibold text-[#667085]">Adresse non renseignée</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-label="Afficher le Wi-Fi en grand"
            onClick={() => setModale("wifi")}
            className="flex items-center gap-2 rounded-xl bg-[#eef3fc] p-2.5 text-left transition hover:bg-[#e3ecfa]"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[#002fa7] shadow-xs">
              <Wifi className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[10px] font-medium text-[#667085]">
                {wifiNom ? `Wi-Fi · ${wifiNom}` : "Wi-Fi"}
              </span>
              <span className="block truncate text-[13px] font-bold text-[#002fa7]">
                {wifiMdp || "Non renseigné"}
              </span>
            </span>
          </button>

          <button
            type="button"
            aria-label="Afficher le code d'accès"
            onClick={() => setModale("code")}
            className="flex items-center gap-2 rounded-xl bg-[#eef3fc] p-2.5 text-left transition hover:bg-[#e3ecfa]"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-[#002fa7] shadow-xs">
              <Lock className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[10px] font-medium uppercase text-[#667085]">
                Code d&apos;accès
              </span>
              <span className="block truncate text-[13px] font-bold text-[#002fa7]">
                {codeAcces || "Non renseigné"}
              </span>
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void navigate({ to: "/espace/logement" })}
            className="flex items-center justify-between gap-2 rounded-xl border border-[#e8ebf2] bg-white px-3 py-2.5 text-left text-xs font-semibold text-[#101828] hover:bg-[#f8f9fc]"
          >
            <span className="flex items-center gap-2">
              <KeyRound className="size-4 shrink-0 text-[#002fa7]" />
              <span>Instructions d&apos;accès</span>
            </span>
            <ChevronRight className="size-3.5 shrink-0 text-[#98a2b3]" />
          </button>
          <button
            type="button"
            onClick={() => void navigate({ to: "/espace/documents" })}
            className="flex items-center justify-between gap-2 rounded-xl border border-[#e8ebf2] bg-white px-3 py-2.5 text-left text-xs font-semibold text-[#101828] hover:bg-[#f8f9fc]"
          >
            <span className="flex items-center gap-2">
              <FileText className="size-4 shrink-0 text-[#002fa7]" />
              <span>Livret d&apos;accueil</span>
            </span>
            <ChevronRight className="size-3.5 shrink-0 text-[#98a2b3]" />
          </button>
        </div>
      </Carte>

      {/* Barre verte Upsells + messagerie */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setModale("upsells")}
          className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#1b7a3d] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#156330]"
        >
          <Plus className="size-4" strokeWidth={2.5} />
          <span>Upsells</span>
        </button>
        <button
          type="button"
          aria-label="Ouvrir la messagerie"
          onClick={() => void navigate({ to: "/espace/messages" })}
          className="grid size-12 shrink-0 place-items-center rounded-2xl border border-[#e8ebf2] bg-white text-[#101828] shadow-xs hover:bg-[#f8f9fc]"
        >
          <MessageSquare className="size-5" />
        </button>
      </div>

      {/* Actions rapides */}
      <Carte className="divide-y divide-[#f2f4f7] p-0">
        <button
          type="button"
          onClick={() => void navigate({ to: "/espace/logement", hash: "faq" })}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e8eefb] text-[#002fa7]">
            <Wrench className="size-4" />
          </span>
          <span className="min-w-0 flex-1 text-sm font-semibold text-[#101828]">
            Un problème dans le logement ?
          </span>
          <ChevronRight className="size-4 text-[#98a2b3]" />
        </button>
        <button
          type="button"
          onClick={() => void navigate({ to: "/espace", hash: "etapes" })}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e8eefb] text-[#002fa7]">
            <Calendar className="size-4" />
          </span>
          <span className="min-w-0 flex-1 text-sm font-semibold text-[#101828]">
            Étapes du séjour
          </span>
          <ChevronRight className="size-4 text-[#98a2b3]" />
        </button>
      </Carte>

      {/* Tâches en cours (vraies données) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#101828]">À faire</h2>
          <span className="text-xs text-[#667085]">{total} en cours</span>
        </div>
        {taches.length === 0 ? (
          <Carte>
            <p className="text-sm text-[#667085]">
              Rien de prévu pour le moment. Les appels de loyer, le check-in et les états des lieux
              s&apos;affichent ici dès qu&apos;ils vous concernent.
            </p>
          </Carte>
        ) : (
          <ul className="space-y-2">
            {taches.map((t) => {
              const Icone = t.categorie === "Finance" ? Briefcase : UserRound;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => ouvrir(t)}
                    className="flex min-h-[68px] w-full items-center gap-3 rounded-2xl border border-[#e8ebf2] bg-white px-4 py-3 text-left shadow-[var(--portail-ombre)]"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e8eefb] text-[#002fa7]">
                      <Icone className="size-5" strokeWidth={1.8} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-medium text-[#667085]">
                        {t.categorie === "Finance" ? "Finance" : "Action"}
                      </span>
                      <span className="block truncate text-[14px] font-semibold text-[#101828]">
                        {t.titre}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-[#c04b24]">
                        <Clock className="size-3" />
                        {heureDouze(t.quand, t.heureLabel)} ·{" "}
                        {t.quand.slice(0, 10).split("-").reverse().join("/")}
                      </span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-[#98a2b3]" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <Bouton onClick={() => void navigate({ to: "/espace", hash: "taches" })}>
          Tâches en cours
          <span className="ml-2 grid size-6 place-items-center rounded-full bg-white/25 text-xs">
            {total}
          </span>
        </Bouton>
      </div>

      {/* Modales Wi-Fi / Code d'accès / Upsells */}
      {modale &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-4"
          >
            <div className="w-full max-w-[390px] rounded-3xl bg-white p-5 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#101828]">
                  {modale === "sejours"
                    ? "Tous mes séjours"
                    : modale === "wifi"
                      ? "Connexion Wi-Fi"
                      : modale === "code"
                        ? "Code d'accès du logement"
                        : "Services additionnels (Upsells)"}
                </h3>
                <button
                  type="button"
                  aria-label="Fermer la fenêtre"
                  onClick={() => setModale(null)}
                  className="grid size-9 place-items-center rounded-full bg-[#f4f5f9] text-[#101828]"
                >
                  <X className="size-4" />
                </button>
              </div>
              {modale === "sejours" && (
                <ul className="mt-4 max-h-[60dvh] space-y-2 overflow-y-auto">
                  {sejours.length === 0 && (
                    <li className="text-sm text-[#646a8a]">Aucun séjour enregistré.</li>
                  )}
                  {sejours.map((r) => {
                    const b = session.biens.find((x) => x.id === r.bienId);
                    const annee = afficherAnneeSejour(r.arrivee, r.depart);
                    return (
                      <li key={r.id}>
                        <button
                          type="button"
                          className="w-full rounded-xl border border-[#e3e6ef] p-3 text-left"
                          onClick={() => {
                            setStayId(r.id);
                            setModale(null);
                          }}
                        >
                          <span className="block text-sm font-semibold text-[#151a33]">
                            {b?.nom ?? "Logement non renseigné"}
                          </span>
                          <span className="block text-xs text-[#646a8a]">
                            {statutSejour(r.arrivee, r.depart).label} ·{" "}
                            {dateSejour(r.arrivee, annee)} → {dateSejour(r.depart, annee)} ·{" "}
                            {dureeSejour(r.arrivee, r.depart)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {modale === "wifi" && (
                <div className="mt-4 space-y-3">
                  {wifiNom || wifiMdp ? (
                    <>
                      <div className="rounded-2xl bg-[#f4f5f9] p-3.5">
                        <p className="text-xs text-[#667085]">Réseau Wi-Fi</p>
                        <p className="text-base font-bold text-[#101828]">
                          {wifiNom || "Non renseigné"}
                        </p>
                      </div>
                      <div className="flex items-center justify-between rounded-2xl bg-[#eef3fc] p-3.5">
                        <div>
                          <p className="text-xs text-[#667085]">Mot de passe</p>
                          <p className="text-lg font-bold text-[#002fa7]">
                            {wifiMdp || "Non renseigné"}
                          </p>
                        </div>
                        {wifiMdp && (
                          <button
                            type="button"
                            onClick={() => copier(wifiMdp, "Mot de passe Wi-Fi")}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#002fa7] px-3 py-2 text-xs font-semibold text-white"
                          >
                            <Copy className="size-3.5" />
                            Copier
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="rounded-2xl bg-[#f4f5f9] p-4 text-sm text-[#667085]">
                      Aucun identifiant Wi-Fi n&apos;est encore renseigné pour ce logement.
                      Contactez votre gestionnaire si besoin.
                    </p>
                  )}
                </div>
              )}
              {modale === "code" && (
                <div className="mt-4 space-y-3">
                  {codeAcces ? (
                    <div className="flex items-center justify-between rounded-2xl bg-[#eef3fc] p-4">
                      <div>
                        <p className="text-xs text-[#667085]">Code d&apos;accès</p>
                        <p className="text-2xl font-bold tracking-wider text-[#002fa7]">
                          {codeAcces}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copier(codeAcces, "Code d'accès")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#002fa7] px-3 py-2 text-xs font-semibold text-white"
                      >
                        <Copy className="size-3.5" />
                        Copier
                      </button>
                    </div>
                  ) : (
                    <p className="rounded-2xl bg-[#f4f5f9] p-4 text-sm text-[#667085]">
                      Aucun code d&apos;accès n&apos;est renseigné en base pour ce logement.
                    </p>
                  )}
                </div>
              )}
              {modale === "upsells" && (
                <div className="mt-4 space-y-3">
                  <p className="rounded-2xl bg-[#f4f5f9] p-4 text-sm text-[#667085]">
                    Aucun service additionnel n&apos;est proposé pour ce séjour pour le moment. Vous
                    pouvez écrire à votre gestionnaire pour toute demande particulière.
                  </p>
                  <Bouton
                    onClick={() => {
                      setModale(null);
                      void navigate({ to: "/espace/messages" });
                    }}
                  >
                    Écrire au gestionnaire
                  </Bouton>
                </div>
              )}
            </div>
          </div>,
          document.querySelector(".portail > div") ?? document.body,
        )}
    </Ecran>
  );
}

function ToutesLesTaches({ vide }: { vide: boolean }) {
  const navigate = useNavigate();
  const ui = usePortailUi();
  const auth = useAuth();
  const session = useSession();
  const taches = tachesAffichees({
    vide,
    prestataire: ui.mode === "prestataire",
    proprietaire: auth?.roleId === "proprietaire",
    missions: session.missions,
    loyers: session.loyers,
    reservations: session.reservationsDossier,
  });
  const decisions = usePortailDonnees().demandes;
  const visibles = taches.filter((t) => (t.id === "t-acces" ? decisions.length === 0 : true));
  return (
    <Ecran>
      <Entete
        titre="Toutes les tâches en cours"
        surRetour={() => void navigate({ to: "/espace" })}
      />
      <p className="text-center text-[12px] font-semibold text-black">
        Toutes les tâches par ordre chronologique.
      </p>
      <ul className="space-y-3">
        {trierTaches(visibles).map((t) => (
          <li key={t.id}>
            <button
              type="button"
              className="flex min-h-[66px] w-full items-center gap-3 rounded-[16px] bg-white px-3 py-2 text-left shadow-[var(--portail-ombre)]"
              onClick={() => void navigate({ to: t.route, ...(t.hash ? { hash: t.hash } : {}) })}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#f3e8ff] text-black">
                <FileText className="size-4" fill="currentColor" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-normal text-black">{t.titre}</span>
                <span className="text-[12px] font-semibold text-[#7c6bb5]">{t.heureLabel}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Ecran>
  );
}

function DemandeAcces() {
  const navigate = useNavigate();
  const { ajouterDecision } = usePortailDonnees();
  const [faite, setFaite] = useState<string | null>(null);
  const decider = (decision: "autoriser" | "resilier" | "signaler") => {
    const suite = appliquerDecisionDemande(decision);
    ajouterDecision({
      id: `dem-${Date.now()}`,
      decision,
      expireLe: suite.expireLe,
      le: new Date().toISOString(),
    });
    setFaite(decision);
    if (decision === "signaler") toastOk("Demande signalée. Elle ne donne aucun accès.");
    else if (decision === "autoriser")
      toastOk("Accès autorisé pour 72 h. Vous pouvez le résilier à tout moment.");
    else toastOk("Demande résiliée.");
  };
  return (
    <Ecran>
      <Entete
        titre="Accès à vos documents"
        surRetour={() => void navigate({ to: "/espace", hash: "taches" })}
      />
      <Carte className="space-y-3 text-sm leading-relaxed text-[#344054]">
        <p>
          Vous avez reçu de <strong>agence@exemple.fr</strong> (compte gestionnaire) une demande
          d'accès à vos documents. Vous pouvez autoriser cet accès pour 72 h, ou le résilier à tout
          moment.
        </p>
        <p className="text-xs text-[#b54708]">
          L'émetteur vous est inconnu ou la demande vous semble suspecte.
        </p>
        {faite ? (
          <p className="text-sm font-medium text-[#027a48]">Décision enregistrée : {faite}.</p>
        ) : (
          <div className="space-y-2">
            <Bouton onClick={() => decider("autoriser")}>Autoriser 72 h</Bouton>
            <Bouton variante="ligne" onClick={() => decider("resilier")}>
              Résilier la demande
            </Bouton>
            <Bouton variante="ghost" onClick={() => decider("signaler")}>
              Signaler la demande
            </Bouton>
          </div>
        )}
      </Carte>
    </Ecran>
  );
}

function Intervention() {
  const navigate = useNavigate();
  return (
    <Ecran>
      <Entete
        titre="Intervention plomberie"
        surRetour={() => void navigate({ to: "/espace", hash: "taches" })}
      />
      <Carte className="space-y-2 text-sm text-[#344054]">
        <p>
          Date prévue communiquée par le gestionnaire. Une explication sera ajoutée ici dès qu'il la
          rédige.
        </p>
        <p className="text-xs text-[#667085]">En attendant, la FAQ décrit les gestes autonomes.</p>
        <Bouton onClick={() => void navigate({ to: "/espace/logement", hash: "faq" })}>
          J'ai un problème dans mon logement
        </Bouton>
      </Carte>
    </Ecran>
  );
}

function FicheAcces() {
  const navigate = useNavigate();
  const [pin, setPin] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const [plusTard, setPlusTard] = useState(false);
  const deverrouiller = () => {
    if (pin.length < 4) {
      toastErreur("Indiquez 4 chiffres.");
      return;
    }
    const attendu = lirePin();
    if (!attendu) {
      ecrirePin(pin);
      setOuvert(true);
      toastOk("Code enregistré pour cette session.");
      return;
    }
    if (pin !== attendu) {
      toastErreur("Code incorrect.");
      return;
    }
    setOuvert(true);
  };
  const biometrie = async () => {
    if (!window.PublicKeyCredential) {
      toastErreur("Ce navigateur n'a pas de déverrouillage biométrique. Utilisez le code.");
      return;
    }
    try {
      const dispo = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!dispo) {
        toastErreur("Aucun capteur détecté. Utilisez le code à 4 chiffres.");
        return;
      }
      const existant = lireWebAuthnId();
      if (!existant) {
        const cred = (await navigator.credentials.create({
          publicKey: {
            challenge: crypto.getRandomValues(new Uint8Array(32)),
            rp: { name: "Hücasa" },
            user: {
              id: crypto.getRandomValues(new Uint8Array(16)),
              name: "portail",
              displayName: "Portail Hücasa",
            },
            pubKeyCredParams: [{ type: "public-key", alg: -7 }],
            authenticatorSelection: {
              userVerification: "required",
              authenticatorAttachment: "platform",
            },
            timeout: 60000,
          },
        })) as PublicKeyCredential | null;
        if (!cred) return;
        ecrireWebAuthnId(btoa(String.fromCharCode(...new Uint8Array(cred.rawId))));
      }
      setOuvert(true);
      toastOk("Appareil confirmé. Codes visibles pour cette vue.");
    } catch {
      toastErreur("Déverrouillage annulé. Le code reste disponible.");
    }
  };
  return (
    <Ecran>
      <Entete
        titre="Appartement Colette à Cannes"
        sousTitre="Du séjour en cours"
        surRetour={() => void navigate({ to: "/espace" })}
      />
      <Carte className="space-y-3 text-center">
        <p className="text-sm font-semibold">Wi-Fi</p>
        <p className="text-xs text-[#667085]">
          {ouvert ? "Colette-Invite · cannes-2026" : "Nom · ••••••••  Mot de passe · ••••••••"}
        </p>
        <p className="text-sm font-semibold">Code d'accès</p>
        <p className="text-xs text-[#667085]">{ouvert ? "A4281 · fiche d'accès" : "••••••••"}</p>
        <p className="text-sm font-semibold">Adresse</p>
        <p className="text-xs text-[#667085]">
          {ouvert ? "8 rue Lycklama, 06400 Cannes, 1er étage" : "••••••••••••••••"}
        </p>
        {!ouvert && !plusTard && (
          <div className="rounded-2xl bg-[#f6f7f6] p-3 text-left text-xs text-[#344054]">
            <p>
              Merci de remplir les informations de check-in pour votre arrivée, ou de confirmer un
              code.
            </p>
            <div className="mt-2 flex gap-2">
              <input
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                inputMode="numeric"
                aria-label="Code à 4 chiffres"
                placeholder="••••"
                className="h-10 w-24 rounded-xl border border-[#e4e7ec] px-3"
              />
              <button
                type="button"
                onClick={deverrouiller}
                className="h-10 rounded-full bg-[#5090A8] px-3 text-xs font-semibold text-white"
              >
                OK
              </button>
            </div>
            <button type="button" onClick={() => void biometrie()} className="mt-2 text-[#5090A8]">
              Déverrouillage de l'appareil
            </button>
            <div className="mt-3 space-y-2">
              <Bouton onClick={() => void navigate({ to: "/espace/precheckin" })}>
                Formulaire de check-in
              </Bouton>
              <button
                type="button"
                className="text-xs text-[#667085]"
                onClick={() => setPlusTard(true)}
              >
                Plus tard
              </button>
            </div>
          </div>
        )}
        {ouvert && <Bouton onClick={() => void navigate({ to: "/espace" })}>OK</Bouton>}
        <Bouton variante="ligne" onClick={() => void navigate({ to: "/espace/messages" })}>
          Gestionnaire de mon logement
        </Bouton>
        <button
          type="button"
          className="text-xs text-[#5090A8]"
          onClick={() => void navigate({ to: "/espace/logement", hash: "faq" })}
        >
          J'ai un problème dans mon logement
        </button>
      </Carte>
      <Bouton onClick={() => void navigate({ to: "/espace", hash: "autour" })}>
        More fun and activities !
      </Bouton>
    </Ecran>
  );
}
