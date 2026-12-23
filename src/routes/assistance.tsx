import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/auth/auth-context";
import { AppShell } from "@/components/layout/AppShell";
import {
  FAQ_ASSISTANCE,
  filtrerFaqAssistance,
  validerFormulaireAssistance,
  type ErreursFormulaireAssistance,
  type IconeFaq,
} from "@/data/faq-assistance";
import { ajouterMessageDash, ajouterNotif, idNouveau } from "@/data/session";
import { toastErreur, toastOk } from "@/lib/feedback";

export const Route = createFileRoute("/assistance")({
  head: () => ({
    meta: [
      { title: "Contact 24/24h — Hücasa" },
      {
        name: "description",
        content: "Trouvez une solution rapide, ou contactez l’équipe Hücasa à tout moment.",
      },
    ],
  }),
  component: PageAssistance,
});

type NomIconeAide = IconeFaq | "search" | "mail" | "phone";

function IconeAide({ nom, className }: { nom: NomIconeAide; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {nom === "search" && (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </>
      )}
      {nom === "cal" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M3 10h18M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2" />
        </>
      )}
      {nom === "doc" && <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" />}
      {nom === "tool" && (
        <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z" />
      )}
      {nom === "home" && <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />}
      {nom === "user" && (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        </>
      )}
      {nom === "mail" && (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M3 7l9 6 9-6" />
        </>
      )}
      {nom === "phone" && (
        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
      )}
    </svg>
  );
}

