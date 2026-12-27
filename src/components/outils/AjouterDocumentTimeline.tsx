import { useState } from "react";
import { Plus } from "lucide-react";
import { useAuth, useDroit } from "@/auth/auth-context";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ajouterDocument } from "@/data/documents-store";
import { idNouveau, useSession } from "@/data/session";
import { CATEGORIES_AJOUT_GESTION, documentAjoute } from "@/lib/document-ajout";
import { toastErreur, toastOk } from "@/lib/feedback";
import { jourParisIso } from "@/lib/jour-local";

const champ =
  "mt-1 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm text-[#151a33]";

function lireFichier(f: File): Promise<{ nom: string; mime: string; base64: string }> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(r.error);
    r.onload = () => {
      const s = String(r.result ?? "");
      resolve({
        nom: f.name,
        mime: f.type || "application/octet-stream",
        base64: s.slice(s.indexOf(",") + 1),
      });
    };
    r.readAsDataURL(f);
  });
}

export function AjouterDocumentTimeline() {
  const session = useSession();
  const auth = useAuth();
  const peut = useDroit("voir-documents");
  const [ouvert, setOuvert] = useState(false);
  const [titre, setTitre] = useState("");
  const [categorie, setCategorie] = useState<string>("logements");
  const [logement, setLogement] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [envoi, setEnvoi] = useState(false);

  if (!peut) return null;

  const enregistrer = async () => {
    if (!titre.trim() || envoi) return;
    setEnvoi(true);
    try {
      if (fichier && fichier.size > 5 * 1024 * 1024) {
        toastErreur("Le fichier dépasse 5 Mo.");
        return;
      }
      const doc = documentAjoute({
        id: idNouveau("doc"),
        titre: titre.trim(),
        categorieId: categorie,
        logement: logement || "Général",
        date: jourParisIso(),
        modifiePar: [auth?.prenom, auth?.nom].filter(Boolean).join(" "),
      });
      if (fichier) {
        doc.fichier = await lireFichier(fichier);
        doc.taille = `${Math.max(1, Math.round(fichier.size / 1024))} Ko`;
      }
      ajouterDocument(doc);
      toastOk("Document ajouté.");
      setOuvert(false);
      setTitre("");
      setLogement("");
      setCategorie("logements");
      setFichier(null);
    } catch {
      toastErreur("Impossible de lire ce fichier.");
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-[#002fa7] px-4 text-sm font-semibold text-white hover:bg-[#002382]"
      >
        <Plus className="size-4" aria-hidden />
        Ajouter un document
      </button>
      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent>
          <DialogTitle>Ajouter un document</DialogTitle>
          <DialogDescription>
            Le document est enregistré dans Gestion et apparaît dans la Time Line.
          </DialogDescription>
          <form
            className="grid gap-3 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              void enregistrer();
            }}
          >
            <label>
              Titre
              <input
                required
                className={champ}
                value={titre}
                onChange={(e) => setTitre(e.target.value)}
              />
            </label>
            <label>
              Catégorie
              <select
                className={champ}
                value={categorie}
                onChange={(e) => setCategorie(e.target.value)}
              >
                {CATEGORIES_AJOUT_GESTION.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.libelle}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Logement
              <select
                className={champ}
                value={logement}
                onChange={(e) => setLogement(e.target.value)}
              >
                <option value="">Général</option>
                {session.biens.map((b) => (
                  <option key={b.id} value={b.nom}>
                    {b.nom}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Fichier (facultatif)
              <input
                type="file"
                className="mt-1 block w-full text-sm"
                onChange={(e) => setFichier(e.target.files?.[0] ?? null)}
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOuvert(false)}
                className="h-10 rounded-[10px] border border-[#e3e6ef] px-4"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={!titre.trim() || envoi}
                className="h-10 rounded-[10px] bg-[#002fa7] px-4 font-semibold text-white disabled:opacity-45"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
