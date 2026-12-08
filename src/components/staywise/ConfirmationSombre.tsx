import { useEffect, useState } from "react";

/**
 * Confirmation sombre en bas au centre, comme la maquette Yannick (vidéo 1, 04:44) :
 * « Dates bloquées : 6 mai → 7 mai (2 nuits) · Californie. »
 * (Le Toaster global est clair ; celui-ci reprend la pastille sombre de la maquette.)
 */

let messageCourant: { id: number; texte: string } | null = null;
const abonnes = new Set<() => void>();
let compteur = 0;

export function afficherConfirmationSombre(texte: string) {
  compteur += 1;
  messageCourant = { id: compteur, texte };
  abonnes.forEach((fn) => fn());
}

export function ConfirmationSombre({ duree = 4500 }: { duree?: number }) {
  const [message, setMessage] = useState(messageCourant);

  useEffect(() => {
    const maj = () => setMessage(messageCourant);
    abonnes.add(maj);
    return () => {
      abonnes.delete(maj);
    };
  }, []);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => {
      if (messageCourant?.id === message.id) {
        messageCourant = null;
        abonnes.forEach((fn) => fn());
      }
    }, duree);
    return () => clearTimeout(t);
  }, [message, duree]);

  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="confirmation-sombre"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex justify-center px-4"
    >
      <div className="max-w-[92vw] rounded-xl bg-[#151732] px-5 py-[13px] text-[14px] font-semibold text-white shadow-[0_10px_30px_rgba(0,0,0,0.25)]">
        {message.texte}
      </div>
    </div>
  );
}
