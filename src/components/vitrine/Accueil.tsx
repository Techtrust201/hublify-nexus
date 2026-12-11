import { useEffect } from "react";
import { AppPrestataire } from "./AppPrestataire";
import { ajusterSectionsVitrine } from "./ajustement-ecran";
import { Createurs } from "./Createurs";
import { Cycle } from "./Cycle";
import { DossierLocataire } from "./DossierLocataire";
import { Equipe } from "./Equipe";
import { Faq } from "./Faq";
import { GestionComplete } from "./GestionComplete";
import { Hero } from "./Hero";
import { Marketplace } from "./Marketplace";
import { Potentiel } from "./Potentiel";
import { Serenite } from "./Serenite";
import { Tarifs } from "./Tarifs";

// Exécuté dès l'analyse du HTML, juste après les sections : la mise à l'échelle est en place
// avant le premier affichage (pas de décalage de mise en page à l'hydratation).
const SCRIPT_AJUSTEMENT = `(${ajusterSectionsVitrine.toString()})();`;

/** Vitrine publique de Hublify (maquette « hublify-landing » validée le 09/12/2026). */
export function Accueil() {
  useEffect(() => {
    ajusterSectionsVitrine();
    window.addEventListener("resize", ajusterSectionsVitrine);
    void document.fonts?.ready.then(ajusterSectionsVitrine);
    return () => {
      window.removeEventListener("resize", ajusterSectionsVitrine);
      document.getElementById("lp-ajustement")?.remove();
    };
  }, []);

  return (
    <>
      <Hero />
      <Potentiel />
      <Cycle />
      <GestionComplete />
      <DossierLocataire />
      <Marketplace />
      <Equipe />
      <AppPrestataire />
      <Createurs />
      <Serenite />
      <Tarifs />
      <Faq />
      {/* Le texte sérialisé diffère entre les transformations serveur et client : rien à hydrater. */}
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT_AJUSTEMENT }} />
    </>
  );
}
