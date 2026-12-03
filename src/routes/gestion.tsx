import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ClipboardCheck,
  House,
  KeyRound,
  Search,
  User,
  UserPen,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/auth/auth-context";
import { useSession } from "@/data/session";
import { ajouterDocument } from "@/data/documents-store";
import { CATEGORIES_AJOUT_GESTION, documentAjoute } from "@/lib/document-ajout";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { toastOk } from "@/lib/feedback";
import { documentsObligatoiresManquants } from "@/lib/documents-obligatoires";
import {
  CATEGORIES_GESTION,
  filtrerPieces,
  libelleNombreDocuments,
  piecesCategorie,
  rechercheDestination,
  type IconeCategorieGestion,
} from "@/lib/gestion-categories";

export const Route = createFileRoute("/gestion")({
  head: () => ({ meta: [{ title: "Gestion — Hublify" }] }),
  component: PageGestion,
});

/** Icône et pastille de couleur de chaque carte, d'après la maquette. */
const ICONES: Record<IconeCategorieGestion, { icone: LucideIcon; fond: string; trait: string }> = {
  occupants: { icone: Users, fond: "bg-[#e8ebfb]", trait: "text-[#1d2fa0]" },
  etats: { icone: ClipboardCheck, fond: "bg-[#fde8ee]", trait: "text-[#c2255c]" },
  logements: { icone: House, fond: "bg-[#e3f5ea]", trait: "text-[#1f8a4c]" },
  prestataires: { icone: UserPen, fond: "bg-[#fde8ee]", trait: "text-[#c2255c]" },
  proprietaires: { icone: User, fond: "bg-[#e3f5ea]", trait: "text-[#1f8a4c]" },
  acces: { icone: KeyRound, fond: "bg-[#e8ebfb]", trait: "text-[#1d2fa0]" },
};

const CARTE = "rounded-2xl border border-[#e3e6ef] bg-white";
const BOUTON_PRIMAIRE =
  "inline-flex items-center justify-center whitespace-nowrap rounded-[10px] bg-[#1d2fa0] font-bold text-white hover:bg-[#2c45d1]";