function PageAssistance() {
  const auth = useAuth();
  const [requete, setRequete] = useState("");
  const [categorieActive, setCategorieActive] = useState<string | null>(null);
  const [ouvertParCle, setOuvertParCle] = useState<Record<string, boolean>>({});

  const [sujet, setSujet] = useState("");
  const [message, setMessage] = useState("");
  const [envoye, setEnvoye] = useState(false);
  const [erreurs, setErreurs] = useState<ErreursFormulaireAssistance>({});
  const [pret, setPret] = useState(false);

  useEffect(() => {
    setPret(true);
  }, []);

  const q = requete.toLowerCase();
  const categoriesFiltrees = filtrerFaqAssistance(requete, categorieActive);
  const mailtoHref =
    "mailto:support@hucasa.com?subject=" + encodeURIComponent("Demande d’aide – Hücasa");

  return (
    <AppShell
      titre="Contact 24/24h"
      sousTitre="Trouvez une solution rapide, ou contactez l’équipe Hücasa à tout moment."
    >
      <div className="mb-[14px] mt-[6px] flex items-center gap-[10px] rounded-[14px] border-[1.5px] border-[#e3e6ef] bg-white px-[14px] py-[10px]">
        <IconeAide nom="search" className="h-5 w-5 shrink-0 text-[#151a33]" />
        <input
          id="fq"
          type="text"
          value={requete}
          onChange={(e) => {
            setRequete(e.target.value);
            setOuvertParCle({});
          }}
          placeholder="Décrivez votre problème (ex. réservation, remboursement, bail…)"
          aria-label="Rechercher dans l’aide"
          className="min-w-0 flex-1 border-0 bg-transparent text-[15px] leading-[1.5] text-[#151a33] outline-none placeholder:text-[#646a8a]"
        />
      </div>

      <div className="mb-4 grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-[10px]">
        {FAQ_ASSISTANCE.map((cat) => {
          const active = categorieActive === cat.titre;
          const n = cat.questions.length;
          return (
            <button
              key={cat.titre}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setCategorieActive((cur) => (cur === cat.titre ? null : cat.titre));
                setOuvertParCle({});
              }}
              className={
                active
                  ? "flex cursor-pointer items-center gap-3 rounded-[14px] border-[1.5px] border-[#002fa7] bg-[#f3f6ff] px-[14px] py-3 text-left text-[#151a33]"
                  : "flex cursor-pointer items-center gap-3 rounded-[14px] border-[1.5px] border-[#e3e6ef] bg-white px-[14px] py-3 text-left text-[#151a33] transition-colors hover:border-[#c8d0e5]"
              }
            >
              <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[10px] bg-[#e3e9f8] text-[#002fa7]">
                <IconeAide nom={cat.icone} className="h-[19px] w-[19px]" />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block text-[14.5px] font-bold leading-[1.35] tracking-[-0.01em] text-[#151a33]">
                  {cat.titre}
                </b>
                <small className="block text-[12px] leading-[1.4] text-[#646a8a]">
                  {n} solution{n > 1 ? "s" : ""} rapide{n > 1 ? "s" : ""}
                </small>
              </div>
              <span className="shrink-0 text-[15px] text-[#646a8a]" aria-hidden="true">
                ›
              </span>
            </button>
          );
        })}
      </div>

      {categoriesFiltrees.length > 0 ? (
        categoriesFiltrees.map((cat) => (
          <div key={cat.titre} className="mb-[14px]">
            <h3 className="mb-[6px] mt-0 text-[15px] font-bold leading-[1.4] text-[#151a33]">
              {cat.titre}
            </h3>
            {cat.questions.map((item, j) => {
              const cle = `${cat.titre}::${item.question}`;
              const ouvert =
                ouvertParCle[cle] ?? Boolean(q || (categorieActive === cat.titre && j === 0));
              return (
                <details
                  key={cle}
                  open={ouvert}
                  className="mb-[6px] rounded-[12px] border border-[#e3e6ef] bg-white px-[14px] py-[10px]"
                >
                  <summary
                    onClick={(e) => {
                      e.preventDefault();
                      setOuvertParCle((prev) => ({ ...prev, [cle]: !ouvert }));
                    }}
                    className="cursor-pointer text-[15px] font-semibold leading-[1.5] text-[#151a33]"
                  >
                    {item.question}
                  </summary>
                  <p className="mb-0 mt-2 text-[15px] leading-[1.5] text-[#646a8a]">
                    {item.reponse}
                  </p>
                </details>
              );
            })}
          </div>
        ))
      ) : (
        <p className="py-7 text-center text-[15px] text-[#646a8a]">
          Aucune réponse trouvée : écrivez-nous, nous répondons en moins d’une heure.
        </p>
      )}

      <div className="mt-[10px] flex flex-wrap items-center justify-between gap-4 rounded-[16px] bg-[#002fa7] px-[22px] py-[18px] text-white">
        <div>
          <h3 className="m-0 text-[17.5px] font-bold leading-[1.3] text-white">
            Toujours besoin d’aide ?
          </h3>
          <p className="mb-0 mt-1 text-[15px] leading-[1.5] text-[#dfe8ff]">
            L’équipe Hücasa répond 7 jours sur 7, en moins d’une heure en journée.
          </p>
        </div>
        <div className="flex flex-wrap gap-[10px]">
          <a
            href={mailtoHref}
            className="inline-flex min-h-[44px] items-center gap-[6px] whitespace-nowrap rounded-[10px] border border-white bg-white px-4 py-[10px] text-[15px] font-bold text-[#002fa7] no-underline transition-opacity hover:opacity-95"
          >
            <IconeAide nom="mail" className="h-4 w-4 shrink-0" />
            support@hucasa.com
          </a>
          <a
            href="tel:+33493000000"
            className="inline-flex min-h-[44px] items-center gap-[6px] whitespace-nowrap rounded-[10px] border border-white bg-transparent px-4 py-[10px] text-[15px] font-bold text-white no-underline transition-colors hover:bg-white/10"
          >
            <IconeAide nom="phone" className="h-4 w-4 shrink-0" />
            Urgence 24/24 : 04 93 00 00 00
          </a>
        </div>
      </div>

      <section id="formulaire-assistance" className="mt-4">
        <form
          data-pret={pret ? "oui" : "non"}
          className="space-y-3 rounded-[16px] border border-[#e3e6ef] bg-white p-5"
          onSubmit={(e) => {
            e.preventDefault();
            const suivant = validerFormulaireAssistance(sujet, message);
            setErreurs(suivant);
            if (suivant.sujet || suivant.message) {
              toastErreur("Indiquez un sujet et un message.");
              return;
            }
            const titre = sujet.trim();
            const texte = message.trim();
            const auteur = auth ? `${auth.prenom} ${auth.nom}` : "Gestionnaire";
            ajouterMessageDash({
              id: idNouveau("msg"),
              canal: "team",
              auteur,
              initiales: auth?.initiales ?? "??",
              texte: `${titre} — ${texte}`,
              ilYa: "à l'instant",
            });
            ajouterNotif({
              titre: "Demande d'assistance",
              detail: titre,
              href: "/assistance",
            });
            setEnvoye(true);
            setSujet("");
            setMessage("");
            toastOk("Message transmis à l'équipe.");
          }}
        >
          <div>
            <h3 className="m-0 text-[15px] font-bold text-[#151a33]">
              Écrire directement à l’équipe
            </h3>
            <p className="mb-0 mt-1 text-[13px] text-[#646a8a]">
              Un message suffit. Il reste dans la messagerie de l’équipe.
            </p>
          </div>
          <label className="block text-sm font-medium text-[#151a33]">
            Sujet
            <input
              value={sujet}
              onChange={(e) => setSujet(e.target.value)}
              aria-invalid={Boolean(erreurs.sujet)}
              aria-describedby={erreurs.sujet ? "erreur-sujet" : undefined}
              className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3.5 text-sm font-normal text-[#151a33] outline-none focus:border-[#002fa7]"
            />
            {erreurs.sujet && (
              <span id="erreur-sujet" role="alert" className="mt-1 block text-sm text-red-700">
                {erreurs.sujet}
              </span>
            )}
          </label>
          <label className="block text-sm font-medium text-[#151a33]">
            Message
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              aria-invalid={Boolean(erreurs.message)}
              aria-describedby={erreurs.message ? "erreur-message" : undefined}
              rows={4}
              className="mt-1 w-full rounded-[12px] border border-[#e3e6ef] bg-white px-3.5 py-2.5 text-sm font-normal text-[#151a33] outline-none focus:border-[#002fa7]"
            />
            {erreurs.message && (
              <span id="erreur-message" role="alert" className="mt-1 block text-sm text-red-700">
                {erreurs.message}
              </span>
            )}
          </label>
          <button
            type="submit"
            className="inline-flex min-h-[44px] cursor-pointer items-center rounded-[10px] bg-[#002fa7] px-5 text-sm font-bold text-white transition-opacity hover:opacity-95"
          >
            Envoyer à l'assistance
          </button>
          {envoye && (
            <p className="text-sm text-[#646a8a]" role="status">
              Demande enregistrée. Elle apparaît dans Les Messages, onglet Team mate.
            </p>
          )}
        </form>
      </section>
    </AppShell>
  );
}
