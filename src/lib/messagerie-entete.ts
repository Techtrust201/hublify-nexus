import type { Conversation, TypeInterlocuteur } from "@/data/messagerie-mo1";

function normaliser(texte: string) {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Conversations de la vue (boîte ou archives) qui répondent à la recherche :
 * nom, initiales, logement ou extrait, sans tenir compte des accents ni de la casse.
 */
export function filtrerConversations(
  conversations: readonly Conversation[],
  { archives, recherche }: { archives: boolean; recherche: string },
): Conversation[] {
  const q = normaliser(recherche.trim());
  return conversations.filter((c) => {
    if (c.archivee !== archives) return false;
    if (!q) return true;
    return [c.nom, c.initiales, c.bienNom ?? "", c.extrait ?? ""].some((champ) =>
      normaliser(champ).includes(q),
    );
  });
}

/** Bandeau de la maquette : « 0 nouveau message · Tout est lu ». */
export function resumeNonLus(nonLus: number): { titre: string; detail: string } {
  const titre = `${nonLus} nouveau${nonLus > 1 ? "x" : ""} message${nonLus > 1 ? "s" : ""}`;
  const detail =
    nonLus === 0 ? "Tout est lu" : `${nonLus} conversation${nonLus > 1 ? "s" : ""} à lire`;
  return { titre, detail };
}

export type ContactMessagerie = {
  nom: string;
  initiales: string;
  type: TypeInterlocuteur;
  badge: string;
  bienNom?: string;
  /** Conversation la plus pertinente à ouvrir : la première non archivée, sinon une archivée. */
  conversationId: string;
  archivee: boolean;
};

const ORDRE_TYPES: Record<TypeInterlocuteur, number> = {
  voyageur: 0,
  locataire: 1,
  prestataire: 2,
  team: 3,
};

/** Annuaire du bouton « Contacts » : un interlocuteur par nom, trié par type puis par nom. */
export function contactsMessagerie(conversations: readonly Conversation[]): ContactMessagerie[] {
  const parNom = new Map<string, ContactMessagerie>();
  for (const c of conversations) {
    const cle = normaliser(c.nom.trim());
    if (!cle) continue;
    const existant = parNom.get(cle);
    if (existant && !(existant.archivee && !c.archivee)) continue;
    parNom.set(cle, {
      nom: c.nom.trim(),
      initiales: c.initiales,
      type: c.type,
      badge: c.badge,
      ...(c.bienNom ? { bienNom: c.bienNom } : {}),
      conversationId: c.id,
      archivee: c.archivee,
    });
  }
  return [...parNom.values()].sort(
    (a, b) => ORDRE_TYPES[a.type] - ORDRE_TYPES[b.type] || a.nom.localeCompare(b.nom, "fr"),
  );
}

/**
 * Conversation à ouvrir dans la vue filtrée. Indéfinie s'il n'y a aucun résultat :
 * on affiche alors l'état vide, sans rouvrir un fil hors liste.
 */
export function conversationAOuvrir(
  conversations: readonly Conversation[],
  filtre: { archives: boolean; recherche: string },
): Conversation | undefined {
  const liste = filtrerConversations(conversations, filtre);
  if (filtre.archives) return liste[0];
  return liste.find((c) => c.section === "inbox") ?? liste[0];
}
