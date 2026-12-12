import { Link } from "@tanstack/react-router";

/**
 * Logo dessiné de la maquette « hublify-landing » (fichier img/logo-hublify.svg du zip).
 * Retouche du 11/12/2026 (demande de Hugo) : les deux points rouges au-dessus du « u » sont
 * retirés pour que le logo se lise « Hublify ». Le viewBox est recentré verticalement sur le
 * mot (hauteur inchangée, donc même taille de lettres) pour garder l'alignement.
 */
export function LogoVitrine() {
  return (
    <Link to="/" className="logo-a" aria-label="Hublify, accueil" activeProps={{}}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="60 -878 3436 1230"
        role="img"
        aria-label="Hublify"
        className="logo"
      >
        <path
          fill="#002fa7"
          d="M66 0V-745H221V-423H511V-745H666V0H511V-288H221V0ZM1767 12Q1711 12 1664 -9Q1627 -24 1601 -52V0H1461V-757H1611V-500Q1632 -521 1662 -536Q1708 -558 1768 -558Q1846 -558 1909 -520Q1972 -482 2009 -418Q2046 -353 2046 -273Q2046 -194 2010 -129Q1973 -64 1910 -26Q1847 12 1767 12ZM1749 -123Q1791 -123 1823 -142Q1855 -161 1873 -195Q1891 -229 1891 -273Q1891 -317 1873 -350Q1855 -384 1823 -404Q1791 -423 1749 -423Q1709 -423 1678 -404Q1646 -385 1628 -351Q1611 -317 1611 -273Q1611 -229 1628 -195Q1646 -161 1678 -142Q1709 -123 1749 -123ZM2109 0V-757H2259V0ZM2344 0V-546H2494V0ZM2344 -595V-745H2494V-595ZM2645 0V-416H2553V-546H2645V-554Q2645 -619 2670 -664Q2696 -709 2744 -733Q2792 -757 2860 -757Q2873 -757 2888 -756Q2903 -754 2913 -752V-624Q2903 -626 2896 -626Q2888 -627 2880 -627Q2838 -627 2816 -608Q2795 -590 2795 -554V-546H2912V-416H2795V0ZM3049 220Q3025 220 3002 216Q2980 212 2963 203V80Q2977 84 2996 87Q3015 90 3031 90Q3075 90 3094 70Q3113 49 3125 23L3135 0L2920 -546H3081L3210 -195L3339 -546H3500L3266 51Q3244 107 3212 145Q3180 183 3140 202Q3099 220 3049 220Z"
        />
        <path
          fill="#e2412e"
          d="M1069 12Q981 12 912 -25Q843 -62 804 -126Q764 -191 764 -273V-745H919V-283Q919 -239 938 -204Q958 -168 992 -148Q1026 -128 1069 -128Q1113 -128 1146 -148Q1180 -168 1200 -204Q1219 -239 1219 -283V-745H1374V-273Q1374 -191 1334 -126Q1295 -62 1226 -25Q1157 12 1069 12Z"
        />
      </svg>
    </Link>
  );
}
