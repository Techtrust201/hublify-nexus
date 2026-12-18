import { Check, Clock, Lock, Mail, Pencil, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useAuth } from "@/auth/auth-context";
import { nomComplet, type DroitPersonnalise, type MembreEquipe } from "@/data/messagerie-mo1";
import {
  ajouterNotif,
  idNouveau,
  modifierSession,
  poserCollection,
  useSession,
} from "@/data/session";
import { toastErreur, toastOk } from "@/lib/feedback";
import {
  approuverMembre,
  enregistrerDroitsMembre,
  inviterMembre,
  retirerMembre,
} from "@/lib/auth.functions";
import { cn } from "@/lib/utils";
import { DROITS_CATALOGUE, type DroitId } from "@/auth/permissions";
import {
  badgeStatut,
  chiffresEquipe,
  droitModifiable,
  droitsApresBascule,
  estAVenir,
  estAssigneeA,
  logementsDuMembre,
  membreEditeAJour,
  missionsDuMembre,
  sousTitreEquipe,
} from "@/lib/equipe-maquette";
import { jourLocalIso } from "@/lib/jour-local";
import { CarteMessage } from "./CarteMessage";
import { DialogInviter } from "./DialogInviter";
import { DialogSupprimer } from "./DialogSupprimer";
import { PanneauDroitsEquipe } from "./PanneauDroitsEquipe";

const CARTE = "rounded-2xl border border-[#e3e6ef] bg-white";
const BOUTON_PRIMAIRE =
  "inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382] md:h-10";
const BOUTON_SECONDAIRE =
  "inline-flex h-11 items-center gap-1.5 rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm font-medium text-[#383e5c] hover:bg-[#f6f7fb] md:h-9";

const BADGE: Record<ReturnType<typeof badgeStatut>, string> = {
  Admin: "bg-[#e8ebfb] text-[#002fa7]",
  Actif: "bg-[#e3f6ec] text-[#1f7a4d]",
  "En attente": "bg-[#fff4de] text-[#9a6200]",
  "En externe": "bg-[#f1f2f6] text-[#646a8a]",
};

const ID_PANNEAU_MODIFIER = "panneau-modifier-droits";
const ID_TITRE_PANNEAU_MODIFIER = "titre-panneau-modifier-droits";

function comportementScroll(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

function defilerEtFocus(
  cible: HTMLElement | null,
  focus: HTMLElement | null,
  block: ScrollLogicalPosition,
) {
  focus?.focus({ preventScroll: true });
  (cible ?? focus)?.scrollIntoView({
    behavior: comportementScroll(),
    block,
    inline: "nearest",
  });
}

function ramenerALaLigne(membreId: string) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const ligne = document.querySelector<HTMLElement>(`[data-membre="${CSS.escape(membreId)}"]`);
      const bouton =
        ligne?.querySelector<HTMLElement>('button[aria-label^="Modifier les droits"]') ?? null;
      defilerEtFocus(ligne, bouton, "center");
    });
  });
}

