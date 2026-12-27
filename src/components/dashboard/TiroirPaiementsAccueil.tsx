import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { useDroit } from "@/auth/auth-context";
import {
  ajouterMessageDash,
  ajouterNotif,
  definirRelanceLoyer,
  idNouveau,
  useSession,
  validerLoyer,
} from "@/data/session";
import type { LoyerMo1 } from "@/data/planning-mo1";
import { copierTexte, toastOk } from "@/lib/feedback";
import { messageRelancePaiement } from "@/lib/gestionnaire-planning";
import { syntheseLoyers } from "@/lib/kpi";
import { dateCourte } from "@/components/analyse/presentation";

const eur = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} €`;
const norme = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

export function TiroirPaiementsAccueil({
  onFermer,
  onOuvrirReservation,
}: {
  onFermer: () => void;
  onOuvrirReservation: (id: string) => void;
}) {
  const session = useSession();
  const navigate = useNavigate();
  const voirFinances = useDroit("voir-finances");
  const peutFinances = useDroit("mod-finances");
  const peutMessages = useDroit("messagerie");
  const peutDossier = useDroit("voir-reservations");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFermer();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onFermer]);

  if (!voirFinances) return null;

  const loyers = session.loyers.filter((l) => !l.valide);
  const total = syntheseLoyers(session.loyers).impaye;

  const reservationDe = (l: LoyerMo1) => {
    if (l.reservationId) return session.reservationsDossier.find((r) => r.id === l.reservationId);
    const candidats = session.reservationsDossier.filter(
      (r) =>
        r.statut !== "Annulé" &&
        norme(r.occupant) === norme(l.locataire) &&
        norme(session.biens.find((b) => b.id === r.bienId)?.nom ?? "") === norme(l.bienNom),
    );
    return candidats.length === 1 ? candidats[0] : undefined;
  };

  const relancer = (l: LoyerMo1) => {
    const r = reservationDe(l);
    const href = r
      ? `/reservations?vue=liste&resa=${encodeURIComponent(r.id)}`
      : "/analyse?onglet=revenus#paiements-attente";
    const texte = messageRelancePaiement({
      locataire: l.locataire,
      montant: l.montant,
      bienNom: l.bienNom,
      echeance: l.echeance,
      lien: `${window.location.origin}${href}`,
    });
    if (peutFinances) definirRelanceLoyer(l.id, true);
    if (peutMessages) {
      ajouterMessageDash({
        id: idNouveau("msg"),
        canal: "occupants",
        auteur: "Relance",
        initiales: "RL",
        bienNom: l.bienNom,
        texte,
        ilYa: "à l'instant",
      });
      ajouterNotif({
        titre: "Relance de paiement",
        detail: `${l.locataire} · ${l.bienNom}`,
        href,
      });
    }
    toastOk("Relance enregistrée.");
    void copierTexte(texte, "Message copié pour le mail ou le SMS.");
  };

  const secondaire =
    "inline-flex min-h-[36px] items-center justify-center whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-3 py-1.5 text-[13px] font-bold text-[#151a33] hover:border-[#002fa7]";

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-[rgb(10_14_35/0.4)]"
      role="dialog"
      aria-modal="true"
      aria-label="Paiements en retard"
      onClick={onFermer}
    >
      <aside
        className="relative flex h-full w-full max-w-[470px] flex-col overflow-y-auto bg-white px-4 py-3.5 text-[15px] leading-[1.5] text-[#151a33] shadow-[-10px_0_30px_rgb(0_0_0/0.15)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <button
            type="button"
            onClick={onFermer}
            aria-label="Fermer"
            autoFocus
            className="absolute -right-1 -top-1 grid size-10 place-items-center rounded-[10px] bg-[#f6f7fb] text-[20px] leading-none text-[#151a33]"
          >
            ×
          </button>
          <h2 className="mb-1 pr-12 text-[22px] font-bold leading-[1.2]">Paiements en retard</h2>
        </div>
        <p className="m-0 text-[#646a8a]">
          Loyers en attente de paiement · {loyers.length} paiement{loyers.length > 1 ? "s" : ""} ·
          total {eur(total)}
        </p>
        <div className="mt-3.5 grid gap-2">
          {loyers.map((l) => {
            const r = reservationDe(l);
            return (
              <div
                key={l.id}
                data-loyer-id={l.id}
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#e3e6ef] px-3 py-2.5"
              >
                <div>
                  <b className="block text-sm">
                    {l.locataire} · {eur(l.montant)}
                  </b>
                  <small className="text-[13px] text-[#646a8a]">
                    {l.bienNom} ·{" "}
                    {r ? `arrivée ${dateCourte(r.arrivee)}` : `échéance ${l.echeance}`}
                    {l.relanceAuto ? " · relance enregistrée" : ""}
                  </small>
                </div>
                <div className="m-0 flex flex-wrap gap-2">
                  {peutFinances && (
                    <button
                      type="button"
                      className="inline-flex min-h-[36px] items-center justify-center whitespace-nowrap rounded-[10px] bg-[#002fa7] px-3 py-1.5 text-[13px] font-bold text-white hover:bg-[#002382]"
                      onClick={() => {
                        validerLoyer(l.id, { methode: "Manuel", reference: "" });
                        toastOk("Paiement enregistré.");
                      }}
                    >
                      Payé
                    </button>
                  )}
                  {(peutFinances || peutMessages) && (
                    <button type="button" className={secondaire} onClick={() => relancer(l)}>
                      Relancer
                    </button>
                  )}
                  {peutDossier && (
                    <button
                      type="button"
                      className={secondaire}
                      onClick={() => {
                        onFermer();
                        if (r) onOuvrirReservation(r.id);
                        else
                          void navigate({
                            to: "/analyse",
                            search: { onglet: "revenus" },
                            hash: "paiements-attente",
                          });
                      }}
                    >
                      Voir
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {loyers.length === 0 && (
            <p className="p-7 text-center text-[#646a8a]">Aucun paiement en retard.</p>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
