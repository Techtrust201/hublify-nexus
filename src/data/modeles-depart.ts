import { MODELES_DOCS, type ModeleDoc } from "@/data/documents-mo1";

/**
 * Modèles de documents donnés à chaque nouvel espace gestionnaire (baux, quittances,
 * factures, contrats…).
 *
 * Source : la liste du dépôt (`MODELES_DOCS`), la même que le seed semait dans l'espace de
 * démonstration. On n'en garde que ce qui décrit le modèle (désignation, type, catégorie) :
 * les compteurs de la maquette (dernière utilisation, nombre d'utilisations, favoris,
 * références INV-…) n'ont aucun sens pour un compte qui démarre, ils repartent de zéro.
 * Un modèle ajouté à `MODELES_DOCS` est donc donné aux espaces créés ensuite, sans autre
 * changement.
 */

/** « (copie) » vient de la démo (modèle dupliqué) : un modèle de départ n'est la copie de rien. */
function designationDeDepart(designation: string) {
  return designation.replace(/\s*\(copie\)\s*$/i, "").trim();
}

export function referenceDeDepart(index: number) {
  return `MOD-${String(index + 1).padStart(3, "0")}`;
}

export function modelesDeDepart(source: readonly ModeleDoc[] = MODELES_DOCS): ModeleDoc[] {
  const vus = new Set<string>();
  const modeles: ModeleDoc[] = [];
  for (const m of source) {
    if (vus.has(m.id)) continue;
    vus.add(m.id);
    modeles.push({
      id: m.id,
      designation: designationDeDepart(m.designation),
      type: m.type,
      categorie: m.categorie,
      derniere: "—",
      utilisations: 0,
      reference: referenceDeDepart(modeles.length),
      favori: false,
    });
  }
  return modeles;
}

/** Surface commune au pool (`Sql.query`) et à un client pg en transaction. */
export type ExecuterRequete = (texte: string, valeurs: unknown[]) => Promise<unknown>;

/**
 * Requête unique d'insertion des modèles de départ pour une organisation.
 * Idempotente : `on conflict do nothing` sur (org_id, id). Rejouée, elle n'ajoute rien et ne
 * touche jamais un modèle que le compte a déjà modifié.
 */
export function requeteModelesDepart(
  orgId: string,
  modeles: readonly ModeleDoc[] = modelesDeDepart(),
): { texte: string; valeurs: unknown[] } {
  const valeurs: unknown[] = [orgId];
  const lignes = modeles.map((m) => {
    const base = valeurs.length;
    valeurs.push(m.id, m.designation, m.type, m.categorie, m.derniere, m.utilisations, m.reference);
    const p = (i: number) => `$${base + i}`;
    return `($1::uuid, ${p(1)}, ${p(2)}, ${p(3)}, ${p(4)}, ${p(5)}, ${p(6)}::int, ${p(7)}, false)`;
  });
  const texte = `insert into public.modeles_documents
      (org_id, id, designation, type_doc, categorie, derniere, utilisations, reference, favori)
    values ${lignes.join(",\n      ")}
    on conflict (org_id, id) do nothing`;
  return { texte, valeurs };
}

export async function semerModelesDepart(executer: ExecuterRequete, orgId: string) {
  const modeles = modelesDeDepart();
  if (modeles.length === 0) return;
  const { texte, valeurs } = requeteModelesDepart(orgId, modeles);
  await executer(texte, valeurs);
}
