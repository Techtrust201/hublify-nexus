import { Link } from "@tanstack/react-router";
import { LOGO_APP, NOM_APP } from "@/components/marque/marque-hucasa";
import { cn } from "@/lib/utils";

/** Logo officiel Hücasa des pages publiques hors landing (kit de marque, Logos/hucasa-logo.svg). */
export function Logo({ className, vers = "/" }: { className?: string; vers?: "/" | "/connexion" }) {
  return (
    <Link to={vers} aria-label={NOM_APP} className={cn("inline-flex items-center", className)}>
      <img src={LOGO_APP} alt="" width={466} height={154} className="block h-[60px] w-auto" />
    </Link>
  );
}
