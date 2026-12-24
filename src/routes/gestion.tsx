import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ClipboardCheck,
  Clock,
  FileText,
  Folder,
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
import { ILLUSTRATIONS_GESTION } from "@/components/gestion/IllustrationsGestion";

export const Route = createFileRoute("/gestion")({
  head: () => ({ meta: [{ title: "Gestion — Hücasa" }] }),
  component: PageGestion,
});

/** Icône et pastille de couleur de chaque carte, d'après la maquette Hücasa (gBody / GBG). */
const ICONES: Record<IconeCategorieGestion, { icone: LucideIcon; fond: string }> = {
  occupants: { icone: Users, fond: "bg-[#dce5fd]" },
  etats: { icone: ClipboardCheck, fond: "bg-[#fde3e6]" },
  logements: { icone: House, fond: "bg-[#ddf1e4]" },
  prestataires: { icone: UserPen, fond: "bg-[#fde3e6]" },
  proprietaires: { icone: User, fond: "bg-[#ddf1e4]" },
  acces: { icone: KeyRound, fond: "bg-[#dce5fd]" },
};

const BOUTON_PRIMAIRE =
  "inline-flex cursor-pointer items-center justify-center whitespace-nowrap rounded-[10px] bg-[#002fa7] font-semibold text-white hover:bg-[#002382]";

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
  const activite = useMemo(() => [...session.documents].reverse().slice(0, 5), [session.documents]);
  const enRecherche = recherche.trim().length > 0;

  function ouvrirAjout(prerempli?: { nom: string; logement: string }) {
    setNomDoc(prerempli?.nom ?? "");
    if (prerempli) setCategorieId("logements");
    setLogementDoc(prerempli?.logement ?? session.biens[0]?.nom ?? "Général");
    setAjout(true);
  }

  return (
    <AppShell attendDonnees>
      <div className="space-y-4 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#0f172a]">
        {/* Alerte documents obligatoires (.alert) */}
        <section
          aria-label="Documents obligatoires"
          className={
            manques.length > 0
              ? "rounded-[12px] border border-[#f3bdb3] bg-white px-3.5 py-3 text-[14px]"
              : "rounded-[12px] border border-[#bfe3c8] bg-white px-3.5 py-3 text-[14px]"
          }
        >
          {session.biens.length === 0 ? (
            <p className="m-0 text-[#667085]">
              Aucun logement pour l’instant. Les documents obligatoires s’afficheront ici dès qu’un
              bien sera enregistré.
            </p>
          ) : manques.length > 0 ? (
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
                <AlertTriangle className="size-5 shrink-0 text-[#d9442f]" aria-hidden />
                <span className="min-w-0">
                  <b className="block font-bold text-[#0f172a]">
                    {manques.length} document{manques.length > 1 ? "s" : ""} obligatoire
                    {manques.length > 1 ? "s" : ""} manquant{manques.length > 1 ? "s" : ""} ou
                    expiré{manques.length > 1 ? "s" : ""}
                  </b>
                  <small className="block text-[12.5px] font-normal text-[#667085]">
                    Cliquez pour voir et compléter par logement — DPE, CREP, électricité, gaz,
                    risques, bruit
                  </small>
                </span>
              </summary>
              <ul className="mt-3 divide-y divide-[#eef1f8] border-t border-[#eef1f8] pt-1 text-[13px] text-[#0f172a]">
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
                      className="shrink-0 cursor-pointer rounded-[8px] border border-[#e3e7f0] px-2.5 py-0.5 text-[12px] font-semibold text-[#002fa7] hover:bg-[#f0f3fc]"
                    >
                      Ajouter
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          ) : (
            <p className="m-0 font-bold text-[#0f172a]">
              Tous les documents obligatoires sont à jour.
            </p>
          )}
        </section>

        {/* En-tête (.pagehead) */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="m-0 text-[clamp(26px,3vw,34px)] font-bold leading-[1.1] tracking-[-0.02em] text-[#0f172a]">
              Gestion
            </h1>
            <p className="mb-0 mt-1 text-[15px] text-[#667085]">
              Tous les documents de vos logements, classés par catégorie
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
            <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-[12px] border border-[#e3e7f0] bg-white px-3 sm:w-[306px]">
              <Search aria-hidden className="size-4 shrink-0 text-[#667085]" />
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher un document…"
                aria-label="Rechercher un document"
                className="h-full w-full min-w-0 bg-transparent text-[15px] text-[#0f172a] outline-none placeholder:text-[#667085]"
              />
            </label>
            <button
              type="button"
              onClick={() => ouvrirAjout()}
              className={`${BOUTON_PRIMAIRE} h-11 px-4 text-[15px]`}
            >
              + Ajouter un document
            </button>
          </div>
        </div>

        {/* Grille 6 cartes (.gc6 : 3 colonnes PC, 2 colonnes mobile) */}
        <ul
          aria-label="Catégories de documents"
          className="grid grid-cols-2 gap-3.5 lg:grid-cols-3 lg:gap-[18px]"
        >
          {CATEGORIES_GESTION.map((categorie) => {
            const toutes = piecesCategorie(categorie.vue, session.documents, session.edl);
            const pieces = filtrerPieces(toutes, recherche);
            const { icone: Icone, fond } = ICONES[categorie.id];
            const svgMarkup = ILLUSTRATIONS_GESTION[categorie.id];
            return (
              <li
                key={categorie.id}
                className="relative flex min-h-[200px] flex-col overflow-hidden rounded-[16px] border border-[#e3e7f0] bg-white px-4 pb-4 pt-4 shadow-[0_2px_10px_rgba(20,30,80,.05)] sm:px-[22px] sm:pb-[18px] sm:pt-[20px]"
              >
                {/* Illustration architecturale maquette (.gcp) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-[48%] overflow-hidden opacity-85 [mask-image:linear-gradient(to_right,transparent,black_42%)] [-webkit-mask-image:linear-gradient(to_right,transparent,black_42%)]"
                >
                  <div className="h-full w-full" dangerouslySetInnerHTML={{ __html: svgMarkup }} />
                  <div className="absolute inset-0 bg-gradient-to-r from-white via-white/75 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white via-white/85 to-transparent" />
                </div>

                <article
                  aria-labelledby={`gestion-${categorie.id}`}
                  className="relative z-10 flex h-full flex-col"
                >
                  <span
                    aria-hidden
                    className={`grid size-14 place-items-center rounded-[14px] sm:size-[76px] ${fond}`}
                  >
                    <Icone className="size-7 text-[#002fa7] sm:size-9" strokeWidth={1.5} />
                  </span>

                  <h2
                    id={`gestion-${categorie.id}`}
                    className="mb-0.5 mt-3.5 pr-2 text-[16px] font-semibold leading-snug text-[#0f172a] sm:text-[19px]"
                  >
                    {categorie.titre}
                  </h2>

                  <p
                    className="mb-3 max-w-full truncate text-[12.5px] text-[#667085]"
                    title={categorie.description}
                  >
                    {categorie.description}
                  </p>

                  {enRecherche && pieces.length > 0 ? (
                    <ul
                      aria-label={`Résultats dans ${categorie.titre}`}
                      className="mb-2 space-y-0.5 text-[12.5px] text-[#0f172a]"
                    >
                      {pieces.slice(0, 3).map((piece) => (
                        <li key={piece.id} className="truncate">
                          {piece.titre}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-2">
                    <Link
                      to="/documents"
                      search={rechercheDestination(categorie)}
                      aria-label={`Accéder aux documents — ${categorie.titre}`}
                      className={`${BOUTON_PRIMAIRE} h-9 px-3.5 text-[12.5px] sm:h-10 sm:min-w-[195px] sm:px-4 sm:text-[13.5px]`}
                    >
                      Accéder aux documents
                    </Link>
                    <small className="whitespace-nowrap text-[12px] text-[#667085]">
                      {libelleNombreDocuments(pieces.length)}
                    </small>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>

        {/* Bloc inférieur (.gbot : Activité récente + encart centralisé) */}
        <div className="grid grid-cols-1 gap-[18px] pt-0.5 lg:grid-cols-[2.6fr_1fr]">
          <section
            aria-labelledby="gestion-activite"
            className="overflow-hidden rounded-[16px] border border-[#e3e7f0] bg-white"
          >
            <div className="flex items-center gap-3 border-b border-[#e3e7f0] px-[18px] py-3.5">
              <Clock className="size-5 shrink-0 text-[#667085]" aria-hidden />
              <div>
                <h2 id="gestion-activite" className="m-0 text-[14px] font-semibold text-[#0f172a]">
                  Activité récente
                </h2>
                <small className="block text-[11px] text-[#667085]">
                  Derniers documents consultés ou modifiés
                </small>
              </div>
            </div>
            {activite.length === 0 ? (
              <p className="m-0 px-[18px] py-4 text-[13.5px] text-[#667085]">
                Aucun document pour le moment.
              </p>
            ) : (
              <ul className="divide-y divide-[#e3e7f0]">
                {activite.map((doc) => (
                  <li key={doc.id}>
                    <Link
                      to="/documents"
                      className="grid grid-cols-[20px_1fr_auto] items-center gap-3 px-[18px] py-3 text-[#0f172a] hover:bg-[#f6f8fd] sm:grid-cols-[20px_1fr_auto_110px]"
                    >
                      <FileText className="size-[18px] shrink-0 text-[#002fa7]" aria-hidden />
                      <b className="truncate text-[14px] font-medium">{doc.titre}</b>
                      <span className="hidden truncate text-[13px] text-[#667085] sm:inline">
                        {doc.modifiePar || "Compte"}
                      </span>
                      <small className="whitespace-nowrap text-right text-[12px] text-[#667085]">
                        {doc.date || "—"}
                      </small>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="flex flex-col gap-3.5 rounded-[16px] bg-[#d6e0fb] px-6 py-[22px] text-[#14204a]">
            <div className="flex items-center gap-3.5">
              <Folder className="size-10 shrink-0 text-[#002fa7]" strokeWidth={1.4} aria-hidden />
              <small className="text-[14px] font-medium leading-[1.35]">
                Un espace centralisé pour tous vos documents
              </small>
            </div>
            <p className="m-0 text-[16px] leading-[1.5]">
              Accédez rapidement à vos documents et gardez votre gestion locative en toute sécurité.
            </p>
            <Link
              to="/prise-en-main"
              className={`${BOUTON_PRIMAIRE} h-10 self-start px-4 text-[14px]`}
            >
              En savoir plus
            </Link>
          </aside>
        </div>

        <Dialog open={ajout} onOpenChange={setAjout}>
          <DialogContent className="max-w-lg rounded-2xl border border-[#e3e6ef] bg-white p-6 text-[#151a33] shadow-xl">
            <DialogTitle className="text-lg font-extrabold tracking-tight text-[#151a33]">
              Ajouter un document
            </DialogTitle>
            <p className="mt-1 text-xs text-[#646a8a]">
              Enregistrez un document dans votre espace Gestion et rattachez-le à une catégorie.
            </p>
            <label className="mt-4 block text-xs font-semibold text-[#151a33]">
              Nom du document
              <input
                value={nomDoc}
                onChange={(e) => setNomDoc(e.target.value)}
                placeholder="ex. DPE - Belleville.pdf"
                className="mt-1.5 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm font-normal text-[#151a33] outline-none placeholder:text-[#646a8a] focus:border-[#002fa7]"
              />
            </label>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-[#151a33]">
                Catégorie
                <select
                  aria-label="Catégorie"
                  value={categorieId}
                  onChange={(e) => setCategorieId(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm font-normal text-[#151a33] outline-none focus:border-[#002fa7]"
                >
                  {CATEGORIES_AJOUT_GESTION.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.libelle}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#151a33]">
                Logement
                <select
                  aria-label="Logement"
                  value={logementDoc}
                  onChange={(e) => setLogementDoc(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm font-normal text-[#151a33] outline-none focus:border-[#002fa7]"
                >
                  {session.biens.length === 0 ? (
                    <option value="Général">Général (aucun logement)</option>
                  ) : (
                    session.biens.map((bien) => (
                      <option key={bien.id} value={bien.nom}>
                        {bien.nom}
                      </option>
                    ))
                  )}
                </select>
              </label>
            </div>
            {session.biens.length === 0 ? (
              <p className="mt-3 rounded-[10px] border border-[#e3e6ef] bg-[#f6f7fb] px-3 py-2 text-xs text-[#646a8a]">
                Aucun logement enregistré : le document sera classé en général. Vous pouvez{" "}
                <Link to="/patrimoines" className="font-semibold text-[#002fa7] hover:underline">
                  ajouter un logement
                </Link>{" "}
                à tout moment.
              </p>
            ) : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAjout(false)}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-sm font-semibold text-[#151a33] hover:bg-[#f6f7fb]"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={!nomDoc.trim() || !(logementDoc || session.biens.length === 0)}
                onClick={() => {
                  ajouterDocument(
                    documentAjoute({
                      id: `doc-${Date.now()}`,
                      titre: nomDoc.trim(),
                      categorieId,
                      logement: logementDoc || "Général",
                      date: new Date().toLocaleDateString("fr-FR"),
                      modifiePar: [auth?.prenom, auth?.nom].filter(Boolean).join(" "),
                    }),
                  );
                  setNomDoc("");
                  setAjout(false);
                  toastOk("Document ajouté.");
                }}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Enregistrer dans Gestion
              </button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
