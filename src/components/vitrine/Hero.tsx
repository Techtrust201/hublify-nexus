import { Link } from "@tanstack/react-router";

export function Hero() {
  return (
    <section id="produit" className="hero scr">
      <div className="hero-disc" aria-hidden="true"></div>
      <div className="hero-in">
        <div>
          <p className="hero-tag">Gestionnaire, enfin serein</p>
          <h1>
            Tous vos biens.<span>Un seul tableau de bord.</span>
          </h1>
          <div className="hero-txt">
            <p>Location saisonnière, étudiante, courte durée ou classique :</p>
            <p>
              Hublify centralise vos calendriers, loyers, quittances, factures, documents, suivi
              financier et ménages. Chaque échéance suivie, chaque locataire informé, chaque bien
              maîtrisé.
            </p>
          </div>
          <div className="hero-cta">
            <Link to="/choix-du-profil">Essayer gratuitement</Link>
            <a href="#fonctionnalites">
              Découvrir les fonctionnalités
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="lucide lucide-play size-4"
                aria-hidden="true"
              >
                <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"></path>
              </svg>
            </a>
          </div>
          <ul className="hero-ok">
            <li>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="lucide lucide-shield-check size-4 text-v1-green"
                aria-hidden="true"
              >
                <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path>
                <path d="m9 12 2 2 4-4"></path>
              </svg>
              Données hébergées dans l’UE
            </li>
            <li>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="lucide lucide-credit-card size-4"
                aria-hidden="true"
              >
                <rect width="20" height="14" x="2" y="5" rx="2"></rect>
                <line x1="2" x2="22" y1="10" y2="10"></line>
              </svg>
              Sans carte bancaire
            </li>
          </ul>
        </div>
        <div className="hero-shot">
          <img
            className="hero-ui"
            src="/vitrine/plateforme-1280.webp"
            srcSet="/vitrine/plateforme-800.webp 800w, /vitrine/plateforme-1280.webp 1280w, /vitrine/plateforme-1920.webp 1920w"
            sizes="(max-width: 599px) 640px, (max-width: 959px) 100vw, 48vw"
            width={1920}
            height={1335}
            fetchPriority="high"
            alt="Tableau de bord Hublify : paiements en retard, arrivées et départs, interventions et planning des logements"
          />
        </div>
      </div>
      <div className="hero-more">
        <a href="#fonctionnalites">Découvrir les fonctionnalités</a>
      </div>
    </section>
  );
}
