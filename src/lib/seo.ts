import { NOM_APP } from "@/components/marque/marque-hucasa";
import {
  CHEMINS_MARKETING,
  estAccueilPortailPublic,
  estCheminAuth,
  estCheminMarketing,
} from "@/lib/routes-publiques";
import {
  CHEMIN_IMAGE_PARTAGE,
  HAUTEUR_IMAGE_PARTAGE,
  LARGEUR_IMAGE_PARTAGE,
  NOM_DU_SITE,
  URL_SITE,
  urlDuSite,
} from "@/lib/site";
import { QUESTIONS_FAQ } from "@/design/offres";

/** Par défaut, toute page est exclue des moteurs : seules les pages publiques s'ouvrent. */
export const ROBOTS_PAR_DEFAUT = "noindex, nofollow";
export const ROBOTS_INDEXABLE = "index, follow, max-image-preview:large";

/** Pages publiques à référencer : la liste des pages marketing, sans doublon de saisie. */
export const PAGES_INDEXABLES: readonly string[] = CHEMINS_MARKETING;

/**
 * Premiers segments des routes de l'application, derrière la connexion.
 * Interdits d'exploration dans robots.txt. Un test échoue si une route est ajoutée
 * sans être classée (publique, authentification ou privée).
 */
export const SEGMENTS_APPLICATION = [
  "analyse",
  "assistance",
  "documents",
  "dossiers",
  "espace",
  "formations",
  "gestion",
  "inventaire",
  "messagerie",
  "missions",
  "occupants",
  "outils",
  "parametrage",
  "patrimoines",
  "planning",
  "precheckin",
  "prise-en-main",
  "prestataires",
  "profil",
  "reservations",
  "tarifs",
  "missions-recues",
  "team",
  "vue-generale",
] as const;

/**
 * Vrai si aucune page ne répond à ce chemin (ni publique, ni authentification, ni application) :
 * la racine affiche alors une vraie 404 au lieu de renvoyer vers la connexion.
 */
export function estCheminInconnu(pathname: string): boolean {
  const chemin = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (estCheminMarketing(chemin) || estCheminAuth(chemin) || estAccueilPortailPublic(chemin)) {
    return false;
  }
  if (chemin === "/api" || chemin.startsWith("/api/")) return false;
  const segment = chemin.split("/")[1] ?? "";
  return !(SEGMENTS_APPLICATION as readonly string[]).includes(segment);
}

/** Balises communes à toutes les pages (rendues par la racine). */
export function metaCommunes() {
  return [
    { name: "robots", content: ROBOTS_PAR_DEFAUT },
    { property: "og:site_name", content: NOM_APP },
    { property: "og:type", content: "website" },
    { property: "og:locale", content: "fr_FR" },
    { property: "og:image", content: urlDuSite(CHEMIN_IMAGE_PARTAGE) },
    { property: "og:image:type", content: "image/png" },
    { property: "og:image:width", content: String(LARGEUR_IMAGE_PARTAGE) },
    { property: "og:image:height", content: String(HAUTEUR_IMAGE_PARTAGE) },
    { property: "og:image:alt", content: "Hücasa — Tous vos biens. Un seul tableau de bord." },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: urlDuSite(CHEMIN_IMAGE_PARTAGE) },
  ];
}

/**
 * Tête d'une page publique référençable : titre, description, canonical,
 * og:title / og:description / og:url propres à la page, robots ouvert.
 */
