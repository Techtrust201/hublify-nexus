/**
 * Photos des consignes d'une mission (assistant « Configurer la mission », étape Consignes).
 *
 * Stockage : la table existante `fichiers_deposes`, contexte « mission », `ref_id` = première
 * mission de la série (aucune migration). Le dépôt n'est autorisé que si la mission existe en
 * base : on attend donc que l'écriture de la mission soit arrivée (quelques essais espacés).
 * Les identifiants des photos sont ensuite posés dans la méta de chaque mission
 * (`photosConsignes`) : c'est ce qui les rattache (pas de purge des fichiers orphelins) et ce
 * que lit le détail de la mission côté prestataire.
 */
import { modifierMission } from "@/data/session";
import { deposerFichier } from "@/lib/documents.functions";
import { ecrireDescription, lireMetaPrestation } from "@/lib/gestionnaire-planning";
import type { PhotoBrouillon } from "@/lib/assistant-mission";

export type PhotoConsigne = { id: string; nom: string; refId: string };

export function photosConsignesDe(description: string): PhotoConsigne[] {
  const meta = lireMetaPrestation(description) as { photosConsignes?: unknown };
  if (!Array.isArray(meta.photosConsignes)) return [];
  return meta.photosConsignes.filter(
    (p): p is PhotoConsigne =>
      Boolean(p) &&
      typeof (p as PhotoConsigne).id === "string" &&
      typeof (p as PhotoConsigne).refId === "string",
  );
}

export function avecPhotosConsignes(description: string, photos: readonly PhotoConsigne[]) {
  const meta = lireMetaPrestation(description);
  return ecrireDescription(description, { ...meta, photosConsignes: [...photos] } as typeof meta);
}

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function deposerPhotosConsignes(
  missions: ReadonlyArray<{ id: string; description: string }>,
  photos: readonly PhotoBrouillon[],
  essais = 6,
): Promise<{ ok: true; photos: PhotoConsigne[] } | { ok: false; erreur: string }> {
  const premiere = missions[0];
  if (!premiere || photos.length === 0) return { ok: true, photos: [] };
  const deposees: PhotoConsigne[] = [];
  for (const p of photos) {
    let fait = false;
    for (let i = 0; i < essais && !fait; i += 1) {
      const res = await deposerFichier({
        data: {
          contexte: "mission",
          refId: premiere.id,
          cote: "",
          nom: p.nom,
          mime: p.mime,
          base64: p.base64,
        },
      });
      if (res.ok) {
        deposees.push({ id: res.fichier.id, nom: res.fichier.nom, refId: premiere.id });
        fait = true;
      } else if (i < essais - 1) {
        await attendre(800 * (i + 1));
      } else {
        return { ok: false, erreur: `Photo « ${p.nom} » non enregistrée : ${res.erreur}` };
      }
    }
  }
  for (const m of missions) {
    modifierMission(m.id, { description: avecPhotosConsignes(m.description, deposees) });
  }
  return { ok: true, photos: deposees };
}
