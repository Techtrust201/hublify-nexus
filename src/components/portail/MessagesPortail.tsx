import { useMemo, useState } from "react";
import { Archive, EllipsisVertical } from "lucide-react";
import { useAuth } from "@/auth/auth-context";
import { Bouton, Carte, Ecran, Entete, champClasse } from "@/components/portail/chrome";
import { useAncre } from "@/components/portail/use-ancre";
import {
  ajouterMessageFil,
  enregistrerConversation,
  modifierConversationPortail,
  idNouveau,
  ouvrirConversationProspect,
  useSession,
} from "@/data/session";
import type { Conversation } from "@/data/messagerie-mo1";
import { nomCourtLogement, villeAdresse } from "@/lib/duree-sejour";
import { GESTIONNAIRE_PORTAIL } from "@/lib/portail-mobile";
import { toastErreur, toastOk } from "@/lib/feedback";
import { useNavigate } from "@tanstack/react-router";

export function MessagesPortail() {
  const ancre = useAncre();
  if (ancre === "nouveau") return <NouveauContact />;
  if (ancre.startsWith("fil-")) return <Fil id={ancre.slice(4)} />;
  return <Liste />;
}

function nomComplet(auth: { prenom?: string; nom?: string } | null) {
  return `${auth?.prenom ?? ""} ${auth?.nom ?? ""}`.trim();
}

/** Fil réellement rattaché à la personne : c'est celui que le serveur accepte d'enrichir. */
function filPersonnel(
  conversations: Conversation[],
  auth: { prenom?: string; nom?: string; email?: string; roleId?: string } | null,
) {
  const nom = nomComplet(auth).toLowerCase();
  const email = auth?.email?.trim().toLowerCase() ?? "";
  return conversations.find((c) => {
    if (auth?.roleId === "prestataire" && c.type !== "prestataire") return false;
    if (email && c.assigne?.trim().toLowerCase() === email) return true;
    return nom.length > 0 && !c.assigne && c.nom.trim().toLowerCase() === nom;
  });
}

const COULEURS_AVATAR = ["#4a75e3", "#e0457b", "#2f9e63", "#e39a3b", "#7c3aed"];