function PageGestion() {
  const auth = useAuth();
  const session = useSession();
  const [ajout, setAjout] = useState(false);
  const [nomDoc, setNomDoc] = useState("");
  const [categorieId, setCategorieId] = useState<string>("logements");
  const [logementDoc, setLogementDoc] = useState("");
  const [recherche, setRecherche] = useState("");
  const manques = useMemo(
    () => documentsObligatoiresManquants(session.biens, session.documents),
    [session.biens, session.documents],
  );
  const activite = useMemo(() => [...session.documents].reverse().slice(0, 8), [session.documents]);
  const enRecherche = recherche.trim().length > 0;

  function ouvrirAjout(prerempli?: { nom: string; logement: string }) {
    setNomDoc(prerempli?.nom ?? "");
    if (prerempli) setCategorieId("logements");
    setLogementDoc(prerempli?.logement ?? session.biens[0]?.nom ?? "");
    setAjout(true);
  }

  return (
    <AppShell attendDonnees>
      <div className="space-y-4">
        <section aria-label="Documents obligatoires" className={`${CARTE} px-4 py-3 text-sm`}>
          {session.biens.length === 0 ? (
            <p className="text-[#646a8a]">
              Aucun logement pour l'instant. Les documents obligatoires s'afficheront ici dès qu'un
              bien sera enregistré.
            </p>
          ) : manques.length > 0 ? (
            <details>
              <summary className="cursor-pointer font-bold text-alert">
                {manques.length} document{manques.length > 1 ? "s" : ""} obligatoire
                {manques.length > 1 ? "s" : ""} manquant{manques.length > 1 ? "s" : ""}
              </summary>
              <ul className="mt-2 divide-y divide-[#eef0f5] text-[0.8rem] text-[#151a33]">
                {manques.map((manque) => (
                  <li
                    key={`${manque.logement}-${manque.libelle}`}
                    className="flex items-center justify-between gap-3 py-1.5"
                  >
                    <span className="min-w-0">
                      {manque.libelle} — {manque.logement}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        ouvrirAjout({
                          nom: `${manque.libelle} - ${manque.logement}`,
                          logement: manque.logement,
                        })
                      }
                      aria-label={`Ajouter ${manque.libelle} — ${manque.logement}`}
                      className="shrink-0 rounded-[8px] border border-[#e3e6ef] px-2 py-0.5 text-[0.75rem] font-semibold text-[#1d2fa0] hover:bg-[#f0f3fc]"
                    >
                      Ajouter
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          ) : (
            <p className="font-bold text-[#151a33]">Tous les documents obligatoires sont à jour.</p>
          )}
        </section>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[clamp(26px,3vw,34px)] font-extrabold leading-tight text-[#151a33]">
              Gestion
            </h1>
            <p className="mt-1 text-sm text-[#646a8a]">
              Tous les documents de vos logements, classés par catégorie
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <label className="flex h-10 w-full min-w-0 items-center gap-2 rounded-[10px] border border-[#e3e6ef] bg-white px-3 sm:w-[240px]">
              <Search aria-hidden className="size-4 shrink-0 text-[#646a8a]" />
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher un document…"
                aria-label="Rechercher un document"
                className="h-full w-full min-w-0 bg-transparent text-sm text-[#151a33] outline-none placeholder:text-[#646a8a]"
              />
            </label>
            <button
              type="button"
              onClick={() => ouvrirAjout()}
              className={`${BOUTON_PRIMAIRE} h-10 px-4 text-sm`}
            >
              + Ajouter un document
            </button>
          </div>
        </div>

        <div className="@container">
          <ul
            aria-label="Catégories de documents"
            className="grid grid-cols-1 gap-4 @md:grid-cols-2 @2xl:grid-cols-3 @[60rem]:grid-cols-6 @[60rem]:gap-2.5 @[70rem]:gap-5"
          >
            {CATEGORIES_GESTION.map((categorie) => {
              const toutes = piecesCategorie(categorie.vue, session.documents, session.edl);
              const pieces = filtrerPieces(toutes, recherche);
              const { icone: Icone, fond, trait } = ICONES[categorie.id];
              return (
                <li key={categorie.id} className={`${CARTE} @container flex flex-col`}>
                  <article
                    aria-labelledby={`gestion-${categorie.id}`}
                    className="flex h-full flex-col px-2.5 py-4 @min-[10.5rem]:p-4"
                  >
                    <span
                      aria-hidden
                      className={`flex size-12 items-center justify-center rounded-[14px] ${fond} @min-[10.5rem]:size-14 @min-[10.5rem]:rounded-2xl`}
                    >
                      <Icone
                        className={`size-6 ${trait} @min-[10.5rem]:size-7`}
                        strokeWidth={1.8}
                      />
                    </span>
                    <h2
                      id={`gestion-${categorie.id}`}
                      className="mt-3 text-[15px] font-bold leading-snug text-[#151a33] @min-[10.5rem]:mt-4 @min-[10.5rem]:text-base"
                    >
                      {categorie.titre}
                    </h2>
                    <p
                      className="mt-1.5 line-clamp-2 text-[13px] leading-5 text-[#646a8a] @min-[10.5rem]:mt-2"
                      title={categorie.description}
                    >
                      {categorie.description}
                    </p>
                    <p className="mt-3 text-[13px] text-[#646a8a] @min-[10.5rem]:mt-4">
                      {libelleNombreDocuments(pieces.length)}
                    </p>
                    {enRecherche && pieces.length > 0 ? (
                      <ul
                        aria-label={`Résultats dans ${categorie.titre}`}
                        className="mt-1.5 space-y-0.5 text-[13px] text-[#151a33]"
                      >
                        {pieces.slice(0, 3).map((piece) => (
                          <li key={piece.id} className="truncate">
                            {piece.titre}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <div className="mt-auto pt-4">
                      <Link
                        to="/documents"
                        search={rechercheDestination(categorie)}
                        aria-label={`Accéder aux documents — ${categorie.titre}`}
                        className={`${BOUTON_PRIMAIRE} h-10 w-full min-w-0 px-1 text-[11px] @min-[10.5rem]:px-1.5 @min-[10.5rem]:text-xs`}
                      >
                        Accéder aux documents
                      </Link>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </div>

        <section aria-labelledby="gestion-activite" className={`${CARTE} px-4 py-3`}>
          <h2 id="gestion-activite" className="text-sm font-bold text-[#151a33]">
            Activité récente
          </h2>
          {activite.length === 0 ? (
            <p className="mt-2 text-sm text-[#646a8a]">Aucune activité pour l'instant</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {activite.map((doc) => (
                <li key={doc.id} className="text-[0.8rem] text-[#151a33]">
                  <span className="font-semibold">{doc.titre}</span>
                  <span className="text-[#646a8a]">
                    {" "}
                    · {doc.modifiePar || "Compte"} · {doc.date || "date non renseignée"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <Dialog open={ajout} onOpenChange={setAjout}>
          <DialogContent className="max-w-md">
            <DialogTitle>Ajouter un document</DialogTitle>
            <label className="mt-3 block text-sm">
              Nom du document
              <input
                value={nomDoc}
                onChange={(e) => setNomDoc(e.target.value)}
                placeholder="ex. DPE - Belleville.pdf"
                className="mt-1 h-10 w-full rounded-lg border border-border px-3 text-sm"
              />
            </label>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label className="block text-sm">
                Catégorie
                <select
                  aria-label="Catégorie"
                  value={categorieId}
                  onChange={(e) => setCategorieId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-border px-2 text-sm"
                >
                  {CATEGORIES_AJOUT_GESTION.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.libelle}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                Logement
                <select
                  aria-label="Logement"
                  value={logementDoc}
                  onChange={(e) => setLogementDoc(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-border px-2 text-sm"
                >
                  {session.biens.map((bien) => (
                    <option key={bien.id} value={bien.nom}>
                      {bien.nom}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAjout(false)}
                className="h-9 rounded-lg border border-border px-3 text-sm"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={!nomDoc.trim() || !logementDoc}
                onClick={() => {
                  ajouterDocument(
                    documentAjoute({
                      id: `doc-${Date.now()}`,
                      titre: nomDoc.trim(),
                      categorieId,
                      logement: logementDoc,
                      date: new Date().toLocaleDateString("fr-FR"),
                      modifiePar: [auth?.prenom, auth?.nom].filter(Boolean).join(" "),
                    }),
                  );
                  setNomDoc("");
                  setAjout(false);
                  toastOk("Document ajouté.");
                }}
                className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                Ajouter
              </button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
