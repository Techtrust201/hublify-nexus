import { Link } from "@tanstack/react-router";
import { estMotifOuverture } from "@/lib/blocage-motif";
import { useEffect, useState } from "react";
import { useAuth, useDroit } from "@/auth/auth-context";
import { useFichesLieu } from "@/data/patrimoine-fiche";
import { parcoursInitiaux } from "@/data/messagerie-auto";
import { useReglagesMessagerie } from "@/components/messagerie/useReglagesMessagerie";
import { useSession, useSessionChargee } from "@/data/session";
import { listerEquipe } from "@/lib/auth.functions";

/** Étapes, textes et libellés de boutons de la maquette (onbHTML). */
const ETAPES = [
  {
    id: "logement",
    titre: "Ajouter votre premier logement",
    detail: "Adresse, composition, couchages, photos et paramétrage location saisonnière ou bail.",
    action: "Ajouter",
  },
  {
    id: "periode",
    titre: "Définir la période de location",
    detail: "Indiquez pour chaque logement les dates ouvertes en location saisonnière ou en bail.",
    action: "Définir",
  },
  {
    id: "canaux",
    titre: "Connecter vos canaux de réservation",
    detail: "Synchronisez Airbnb, Booking ou Expedia depuis la fiche du logement.",
    action: "Patrimoine",
  },
  {
    id: "messages",
    titre: "Configurer vos messages automatiques",
    detail: "Rattachez l’automatisation standard à vos logements.",
    action: "Configurer",
  },
  {
    id: "equipe",
    titre: "Inviter un team mate",
    detail: "Partagez le planning et les missions avec votre équipe.",
    action: "Inviter",
  },
  {
    id: "reservation",
    titre: "Créer votre première réservation",
    detail: "Séjour courte durée ou bail, depuis le planning ou le bouton « Nouvelle action ».",
    action: "Créer",
  },
] as const;

/** .btn.sm de la maquette : 34 px de haut, 6 px × 10 px, 13 px gras, rayon 10 px, #002fa7. */
const BOUTON =
  "inline-flex min-h-[34px] items-center whitespace-nowrap rounded-[10px] bg-[#002fa7] px-2.5 py-1.5 text-[13px] font-bold text-white";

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
      aria-label="Bienvenue sur Hücasa"
      className="mb-[18px] rounded-2xl border border-[#e3e6ef] bg-white px-5 py-[18px]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="m-0 text-[22px] font-bold leading-[1.2] text-[#151a33]">
            Bienvenue sur Hücasa
          </h2>
          <p className="mt-1 text-[15px] leading-[1.5] text-[#646a8a]">
            Votre compte est prêt. Suivez ces étapes pour démarrer · {compte}/{ETAPES.length}{" "}
            terminée{compte > 1 ? "s" : ""}
          </p>
        </div>
        <button
          type="button"
          className="shrink-0 whitespace-nowrap p-1.5 text-[13px] font-bold text-[#002fa7]"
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
      <div className="mb-3.5 mt-3 h-1.5 overflow-hidden rounded-md bg-[#e3e6ef]" aria-hidden>
        <div
          className="h-full bg-[#002fa7]"
          style={{ width: String((compte / ETAPES.length) * 100) + "%" }}
        />
      </div>
      <ol className="grid gap-2">
        {ETAPES.map((etape, index) => {
          const fait = faites[etape.id];
          return (
            <li
              key={etape.id}
              className={
                "flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#e3e6ef] px-3 py-2.5" +
                (fait ? " opacity-60" : "")
              }
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={
                    "grid size-[26px] shrink-0 place-items-center rounded-full text-[13px] font-bold " +
                    (fait ? "bg-[#1f9d55] text-white" : "bg-[#e3e6ef] text-[#151a33]")
                  }
                >
                  {fait ? "✓" : index + 1}
                </span>
                <div className="min-w-0">
                  <b className="block text-sm font-bold text-[#151a33]">{etape.titre}</b>
                  <small className="block text-[13px] text-[#646a8a]">{etape.detail}</small>
                </div>
              </div>
              {fait ? (
                <span className="text-[13px] text-[#646a8a]">Terminé</span>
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
