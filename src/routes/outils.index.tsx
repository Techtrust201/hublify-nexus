import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CalendarDays,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  FileText,
  History,
  Info,
  Settings,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useState } from "react";
import { useDroit } from "@/auth/auth-context";
import { AppShell } from "@/components/layout/AppShell";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useSession, poserCollection } from "@/data/session";
import { toastOk } from "@/lib/feedback";

export const Route = createFileRoute("/outils/")({
  head: () => ({
    meta: [{ title: "Outils — Hublify" }],
  }),
  component: PageOutils,
});

const OUTILS = [
  {
    titre: "Modèles de documents",
    texte: "Créez et gérez vos modèles de factures, devis, quittances et contrats.",
    icone: FileText,
    vers: "/outils/modeles" as const,
  },
  {
    titre: "Baux",
    texte: "Espace de rédaction page par page, avec la prise de caution.",
    icone: FileText,
    vers: "/outils/baux" as const,
  },
  {
    titre: "Vue annuelle",
    texte: "Disponibilités, blocages et réservations sur l'année.",
    icone: CalendarDays,
    vers: "/outils/vue-annuelle" as const,
  },
  {
    titre: "Inventaire",
    texte: "Conciergerie : draps, linge de maison et consommables.",
    icone: ClipboardList,
    vers: "/inventaire" as const,
  },
  {
    titre: "États des lieux",
    texte: "Espace de rédaction : entrée, sortie, inventaire du logement et du mobilier.",
    icone: ClipboardCheck,
    vers: "/outils/etats-des-lieux" as const,
  },
  {
    titre: "Paramétrage",
    texte: "Notifications, formulaires voyageurs et upsells.",
    icone: Settings,
    vers: "/parametrage" as const,
  },
  {
    titre: "Upsells",
    texte: "Ventes additionnelles : code, tarif, prestataire, ville et pièce jointe.",
    icone: Sparkles,
    vers: "/outils/upsells" as const,
  },
  {
    titre: "Timeline",
    texte: "Échanges de documents et réservations, du plus récent au plus ancien.",
    icone: History,
    vers: "/outils/timeline" as const,
  },
  {
    titre: "Fiche d'accès et livret",
    texte: "Modèles d'accueil à personnaliser, dupliquer et remettre au voyageur.",
    icone: BookOpen,
    vers: "/outils/livret" as const,
  },
  {
    titre: "Je débute",
    texte: "Fiche, documents reçus, paiement ou caution, puis les étapes du compte.",
    icone: Info,
    vers: "/outils/debuter" as const,
  },
  {
    titre: "Je découvre",
    texte: "Le parcours complet : planning, documents, messagerie, tarifs.",
    icone: Wrench,
    vers: "/" as const,
  },
];

const ONGLETS = [
  { titre: "Inventaire", vers: "/inventaire" as const, droit: "biens" as const },
  { titre: "Upsells", vers: "/outils/upsells" as const, droit: "param" as const },
  { titre: "Livrets", vers: "/outils/livret" as const, droit: "docs" as const },
  { titre: "Visuels", vers: "/outils/visuels" as const, droit: "tous" as const },
  { titre: "Modèles", vers: "/outils/modeles" as const, droit: "docs" as const },
  { titre: "Price Lab", vers: "/outils/price-lab" as const, droit: "tous" as const },
  { titre: "Timeline", vers: "/outils/timeline" as const, droit: "docs" as const },
];

