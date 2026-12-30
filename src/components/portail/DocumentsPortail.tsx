import { useNavigate } from "@tanstack/react-router";
import { Check, FileText, Home, KeyRound } from "lucide-react";
import { dateNumerique, dateSejour, nomCourtLogement } from "@/lib/duree-sejour";
import { useMemo, useState } from "react";
import { BandeauSimulation, Bouton, Carte, Ecran, Entete } from "@/components/portail/chrome";
import { usePortailDonnees } from "@/components/portail/etat-portail";
import { useAncre } from "@/components/portail/use-ancre";
import { dossierArchiveSeuleLigne } from "@/data/v1-metier";
import { useSession } from "@/data/session";
import { formatMontant } from "@/data/reservations-mo1";
import { useAuth } from "@/auth/auth-context";
import {
  classeDocument,
  creerPaiementSimulation,
  GESTIONNAIRE_PORTAIL,
  type ClasseDocument,
} from "@/lib/portail-mobile";
import { telechargerPdf, toastOk } from "@/lib/feedback";

type DocVue = {
  id: string;
  titre: string;
  date: string;
  logement: string;
  type: string;
  auteur: string;
  montant?: number;
  classe: ClasseDocument;
};

const DEMO: DocVue[] = [
  {
    id: "d-loc-suz",
    titre: "Ma location — Suzette — Cannes",
    date: "2026-11-10",
    logement: "Suzette",
    type: "location",
    auteur: GESTIONNAIRE_PORTAIL.nom,
    classe: "location",
  },
  {
    id: "d-loc-col",
    titre: "Ma location — Colette — Cannes",
    date: "2026-11-13",
    logement: "Colette",
    type: "location",
    auteur: GESTIONNAIRE_PORTAIL.nom,
    classe: "location",
  },
  {
    id: "d-fact",
    titre: "Facture voyageur — Suzette — Cannes",
    date: "2026-11-10",
    logement: "Suzette",
    type: "facture",
    auteur: GESTIONNAIRE_PORTAIL.nom,
    montant: 240,
    classe: "location",
  },
  {
    id: "d-bail",
    titre: "Bail — Colette — Cannes",
    date: "2026-11-13",
    logement: "Colette",
    type: "bail",
    auteur: GESTIONNAIRE_PORTAIL.nom,
    classe: "location",
  },
  {
    id: "d-appel",
    titre: "Appel de loyer — nov. 2026",
    date: "2026-11-01",
    logement: "Colette",
    type: "appel",
    auteur: GESTIONNAIRE_PORTAIL.nom,
    montant: 650,
    classe: "quittance",
  },
  {
    id: "d-quit",
    titre: "Quittance de loyer — nov. 2026",
    date: "2026-11-13",
    logement: "Colette",
    type: "quittance",
    auteur: GESTIONNAIRE_PORTAIL.nom,
    montant: 650,
    classe: "quittance",
  },
  {
    id: "d-edl-e",
    titre: "AEDL Entrée — Suzette — Cannes",
    date: "2026-11-10",
    logement: "Suzette",
    type: "edl",
    auteur: GESTIONNAIRE_PORTAIL.nom,
    classe: "edl",
  },
  {
    id: "d-edl-s",
    titre: "AEDL Sortie — Suzette — Cannes",
    date: "2026-11-13",
    logement: "Suzette",
    type: "edl",
    auteur: GESTIONNAIRE_PORTAIL.nom,
    classe: "edl",
  },
  {
    id: "d-inv",
    titre: "Inventaire Entrée — Colette — Cannes",
    date: "2026-11-13",
    logement: "Colette",
    type: "inventaire",
    auteur: GESTIONNAIRE_PORTAIL.nom,
    classe: "edl",
  },
  {
    id: "d-reg",
    titre: "Règlement intérieur — Suzette — Cannes",
    date: "2026-11-10",
    logement: "Suzette",
    type: "reglement",
    auteur: GESTIONNAIRE_PORTAIL.nom,
    classe: "reglement",
  },
  {
    id: "d-fiche",
    titre: "Fiche d'accès — Colette — Cannes",
    date: "2026-11-13",
    logement: "Colette",
    type: "fiche",
    auteur: GESTIONNAIRE_PORTAIL.nom,
    classe: "fiche",
  },
];

