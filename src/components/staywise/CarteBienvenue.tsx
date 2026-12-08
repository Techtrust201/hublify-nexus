import { Link } from "@tanstack/react-router";
import { estMotifOuverture } from "@/lib/blocage-motif";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth, useDroit } from "@/auth/auth-context";
import { useFichesLieu } from "@/data/patrimoine-fiche";
import { parcoursInitiaux } from "@/data/messagerie-auto";
import { useReglagesMessagerie } from "@/components/messagerie/useReglagesMessagerie";
import { useSession, useSessionChargee } from "@/data/session";
import { listerEquipe } from "@/lib/auth.functions";

const ETAPES = [
  { id: "logement", titre: "Ajouter votre premier logement", action: "Ajouter" },
  { id: "periode", titre: "Définir la période de location", action: "Définir" },
  { id: "canaux", titre: "Connecter vos canaux de réservation", action: "Connecter" },
  { id: "messages", titre: "Configurer vos messages automatiques", action: "Configurer" },
  { id: "equipe", titre: "Inviter un team mate", action: "Inviter" },
  { id: "reservation", titre: "Créer votre première réservation", action: "Créer" },
] as const;

const BOUTON =
  "inline-flex h-8 items-center rounded-[10px] bg-[#1d2fa0] px-3 text-sm font-bold text-white hover:bg-[#2c45d1]";

function ActionEtape({
  id,
  libelle,
  onDefinirPeriode,
}: {
  id: (typeof ETAPES)[number]["id"];
  libelle: string;
  onDefinirPeriode: () => void;
}) {
  if (id === "periode") {
    return (
      <button type="button" onClick={onDefinirPeriode} className={BOUTON}>
        {libelle}
      </button>
    );
  }
  if (id === "messages") {
    return (
      <Link to="/messagerie" search={{ vue: "automatiques" }} className={BOUTON}>
        {libelle}
      </Link>
    );
  }
  if (id === "equipe") {
    return (
      <Link to="/team" className={BOUTON}>
        {libelle}
      </Link>
    );
  }
  if (id === "reservation") {
    return (
      <Link to="/reservations/nouveau" className={BOUTON}>
        {libelle}
      </Link>
    );
  }
  return (
    <Link to="/patrimoines" className={BOUTON}>
      {libelle}
    </Link>
  );
}

function cleMasquage(userId: string) {
  return `hublify.bienvenue.masquee.${userId}`;
}

export function reafficherCarteBienvenue(userId: string) {
  try {
    localStorage.removeItem(cleMasquage(userId));
  } catch {
    /* navigation privée */
  }
}

function messagesConfigures(
  parcours: {
    id: string;
    actif: boolean;
    types: { id: string; actif: boolean; modele: string }[];
  }[],
) {
  return JSON.stringify(parcours) !== JSON.stringify(parcoursInitiaux());
}

export function CarteBienvenue({ onDefinirPeriode }: { onDefinirPeriode: () => void }) {
  const auth = useAuth();
  const peutEquipe = useDroit("gerer-equipe");
  const session = useSession();
  const chargee = useSessionChargee();
  const { fiches } = useFichesLieu();
  const [reglages] = useReglagesMessagerie();
  const userId = auth?.userId ?? "session";
  const [masquee, setMasquee] = useState(false);
  const [coequipiers, setCoequipiers] = useState(0);

  useEffect(() => {
    try {
      setMasquee(localStorage.getItem(cleMasquage(userId)) === "1");
    } catch {
      setMasquee(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!peutEquipe) return;
    let actif = true;
    void listerEquipe()
      .then((liste) => {
        if (actif) setCoequipiers(liste.filter((m) => m.id !== userId).length);
      })
      .catch(() => {
        if (actif) setCoequipiers(0);
      });
    return () => {
      actif = false;
    };
  }, [peutEquipe, userId]);

  if (!chargee || masquee) return null;

  const periodeFaite = session.datesBloquees.some((d) => estMotifOuverture(d.motif ?? ""));
  const canalFait =
    Object.values(fiches).some((f) => f.ota != null) ||
    session.reservationsDossier.some((r) => r.plateforme !== "Direct");
  const faites = {
    logement: session.biens.length > 0,
    periode: periodeFaite,
    canaux: canalFait,
    messages: messagesConfigures(reglages.parcours),
    equipe: coequipiers > 0,
    reservation: session.reservationsDossier.length > 0,
  };
  const compte = ETAPES.filter((e) => faites[e.id]).length;

  return (
    <section
      aria-label="Bienvenue sur Hüblify"
      className="mt-4 rounded-2xl border border-[#e3e6ef] bg-white p-5 shadow-[0_8px_24px_rgba(20,30,80,0.06)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-[#151a33]">Bienvenue sur Hüblify</h2>
          <p className="mt-1 text-sm text-[#646a8a]">
            Votre compte est prêt. Suivez ces étapes pour démarrer · {compte}/6 terminées
          </p>
        </div>
        <button
          type="button"
          className="shrink-0 text-sm font-bold text-[#1d2fa0]"
          onClick={() => {
            setMasquee(true);
            try {
              localStorage.setItem(cleMasquage(userId), "1");
            } catch {
              /* navigation privée */
            }
          }}
        >
          Masquer
        </button>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#eff1f7]" aria-hidden>
        <div
          className="h-full rounded-full bg-[#1d2fa0]"
          style={{ width: `${(compte / 6) * 100}%` }}
        />
      </div>
      <ol className="mt-3 divide-y divide-[#e3e6ef]">
        {ETAPES.map((etape, index) => {
          const fait = faites[etape.id];
          return (
            <li key={etape.id} className="flex items-center gap-3 py-2.5">
              {fait ? (
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#e3f6e7] text-[#1d7a3a]">
                  <Check className="size-4" aria-hidden />
                </span>
              ) : (
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-[#e3e6ef] text-sm font-bold text-[#1d2fa0]">
                  {index + 1}
                </span>
              )}
              <span
                className={
                  fait
                    ? "min-w-0 flex-1 text-sm text-[#646a8a]"
                    : "min-w-0 flex-1 text-sm font-semibold text-[#151a33]"
                }
              >
                {etape.titre}
              </span>
              {fait ? (
                <span className="text-sm font-semibold text-[#1d7a3a]">Terminé</span>
              ) : (
                <ActionEtape
                  id={etape.id}
                  libelle={etape.action}
                  onDefinirPeriode={onDefinirPeriode}
                />
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