function PageOutils() {
  const session = useSession();
  const [ajoutInventaire, setAjoutInventaire] = useState(false);
  const [nomInventaire, setNomInventaire] = useState("");
  const [consommable, setConsommable] = useState(true);
  const peutParametrer = useDroit("mod-biens");
  const peutReserver = useDroit("mod-reservations");
  const voirDocs = useDroit("voir-documents");
  const voirCal = useDroit("voir-calendrier");
  const voirBiens = useDroit("voir-biens");
  const outils = OUTILS.filter((o) => {
    if (o.vers === "/parametrage" || o.vers === "/outils/upsells") return peutParametrer;
    if (o.vers === "/outils/debuter") return peutReserver;
    if (
      o.vers === "/outils/modeles" ||
      o.vers === "/outils/etats-des-lieux" ||
      o.vers === "/outils/baux" ||
      o.vers === "/outils/timeline" ||
      o.vers === "/outils/livret"
    )
      return voirDocs;
    if (o.vers === "/outils/vue-annuelle") return voirCal;
    if (o.vers === "/inventaire") return voirBiens;
    return true;
  });
  const onglets = ONGLETS.filter((onglet) => {
    if (onglet.droit === "biens") return voirBiens;
    if (onglet.droit === "param") return peutParametrer;
    if (onglet.droit === "docs") return voirDocs;
    return true;
  });
  return (
    <AppShell
      titre="Outils – Inventaire des consommables"
      sousTitre="Tous les inventaires concernant les consommables utilisés dans vos locations"
      attendDonnees
    >
      {voirBiens ? (
        <div className="mb-3 flex justify-end">
          <button
            type="button"
            onClick={() => setAjoutInventaire(true)}
            className="h-9 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            + Ajouter un inventaire
          </button>
        </div>
      ) : null}
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Outils">
        {onglets.map((onglet) => (
          <Link
            key={onglet.vers}
            to={onglet.vers}
            className="inline-flex h-8 items-center rounded-full border border-border bg-card px-3 text-xs text-foreground"
          >
            {onglet.titre}
          </Link>
        ))}
      </nav>
      <section className="mb-4 rounded-lg border border-border bg-card px-4 py-3 shadow-card">
        <h2 className="text-sm font-medium">Propositions commerciales</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Aucune proposition commerciale pour l'instant.
        </p>
      </section>
      {voirBiens ? (
        <section className="mb-6 overflow-x-auto rounded-lg border border-border bg-card shadow-card">
          <h2 className="px-4 pt-3 text-sm font-medium">Inventaire</h2>
          {session.inventaire.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted-foreground">Aucune donnée pour l'instant</p>
          ) : (
            <table className="mt-2 w-full min-w-[32rem] text-left text-[0.78rem]">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Code</th>
                  <th className="px-4 py-2 font-medium">Désignation</th>
                  <th className="px-4 py-2 font-medium">État</th>
                  <th className="px-4 py-2 font-medium">Qté</th>
                  <th className="px-4 py-2 font-medium">Emplacement</th>
                </tr>
              </thead>
              <tbody>
                {session.inventaire.map((item) => (
                  <tr key={item.id} className="border-t border-border">
                    <td className="px-4 py-2">{item.code}</td>
                    <td className="px-4 py-2">{item.designation}</td>
                    <td className="px-4 py-2">{item.etat}</td>
                    <td className="px-4 py-2">{item.qte}</td>
                    <td className="px-4 py-2">{item.emplacement}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {outils.map((o) => (
          <article key={o.titre} className="rounded-card border border-line bg-white p-4">
            <o.icone className="size-4 text-ink-body" />
            <h2 className="mt-3 text-sm font-medium text-ink">{o.titre}</h2>
            <p className="mt-1 text-xs text-ink-subtle">{o.texte}</p>
            {o.vers && (
              <Link
                to={o.vers}
                className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-ink-body"
              >
                Ouvrir
              </Link>
            )}
          </article>
        ))}
      </div>
      <Dialog open={ajoutInventaire} onOpenChange={setAjoutInventaire}>
        <DialogContent className="max-w-md">
          <DialogTitle>Ajouter un inventaire</DialogTitle>
          <label className="mt-3 block text-sm">
            Nom de l'inventaire
            <input
              value={nomInventaire}
              onChange={(e) => setNomInventaire(e.target.value)}
              placeholder="ex. Inventaire linge de maison"
              className="mt-1 h-10 w-full rounded-lg border border-border px-3 text-sm"
            />
          </label>
          <label className="mt-3 flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={consommable}
              onChange={(e) => setConsommable(e.target.checked)}
              className="mt-1"
            />
            Articles consommables (calcul du stock selon les réservations)
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAjoutInventaire(false)}
              className="h-9 rounded-lg border border-border px-3 text-sm"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={!nomInventaire.trim()}
              onClick={() => {
                poserCollection("inventaire", (liste) => [
                  {
                    id: `inv-${Date.now()}`,
                    code: "",
                    designation: nomInventaire.trim(),
                    etat: "",
                    qte: 0,
                    emoji: "",
                    emplacement: "",
                    serie: "",
                    onglet: consommable ? "conso" : "1",
                  },
                  ...liste,
                ]);
                setNomInventaire("");
                setAjoutInventaire(false);
                toastOk("Inventaire ajouté.");
              }}
              className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              Créer
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
