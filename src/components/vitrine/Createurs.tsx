export function Createurs() {
  return (
    <section className="scr">
      <div className="scr-in">
        <div className="pf">
          <div className="pf-t">
            <p className="hero-tag">Gestion pour tous les profils</p>
            <h2>Pensé pour les propriétaires bailleurs comme pour les pros de la gestion.</h2>
            <p className="lead">
              Location étudiante, saisonnière ou classique : Hublify rassemble les outils du
              quotidien pour suivre vos biens, vos locataires et vos échéances au même endroit.
            </p>
          </div>
          <img
            src="/vitrine/immeuble.webp"
            width={534}
            height={313}
            loading="lazy"
            decoding="async"
            alt="Immeuble en pierre éclairé le soir"
          />
        </div>
        <ul className="pf-l">
          <li className="card">
            <i>
              <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                <g
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 21V5l8-3 8 3v16M2 21h20M9 8h.01M15 8h.01M9 12h.01M15 12h.01M10 21v-4h4v4" />
                </g>
              </svg>
            </i>
            <div>
              <h3>Gestionnaire de biens immobiliers</h3>
              <p>Spécialiste de la location étudiante et meublée</p>
            </div>
          </li>
          <li className="card">
            <i>
              <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                <g
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="7" width="18" height="13" rx="2" />
                  <path d="M8 7V4h8v3M3 13h18" />
                </g>
              </svg>
            </i>
            <div>
              <h3>Conciergerie location saisonnière</h3>
              <p>Professionnels de la gestion saisonnière</p>
            </div>
          </li>
          <li className="card">
            <i>
              <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
                <g
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM9 21v-8h6v8" />
                </g>
              </svg>
            </i>
            <div>
              <h3>Propriétaire loueur, professionnel et LMNP</h3>
              <p>Gestionnaire et propriétaire de bien mis en location</p>
            </div>
          </li>
        </ul>
      </div>
    </section>
  );
}
