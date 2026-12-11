import type { CSSProperties } from "react";

export function GestionComplete() {
  return (
    <section id="fonctionnalites" className="scr alt">
      <div className="scr-in">
        <div className="vs-h">
          <div>
            <p className="hero-tag">Un seul espace pour un gestionnaire</p>
            <h2>La gestion complète, en bon ordre</h2>
          </div>
          <p className="lead">
            Chaque fonctionnalité s’imbrique dans un parcours fluide : organiser, encaisser,
            documenter, communiquer et piloter. Hublify permet de gérer toute la vie de vos biens
            intuitivement et permet la transition entre la location saisonnière et classique en
            quelques clics.
          </p>
        </div>
        <div className="bts">
          <article className="bt b1">
            <div className="bt-t">
              <i>
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="5" width="18" height="16" rx="2" />
                    <path d="M3 10h18M8 3v4M16 3v4" />
                  </g>
                </svg>
              </i>
              <h3>Calendrier et réservations</h3>
              <p>
                Baux, séjours et réservations Airbnb, Booking ou en direct, suivis dans un seul
                calendrier.
              </p>
            </div>
            <div className="bt-cal">
              <p>
                <span>Lun</span>
                <span>Mar</span>
                <span>Mer</span>
                <span>Jeu</span>
                <span>Ven</span>
                <span>Sam</span>
              </p>
              <div>
                <small>Croisette</small>
                <u>
                  <b style={{ left: "0%", width: "100%", background: "#cfdcff" }}>Bail étudiant</b>
                </u>
              </div>
              <div>
                <small>Forville</small>
                <u>
                  <b style={{ left: "0%", width: "46%", background: "#ffd3da" }}>Airbnb</b>
                  <b style={{ left: "50%", width: "50%", background: "#d5e0ff" }}>Booking</b>
                </u>
              </div>
              <div>
                <small>Le Suquet</small>
                <u>
                  <b style={{ left: "16%", width: "50%", background: "#ffd3da" }}>Airbnb</b>
                  <b style={{ left: "70%", width: "30%", background: "#ffe3b0" }}>Direct</b>
                </u>
              </div>
              <div>
                <small>Palm Beach</small>
                <u>
                  <b style={{ left: "0%", width: "30%", background: "#d5e0ff" }}>Booking</b>
                  <b style={{ left: "34%", width: "60%", background: "#ffd3da" }}>Airbnb</b>
                </u>
              </div>
            </div>
          </article>
          <article className="bt b2">
            <div className="bt-t">
              <i>
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 4h5l2 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
                  </g>
                </svg>
              </i>
              <h3>Classer et gérer vos documents</h3>
              <p>Baux, états des lieux et diagnostics accessibles en quelques secondes.</p>
            </div>
            <div className="bt-doc">
              <p style={{ "--k": "0" } as CSSProperties}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5" />
                  </g>
                </svg>
                Bail signé
                <em className="ok">
                  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                    <g
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m5 12 5 5 9-10" />
                    </g>
                  </svg>
                </em>
              </p>
              <p style={{ "--k": "1" } as CSSProperties}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01" />
                  </g>
                </svg>
                État des lieux
                <em className="ok">
                  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                    <g
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m5 12 5 5 9-10" />
                    </g>
                  </svg>
                </em>
              </p>
              <p style={{ "--k": "2" } as CSSProperties}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                Diagnostics
                <em className="ok">
                  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                    <g
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m5 12 5 5 9-10" />
                    </g>
                  </svg>
                </em>
              </p>
              <p style={{ "--k": "3" } as CSSProperties}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 6a7 7 0 1 0 0 12M3 10h10M3 14h10" />
                  </g>
                </svg>
                Quittances
                <em className="ok">
                  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                    <g
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m5 12 5 5 9-10" />
                    </g>
                  </svg>
                </em>
              </p>
            </div>
          </article>
          <article className="bt b3">
            <div className="bt-t">
              <i>
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 6a7 7 0 1 0 0 12M3 10h10M3 14h10" />
                  </g>
                </svg>
              </i>
              <h3>Suivi des encaissements</h3>
              <p>Visualisez les paiements locataires et voyageurs, retards et régularisations.</p>
            </div>
            <div className="bt-pay">
              <p>
                <small>Encaissé ce mois</small>
                <b>6 480 €</b>
              </p>
              <div>
                <i style={{ height: "48%" }}></i>
                <i style={{ height: "62%" }}></i>
                <i style={{ height: "55%" }}></i>
                <i style={{ height: "74%" }}></i>
                <i style={{ height: "68%" }}></i>
                <i style={{ height: "100%" }}></i>
              </div>
              <ul>
                <li>
                  <span>Léna M.</span>
                  <em className="g">Payé</em>
                </li>
                <li>
                  <span>Émile R.</span>
                  <em className="g">Payé</em>
                </li>
                <li>
                  <span>Sofia B.</span>
                  <em className="o">En retard</em>
                </li>
              </ul>
            </div>
          </article>
          <article className="bt b4">
            <div className="bt-t">
              <i>
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5" />
                  </g>
                </svg>
              </i>
              <h3>Documents signés en ligne</h3>
              <p>
                Recevez les documents des candidats. Analysez chaque dossier grâce à notre système
                d’analyse. Suivez le parcours en ligne pour signer un bail.
              </p>
            </div>
            <div className="bt-sg">
              <ol>
                <li>
                  Dossier reçu
                  <em className="ok">
                    <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                      <g
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m5 12 5 5 9-10" />
                      </g>
                    </svg>
                  </em>
                </li>
                <li>
                  Analyse du dossier
                  <em className="ok">
                    <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                      <g
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m5 12 5 5 9-10" />
                      </g>
                    </svg>
                  </em>
                </li>
                <li>
                  Bail préparé
                  <em className="ok">
                    <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                      <g
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m5 12 5 5 9-10" />
                      </g>
                    </svg>
                  </em>
                </li>
              </ol>
              <div className="sg">
                <i></i>
                <i></i>
                <svg viewBox="0 0 160 44" aria-hidden="true">
                  <path
                    d="M8 30c14-30 22-28 18-6s12 8 18-6 6 22 16 8 10 10 20 0 8-14 14-4 14 10 24 0 18-6 32-4"
                    fill="none"
                    stroke="#002fa7"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
                <small>Signé en ligne</small>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
