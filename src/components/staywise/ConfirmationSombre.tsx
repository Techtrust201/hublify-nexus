import { useEffect, useState } from "react";
import {
  abonnerConfirmationSombre,
  effacerConfirmationSombre,
  lireConfirmationSombre,
} from "@/lib/confirmation-sombre";

/**
 * Confirmation sombre en bas au centre, comme la maquette Yannick (vidéo 1, 04:44) :
 * « Dates bloquées : 6 mai → 7 mai (2 nuits) · Californie. »
 * (Le Toaster global est clair ; celui-ci reprend la pastille sombre de la maquette.)
 * Pour l'afficher : `afficherConfirmationSombre` depuis `@/lib/confirmation-sombre`.
 */

export function ConfirmationSombre({ duree = 4500 }: { duree?: number }) {
  const [message, setMessage] = useState(lireConfirmationSombre);

  useEffect(() => {
    const maj = () => setMessage(lireConfirmationSombre());
    const desabonner = abonnerConfirmationSombre(maj);
    maj();
    return desabonner;
  }, []);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => effacerConfirmationSombre(message.id), message.duree ?? duree);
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
      <div className="flex max-w-[92vw] items-center gap-4 rounded-xl bg-[#151732] px-5 py-[13px] text-[14px] font-semibold text-white shadow-[0_10px_30px_rgba(0,0,0,0.25)]">
        <span>{message.texte}</span>
        {message.action ? (
          <button
            type="button"
            data-testid="confirmation-sombre-action"
            onClick={() => {
              const action = message.action;
              effacerConfirmationSombre(message.id);
              action?.onClick();
            }}
            className="pointer-events-auto -my-1 shrink-0 rounded-lg bg-white/12 px-3 py-1 text-[13px] font-bold text-[#c7cbff] hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
          >
            {message.action.libelle}
          </button>
        ) : null}
      </div>
    </div>
  );
}
