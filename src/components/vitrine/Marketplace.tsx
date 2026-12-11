export function Marketplace() {
  return (
    <section id="marketplace" className="scr alt">
      <div className="scr-in mk">
        <div className="mk-v">
          <div className="phn ">
            <img
              src="/vitrine/market-1-780.webp"
              srcSet="/vitrine/market-1-400.webp 400w, /vitrine/market-1-780.webp 780w"
              sizes="(max-width: 599px) 45vw, 240px"
              width={780}
              height={1600}
              loading="lazy"
              decoding="async"
              alt="Espace Hublify : résultats de recherche d’un bail à Cannes"
            />
          </div>
          <div className="phn dn">
            <img
              src="/vitrine/market-2-780.webp"
              srcSet="/vitrine/market-2-400.webp 400w, /vitrine/market-2-780.webp 780w"
              sizes="(max-width: 599px) 45vw, 240px"
              width={780}
              height={1600}
              loading="lazy"
              decoding="async"
              alt="Espace Hublify : fiche d’une annonce"
            />
          </div>
        </div>
        <div>
          <p className="hero-tag">Marketplace</p>
          <h2>Vos logements visibles, vos locataires au même endroit.</h2>
          <p className="lead">
            Depuis leur espace Hublify, les locataires et voyageurs recherchent un logement,
            enregistrent leurs favoris et préparent leur candidature.
          </p>
          <ul className="fts">
            <li>
              <i>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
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
                <h3>Bail ou saisonnier</h3>
                <p>Étudiant, mobilité, longue durée ou court séjour : une seule recherche.</p>
              </div>
            </li>
            <li>
              <i>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="m21 21-5-5" />
                  </g>
                </svg>
              </i>
              <div>
                <h3>Une recherche précise</h3>
                <p>Ville, dates, type de bail, prix et nombre de chambres.</p>
              </div>
            </li>
            <li>
              <i>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21a8 8 0 0 1 16 0" />
                  </g>
                </svg>
              </i>
              <div>
                <h3>Des annonceurs identifiés</h3>
                <p>
                  Les pastilles « Professionnel vérifié » et « Annonce vérifiée » sont affichées sur
                  l’annonce.
                </p>
              </div>
            </li>
            <li>
              <i>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 21s-8-5-8-11a4.500 4.500 0 0 1 8-2.800A4.500 4.500 0 0 1 20 10c0 6-8 11-8 11z" />
                  </g>
                </svg>
              </i>
              <div>
                <h3>Des favoris à partager</h3>
                <p>Le locataire enregistre ses coups de cœur et peut copier le lien de partage.</p>
              </div>
            </li>
            <li>
              <i>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" />
                  </g>
                </svg>
              </i>
              <div>
                <h3>Une candidature sécurisée</h3>
                <p>
                  Le candidat choisit d’autoriser, ou non, l’accès à son dossier avec sa
                  candidature.
                </p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