function depuisSession(
  connecte: boolean,
  documents: {
    id: string;
    titre: string;
    date: string;
    logement: string;
    type: string;
    modifiePar: string;
  }[],
): DocVue[] {
  // Les pièces fictives ne servent qu'en démo locale, jamais à un compte connecté.
  if (documents.length === 0) return connecte ? [] : DEMO;
  return documents.map((d) => ({
    id: d.id,
    titre: d.titre,
    date: d.date,
    logement: d.logement,
    type: d.type,
    auteur: d.modifiePar || GESTIONNAIRE_PORTAIL.nom,
    classe: classeDocument(d.titre, d.type),
  }));
}

export function DocumentsPortail() {
  const ancre = useAncre();
  const session = useSession();
  const auth = useAuth();
  const docs = useMemo(
    () => depuisSession(Boolean(auth), session.documents),
    [auth, session.documents],
  );
  const dossier = session.dossiersLocation.find(
    (d) => d.email.toLowerCase() === (auth?.email ?? "").toLowerCase(),
  );
  const archive = dossierArchiveSeuleLigne(dossier);

  if (archive && ancre !== "historique") {
    return (
      <Ecran>
        <Entete titre="Archives" />
        <p className="rounded-[22px] bg-white p-4 text-sm text-[#667085]">
          Au-delà de 1 à 2 ans, les fichiers sont retirés. Seule la ligne d'historique reste.
        </p>
      </Ecran>
    );
  }
  if (ancre === "voir") return <Visualisation docs={docs} />;
  if (ancre === "paiement") return <Paiement docs={docs} />;
  if (ancre === "historique") return <Historique />;
  if (
    ancre === "location" ||
    ancre === "quittances" ||
    ancre === "edl" ||
    ancre === "reglement" ||
    ancre === "fiche"
  ) {
    return (
      <Liste
        classe={
          ancre === "quittances"
            ? "quittance"
            : ancre === "reglement"
              ? "reglement"
              : ancre === "fiche"
                ? "fiche"
                : ancre
        }
        docs={docs}
      />
    );
  }
  return <Hub docs={docs} />;
}

