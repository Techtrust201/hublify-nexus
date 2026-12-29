import { useNavigate } from "@tanstack/react-router";
import { FileText, Home, ScrollText } from "lucide-react";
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

  const aFaire: Array<{
    id: string;
    titre: string;
    detail: string;
    cta: string;
    accent: string;
    action: () => void;
  }> = [
    ...session.loyers
      .filter((l) => !l.valide)
      .map((l) => ({
        id: `loyer-${l.id}`,
        titre: `Appel de loyer — ${l.bienNom}`,
        detail: `${l.montant.toLocaleString("fr-FR")} € · échéance ${l.echeance}`,
        cta: "Payer — Appel de loyer",
        accent: "#dc2626",
        action: () => void navigate({ to: "/espace/documents", hash: "paiement" }),
      })),
    ...session.reservationsDossier
      .filter((r) => r.statut !== "Annulé" && r.precheckinStatut !== "fait")
      .map((r) => ({
        id: `checkin-${r.id}`,
        titre: `Formulaire de check-in — ${r.occupant}`,
        detail: `Séjour du ${r.arrivee} au ${r.depart}`,
        cta: "Compléter — Check-in",
        accent: "#002fa7",
        action: () => void navigate({ to: "/espace/precheckin" }),
      })),
  ];

  const tuiles: Array<{
    hash: string;
    titre: string;
    detail: string;
    icone: typeof Home;
  }> = [
    {
      hash: "location",
      titre: "Ma location",
      detail: "Logement · Bail · Règlement",
      icone: Home,
    },
    {
      hash: "quittances",
      titre: "Quittances & Paiements",
      detail: "Appels de loyer · Quittances · Caution",
      icone: FileText,
    },
    {
      hash: "edl",
      titre: "État des lieux",
      detail: "Entrée · Sortie · Inventaire",
      icone: ScrollText,
    },
    {
      hash: "reglement",
      titre: "Mes Documents",
      detail: "Fiche d'accès · Livret · Demandes",
      icone: FileText,
    },
  ];

  const couleursBiens = ["#002fa7", "#1b7a3d", "#dc2626", "#667085"];

  return (
    <Ecran className="gap-4">
      <Entete titre="Vos Documents" />

      {/* Légende logements (données réelles) */}
      {session.biens.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-[#667085]">
          {session.biens.slice(0, 4).map((b, i) => (
            <span key={b.id} className="inline-flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-xs"
                style={{ backgroundColor: couleursBiens[i % couleursBiens.length] }}
                aria-hidden
              />
              <span>{b.nom}</span>
            </span>
          ))}
        </div>
      )}

      {/* Section À faire */}
      <section className="space-y-2.5">
        <div>
          <h2 className="text-[22px] font-bold leading-tight text-[#101828]">À faire</h2>
          <p className="text-xs text-[#667085]">
            {aFaire.length > 0
              ? `${aFaire.length} action${aFaire.length > 1 ? "s" : ""} en attente`
              : "Aucune action en attente"}
          </p>
        </div>
        {aFaire.length > 0 ? (
          <div className="space-y-2.5">
            {aFaire.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-[#e8ebf2] bg-white p-3.5 shadow-[var(--portail-ombre)]"
                style={{ borderLeftWidth: 4, borderLeftColor: item.accent }}
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#fee2e2] text-[#dc2626]">
                    <FileText className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#101828]">{item.titre}</p>
                    <p className="mt-0.5 text-xs text-[#667085]">{item.detail}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={item.action}
                  className="mt-3 flex h-10 w-full items-center justify-center rounded-full bg-[#002fa7] px-4 text-xs font-semibold text-white hover:bg-[#002585]"
                >
                  {item.cta}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#e8ebf2] bg-white p-4 text-sm text-[#667085] shadow-[var(--portail-ombre)]">
            Aucune action en attente pour le moment. Vos baux à signer, appels de loyer et check-ins
            apparaîtront ici.
          </div>
        )}
      </section>

      {/* Section Mes dossiers (4 dossiers maquette) */}
      <section className="space-y-2.5">
        <div>
          <h2 className="text-[22px] font-bold leading-tight text-[#101828]">Mes dossiers</h2>
          <p className="text-xs text-[#667085]">Tout votre logement, classé</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {tuiles.map((t) => (
            <button
              key={t.hash}
              type="button"
              onClick={() => void navigate({ to: "/espace/documents", hash: t.hash })}
              className="flex min-h-[126px] flex-col items-start justify-start gap-2 rounded-2xl border border-[#e8ebf2] bg-white p-3.5 text-left shadow-[var(--portail-ombre)] transition hover:border-[#002fa7]/40"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-[#e8eefb] text-[#002fa7]">
                <t.icone className="size-5" strokeWidth={1.8} />
              </span>
              <span className="text-[14px] font-bold leading-tight text-[#101828]">{t.titre}</span>
              <span className="text-[11px] leading-snug text-[#667085]">{t.detail}</span>
            </button>
          ))}
        </div>
      </section>

      <button
        type="button"
        onClick={() => void navigate({ to: "/espace/contacts" })}
        className="flex min-h-[54px] w-full items-center justify-center rounded-2xl border border-[#e8ebf2] bg-white px-4 text-center text-[13px] font-semibold text-[#101828] shadow-[var(--portail-ombre)]"
      >
        Information à propos du propriétaire
      </button>
      <p className="text-center text-[11px] text-[#667085]">
        {docs.length} documents suivis. Les archives de plus de deux ans ne conservent que la ligne.
      </p>
    </Ecran>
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
