import { useCallback, useEffect, useState } from "react";
import { Info, Send, Share2, X } from "lucide-react";
import {
  chargerParrainage,
  definirParrain,
  enregistrerInvitation,
  type EtatParrainage,
} from "@/data/parrainage.functions";
import { copierTexte, toastErreur, toastOk } from "@/lib/feedback";
import {
  CLE_CODE_EN_ATTENTE,
  initiales,
  lienPersonnel,
  mailtoInvitation,
  messageInvitationParDefaut,
  MOIS_MAX,
  resumer,
  SEUIL_AMBASSADEUR,
  validerInvitation,
} from "@/lib/parrainage";
import { URL_SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

const carte = "rounded-2xl border border-[#e3e6ef] bg-white px-5 py-[18px]";
const mute = "text-[#646a8a]";
const btn =
  "inline-flex min-h-9 items-center gap-1.5 rounded-[10px] bg-[#002fa7] px-3.5 text-[13px] font-bold text-white hover:bg-[#002382] disabled:cursor-not-allowed disabled:opacity-50";
const btnGhost =
  "inline-flex min-h-9 items-center gap-1.5 rounded-[10px] border border-[#e3e6ef] bg-white px-3.5 text-[13px] font-bold text-[#151a33] hover:bg-[#eff1f7] disabled:cursor-not-allowed disabled:opacity-60";

const jour = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
};

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className={cn("mt-2 flex items-start gap-1.5 text-xs", mute)}>
      <Info className="mt-px size-3.5 flex-none" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** Maquette Claude, vue `parrainage`, branchée sur les données réelles du compte. */
