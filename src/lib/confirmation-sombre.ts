/**
 * État de la confirmation sombre en bas au centre (Planning P2b, maquette
 * Yannick vidéo 1, 04:44) : « Dates bloquées : 6 mai → 7 mai (2 nuits) · Californie. »
 * Séparé du composant `ConfirmationSombre` pour que ce fichier de composant
 * n'exporte que des composants (règle react-refresh/only-export-components).
 */

export type MessageConfirmationSombre = { id: number; texte: string } | null;

let messageCourant: MessageConfirmationSombre = null;
const abonnes = new Set<() => void>();
let compteur = 0;

export function afficherConfirmationSombre(texte: string) {
  compteur += 1;
  messageCourant = { id: compteur, texte };
  abonnes.forEach((fn) => fn());
}

export function lireConfirmationSombre(): MessageConfirmationSombre {
  return messageCourant;
}

export function abonnerConfirmationSombre(fn: () => void) {
  abonnes.add(fn);
  return () => {
    abonnes.delete(fn);
  };
}

/** Efface le message s'il est toujours celui d'identifiant `id`. */
export function effacerConfirmationSombre(id: number) {
  if (messageCourant?.id === id) {
    messageCourant = null;
    abonnes.forEach((fn) => fn());
  }
}
