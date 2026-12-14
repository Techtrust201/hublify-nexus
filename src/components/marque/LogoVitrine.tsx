import { Link } from "@tanstack/react-router";
import { LOGO_APP, NOM_APP } from "@/components/marque/marque-hucasa";

/**
 * Logo officiel Hücasa de la vitrine (kit de marque, Logos/hucasa-logo.svg, 466 × 154,
 * fond transparent). Décision de Hugo du 14/12/2026 : la vitrine passe en « Hücasa ».
 */
export function LogoVitrine() {
  return (
    <Link to="/" className="logo-a" aria-label={`${NOM_APP}, accueil`} activeProps={{}}>
      <img src={LOGO_APP} alt={NOM_APP} width={466} height={154} className="logo" />
    </Link>
  );
}
