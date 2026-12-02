import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Banniere } from "@/components/staywise/Banniere";
import { useAuth } from "@/auth/auth-context";
import { useSession } from "@/data/session";
import { ajouterDocument } from "@/data/documents-store";
import { CATEGORIES_AJOUT_GESTION, documentAjoute } from "@/lib/document-ajout";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { toastOk } from "@/lib/feedback";
import type { DocMo1, VueDocuments } from "@/data/documents-mo1";
import type { DossierEdl } from "@/data/edl-mo1";
import { documentsObligatoiresManquants } from "@/lib/documents-obligatoires";

export const Route = createFileRoute("/gestion")({
  head: () => ({ meta: [{ title: "Gestion — Hublify" }] }),
  component: PageGestion,
});

const CATEGORIES: {
  id: string;
  titre: string;
  image: string;
  vue: VueDocuments;
  vers: "/documents";
}[] = [
  {
    id: "occupants",
    titre: "Occupants logements",
    image: "/staywise/occupants.jpg",
    vue: "residents",
    vers: "/documents",
  },
  {
    id: "etats",
    titre: "États des lieux",
    image: "/staywise/etats.jpg",
    vue: "etats",
    vers: "/documents",
  },
  {
    id: "logements",
    titre: "Documents logements",
    image: "/staywise/logements.jpg",
    vue: "logements",
    vers: "/documents",
  },
  {
    id: "prestataires",
    titre: "Prestataires",
    image: "/staywise/prestataires.jpg",
    vue: "inventaire-presta",
    vers: "/documents",
  },
  {
    id: "proprietaires",
    titre: "Propriétaires",
    image: "/staywise/proprietaires.jpg",
    vue: "proprio",
    vers: "/documents",
  },
  {
    id: "acces",
    titre: "Gestion des accès",
    image: "/staywise/acces.jpg",
    vue: "fiches",
    vers: "/documents",
  },
];

function lignesCategorie(
  vue: VueDocuments,
  documents: DocMo1[],
  edl: DossierEdl[],
): { id: string; titre: string }[] {
  if (vue === "etats") {
    return edl.map((dossier) => ({
      id: dossier.id,
      titre: `${dossier.type} — ${dossier.occupant || dossier.logement}`,
    }));
  }
  if (vue === "inventaire-presta") {
    return documents
      .filter((doc) => doc.occupant === "prestataires")
      .map((doc) => ({ id: doc.id, titre: doc.titre }));
  }
  if (vue === "fiches") {
    return documents
      .filter((doc) => /accès|acces|livret/i.test(doc.titre))
      .map((doc) => ({ id: doc.id, titre: doc.titre }));
  }
  return documents
    .filter((doc) => doc.vue === vue && !(vue === "residents" && doc.occupant === "prestataires"))
    .map((doc) => ({ id: doc.id, titre: doc.titre }));
}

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

  return (
    <AppShell titre="Gestion" attendDonnees>
      <Banniere initiale={(auth?.prenom?.[0] ?? "?").toUpperCase()} />
      <div className="relative z-10 -mt-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold">Gestion</h2>
            <p className="text-sm text-muted-foreground">
              Tous les documents de vos logements, classés par catégorie
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher un document..."
              aria-label="Rechercher un document"
              className="h-9 rounded-lg border border-border bg-card px-3 text-sm"
            />
            <button
              type="button"
              onClick={() => {
                setLogementDoc(session.biens[0]?.nom ?? "");
                setAjout(true);
              }}
              className="h-9 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
            >
              + Ajouter un document
            </button>
          </div>
        </div>
        {session.biens.length === 0 ? (
          <p className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground shadow-card">
            Aucun logement pour l'instant. Les documents obligatoires s'afficheront ici dès qu'un
            bien sera enregistré.
          </p>
        ) : manques.length > 0 ? (
          <details className="rounded-lg border border-alert/30 bg-card px-4 py-3 text-sm shadow-card">
            <summary className="cursor-pointer font-medium text-alert">
              {manques.length} document{manques.length > 1 ? "s" : ""} obligatoire
              {manques.length > 1 ? "s" : ""} manquant{manques.length > 1 ? "s" : ""}
            </summary>
            <ul className="mt-2 space-y-1 text-[0.78rem] text-foreground">
              {manques.map((manque) => (
                <li key={`${manque.logement}-${manque.libelle}`}>
                  {manque.libelle} — {manque.logement}
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <p className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground shadow-card">
            Aucun document obligatoire manquant sur les logements enregistrés.
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((categorie) => {
            const pieces = lignesCategorie(categorie.vue, session.documents, session.edl).filter(
              (piece) =>
                !recherche.trim() ||
                piece.titre.toLowerCase().includes(recherche.trim().toLowerCase()),
            );
            return (
              <article
                key={categorie.id}
                className="overflow-hidden rounded-lg border border-border bg-card shadow-card"
              >
                <img src={categorie.image} alt="" className="h-24 w-full object-cover" />
                <div className="px-3 py-2">
                  <h2 className="text-sm font-medium">{categorie.titre}</h2>
                  {pieces.length === 0 ? (
                    <p className="mt-1 text-[0.72rem] text-muted-foreground">
                      Aucune donnée pour l'instant
                    </p>
                  ) : (
                    <ul className="mt-1 space-y-0.5 text-[0.72rem] text-muted-foreground">
                      {pieces.slice(0, 3).map((piece) => (
                        <li key={piece.id} className="truncate">
                          {piece.titre}
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link
                    to={categorie.vers}
                    search={
                      categorie.id === "prestataires"
                        ? { vue: "residents", onglet: "prestataires" }
                        : categorie.id === "occupants"
                          ? { vue: "residents", onglet: "locataires" }
                          : categorie.vue === "logements" ||
                              categorie.vue === "proprio" ||
                              categorie.vue === "fiches" ||
                              categorie.vue === "etats"
                            ? { vue: categorie.vue }
                            : {}
                    }
                    className="mt-2 inline-flex text-[0.72rem] text-primary hover:underline"
                  >
                    Accéder aux documents
                  </Link>
                </div>
              </article>
            );
          })}
        </div>

        <section className="rounded-lg border border-border bg-card px-4 py-3 shadow-card">
          <h2 className="text-sm font-medium">Activité récente</h2>
          {activite.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Aucune activité pour l'instant</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {activite.map((doc) => (
                <li key={doc.id} className="text-[0.78rem]">
                  <span className="font-medium">{doc.titre}</span>
                  <span className="text-muted-foreground">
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