export function ParrainageGestionnaire() {
  const [etat, setEtat] = useState<EtatParrainage | null>(null);
  const [origine, setOrigine] = useState(URL_SITE);
  const [saisie, setSaisie] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [modale, setModale] = useState(false);

  const recharger = useCallback(async () => {
    const r = await chargerParrainage();
    if (r.ok) setEtat(r.data);
    else
      setEtat({
        actif: false,
        code: null,
        peutGerer: false,
        parrain: null,
        filleuls: [],
        invitations: [],
      });
  }, []);

  useEffect(() => {
    setOrigine(window.location.origin);
    try {
      const enAttente = localStorage.getItem(CLE_CODE_EN_ATTENTE);
      if (enAttente) setSaisie(enAttente);
    } catch {
      /* stockage indisponible */
    }
    void recharger();
  }, [recharger]);

  const lien = lienPersonnel(origine, etat?.code ?? null);
  const r = resumer(etat?.filleuls.length ?? 0, 0, etat?.invitations.length ?? 0);
  const actif = Boolean(etat?.actif);

  async function partager() {
    try {
      if (navigator.share) {
        await navigator.share({
          title: "Hücasa",
          text: "Je gère mes locations avec Hücasa : inscris-toi avec mon lien de parrainage",
          url: lien,
        });
        return;
      }
    } catch {
      /* partage annulé : on copie */
    }
    await copierTexte(
      lien,
      "Lien copié : collez-le dans un message, un e-mail ou sur vos réseaux.",
    );
  }

  async function validerParrain() {
    if (!saisie.trim()) {
      toastErreur("Saisissez le code ou le lien de votre parrain.");
      return;
    }
    setEnvoi(true);
    try {
      const res = await definirParrain({ data: { saisie } });
      if (res.ok) {
        try {
          localStorage.removeItem(CLE_CODE_EN_ATTENTE);
        } catch {
          /* rien */
        }
        toastOk(`Parrain enregistré : ${res.parrain}. Ce parrainage est définitif.`);
        setSaisie("");
        await recharger();
      } else {
        toastErreur(res.message ?? "Enregistrement impossible pour le moment.");
      }
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1212px]">
      <div className="mb-4 mt-1 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-[clamp(26px,3vw,34px)] font-extrabold leading-[1.1] text-[#151a33]">
            Parrainage
          </h1>
          <p className={cn("mt-1 text-[15px]", mute)}>
            Recommandez Hücasa à un confrère ou à un propriétaire : 1 mois offert pour vous et pour
            votre filleul.
          </p>
        </div>
        <button type="button" className={btn} onClick={() => setModale(true)}>
          <Send className="size-4" aria-hidden /> Inviter un filleul
        </button>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-[1.25fr_1fr]">
        <section className={cn(carte, "lg:row-span-2")} aria-labelledby="pr-lien">
          <h3 id="pr-lien" className="m-0 mb-1 text-base font-bold">
            Votre lien de parrainage
          </h3>
          <p className={cn("text-sm", mute)}>
            Personnel : partagez-le par e-mail, message ou sur vos réseaux.
          </p>
          <div className="my-3 flex flex-wrap items-center gap-2">
            <code
              data-lien-parrainage=""
              className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-[#eff1f7] px-3 py-2 text-[13px]"
            >
              {lien}
            </code>
            <button
              type="button"
              className={btnGhost}
              onClick={() => void copierTexte(lien, "Lien de parrainage copié.")}
            >
              Copier
            </button>
            <button type="button" className={btn} onClick={() => void partager()}>
              <Share2 className="size-[15px]" aria-hidden /> Partager
            </button>
          </div>
          {etat && !actif ? (
            <Note>
              Le lien personnel (avec votre code) sera disponible prochainement ; ce lien général
              ouvre l’inscription avec le parrainage.
            </Note>
          ) : null}
          <div className="my-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl border border-[#e3e6ef] px-3.5 py-3">
              <small className={cn("block text-xs", mute)}>Pour vous</small>
              <b className="my-0.5 block text-xl text-[#002fa7]">1 mois offert</b>
              <span className={cn("block text-xs", mute)}>
                par filleul abonné · jusqu’à {MOIS_MAX} mois
              </span>
              <em className="mt-1.5 inline-block rounded-full bg-[#e6f4ea] px-2 py-0.5 text-[11px] font-bold not-italic text-[#1e7b3a]">
                +150 points fidélité
              </em>
            </div>
            <div className="rounded-xl border border-[#e3e6ef] px-3.5 py-3">
              <small className={cn("block text-xs", mute)}>Pour votre filleul</small>
              <b className="my-0.5 block text-xl text-[#002fa7]">1 mois offert</b>
              <span className={cn("block text-xs", mute)}>sur son premier forfait annuel</span>
            </div>
          </div>
          <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
            {[
              ["Partagez votre lien", "ou invitez directement par e-mail"],
              ["Il souscrit un forfait", "c’est seulement à ce moment qu’il devient votre filleul"],
              ["1 mois chacun", "crédité sur vos deux comptes après son premier paiement"],
            ].map(([t, s], i) => (
              <li key={t} className="flex items-start gap-3">
                <i className="grid size-[26px] flex-none place-items-center rounded-full border-2 border-[#1d2fa0] text-xs font-bold not-italic text-[#1d2fa0]">
                  {i + 1}
                </i>
                <div>
                  <b className="block text-sm">{t}</b>
                  <small className={cn("text-xs", mute)}>{s}</small>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={carte} aria-labelledby="pr-parrain">
          <h3 id="pr-parrain" className="m-0 mb-1 text-base font-bold">
            Mon parrain
          </h3>
          {etat?.parrain ? (
            <>
              <div className="flex items-center gap-2.5 py-2">
                <span className="grid size-[34px] flex-none place-items-center rounded-full bg-[#1d2fa0] text-xs font-bold text-white">
                  {initiales(etat.parrain.nom)}
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-sm">{etat.parrain.nom}</b>
                  <small className={cn("text-xs", mute)}>
                    parrain depuis le {jour(etat.parrain.depuis)}
                  </small>
                </div>
                <span className="rounded-full bg-[#e6f4ea] px-2 py-0.5 text-xs font-bold text-[#1e7b3a]">
                  Parrainage validé
                </span>
              </div>
              <Note>
                Votre compte a déjà été parrainé : un compte ne peut être parrainé qu’une seule
                fois, ce parrainage est définitif.
              </Note>
            </>
          ) : (
            <>
              <p className={cn("mb-2.5 mt-1 text-[13px]", mute)}>
                Vous avez été recommandé par un utilisateur Hücasa ? Saisissez son code de
                parrainage avant votre premier paiement.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  aria-label="Code ou lien de parrainage"
                  placeholder="Code ou lien de parrainage"
                  value={saisie}
                  disabled={!actif || !etat?.peutGerer || envoi}
                  onChange={(e) => setSaisie(e.target.value)}
                  className="min-h-9 min-w-0 flex-1 rounded-[10px] border border-[#e3e6ef] px-3 text-sm disabled:bg-[#f6f7fb]"
                />
                <button
                  type="button"
                  className={btn}
                  disabled={!actif || !etat?.peutGerer || envoi}
                  onClick={() => void validerParrain()}
                >
                  Valider
                </button>
              </div>
              <Note>
                {!etat
                  ? "Chargement…"
                  : !actif
                    ? "La saisie du code de parrain sera ouverte prochainement."
                    : !etat.peutGerer
                      ? "Seul un responsable du compte peut enregistrer le parrain."
                      : "Un compte ne peut être parrainé qu’une seule fois."}
              </Note>
            </>
          )}
          <div className="mt-3.5 grid grid-cols-3 gap-2" aria-label="Compteurs du parrainage">
            <div className="rounded-[10px] border border-[#e3e6ef] px-2.5 py-2">
              <small className={cn("block text-[11px]", mute)}>Mois gagnés</small>
              <b className="text-lg">
                {r.moisGagnes} / {MOIS_MAX}
              </b>
            </div>
            <div className="rounded-[10px] border border-[#e3e6ef] px-2.5 py-2">
              <small className={cn("block text-[11px]", mute)}>Filleuls abonnés</small>
              <b className="text-lg">{r.filleulsAbonnes}</b>
            </div>
            <div className="rounded-[10px] border border-[#e3e6ef] px-2.5 py-2">
              <small className={cn("block text-[11px]", mute)}>Invitations en cours</small>
              <b className="text-lg">{r.invitations}</b>
            </div>
          </div>
        </section>

        <section className={carte} aria-labelledby="pr-filleuls">
          <h3 id="pr-filleuls" className="m-0 mb-1 text-base font-bold">
            Vos filleuls{" "}
            <span className={cn("text-[13px] font-medium", mute)}>· abonnés à un forfait</span>
          </h3>
          {etat?.filleuls.length ? (
            etat.filleuls.map((f) => (
              <div
                key={`${f.nom}-${f.depuis}`}
                className="flex items-center gap-2.5 border-b border-[#e3e6ef] py-2 last:border-b-0"
              >
                <span className="grid size-[34px] flex-none place-items-center rounded-full bg-[#1d2fa0] text-xs font-bold text-white">
                  {initiales(f.nom)}
                </span>
                <div className="min-w-0 flex-1">
                  <b className="block text-sm">{f.nom}</b>
                  <small className={cn("text-xs", mute)}>inscrit le {jour(f.depuis)}</small>
                </div>
                <span className="rounded-full bg-[#e8eefc] px-2 py-0.5 text-xs font-bold text-[#1d2fa0]">
                  Inscrit · sans forfait
                </span>
              </div>
            ))
          ) : (
            <p className={cn("mt-1.5 text-[13px]", mute)}>
              Aucun filleul pour le moment. Une personne invitée devient votre filleul dès qu’elle
              souscrit un forfait.
            </p>
          )}
          {etat?.invitations.length ? (
            <>
              <h4 className="mb-1 mt-3 text-sm font-bold">
                Invitations envoyées{" "}
                <span className={cn("font-medium", mute)}>· pas encore filleuls</span>
              </h4>
              {etat.invitations.map((i) => (
                <div
                  key={i.email}
                  className="flex items-center gap-2.5 border-b border-[#e3e6ef] py-2 last:border-b-0"
                >
                  <span className="grid size-[34px] flex-none place-items-center rounded-full bg-[#eef1f7] text-xs font-bold text-[#5b6687]">
                    {initiales(i.nom)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block text-sm">{i.nom}</b>
                    <small className={cn("break-all text-xs", mute)}>
                      {i.email} · invité le {jour(i.le)}
                    </small>
                  </div>
                  <span className="rounded-full bg-[#fff4d6] px-2 py-0.5 text-xs font-bold text-[#8a5a00]">
                    Invité
                  </span>
                </div>
              ))}
            </>
          ) : null}
        </section>

        <section className={cn(carte, "lg:col-span-2")} aria-labelledby="pr-amb">
          <div className="flex flex-wrap items-center gap-3.5">
            <span
              className="grid size-[46px] flex-none place-items-center rounded-xl border-2 border-[#c99a1c] text-[22px] text-[#c99a1c]"
              aria-hidden
            >
              ★
            </span>
            <div className="min-w-[200px] flex-1">
              <h3 id="pr-amb" className="m-0 text-base font-bold">
                Devenir ambassadeur
              </h3>
              <p className={cn("mt-0.5 text-[13px]", mute)}>
                Au-delà de {SEUIL_AMBASSADEUR} filleuls abonnés, rejoignez le programme Ambassadeur
                et ses avantages dédiés.
              </p>
            </div>
            <button type="button" className={btnGhost} disabled>
              Encore {r.ambassadeurRestant} filleul{r.ambassadeurRestant > 1 ? "s" : ""}
            </button>
          </div>
          <div className="mb-1 mt-3 h-2 overflow-hidden rounded-md bg-[#eff1f7]" aria-hidden>
            <i
              className="block h-full bg-[#1d2fa0]"
              style={{ width: `${Math.min(100, r.filleulsAbonnes * 10)}%` }}
            />
          </div>
          <small className={cn("text-xs", mute)}>
            {r.filleulsAbonnes} / {SEUIL_AMBASSADEUR} filleuls abonnés
          </small>
          <div className="mt-3.5 grid grid-cols-2 gap-2.5 lg:grid-cols-5">
            {[
              [
                "Mois offerts sans plafond",
                "1 mois par filleul abonné, au-delà des 4 mois du parrainage classique",
              ],
              [
                "Points de parrainage doublés",
                "+300 points par filleul abonné dans le programme de fidélité",
              ],
              [
                "Badge Ambassadeur",
                "Visible sur votre profil, vos annonces et auprès des prestataires",
              ],
              ["Kit de communication", "Lien personnalisé, QR code et supports à votre image"],
              [
                "Club ambassadeurs",
                "Événements, rencontres avec l’équipe et accès aux nouveautés en avant-première",
              ],
            ].map(([t, s]) => (
              <div key={t} className="rounded-xl border border-[#e3e6ef] px-3 py-2.5">
                <b className="block text-[13px]">{t}</b>
                <small className={cn("text-xs", mute)}>{s}</small>
              </div>
            ))}
          </div>
        </section>

        <section className={cn(carte, "lg:col-span-2")} aria-labelledby="pr-cg">
          <h3 id="pr-cg" className="m-0 mb-1 text-base font-bold">
            Conditions du parrainage, en bref
          </h3>
          <ul className={cn("mt-2 list-disc pl-[18px] text-[13px] lg:columns-2 lg:gap-7", mute)}>
            {[
              [
                "Un seul parrain par compte.",
                "Un utilisateur ne peut être parrainé qu’une seule fois, avant son premier paiement ; le parrainage est ensuite définitif.",
              ],
              [
                "Filleul = abonné.",
                "Une personne invitée n’est enregistrée comme filleul que lorsqu’elle souscrit un forfait Hücasa (Solo, Pro ou Agence).",
              ],
              [
                "Récompense après paiement.",
                "Le mois offert et les points fidélité sont crédités après le premier paiement du filleul ; ils sont retirés en cas de remboursement ou de résiliation dans les 14 jours.",
              ],
              [
                "Plafond.",
                `${MOIS_MAX} mois offerts cumulables pour le parrain, sans plafond pour les ambassadeurs (au-delà de 10 filleuls abonnés).`,
              ],
              [
                "Pas d’auto-parrainage.",
                "Parrainer son propre compte, un compte de la même société ou un doublon n’ouvre droit à aucune récompense.",
              ],
              [
                "Non convertible.",
                "Les mois offerts et les points ne sont ni échangeables contre de l’argent ni transférables.",
              ],
            ].map(([t, s]) => (
              <li key={t} className="mb-1.5 break-inside-avoid">
                <b className="text-[#151a33]">{t}</b> {s}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {modale ? (
        <ModaleInvitation
          lien={lien}
          actif={actif}
          onFermer={() => setModale(false)}
          onEnregistre={() => void recharger()}
        />
      ) : null}
    </div>
  );
}

function ModaleInvitation({
  lien,
  actif,
  onFermer,
  onEnregistre,
}: {
  lien: string;
  actif: boolean;
  onFermer: () => void;
  onEnregistre: () => void;
}) {
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState(() => messageInvitationParDefaut(lien));
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === "Escape" && onFermer();
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [onFermer]);

  async function envoyer(e: React.FormEvent) {
    e.preventDefault();
    const err = validerInvitation(nom, email);
    setErreur(err);
    if (err) return;
    if (actif) {
      const r = await enregistrerInvitation({ data: { nom, email } });
      if (!r.ok && r.raison === "message") {
        setErreur(r.message ?? "Invitation impossible.");
        return;
      }
      if (r.ok) onEnregistre();
    }
    window.location.href = mailtoInvitation(email, message);
    toastOk("Votre messagerie s’ouvre avec l’invitation prête à envoyer.");
    onFermer();
  }

  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-center bg-[rgba(10,14,35,.55)] p-4"
      onClick={onFermer}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pr-modale"
        className="relative w-full max-w-[560px] rounded-2xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Fermer"
          className="absolute right-3 top-3 grid size-9 place-items-center rounded-lg hover:bg-[#eff1f7]"
          onClick={onFermer}
        >
          <X className="size-4" />
        </button>
        <h2 id="pr-modale" className="m-0 text-xl font-extrabold">
          Proposez votre filleul
        </h2>
        <p className={cn("text-sm", mute)}>
          Votre messagerie s’ouvre avec votre lien de parrainage et votre message : c’est vous qui
          envoyez l’e-mail.
        </p>
        <form noValidate className="mt-3 grid gap-3" onSubmit={(e) => void envoyer(e)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold">
              Prénom et nom
              <input
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ex. Marie Dupont"
                className="min-h-10 rounded-[10px] border border-[#e3e6ef] px-3 font-normal"
              />
            </label>
            <label className="grid gap-1 text-sm font-semibold">
              E-mail
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="marie@exemple.fr"
                className="min-h-10 rounded-[10px] border border-[#e3e6ef] px-3 font-normal"
              />
            </label>
          </div>
          <label className="grid gap-1 text-sm font-semibold">
            Message
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="rounded-[10px] border border-[#e3e6ef] px-3 py-2 font-normal"
            />
          </label>
          {erreur ? (
            <p role="alert" className="text-sm font-semibold text-[#b42318]">
              {erreur}
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={onFermer}>
              Annuler
            </button>
            <button type="submit" className={btn}>
              <Send className="size-4" aria-hidden /> Préparer l’e-mail
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