function Liste() {
  const navigate = useNavigate();
  const session = useSession();
  const auth = useAuth();
  const [archives, setArchives] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const personnel = filPersonnel(session.conversations, auth);

  const peutModifier = (c: Conversation) => {
    if (!auth || auth.roleId === "lecteur") return false;
    if (!["locataire", "voyageur", "prestataire", "proprietaire"].includes(auth.roleId))
      return true;
    if (c.type === "team" && auth.roleId !== "prestataire") return false;
    const email = auth.email?.trim().toLowerCase() ?? "";
    const assigne = c.assigne?.trim().toLowerCase() ?? "";
    if (auth.roleId === "prestataire") return c.type === "prestataire" && email === assigne;
    if (email && assigne === email) return true;
    const normaliser = (v: string) => v.trim().replace(/s+/g, " ").toLowerCase();
    const nom = nomComplet(auth);
    return Boolean(nom) && !assigne && normaliser(c.nom) === normaliser(nom);
  };

  const modifier = async (
    liste: Conversation[],
    patch: Pick<Partial<Conversation>, "archivee" | "nonLu">,
  ) => {
    if (enCours) return;
    setEnCours(true);
    let echec = false;
    for (const c of liste) {
      if (!peutModifier(c)) {
        echec = true;
        continue;
      }
      if (!(await modifierConversationPortail(c.id, patch))) echec = true;
    }
    setEnCours(false);
    setMenu(null);
    if (echec) toastErreur("La conversation n'a pas pu être modifiée.");
  };

  const creerFil = () => {
    const nom = nomComplet(auth);
    const email = auth?.email?.trim().toLowerCase() ?? "";
    if (!nom || !email) return;
    const type =
      auth?.roleId === "prestataire"
        ? "prestataire"
        : auth?.roleId === "voyageur"
          ? "voyageur"
          : "locataire";
    const id = idNouveau("c");
    const initiales = nom
      .split(/s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("");
    const bien = session.biens.length === 1 ? session.biens[0] : undefined;
    void enregistrerConversation({
      id,
      section: type === "prestataire" ? "prestataires" : "inbox",
      nom,
      initiales: initiales || "??",
      type,
      badge:
        type === "prestataire"
          ? "Prestataire"
          : auth?.roleId === "proprietaire"
            ? "Propriétaire"
            : type === "voyageur"
              ? "Voyageur"
              : "Locataire",
      ...(bien ? { bienNom: bien.nom } : {}),
      extrait: "Message au gestionnaire",
      ilYa: "À l'instant",
      nonLu: false,
      archivee: false,
      assigne: email,
    }).then((ok) => {
      if (!ok) {
        toastErreur("Le fil n'a pas pu être ouvert.");
        return;
      }
      void navigate({ to: "/espace/messages", hash: "fil-" + id });
    });
  };

  const visibles = session.conversations.filter((c) => Boolean(c.archivee) === archives);
  const groupes = new Map<string, { titre: string; bien: boolean; items: Conversation[] }>();
  for (const c of visibles) {
    const nom = c.bienNom?.trim();
    const bien = nom ? session.biens.find((b) => b.nom === nom) : undefined;
    const ville = villeAdresse(bien?.adresse);
    const cle = nom || "";
    const titre = nom ? nomCourtLogement(nom) + (ville ? " · " + ville : "") : "Aide et assistance";
    const g = groupes.get(cle) ?? { titre, bien: Boolean(nom), items: [] };
    g.items.push(c);
    groupes.set(cle, g);
  }
  const listeGroupes = Array.from(groupes.entries()).sort(
    ([a], [b]) => Number(a === "") - Number(b === ""),
  );
  const nbArchives = session.conversations.filter((c) => c.archivee).length;

  return (
    <div className="pm">
      <Entete
        titre={archives ? "Conversations archivées" : "Messagerie"}
        {...(archives
          ? {
              surRetour: () => {
                setArchives(false);
                setMenu(null);
              },
            }
          : {})}
      />
      <div className="pm-body">
        <div style={{ height: 4 }} />
        {listeGroupes.map(([cle, g]) => {
          const autorise = g.items.every(peutModifier);
          return (
            <section key={cle}>
              <div className="pm-gh">
                <h2>{g.titre}</h2>
                {g.bien && (
                  <button
                    type="button"
                    className="pm-chip"
                    disabled={!autorise || enCours}
                    title={
                      autorise
                        ? undefined
                        : "Vous n'avez pas l'autorisation d'archiver ces conversations."
                    }
                    onClick={() => void modifier(g.items, { archivee: !archives })}
                  >
                    <Archive />
                    {archives ? "Désarchiver cette conversation" : "Archiver cette conversation"}
                  </button>
                )}
              </div>
              <ul>
                {g.items.map((c, idx) => {
                  const estPersonnel = c.id === personnel?.id;
                  const fil = session.messagesFil.filter((m) => m.conversationId === c.id);
                  const dernier = fil[fil.length - 1];
                  const extrait = dernier
                    ? (dernier.kind === "envoye" ? "Vous : " : "") + dernier.texte
                    : c.extrait;
                  return (
                    <li key={c.id} className="pm-dr pm-conv">
                      <button
                        type="button"
                        className="pm-conv-open"
                        onClick={() =>
                          void navigate({ to: "/espace/messages", hash: "fil-" + c.id })
                        }
                      >
                        <span
                          className="pm-avatar"
                          style={{
                            backgroundColor: COULEURS_AVATAR[idx % COULEURS_AVATAR.length],
                          }}
                        >
                          {estPersonnel ? "YR" : c.initiales}
                        </span>
                        <span className="pm-l">
                          <span className="pm-conv-head">
                            <b>{estPersonnel ? GESTIONNAIRE_PORTAIL.nom : c.nom}</b>
                            <small>{c.ilYa}</small>
                          </span>
                          <small>
                            {(estPersonnel ? "Gestionnaire" : c.badge || "Contact") +
                              " – " +
                              (estPersonnel ? GESTIONNAIRE_PORTAIL.nom : c.nom)}
                          </small>
                          <span className={"pm-excerpt block " + (c.nonLu ? "pm-unread" : "")}>
                            {extrait}
                          </span>
                          <span className="pm-status">
                            {(() => {
                              const sejours = session.reservationsDossier.filter((r) => {
                                if (r.statut === "Annulé" || !c.bienNom) return false;
                                return (
                                  session.biens.find((b) => b.id === r.bienId)?.nom === c.bienNom
                                );
                              });
                              if (sejours.length !== 1) return null;
                              const r = sejours[0];
                              if (!r) return null;
                              const d = new Date();
                              const jour =
                                d.getFullYear() +
                                "-" +
                                String(d.getMonth() + 1).padStart(2, "0") +
                                "-" +
                                String(d.getDate()).padStart(2, "0");
                              const label =
                                jour < r.arrivee.slice(0, 10)
                                  ? "À venir"
                                  : jour <= r.depart.slice(0, 10)
                                    ? "En cours"
                                    : "Terminé";
                              return (
                                <span
                                  className={
                                    "pm-st " +
                                    (label === "Terminé"
                                      ? "pm-ok"
                                      : label === "À venir"
                                        ? "pm-w"
                                        : "")
                                  }
                                  title="Statut du séjour associé"
                                >
                                  {label}
                                </span>
                              );
                            })()}
                            {c.nonLu && (
                              <span className="pm-badge" aria-label="Non lu">
                                1
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="pm-more"
                        aria-label="Options de la conversation"
                        aria-expanded={menu === c.id}
                        onClick={() => setMenu(menu === c.id ? null : c.id)}
                      >
                        <EllipsisVertical />
                      </button>
                      {menu === c.id && (
                        <div className="pm-menu">
                          <button
                            type="button"
                            onClick={() =>
                              void navigate({ to: "/espace/messages", hash: "fil-" + c.id })
                            }
                          >
                            Ouvrir la conversation
                          </button>
                          {peutModifier(c) ? (
                            <>
                              {c.nonLu && (
                                <button
                                  type="button"
                                  disabled={enCours}
                                  onClick={() => void modifier([c], { nonLu: false })}
                                >
                                  Marquer comme lu
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={enCours}
                                onClick={() => void modifier([c], { archivee: !c.archivee })}
                              >
                                {c.archivee ? "Désarchiver" : "Archiver"}
                              </button>
                            </>
                          ) : (
                            <small>Modification non autorisée pour cette conversation.</small>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {visibles.length === 0 && (
          <div className="pm-empty">
            {archives ? "Aucune conversation archivée." : "Aucune conversation."}
          </div>
        )}
        <button
          type="button"
          className="pm-link"
          onClick={() => {
            setArchives(!archives);
            setMenu(null);
          }}
        >
          <Archive />
          {archives
            ? "Retour aux conversations"
            : "Archives" + (nbArchives ? " (" + nbArchives + ")" : "")}
        </button>
        {!archives && (
          <>
            {!personnel && (
              <button type="button" className="pm-link" onClick={creerFil}>
                Contacter le gestionnaire
              </button>
            )}
            <button
              type="button"
              className="pm-link"
              onClick={() => void navigate({ to: "/espace/messages", hash: "nouveau" })}
            >
              Nouveau contact
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Fil({ id }: { id: string }) {
  const navigate = useNavigate();
  const session = useSession();
  const auth = useAuth();
  const [texte, setTexte] = useState("");
  const conv = session.conversations.find((c) => c.id === id);
  const nom = conv?.nom ?? GESTIONNAIRE_PORTAIL.nom;
  const messages = useMemo(
    () => session.messagesFil.filter((m) => m.conversationId === id),
    [id, session.messagesFil],
  );
  return (
    <Ecran>
      <Entete
        titre={conv && filPersonnel([conv], auth) ? GESTIONNAIRE_PORTAIL.nom : nom}
        sousTitre={conv?.bienNom}
        surRetour={() => void navigate({ to: "/espace/messages" })}
      />
      <ul className="space-y-2">
        {messages.length === 0 && (
          <li className="rounded-2xl bg-white px-3 py-2 text-sm text-[#667085]">
            Fil avec {nom}. Écrivez le premier message.
          </li>
        )}
        {messages.map((m) => (
          <li
            key={m.id}
            className={`max-w-[85%] rounded-[12px] px-3 py-2 text-[14px] shadow-sm ${m.kind === "envoye" ? "ml-auto bg-[#d9fdd3] text-black" : "bg-white text-black"}`}
          >
            <p>{m.texte}</p>
            {m.heure && <p className="mt-1 text-[10px] opacity-70">{m.heure}</p>}
          </li>
        ))}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void (async () => {
            if (!texte.trim()) {
              toastErreur("Écrivez un message.");
              return;
            }
            const conversationId = conv?.id ?? id;
            if (!conv) {
              toastErreur("Ce fil n'est pas enregistré. Ouvrez le gestionnaire depuis la liste.");
              return;
            }
            const ok = await ajouterMessageFil({
              id: idNouveau("msg"),
              conversationId,
              kind: "envoye",
              texte: texte.trim(),
              heure: new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
            });
            if (!ok) {
              toastErreur("Le message n'a pas été enregistré.");
              return;
            }
            setTexte("");
            toastOk("Message envoyé.");
          })();
        }}
      >
        <input
          className={champClasse}
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          placeholder="Votre message"
          aria-label="Message"
        />
        <button
          type="submit"
          className="h-11 rounded-full bg-[#5090A8] px-4 text-xs font-semibold text-white"
        >
          Envoyer
        </button>
      </form>
    </Ecran>
  );
}

function NouveauContact() {
  const navigate = useNavigate();
  const session = useSession();
  const auth = useAuth();
  const [email, setEmail] = useState("");
  const [tel, setTel] = useState("");
  const [resultat, setResultat] = useState("");
  return (
    <Ecran>
      <Entete titre="Nouveau contact" surRetour={() => void navigate({ to: "/espace/messages" })} />
      <Carte className="space-y-3">
        <p className="text-xs leading-relaxed text-[#667085]">
          E-mail ou téléphone. S'il est déjà sur Hücasa, le profil arrive dans ses messages. Sinon
          un lien directionnel est préparé, sans envoi réel.
        </p>
        <input
          className={champClasse}
          value={email}
          placeholder="E-mail"
          onChange={(e) => setEmail(e.target.value)}
          aria-label="E-mail du contact"
        />
        <input
          className={champClasse}
          value={tel}
          placeholder="Téléphone"
          onChange={(e) => setTel(e.target.value)}
          aria-label="Téléphone du contact"
        />
        <Bouton
          onClick={() => {
            void (async () => {
              const cible = email.trim().toLowerCase();
              if (!cible && !tel.trim()) {
                toastErreur("Indiquez un e-mail ou un téléphone.");
                return;
              }
              const connu =
                session.membres.some((m) => m.email?.toLowerCase() === cible) ||
                session.prestataires.some((p) => p.email.toLowerCase() === cible) ||
                cible === GESTIONNAIRE_PORTAIL.email;
              const nom = cible || tel.trim();
              const lien = `https://hucasa.fr/invitation?de=${encodeURIComponent(auth?.email ?? "portail")}`;
              const extrait = connu
                ? "Profil partagé dans la messagerie."
                : "Lien directionnel préparé, sans envoi réel.";
              const conversationId = ouvrirConversationProspect({
                nom,
                extrait,
                type: "voyageur",
                assigne: auth?.email,
              });
              const ok = await ajouterMessageFil({
                id: idNouveau("msg"),
                conversationId,
                kind: "envoye",
                texte: connu
                  ? `Profil partagé avec ${nom}.`
                  : `Lien directionnel pour ${nom} : ${lien}`,
                heure: new Date().toLocaleTimeString("fr-FR", {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              });
              if (!ok) {
                toastErreur("Le contact n'a pas été enregistré.");
                return;
              }
              if (connu) {
                setResultat("Contact déjà sur Hücasa : le profil est dans la messagerie.");
                toastOk("Contact trouvé sur la plateforme.");
                return;
              }
              setResultat(`Lien directionnel (non envoyé) : ${lien}`);
              void navigator.clipboard?.writeText(lien).catch(() => {});
              toastOk("Lien préparé et copié. Aucun SMS ni e-mail n'est parti.");
            })();
          }}
        >
          Préparer le contact
        </Bouton>
        {resultat && <p className="break-all text-xs text-[#344054]">{resultat}</p>}
      </Carte>
    </Ecran>
  );
}
