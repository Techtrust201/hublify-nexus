import { useEffect } from "react";
import { ICONES_APP } from "@/components/marque/marque-hucasa";

/**
 * Remplace l'icône d'onglet par celle de Hücasa tant qu'un écran de l'application est affiché,
 * puis remet celle de la vitrine (qui garde « Hublify » en attendant la décision de Hugo).
 */
export function useIconesApp() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    const liens = [
      ...document.querySelectorAll<HTMLLinkElement>(
        'link[rel="icon"], link[rel="apple-touch-icon"]',
      ),
    ];
    const avant = liens.map((l) => ({
      l,
      href: l.getAttribute("href"),
      type: l.getAttribute("type"),
    }));
    for (const l of liens) {
      if (l.rel === "apple-touch-icon") l.href = ICONES_APP.apple;
      else if (l.type === "image/x-icon") l.href = ICONES_APP.ico;
      else {
        l.href = ICONES_APP.png;
        l.type = "image/png";
      }
    }
    return () => {
      for (const { l, href, type } of avant) {
        if (href) l.setAttribute("href", href);
        if (type) l.setAttribute("type", type);
      }
    };
  }, []);
}