export function TeamPage({ membres }: { membres: MembreEquipe[] }) {
  const session = useSession();
  const router = useRouter();
  const navigate = useNavigate();
  const actions = session.actions;
  const [recherche, setRecherche] = useState("");
  const [inviter, setInviter] = useState(false);
  const [edition, setEdition] = useState<MembreEquipe | null>(null);
  const [suppression, setSuppression] = useState<MembreEquipe | null>(null);
  const [messagePour, setMessagePour] = useState<string | null>(null);
  const [profilPour, setProfilPour] = useState<string | null>(null);
  const [formDroit, setFormDroit] = useState(false);
  const [nomDroit, setNomDroit] = useState("");
  const [descDroit, setDescDroit] = useState("");
  const droitsPerso = session.droitsPersonnalises;
  const [selectMembres, setSelectMembres] = useState<string | null>(null);
  const [historiqueOuvert, setHistoriqueOuvert] = useState(false);
  const [enCours, setEnCours] = useState<string | null>(null);
  const auth = useAuth();
  const aujourdhui = jourLocalIso();
  const chiffres = chiffresEquipe(membres, session.missions, aujourdhui);
  // Colonnes de la matrice : les super-administrateurs (protégés) gardent tous les accès.
  const editables = membres.filter((m) => !m.protege);
  const editionAJour = membreEditeAJour(edition, membres);
  useEffect(() => {
    if (editionAJour !== edition) setEdition(editionAJour);
  }, [edition, editionAJour]);
  const retourLigneId = useRef<string | null>(null);
  const [ouverturePanneau, setOuverturePanneau] = useState(0);

  const ouvrirEdition = (m: MembreEquipe) => {
    retourLigneId.current = m.id;
    setEdition(m);
    setOuverturePanneau((n) => n + 1);
  };

  const fermerEdition = () => {
    const id = retourLigneId.current ?? editionAJour?.id;
    setEdition(null);
    if (id) ramenerALaLigne(id);
  };

  useEffect(() => {
    if (ouverturePanneau === 0) return;
    const panneau = document.getElementById(ID_PANNEAU_MODIFIER);
    const titre = document.getElementById(ID_TITRE_PANNEAU_MODIFIER);
    defilerEtFocus(panneau, titre, "start");
  }, [ouverturePanneau]);

  const enregistrerDroits = async (id: string, droits: string[]) => {
    await enregistrerDroitsMembre({ data: { userId: id, droits } });
    await router.invalidate();
  };

  const basculer = async (m: MembreEquipe, droit: DroitId, coche: boolean) => {
    if (!droitModifiable(m, droit)) return;
    setEnCours(m.id);
    try {
      await enregistrerDroits(m.id, droitsApresBascule(m, droit, coche));
      toastOk(`Droits de ${m.prenom} enregistrés.`);
    } catch {
      toastErreur("Impossible d'enregistrer ces droits.");
    } finally {
      setEnCours(null);
    }
  };

  const majDroits = (
    next: DroitPersonnalise[] | ((liste: DroitPersonnalise[]) => DroitPersonnalise[]),
  ) => poserCollection("droitsPersonnalises", next);

  const filtres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    if (!q) return membres;
    return membres.filter(
      (m) =>
        nomComplet(m).toLowerCase().includes(q) ||
        m.affectation.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        (m.email?.toLowerCase().includes(q) ?? false),
    );
  }, [membres, recherche]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] font-extrabold text-[#151a33]">
            Équipe · Team mates
          </h1>
          <p className="mt-1 text-sm text-[#646a8a]">
            {sousTitreEquipe(membres.length, auth?.orgNom)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHistoriqueOuvert((o) => !o)}
            aria-expanded={historiqueOuvert}
            className={BOUTON_SECONDAIRE}
          >
            <Clock className="size-3.5" aria-hidden />
            Historique des missions
          </button>
          <button type="button" onClick={() => setInviter(true)} className={BOUTON_PRIMAIRE}>
            + Inviter un team mate
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <article className={cn(CARTE, "p-5")}>
          <p className="text-sm text-[#646a8a]">Team mates actifs</p>
          <p className="mt-2 text-[28px] font-extrabold text-[#151a33]">{chiffres.actifs}</p>
        </article>
        <article className={cn(CARTE, "p-5")}>
          <p className="text-sm text-[#646a8a]">Missions à venir attribuées à l'équipe</p>
          <p className="mt-2 text-[28px] font-extrabold text-[#151a33]">
            {chiffres.aVenirAttribuees}
          </p>
        </article>
        <article className={cn(CARTE, "flex flex-col p-5")}>
          <p className="text-sm text-[#646a8a]">Missions à attribuer</p>
          <p className="mt-2 text-[28px] font-extrabold text-[#151a33]">{chiffres.aAttribuer}</p>
          <Link
            to="/planning"
            className="mt-auto self-end pt-3 text-sm font-semibold text-[#002fa7] hover:underline"
          >
            Voir le planning →
          </Link>
        </article>
      </div>

      {historiqueOuvert && (
        <section className={cn(CARTE, "p-5")} aria-label="Historique des missions">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#0f172a]">Historique des missions</h2>
              <p className="mt-0.5 text-xs text-[#646a8a]">
                Missions réalisées et passées enregistrées sur votre portefeuille.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHistoriqueOuvert(false)}
              className={BOUTON_SECONDAIRE}
            >
              Fermer
            </button>
          </div>
          {session.missions.filter((ms) => ms.statut === "terminee" || ms.date < aujourdhui)
            .length === 0 ? (
            <p className="mt-4 text-sm text-[#646a8a]">Aucune mission terminée pour le moment.</p>
          ) : (
            <ul className="mt-4 divide-y divide-[#eef1f8] text-sm">
              {session.missions
                .filter((ms) => ms.statut === "terminee" || ms.date < aujourdhui)
                .slice(0, 12)
                .map((ms) => (
                  <li
                    key={ms.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div>
                      <p className="font-semibold text-[#0f172a]">
                        {ms.type} · {session.biens.find((b) => b.id === ms.bienId)?.nom ?? ms.titre}
                      </p>
                      <p className="text-xs text-[#646a8a]">
                        {ms.date} · {ms.assigne || "Non attribuée"}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#eef3ff] px-2.5 py-0.5 text-xs font-semibold text-[#002fa7]">
                      {ms.statut}
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </section>
      )}

      <section className={cn(CARTE, "overflow-hidden")} aria-labelledby="titre-membres">
        <header className="flex flex-col gap-3 border-b border-[#e3e6ef] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 id="titre-membres" className="text-base font-bold text-[#151a33]">
            Membres{" "}
            <span className="text-sm font-normal text-[#646a8a]">
              ({recherche.trim() ? `${filtres.length}/${membres.length}` : membres.length})
            </span>
          </h2>
          <label className="flex h-11 w-full items-center gap-2 rounded-[10px] border border-[#e3e6ef] px-3 sm:max-w-[240px] md:h-9">
            <Search className="size-3.5 text-[#646a8a]" aria-hidden />
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher un membre…"
              aria-label="Rechercher un membre"
              className="h-full w-full bg-transparent text-base text-[#151a33] outline-none placeholder:text-[#9aa0bd] md:text-sm"
            />
          </label>
        </header>
        {filtres.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-[#646a8a]">
            {membres.length === 0
              ? "Aucun membre pour l'instant. Utilisez « Inviter un team mate »."
              : "Aucun membre ne correspond à cette recherche."}
          </p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-[#f6f7fb] text-xs font-medium text-[#646a8a]">
                <tr>
                  <th scope="col" className="px-5 py-3">
                    Nom · rôle
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Contact
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Logements
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Missions
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Statut
                  </th>
                  <th scope="col" className="px-5 py-3 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtres.map((m) => {
                  const badge = badgeStatut(m);
                  const compte = missionsDuMembre(session.missions, m, aujourdhui);
                  const admin = badge === "Admin";
                  return (
                    <Fragment key={m.id}>
                      <tr
                        className={cn(
                          "border-t border-[#e3e6ef] align-middle",
                          profilPour === m.id && "bg-[#eef3ff]",
                        )}
                        data-membre={m.id}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#e8ebfb] text-xs font-bold text-[#002fa7]">
                              {m.initiales}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#151a33]">
                                <button
                                  type="button"
                                  onClick={() => setProfilPour((id) => (id === m.id ? null : m.id))}
                                  aria-expanded={profilPour === m.id}
                                  className="text-left hover:underline"
                                >
                                  {nomComplet(m)}
                                </button>
                                {auth?.userId === m.id && (
                                  <span className="ml-1 font-normal text-[#646a8a]">(moi)</span>
                                )}
                              </p>
                              <p className="text-xs text-[#646a8a]">
                                {m.role}
                                {m.affectation ? ` · ${m.affectation}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-[#383e5c]">{m.email ?? "—"}</td>
                        <td className="px-4 py-3.5 text-[#383e5c]">
                          {logementsDuMembre(m, droitsPerso)}
                        </td>
                        <td className="px-4 py-3.5 text-[#383e5c]">
                          {admin && compte.aVenir === 0 && compte.realisees === 0 ? (
                            "—"
                          ) : (
                            <>
                              <span className="block">
                                <strong className="text-[#151a33]">{compte.aVenir}</strong> à venir
                              </span>
                              <span className="block">
                                <strong className="text-[#151a33]">{compte.realisees}</strong>{" "}
                                réalisée{compte.realisees > 1 ? "s" : ""}
                              </span>
                            </>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold",
                              BADGE[badge],
                            )}
                          >
                            {badge}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setMessagePour((id) => (id === m.id ? null : m.id))}
                              aria-label={`Envoyer un message à ${nomComplet(m)}`}
                              title="Envoyer un message"
                              className={cn(BOUTON_SECONDAIRE, "w-11 justify-center px-0 md:w-9")}
                            >
                              <Mail className="size-3.5" aria-hidden />
                            </button>
                            {!m.protege && m.statut === "attente" && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await approuverMembre({ data: { userId: m.id } });
                                    toastOk(`Accès validé pour ${m.prenom}.`);
                                    await router.invalidate();
                                  } catch {
                                    toastErreur("Impossible de valider cet accès.");
                                  }
                                }}
                                className={BOUTON_SECONDAIRE}
                              >
                                <Check className="size-3.5" aria-hidden />
                                Valider l'accès
                              </button>
                            )}
                            {!m.protege && (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Modifier les droits de ${nomComplet(m)}`}
                                  onClick={() => ouvrirEdition(m)}
                                  className={BOUTON_SECONDAIRE}
                                >
                                  <Pencil className="size-3.5" aria-hidden />
                                  Modifier
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Retirer ${nomComplet(m)} de l'équipe`}
                                  onClick={() => setSuppression(m)}
                                  className={cn(BOUTON_SECONDAIRE, "text-[#c0392b]")}
                                >
                                  <Trash2 className="size-3.5" aria-hidden />
                                  Retirer
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                      {profilPour === m.id && (
                        <tr>
                          <td colSpan={6} className="px-5 pb-4">
                            <div className="grid gap-3 px-5 pb-4 md:grid-cols-2">
                              <article className="rounded-card border border-line p-4">
                                <p className="text-sm text-ink">Détails du profil</p>
                                <p className="mt-1 text-xs text-ink-muted">
                                  Informations générales — listing droits d'accès
                                </p>
                                <ul className="mt-2 space-y-1 text-xs text-ink-body">
                                  {m.droits.length === 0 && <li>Aucun droit enregistré.</li>}
                                  {m.droits.map((id) => (
                                    <li key={id}>
                                      {DROITS_CATALOGUE.find((d) => d.id === id)?.titre ?? id}
                                    </li>
                                  ))}
                                </ul>
                              </article>
                              <article className="rounded-card border border-line p-4">
                                <h2 className="text-sm text-ink">Actions en cours</h2>
                                <p className="mt-1 text-xs text-ink-muted">
                                  {m.statut === "attente"
                                    ? "Accès en attente de validation"
                                    : "Invitations et tâches liées à ce membre"}
                                </p>
                                <ul className="mt-2 space-y-1 text-xs text-ink-body">
                                  {actions.filter((a) =>
                                    `${a.titre} ${a.detail}`
                                      .toLowerCase()
                                      .includes(m.prenom.toLowerCase()),
                                  ).length === 0 && <li>Aucune action en attente.</li>}
                                  {actions
                                    .filter((a) =>
                                      `${a.titre} ${a.detail}`
                                        .toLowerCase()
                                        .includes(m.prenom.toLowerCase()),
                                    )
                                    .map((a) => (
                                      <li key={a.id}>
                                        {a.titre} · {a.quand}
                                      </li>
                                    ))}
                                </ul>
                              </article>
                            </div>
                          </td>
                        </tr>
                      )}
                      {messagePour === m.id && (
                        <tr>
                          <td colSpan={6} className="px-5 pb-4">
                            <div className="px-5 pb-4">
                              <CarteMessage
                                membre={m}
                                onFermer={() => setMessagePour(null)}
                                onEnvoyer={(texte) => {
                                  const convId = `c-team-${m.id}`;
                                  const heure = new Date().toLocaleTimeString("fr-FR", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  });
                                  modifierSession((e) => {
                                    const existe = e.conversations.some((c) => c.id === convId);
                                    return {
                                      ...e,
                                      conversations: existe
                                        ? e.conversations.map((c) =>
                                            c.id === convId
                                              ? {
                                                  ...c,
                                                  extrait: texte,
                                                  ilYa: "À l'instant",
                                                  archivee: false,
                                                  nonLu: false,
                                                }
                                              : c,
                                          )
                                        : [
                                            {
                                              id: convId,
                                              section: "team" as const,
                                              nom: nomComplet(m),
                                              initiales: m.initiales,
                                              type: "team" as const,
                                              badge: "Team",
                                              extrait: texte,
                                              ilYa: "À l'instant",
                                              nonLu: false,
                                              archivee: false,
                                            },
                                            ...e.conversations,
                                          ],
                                      messagesFil: [
                                        ...e.messagesFil,
                                        {
                                          id: idNouveau("msg"),
                                          conversationId: convId,
                                          kind: "envoye" as const,
                                          texte,
                                          heure,
                                        },
                                      ],
                                      messagesDash: [
                                        {
                                          id: idNouveau("md"),
                                          canal: "team" as const,
                                          auteur: nomComplet(m),
                                          initiales: m.initiales,
                                          texte,
                                          ilYa: "À l'instant",
                                        },
                                        ...e.messagesDash,
                                      ],
                                    };
                                  });
                                  toastOk(`Message envoyé à ${m.prenom}.`);
                                  setMessagePour(null);
                                  void navigate({ to: "/messagerie", search: { conv: convId } });
                                }}
                              />
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {(() => {
        const sel = membres.find((x) => x.id === profilPour);
        if (!sel) return null;
        const nomSel = nomComplet(sel);
        const aVenir = session.missions
          .filter((ms) => estAVenir(ms, aujourdhui) && estAssigneeA(ms.assigne, sel))
          .slice(0, 12);
        return (
          <section className={cn(CARTE, "p-5")} aria-label={`Planning de ${nomSel}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0f172a]">Planning de {nomSel}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMessagePour((id) => (id === sel.id ? null : sel.id))}
                  className={BOUTON_SECONDAIRE}
                >
                  <Mail className="size-3.5" aria-hidden />
                  Messagerie
                </button>
                {!sel.protege && (
                  <button
                    type="button"
                    onClick={() => ouvrirEdition(sel)}
                    className={BOUTON_SECONDAIRE}
                  >
                    Modifier
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setProfilPour(null)}
                  className={BOUTON_SECONDAIRE}
                >
                  Fermer
                </button>
              </div>
            </div>
            <p className="mt-2 text-xs text-[#646a8a]">
              <strong className="text-[#0f172a]">
                {session.biens.length} logement{session.biens.length > 1 ? "s" : ""} assigné
                {session.biens.length > 1 ? "s" : ""}
              </strong>{" "}
              · {logementsDuMembre(sel, droitsPerso)}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {session.biens.map((b) => (
                <span
                  key={b.id}
                  className="rounded-md border border-[#e3e6ef] bg-[#f8faff] px-2 py-0.5 text-xs font-medium text-[#383e5c]"
                >
                  {b.nom}
                </span>
              ))}
            </div>
            {aVenir.length === 0 ? (
              <p className="mt-3 text-xs text-[#646a8a]">
                Aucune mission à venir. Attribuez-lui des missions depuis la carte d&rsquo;une
                mission (section Attribution).
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#eef1f8] text-sm">
                {aVenir.map((ms) => (
                  <li key={ms.id} className="flex items-center justify-between gap-2 py-2">
                    <div>
                      <p className="font-semibold text-[#0f172a]">
                        {ms.type} · {session.biens.find((b) => b.id === ms.bienId)?.nom ?? ms.titre}
                      </p>
                      <p className="text-xs text-[#646a8a]">{ms.date}</p>
                    </div>
                    <Link to="/planning" className={BOUTON_SECONDAIRE}>
                      Ouvrir
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })()}

      <section className={cn(CARTE, "overflow-hidden")} aria-labelledby="titre-matrice">
        <header className="border-b border-[#e3e6ef] px-5 py-4">
          <h2 id="titre-matrice" className="text-base font-bold text-[#151a33]">
            Droits d'accès
          </h2>
          <p className="mt-0.5 text-sm text-[#646a8a]">
            Cochez les modules auxquels chaque team mate a accès dans l'application.
          </p>
        </header>
        {editables.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-[#646a8a]">
            Aucun team mate dont les droits sont modifiables. Les super-administrateurs gardent tous
            les accès.
          </p>
        ) : (
          <div className="relative overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-[#f6f7fb] text-xs font-semibold text-[#646a8a]">
                <tr>
                  <th scope="col" className="px-5 py-3 text-left">
                    Module
                  </th>
                  {editables.map((m) => (
                    <th key={m.id} scope="col" className="px-4 py-3 text-center">
                      {nomComplet(m)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DROITS_CATALOGUE.map((d) => (
                  <tr key={d.id} className="border-t border-[#e3e6ef]">
                    <th scope="row" className="px-5 py-3 text-left font-medium text-[#151a33]">
                      {d.titre}
                      <span className="block text-xs font-normal text-[#646a8a]">{d.groupe}</span>
                    </th>
                    {editables.map((m) => {
                      const modifiable = droitModifiable(m, d.id);
                      return (
                        <td key={m.id} className="px-4 py-3 text-center">
                          <input
                            type="checkbox"
                            className="size-4 accent-[#002fa7] disabled:opacity-40"
                            checked={m.droits.includes(d.id)}
                            disabled={!modifiable || enCours === m.id}
                            title={
                              modifiable ? undefined : `Hors du profil « ${m.role} » de ce membre`
                            }
                            aria-label={`${d.titre} — ${nomComplet(m)}`}
                            onChange={(e) => void basculer(m, d.id, e.target.checked)}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {actions.length > 0 && (
        <section className={cn(CARTE, "overflow-hidden")}>
          <header className="flex items-center gap-2.5 border-b border-surface-soft px-5 py-4">
            <span className="flex size-8 items-center justify-center rounded-card border border-line bg-surface">
              <Clock className="size-3.5 text-ink-body" />
            </span>
            <div>
              <h2 className="text-sm text-ink">Actions en cours</h2>
              <p className="text-[10px] text-ink-muted">Tâches et invitations en attente</p>
            </div>
          </header>
          <div className="grid gap-4 p-5 md:grid-cols-3">
            {actions.map((a) => (
              <article key={a.id} className="rounded-card border border-line p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink">{a.titre}</span>
                  <span className="text-[10px] text-ink-muted">{a.quand}</span>
                </div>
                <p className="mt-2 text-xs text-ink-subtle">{a.detail}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      modifierSession((e) => ({
                        ...e,
                        actions: e.actions.filter((x) => x.id !== a.id),
                      }));
                      toastOk("Action validée.");
                    }}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-1 rounded-card bg-[#002fa7] text-[10px] font-semibold text-white hover:bg-[#002382] md:h-[29px]"
                  >
                    <Check className="size-2.5" />
                    Valider
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      modifierSession((e) => ({
                        ...e,
                        actions: e.actions.map((x) =>
                          x.id === a.id ? { ...x, quand: "Reporté" } : x,
                        ),
                      }));
                      toastOk("Action reportée — elle reste dans la liste.");
                    }}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-1 rounded-card border border-line text-[10px] font-medium text-ink-body md:h-[29px]"
                  >
                    <RotateCcw className="size-2.5" />
                    Reporter
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Pas d'overflow-hidden : le menu « + Assigner » doit pouvoir sortir de la carte. */}
      <section className={CARTE}>
        <header className="flex items-center gap-2.5 border-b border-surface-soft px-5 py-4">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-card border border-line bg-surface">
            <Lock className="size-3.5 text-ink-body" />
          </span>
          <div>
            <h2 className="text-sm text-ink">Droits d'accès personnalisés</h2>
            <p className="text-[10px] text-ink-muted">
              Définissez vos accès personnalisés pour gérer votre équipe
            </p>
          </div>
        </header>
        <div className="space-y-4 p-5">
          <p className="text-xs text-ink-subtle">
            Définissez vos propres droits et attribuez-les à un ou plusieurs membres de votre
            équipe.
          </p>

          {droitsPerso.map((d) => (
            <div key={d.id} className="rounded-card border border-line p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-ink">{d.nom}</p>
                  <p className="mt-0.5 text-[10px] text-ink-muted">{d.description}</p>
                </div>
                <button
                  type="button"
                  aria-label="Supprimer le droit"
                  onClick={() => majDroits((liste) => liste.filter((x) => x.id !== d.id))}
                  className="-m-4 flex size-11 shrink-0 items-center justify-center text-ink-muted md:m-0 md:size-3"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
              <p className="mt-3 text-[10px] text-ink-muted">Membres assignés</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {d.membresIds.map((id) => {
                  const m = membres.find((x) => x.id === id);
                  if (!m) return null;
                  return (
                    <span
                      key={id}
                      className="inline-flex h-[26px] items-center gap-1.5 rounded-card border border-line px-2 text-[10px] text-ink-body"
                    >
                      <span className="size-4 rounded-full bg-line" />
                      {m.prenom}
                      <button
                        type="button"
                        aria-label={`Retirer ${m.prenom}`}
                        onClick={() =>
                          majDroits((liste) =>
                            liste.map((x) =>
                              x.id === d.id
                                ? { ...x, membresIds: x.membresIds.filter((mid) => mid !== id) }
                                : x,
                            ),
                          )
                        }
                        className="-my-3 flex size-11 items-center justify-center md:my-0 md:size-2.5"
                      >
                        <X className="size-2.5" />
                      </button>
                    </span>
                  );
                })}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setSelectMembres((id) => (id === d.id ? null : d.id))}
                    className="h-11 rounded-card border border-dashed border-line-strong px-2 text-[10px] text-ink-subtle md:h-[26px]"
                  >
                    + Assigner
                  </button>
                  {selectMembres === d.id && (
                    <div className="absolute left-0 top-full z-dropdown mt-1 w-[min(12rem,calc(100vw-4rem))] overflow-hidden rounded-card border border-line bg-white py-1 shadow-md">
                      {membres
                        .filter((m) => !d.membresIds.includes(m.id))
                        .map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              majDroits((liste) =>
                                liste.map((x) =>
                                  x.id === d.id ? { ...x, membresIds: [...x.membresIds, m.id] } : x,
                                ),
                              );
                              setSelectMembres(null);
                              toastOk(`${d.nom} attribué à ${nomComplet(m)}.`);
                            }}
                            className="flex w-full px-3 py-1.5 text-left text-xs text-ink-body hover:bg-surface"
                          >
                            {nomComplet(m)}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {formDroit ? (
            <div className="space-y-3 rounded-card border border-line p-4">
              <label className="block">
                <span className="mb-1.5 block text-xs text-ink-body">Nom du droit *</span>
                <input
                  value={nomDroit}
                  onChange={(e) => setNomDroit(e.target.value)}
                  placeholder="Ex: Accès aux statistiques"
                  className="h-[34px] w-full rounded-card border border-line px-3 text-xs outline-none placeholder:text-ink-muted"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs text-ink-body">Description</span>
                <input
                  value={descDroit}
                  onChange={(e) => setDescDroit(e.target.value)}
                  placeholder="Courte description du droit"
                  className="h-[34px] w-full rounded-card border border-line px-3 text-xs outline-none placeholder:text-ink-muted"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormDroit(false);
                    setNomDroit("");
                    setDescDroit("");
                  }}
                  className="h-[34px] flex-1 rounded-card border border-line text-xs font-medium text-ink-body"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={!nomDroit.trim()}
                  onClick={() => {
                    majDroits((liste) => [
                      ...liste,
                      {
                        id: `dp-${Date.now()}`,
                        nom: nomDroit.trim(),
                        description: descDroit.trim(),
                        membresIds: [],
                      },
                    ]);
                    setFormDroit(false);
                    setNomDroit("");
                    setDescDroit("");
                    toastOk("Droit d'accès ajouté. Assignez-le à un membre.");
                  }}
                  className="h-[34px] flex-1 rounded-card bg-ink text-xs font-medium text-white disabled:opacity-40"
                >
                  Ajouter
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setFormDroit(true)}
              className="flex h-11 w-full items-center justify-center gap-1.5 rounded-card border border-line text-xs font-medium text-ink-body md:h-[42px]"
            >
              <Plus className="size-3.5" />
              Ajouter un droit d'accès
            </button>
          )}
        </div>
      </section>

      <DialogInviter
        ouvert={inviter}
        onFermer={() => setInviter(false)}
        onInviter={async ({ prenom, nom, role, affectation, droits, email }) => {
          try {
            const result = await inviterMembre({
              data: { prenom, nom, email, role, affectation, droits },
            });
            if (!result.ok) {
              toastErreur("Cet e-mail a déjà un compte.");
              return;
            }
            ajouterNotif({
              titre: result.mailEnvoye ? "Invitation envoyée" : "Invitation créée",
              detail: `${prenom} ${nom}`,
              href: "/team",
            });
            toastOk(
              result.mailEnvoye
                ? "Invitation envoyée par e-mail. L'accès s'ouvre après « Valider l'accès »."
                : "Membre ajouté. L'e-mail partira dès que le service d'envoi sera configuré ; l'accès s'ouvre après « Valider l'accès ».",
            );
            await router.invalidate();
          } catch {
            toastErreur("Impossible d'inviter ce membre.");
          }
        }}
      />
      {editionAJour && (
        <PanneauDroitsEquipe
          membre={editionAJour}
          biens={session.biens}
          onFermer={fermerEdition}
          onEnregistrer={async (id, droits) => {
            try {
              await enregistrerDroits(id, droits);
              toastOk("Droits enregistrés.");
              fermerEdition();
            } catch {
              toastErreur("Impossible d'enregistrer ces droits.");
            }
          }}
          onAjouterBien={(membreId, bienNom) => {
            const nom = `Bien · ${bienNom}`;
            majDroits((liste) => {
              const existe = liste.find((d) => d.nom === nom);
              if (existe) {
                return liste.map((d) =>
                  d.id === existe.id && !d.membresIds.includes(membreId)
                    ? { ...d, membresIds: [...d.membresIds, membreId] }
                    : d,
                );
              }
              return [
                ...liste,
                {
                  id: idNouveau("dp"),
                  nom,
                  description: `Accès au bien ou à l'événement ${bienNom}`,
                  membresIds: [membreId],
                },
              ];
            });
            toastOk(`${bienNom} ajouté aux accès de ${editionAJour.prenom}.`);
          }}
        />
      )}
      <DialogSupprimer
        membre={suppression}
        onFermer={() => setSuppression(null)}
        onConfirmer={async (id) => {
          try {
            await retirerMembre({ data: { userId: id } });
            toastOk("Membre retiré de l'équipe.");
            await router.invalidate();
          } catch {
            toastErreur("Impossible de retirer ce membre.");
          }
        }}
      />
    </div>
  );
}