export function teteIndexable(page: { chemin: string; titre: string; description: string }) {
  const url = urlDuSite(page.chemin);
  return {
    meta: [
      { title: page.titre },
      { name: "description", content: page.description },
      { name: "robots", content: ROBOTS_INDEXABLE },
      { property: "og:title", content: page.titre },
      { property: "og:description", content: page.description },
      { property: "og:url", content: url },
      { name: "twitter:title", content: page.titre },
      { name: "twitter:description", content: page.description },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

export function genererSitemap(): string {
  const lignes = PAGES_INDEXABLES.map((chemin) => `  <url><loc>${urlDuSite(chemin)}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...lignes,
    "</urlset>",
    "",
  ].join("\n");
}

export function genererRobots(): string {
  return [
    "User-agent: *",
    "Allow: /",
    "Disallow: /api/",
    ...SEGMENTS_APPLICATION.map((segment) => `Disallow: /${segment}`),
    "",
    `Sitemap: ${URL_SITE}/sitemap.xml`,
    "",
  ].join("\n");
}

/** Raison sociale de l'éditeur (SAS, SIREN 942 512 773). */
export const EDITEUR_RAISON_SOCIALE = "TECH-TRUST AGENCY";

/**
 * Offres affichées sur la vitrine (tarifs du zip « hublify-landing », prix mensuels),
 * en `Offer` schema.org. Aligné le 12/12/2026 sur les prix visibles de la page.
 */
const OFFRES_VITRINE = [
  { nom: "Solo", logements: "1 logement", prix: "9.90", public: "particuliers" },
  { nom: "Multi", logements: "3 logements", prix: "24.90", public: "particuliers" },
  { nom: "Premium", logements: "8 logements", prix: "49.90", public: "particuliers" },
  { nom: "Starter Pro", logements: "10 logements", prix: "129.90", public: "professionnels" },
  { nom: "Business", logements: "25 logements", prix: "349.90", public: "professionnels" },
  { nom: "Enterprise", logements: "50 logements", prix: "599.90", public: "professionnels" },
] as const;

function offresSchema() {
  return [
    ...OFFRES_VITRINE.map((o) => ({
      "@type": "Offer",
      name: `${NOM_DU_SITE} ${o.nom} — mensuel`,
      description: `${o.logements} (${o.public})`,
      price: o.prix,
      priceCurrency: "EUR",
      url: urlDuSite("/#tarifs"),
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: o.prix,
        priceCurrency: "EUR",
        unitText: "mois",
      },
    })),
    {
      "@type": "Offer",
      name: `${NOM_DU_SITE} Freemium`,
      description: "Découverte de la plateforme en version limitée, pour une durée d’essai.",
      price: "0",
      priceCurrency: "EUR",
      url: urlDuSite("/#tarifs"),
    },
  ];
}

/**
 * Données structurées JSON-LD de l'accueil : éditeur (Organization), site (WebSite),
 * logiciel (SoftwareApplication) avec ses offres réelles (Offer) et la FAQ affichée (FAQPage).
 * Strictement factuelles : aucune note, aucun avis (`aggregateRating` interdit sans vrais avis).
 */
export function donneesStructureesAccueil() {
  const idOrganisation = `${urlDuSite("/")}#organisation`;
  const idApplication = `${urlDuSite("/")}#application`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": idOrganisation,
        name: NOM_DU_SITE,
        legalName: EDITEUR_RAISON_SOCIALE,
        url: urlDuSite("/"),
        logo: urlDuSite("/hucasa-icon-512.png"),
        email: "contact@hucasa.fr",
        identifier: { "@type": "PropertyValue", propertyID: "SIREN", value: "942512773" },
      },
      {
        "@type": "WebSite",
        "@id": `${urlDuSite("/")}#site`,
        name: NOM_DU_SITE,
        url: urlDuSite("/"),
        inLanguage: "fr-FR",
        publisher: { "@id": idOrganisation },
      },
      {
        "@type": "SoftwareApplication",
        "@id": idApplication,
        name: NOM_DU_SITE,
        url: urlDuSite("/"),
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        inLanguage: "fr-FR",
        description:
          "Logiciel de gestion locative : calendriers, loyers, quittances, documents, ménages et prestataires pour la location saisonnière, étudiante et classique.",
        publisher: { "@id": idOrganisation },
        offers: offresSchema(),
      },
      {
        "@type": "FAQPage",
        "@id": `${urlDuSite("/")}#faq`,
        inLanguage: "fr-FR",
        mainEntity: QUESTIONS_FAQ.map((q) => ({
          "@type": "Question",
          name: q.question,
          acceptedAnswer: { "@type": "Answer", text: q.reponse },
        })),
      },
    ],
  };
}

/** Balise `<script type="application/ld+json">` pour `head().scripts` ; `<` échappé. */
export function scriptJsonLd(donnees: unknown) {
  return {
    type: "application/ld+json",
    children: JSON.stringify(donnees).replace(/</g, "\\u003c"),
  };
}