function Hub({ docs }: { docs: DocVue[] }) {
  const navigate = useNavigate();
  const session = useSession();
  const couleursBiens = ["#4a75e3", "#2f9e63", "#e2412e", "#7c3aed"];
  const couleur = (nom?: string, id?: string) => {
    const i = session.biens.findIndex((b) => (id ? b.id === id : b.nom === nom));
    return i < 0 ? "#6b7280" : (couleursBiens[i % couleursBiens.length] ?? "#6b7280");
  };

  const aFaire = [
    ...session.loyers
      .filter((l) => !l.valide)
      .map((l) => ({
        id: "loyer-" + l.id,
        titre: "Appel de loyer — " + l.bienNom,
        detail:
          l.montant.toLocaleString("fr-FR", { style: "currency", currency: "EUR" }) +
          " · échéance " +
          dateNumerique(l.echeance),
        cta: "Payer — Appel de loyer",
        accent: couleur(l.bienNom),
        action: () => void navigate({ to: "/espace/documents", hash: "paiement" }),
      })),
    ...session.reservationsDossier
      .filter((r) => r.statut !== "Annulé" && r.precheckinStatut !== "fait")
      .map((r) => ({
        id: "checkin-" + r.id,
        titre: "Formulaire de check-in — " + r.occupant,
        detail: dateNumerique(r.arrivee) + " → " + dateNumerique(r.depart),
        cta: "Compléter — Check-in",
        accent: couleur(undefined, r.bienId),
        action: () => void navigate({ to: "/espace/precheckin" }),
      })),
  ];

  const maintenant = new Date();
  const aujourdhui = Date.UTC(
    maintenant.getFullYear(),
    maintenant.getMonth(),
    maintenant.getDate(),
  );
  const aVenir = session.reservationsDossier
    .filter((r) => r.statut !== "Annulé")
    .map((r) => {
      const fin = Date.parse(r.depart.slice(0, 10) + "T00:00:00Z");
      return { r, jours: Math.round((fin - aujourdhui) / 86_400_000) };
    })
    .filter(({ jours }) => jours > 0 && jours <= 30)
    .sort((a, b) => a.jours - b.jours);

  const tuiles = [
    { hash: "location", titre: "Ma location", detail: "Logement · Bail · Règlement", icone: Home },
    {
      hash: "quittances",
      titre: "Paiements",
      detail: "Appels de loyer · Factures · Caution",
      icone: FileText,
    },
    {
      hash: "edl",
      titre: "États des lieux",
      detail: "Entrée · Sortie · Inventaire",
      icone: Check,
    },
    {
      hash: "reglement",
      titre: "Mes Documents",
      detail: "Fiche d’accès · Livret · Demandes",
      icone: KeyRound,
    },
  ];

  const total = aFaire.length + aVenir.length;
  return (
    <div className="pm pm-docs">
      <Entete titre="Vos documents" />
      <div className="pm-body">
        <div className="pm-legende">
          {session.biens.map((b, i) => (
            <span key={b.id}>
              <i style={{ background: couleursBiens[i % couleursBiens.length] }} aria-hidden />
              {nomCourtLogement(b.nom)}
            </span>
          ))}
          <span>
            <i style={{ background: "#6b7280" }} aria-hidden />
            Autres
          </span>
        </div>
        <div className="pm-section">
          <div>
            <h2>
              <b>À faire</b>
            </h2>
            <small>
              {aFaire.length} action{aFaire.length > 1 ? "s" : ""} en attente · puis à venir ce
              mois-ci{total > 3 ? " · faites défiler" : ""}
            </small>
          </div>
        </div>
        <div className="pm-todo" tabIndex={0} role="region" aria-label="Actions à faire">
          {aFaire.map((item) => (
            <div key={item.id} className="pm-dr" style={{ borderLeft: "4px solid " + item.accent }}>
              <span
                className="pm-ico"
                style={{ background: item.accent + "22", color: item.accent }}
              >
                <FileText />
              </span>
              <div className="pm-l">
                <b className="text-[13px]">{item.titre}</b>
                <br />
                <small>{item.detail}</small>
              </div>
              <button type="button" onClick={item.action} className="pm-chip pm-on pm-action">
                {item.cta}
              </button>
            </div>
          ))}
          {aVenir.map(({ r, jours }) => {
            const b = session.biens.find((x) => x.id === r.bienId);
            return (
              <button
                type="button"
                key={"depart-" + r.id}
                className="pm-dr w-[calc(100%-32px)] text-left opacity-85"
                style={{
                  borderLeft: "4px solid " + couleur(undefined, r.bienId),
                  padding: "8px 10px",
                }}
                onClick={() => void navigate({ to: "/espace/logement", hash: "depart" })}
              >
                <span className="pm-l">
                  <b className="text-[12px]">
                    Instructions de départ{b ? " – " + nomCourtLogement(b.nom) : ""}
                  </b>
                  <br />
                  <small>Départ le {dateSejour(r.depart)}</small>
                </span>
                <span className="pm-st">dans {jours} j</span>
              </button>
            );
          })}
          {total === 0 && <div className="pm-empty">Rien à faire pour le moment.</div>}
        </div>
        <div className="pm-section pm-folders-title">
          <div>
            <h2>
              <b>Mes dossiers</b>
            </h2>
            <small>Tout votre logement, classé</small>
          </div>
        </div>
        <div className="pm-grid">
          {tuiles.map((t) => (
            <button
              key={t.hash}
              type="button"
              onClick={() => void navigate({ to: "/espace/documents", hash: t.hash })}
              className="pm-tile"
            >
              <span className="pm-ico">
                <t.icone />
              </span>
              <b>{t.titre}</b>
              <small>{t.detail}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const TITRES: Record<string, string> = {
  location: "Mon logement",
  quittance: "Quittances et paiements",
  edl: "État des lieux et inventaires",
  reglement: "Règlement intérieur",
  fiche: "Fiche d'accès",
};

function Liste({ classe, docs }: { classe: string; docs: DocVue[] }) {
  const navigate = useNavigate();
  const { ecrireDocCourant } = usePortailDonnees();
  const lignes =
    classe === "reglement"
      ? docs.filter((d) => d.classe === "reglement" || d.classe === "fiche")
      : docs.filter((d) => d.classe === classe);
  return (
    <Ecran>
      <Entete
        titre={TITRES[classe] ?? "Documents"}
        surRetour={() => void navigate({ to: "/espace/documents" })}
      />
      <ul className="space-y-3">
        {lignes.map((d) => (
          <li key={d.id}>
            <button
              type="button"
              className="w-full rounded-[22px] bg-white px-4 py-3 text-left"
              onClick={() => {
                ecrireDocCourant(d.id);
                void navigate({ to: "/espace/documents", hash: "voir" });
              }}
            >
              <span className="block text-[14px] font-normal text-black">{d.titre}</span>
              <span className="text-[12px] font-semibold text-black">Émis le {d.date}</span>
            </button>
          </li>
        ))}
        {lignes.length === 0 && (
          <li className="text-sm text-[#667085]">Aucun document dans cette catégorie.</li>
        )}
      </ul>
      {classe === "location" && (
        <>
          <Bouton variante="ligne" onClick={() => void navigate({ to: "/espace/contacts" })}>
            Information à propos du propriétaire
          </Bouton>
          <p className="text-center text-[11px] text-[#646a8a]">
            {docs.length} documents suivis. Les archives de plus de deux ans ne conservent que la
            ligne.
          </p>
        </>
      )}
      {classe === "location" && (
        <Bouton
          variante="ligne"
          onClick={() => void navigate({ to: "/espace/logement", hash: "depart" })}
        >
          Je déclare mon départ du logement
        </Bouton>
      )}
      {classe === "quittance" && (
        <Bouton onClick={() => void navigate({ to: "/espace/documents", hash: "historique" })}>
          Mon historique de paiement
        </Bouton>
      )}
      {classe === "fiche" && (
        <Bouton variante="ligne" onClick={() => void navigate({ to: "/espace", hash: "acces" })}>
          Ouvrir la fiche d'accès
        </Bouton>
      )}
    </Ecran>
  );
}

function Visualisation({ docs }: { docs: DocVue[] }) {
  const navigate = useNavigate();
  const { docCourant, ecrireDocCourant } = usePortailDonnees();
  const id = docCourant;
  const doc = docs.find((d) => d.id === id) ?? docs[0];
  if (!doc) return null;
  const payable = /appel|facture/i.test(doc.titre) || /appel|facture/i.test(doc.type);
  const lien = /quittance/i.test(doc.titre);
  return (
    <Ecran>
      <Entete
        titre={doc.titre}
        sousTitre={`Émis le ${doc.date}`}
        surRetour={() => void navigate({ to: "/espace/documents" })}
      />
      <Carte className="space-y-3">
        <p className="text-center text-sm text-[#98a2b3]">Visualisation du document</p>
        <p className="text-sm text-[#1d2939]">{doc.logement}</p>
        <p className="text-xs text-[#667085]">Rédigé par {doc.auteur}</p>
        <ol className="space-y-2 border-l border-[#e4e7ec] pl-3 text-xs text-[#344054]">
          <li>
            {doc.date} — rédaction par {doc.auteur}
          </li>
          <li>{doc.date} — envoi au résident</li>
          <li>Aujourd'hui — consultation dans le portail</li>
        </ol>
        <button
          type="button"
          className="text-xs font-medium text-[#5090A8]"
          onClick={() =>
            void telechargerPdf(doc.titre, [doc.titre, doc.logement, `Rédigé par ${doc.auteur}`])
          }
        >
          Télécharger
        </button>
      </Carte>
      {payable && (
        <button
          type="button"
          onClick={() => {
            ecrireDocCourant(doc.id);
            void navigate({ to: "/espace/documents", hash: "paiement" });
          }}
          className="mx-auto flex h-[41px] w-[305px] max-w-full items-center justify-center rounded-[24px] bg-[#002fa7] text-[14px] font-extrabold text-white"
        >
          Procéder au paiement
        </button>
      )}
      {lien && !payable && (
        <Bouton
          variante="ligne"
          onClick={() => {
            const sim = creerPaiementSimulation({ libelle: doc.titre, montant: doc.montant ?? 0 });
            void navigator.clipboard?.writeText(`Lien simulé ${sim.reference} — ${sim.mention}`);
            toastOk("Lien de paiement simulé copié. Aucun encaissement.");
          }}
        >
          Lien de paiement
        </Bouton>
      )}
    </Ecran>
  );
}

function Paiement({ docs }: { docs: DocVue[] }) {
  const navigate = useNavigate();
  const { docCourant, ajouterPaiement } = usePortailDonnees();
  const id = docCourant;
  const doc = docs.find((d) => d.id === id) ?? docs.find((d) => d.montant) ?? docs[0];
  const [fait, setFait] = useState<string | null>(null);
  if (!doc) return null;
  const montant = doc.montant ?? 650;
  return (
    <Ecran>
      <Entete
        titre="Procéder au paiement"
        surRetour={() => void navigate({ to: "/espace/documents", hash: "voir" })}
      />
      <BandeauSimulation />
      <Carte className="space-y-2 text-sm">
        <p className="font-medium text-[#1d2939]">{doc.titre}</p>
        <p className="text-2xl font-semibold text-[#1d2939]">{formatMontant(montant)}</p>
        <p className="text-xs text-[#667085]">Référence locale, non transmise à une banque.</p>
        {fait && <p className="text-sm text-[#027a48]">Simulation confirmée · {fait}</p>}
      </Carte>
      {!fait && (
        <Bouton
          onClick={() => {
            const sim = creerPaiementSimulation({ libelle: doc.titre, montant });
            ajouterPaiement(sim);
            setFait(sim.reference);
            toastOk("Paiement simulé. Rien n'a été débité.");
          }}
        >
          Confirmer la simulation
        </Bouton>
      )}
      <Bouton
        variante="ghost"
        onClick={() => void navigate({ to: "/espace/documents", hash: "historique" })}
      >
        Voir l'historique
      </Bouton>
    </Ecran>
  );
}

function Historique() {
  const navigate = useNavigate();
  const session = useSession();
  const simules = usePortailDonnees().paiements;
  const lignes = [
    ...session.loyers
      .filter((l) => l.valide)
      .map((l) => ({
        id: l.id,
        date: l.payeLe || l.echeance,
        montant: formatMontant(l.montant),
        methode: l.methode || "Virement",
        ref: l.reference || "Loyer",
      })),
    ...simules.map((p) => ({
      id: p.id,
      date: p.creeLe.slice(0, 10),
      montant: formatMontant(p.montant),
      methode: "Simulation",
      ref: p.reference,
    })),
  ];
  const affiche =
    lignes.length > 0
      ? lignes
      : [
          {
            id: "h1",
            date: "2026-05-01",
            montant: "1 280 €",
            methode: "Virement",
            ref: "LoyerMois",
          },
          {
            id: "h2",
            date: "2026-04-01",
            montant: "1 280 €",
            methode: "Virement",
            ref: "LoyerMois",
          },
          { id: "h3", date: "2026-02-15", montant: "850 €", methode: "Espèces", ref: "Facture" },
        ];
  return (
    <Ecran>
      <Entete
        titre="Historique des paiements"
        surRetour={() => void navigate({ to: "/espace/documents", hash: "quittances" })}
      />
      <div className="overflow-hidden rounded-[22px] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="text-[#98a2b3]">
            <tr>
              <th className="px-3 py-2 font-medium">Date</th>
              <th className="px-3 py-2 font-medium">Montant</th>
              <th className="px-3 py-2 font-medium">Méthode</th>
              <th className="px-3 py-2 font-medium">Réf</th>
            </tr>
          </thead>
          <tbody>
            {affiche.map((l) => (
              <tr key={l.id} className="border-t border-[#f2f4f7]">
                <td className="px-3 py-2">{l.date}</td>
                <td className="px-3 py-2">{l.montant}</td>
                <td className="px-3 py-2">{l.methode}</td>
                <td className="px-3 py-2">{l.ref}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Ecran>
  );
}
