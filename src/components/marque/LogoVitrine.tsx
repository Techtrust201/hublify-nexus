import { Link } from "@tanstack/react-router";
import { NOM_APP } from "@/components/marque/marque-hucasa";

/**
 * Logo officiel Hücasa de la vitrine (maquette « Hücasa — landing de travail »).
 * En-tête : version signature avec baseline « Hybrid Unified Calendar And Stays Anywhere » (421 × 128).
 * Pied de page : version compacte (421 × 100).
 */
export function LogoVitrine({ signature = false }: { signature?: boolean }) {
  return (
    <Link to="/" className="logo-a" aria-label={`${NOM_APP}, accueil`} activeProps={{}}>
      {signature ? (
        <img
          src="/hucasa-logo-signature-serre.svg"
          alt="Hücasa, Hybrid Unified Calendar And Stays Anywhere"
          width={421}
          height={128}
          className="logo logo-sig"
        />
      ) : (
        <img
          src="/hucasa-logo-serre-vitrine.svg"
          alt={NOM_APP}
          width={421}
          height={100}
          className="logo"
        />
      )}
    </Link>
  );
}
