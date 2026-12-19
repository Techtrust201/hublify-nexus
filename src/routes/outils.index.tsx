import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BellRing,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  FileText,
  Image,
  Info,
  Search,
  Settings,
  Wrench,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useDroit } from "@/auth/auth-context";
import { AppShell } from "@/components/layout/AppShell";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useSession, poserCollection } from "@/data/session";
import { toastOk } from "@/lib/feedback";
import { euroCentimes } from "@/lib/inventaire-maquette";
import {
  INVENTAIRES,
  alertesStock,
  lieuxRelies,
  lignesInventaire,
  slugInventaire,
  voyageursAttendus,
  type IdInventaire,
} from "@/lib/outils-maquette";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/outils/")({
  head: () => ({
    meta: [{ title: "Outils — Hücasa" }],
  }),
  component: PageOutils,
});

const CARTE = "rounded-2xl border border-[#e3e6ef] bg-white";
const BOUTON_PRIMAIRE =
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-[10px] bg-[#002fa7] font-semibold text-white hover:bg-[#002382]";
const BOUTON_SECONDAIRE =
  "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[13px] font-semibold text-[#151a33] hover:bg-[#f0f3fc]";

/** Outils hors barre d'onglets de la maquette, gardés en accès direct. */
const AUTRES_OUTILS = [
  { titre: "Baux", icone: FileText, vers: "/outils/baux" as const, droit: "docs" as const },
  {
    titre: "Vue annuelle",
    icone: CalendarDays,
    vers: "/outils/vue-annuelle" as const,
    droit: "cal" as const,
  },
  {
    titre: "États des lieux",
    icone: ClipboardCheck,
    vers: "/outils/etats-des-lieux" as const,
    droit: "docs" as const,
  },
  { titre: "Visuels", icone: Image, vers: "/outils/visuels" as const, droit: "tous" as const },
  { titre: "Paramétrage", icone: Settings, vers: "/parametrage" as const, droit: "param" as const },
  { titre: "Je débute", icone: Info, vers: "/outils/debuter" as const, droit: "resa" as const },
  { titre: "Je découvre", icone: Wrench, vers: "/vue-generale" as const, droit: "tous" as const },
  {
    titre: "Fiche d'accès et livret",
    icone: BookOpen,
    vers: "/outils/livret" as const,
    droit: "docs" as const,
  },
];

function PageOutils() {
  const session = useSession();
  const [ajoutInventaire, setAjoutInventaire] = useState(false);
  const [nomInventaire, setNomInventaire] = useState("");
  const [consommable, setConsommable] = useState(true);
  const [inventaire, setInventaire] = useState<IdInventaire>("1");
  const [recherche, setRecherche] = useState("");
  const [alertesOuvertes, setAlertesOuvertes] = useState(false);
  const peutParametrer = useDroit("mod-biens");
  const peutReserver = useDroit("mod-reservations");
  const voirDocs = useDroit("voir-documents");
  const voirCal = useDroit("voir-calendrier");
  const voirBiens = useDroit("voir-biens");

  const autres = AUTRES_OUTILS.filter((o) => {
    if (o.droit === "docs") return voirDocs;
    if (o.droit === "cal") return voirCal;
    if (o.droit === "param") return peutParametrer;
    if (o.droit === "resa") return peutReserver;
    return true;
  });
  const voyageurs = voyageursAttendus(session.reservationsDossier);
  const lignes = useMemo(
    () => lignesInventaire(session.inventaire, inventaire, recherche, voyageurs),
    [session.inventaire, inventaire, recherche, voyageurs],
  );
  const alertes = useMemo(
    () => alertesStock(session.inventaire, voyageurs),
    [session.inventaire, voyageurs],
  );
  const lieux = lieuxRelies(session.inventaire);

  return (
    <AppShell attendDonnees>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="flex w-full items-center gap-3 rounded-2xl border border-[#e3e6ef] bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,.04)] sm:w-auto sm:min-w-[260px]">
          <span
            aria-hidden
            className="size-10 shrink-0 rounded-[10px] bg-gradient-to-br from-[#fbbf24] to-[#ea580c]"
          />
          <div className="min-w-0">
            <p className="text-[13px] font-bold leading-snug text-[#0f172a]">
              Kit d&rsquo;accueil Argan Savons 100 pièces
            </p>
            <p className="text-[12px] text-[#646a8a]">45,40 € · Hücasa.com</p>
          </div>
        </div>
        <div className="flex w-full items-center gap-3 rounded-2xl border border-[#e3e6ef] bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,.04)] sm:w-auto sm:min-w-[260px]">
          <span
            aria-hidden
            className="size-10 shrink-0 rounded-[10px] bg-gradient-to-br from-[#9fbaff] to-[#002fa7]"
          />
          <div className="min-w-0">
            <p className="text-[13px] font-bold leading-snug text-[#0f172a]">
              Kit 4 doseurs gel douche &amp; shampoing
            </p>
            <p className="text-[12px] text-[#646a8a]">99,00 € · Amazon</p>
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
            Outils - Inventaire
          </h1>
          <p className="mt-1 text-sm text-[#646a8a]">
            Suivez vos stocks par inventaire et anticipez les besoins des réservations à venir.
          </p>
        </div>
        {voirBiens ? (
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <label className="flex h-10 w-full min-w-0 items-center gap-2 rounded-[10px] border border-[#e3e6ef] bg-white px-3 sm:w-[220px]">
              <Search aria-hidden className="size-4 shrink-0 text-[#646a8a]" />
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Produit, marque…"
                aria-label="Rechercher un produit"
                className="h-full w-full min-w-0 bg-transparent text-sm text-[#151a33] outline-none placeholder:text-[#646a8a]"
              />
            </label>
            <button
              type="button"
              onClick={() => setAjoutInventaire(true)}
              className={`${BOUTON_PRIMAIRE} h-10 px-4 text-sm`}
            >
              + Nouvel inventaire
            </button>
          </div>
        ) : null}
      </div>

      <section aria-label="Outils de gestion" className={`${CARTE} p-3 sm:p-4`}>
        <OngletsOutilsNav actif="inventaire" />

        {voirBiens ? (
          <div className="mt-3">
            <div
              role="tablist"
              aria-label="Inventaires"
              className="flex min-w-0 gap-1 overflow-x-auto overflow-y-hidden"
            >
              {INVENTAIRES.map((inv) => {
                const actif = inv.id === inventaire;
                return (
                  <button
                    key={inv.id}
                    type="button"
                    role="tab"
                    aria-selected={actif}
                    onClick={() => setInventaire(inv.id)}
                    className={cn(
                      "min-h-10 shrink-0 border-b-2 px-2 text-[13px]",
                      actif
                        ? "border-[#002fa7] font-bold text-[#0f172a]"
                        : "border-transparent font-semibold text-[#646a8a] hover:text-[#151a33]",
                    )}
                  >
                    {inv.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#646a8a]">
                Relié à : {lieux.length > 0 ? lieux.join(", ") : "aucun logement"}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAlertesOuvertes(true)}
                  className={BOUTON_SECONDAIRE}
                >
                  <BellRing aria-hidden className="size-3.5" />
                  Alerte stock
                  {alertes.length > 0 && (
                    <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#e8492f] px-1 text-[10px] font-bold text-white">
                      <span className="sr-only">, </span>
                      {alertes.length}
                    </span>
                  )}
                </button>
                <Link
                  to="/inventaire"
                  search={{ inventaire: slugInventaire(inventaire) }}
                  className={BOUTON_SECONDAIRE}
                >
                  Paramètres de l'inventaire
                </Link>
                <Link
                  to="/inventaire"
                  search={{ inventaire: slugInventaire(inventaire), ajout: true }}
                  className={`${BOUTON_PRIMAIRE} h-9 px-3 text-[13px]`}
                >
                  + Ajouter un produit
                </Link>
              </div>
            </div>

            <div className="relative mt-3 overflow-x-auto">
              <table className="w-full min-w-[62rem] text-left text-[0.8rem] text-[#151a33]">
                <thead className="text-[11px] text-[#646a8a]">
                  <tr className="border-b border-[#e3e6ef]">
                    <th className="px-2 py-2 font-semibold">Marque</th>
                    <th className="px-2 py-2 font-semibold">Désignation</th>
                    <th className="px-2 py-2 font-semibold">Fournisseur</th>
                    <th className="px-2 py-2 font-semibold">Type</th>
                    <th className="px-2 py-2 text-right font-semibold">Qté</th>
                    <th className="px-2 py-2 text-right font-semibold">Seuil</th>
                    <th className="px-2 py-2 font-semibold">Emplacement</th>
                    <th className="px-2 py-2 text-right font-semibold">Prix unit.</th>
                    <th className="px-2 py-2 font-semibold">Lieu stockage</th>
                    <th className="px-2 py-2 font-semibold">Consommation</th>
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l) => (
                    <tr key={l.id} className="border-b border-[#eef0f5]">
                      <td className="px-2 py-2">{l.marque || "—"}</td>
                      <td className="px-2 py-2 font-semibold">{l.designation}</td>
                      <td className="px-2 py-2">{l.fournisseur || "—"}</td>
                      <td className="px-2 py-2">{l.type || "—"}</td>
                      <td
                        className={cn(
                          "px-2 py-2 text-right",
                          l.verdict === "insuffisant" && "font-bold text-[#c0341d]",
                        )}
                      >
                        {l.qte}
                        {l.verdict === "insuffisant" && (
                          <span className="sr-only"> (stock insuffisant)</span>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right">{l.seuil > 0 ? l.seuil : "—"}</td>
                      <td className="px-2 py-2">{l.emplacement || "—"}</td>
                      <td className="px-2 py-2 text-right">
                        {l.prixCentimes > 0 ? euroCentimes(l.prixCentimes) : "—"}
                      </td>
                      <td className="px-2 py-2">{l.lieuStockage || "—"}</td>
                      <td className="px-2 py-2">{l.consommation}</td>
                    </tr>
                  ))}
                  {lignes.length === 0 && (
                    <tr>
                      <td colSpan={10} className="px-2 py-3 text-[0.8rem] text-[#646a8a]">
                        {recherche.trim()
                          ? `Aucun produit ne correspond à « ${recherche.trim()} ».`
                          : "Aucun produit dans cet inventaire. Ajoutez-en avec « + Ajouter un produit »."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-[#646a8a]">
            L'inventaire n'est pas ouvert à votre compte. Les autres outils restent accessibles.
          </p>
        )}
      </section>

      {autres.length > 0 && (
        <section aria-label="Autres outils" className="mt-4">
          <h2 className="mb-2 text-sm font-bold text-[#151a33]">Autres outils</h2>
          <ul className="flex flex-wrap gap-2">
            {autres.map((o) => (
              <li key={o.titre}>
                <Link to={o.vers} className={BOUTON_SECONDAIRE}>
                  <o.icone aria-hidden className="size-3.5" />
                  {o.titre}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Dialog open={alertesOuvertes} onOpenChange={setAlertesOuvertes}>
        <DialogContent className="max-w-md">
          <DialogTitle>Alerte stock</DialogTitle>
          <DialogDescription>
            Besoin calculé sur {voyageurs} voyageur{voyageurs > 1 ? "s" : ""} attendu
            {voyageurs > 1 ? "s" : ""} (réservations non annulées), ou sur le seuil de l'article.
          </DialogDescription>
          {alertes.length === 0 ? (
            <p className="mt-3 text-sm text-[#646a8a]">
              Aucun produit sous son besoin. Indiquez un seuil ou une quantité par voyageur dans les
              paramètres de l'inventaire pour suivre un produit.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[#eef0f5] text-sm">
              {alertes.map((a) => (
                <li key={a.id} className="flex items-baseline justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="font-semibold">{a.designation}</span>
                    <span className="block text-xs text-[#646a8a]">{a.inventaire}</span>
                  </span>
                  <span className="shrink-0 text-xs">
                    {a.qte} en stock · besoin {a.besoin}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>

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
                // La ligne créée s'affiche : on ouvre l'inventaire qui la reçoit.
                setInventaire(consommable ? "conso" : "1");
                setRecherche("");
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
