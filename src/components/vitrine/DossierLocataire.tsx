import { Link } from "@tanstack/react-router";
import { useState } from "react";

export function DossierLocataire() {
  const [acces, setAcces] = useState(false);
  return (
    <section className="scr">
      <div className="scr-in">
        <p className="hero-tag">Locataire, enfin sécurisé</p>
        <h2>Votre dossier de location, chargé une seule fois, partagé en toute sécurité.</h2>
        <p className="lead">
          Centralisez vos pièces dans un espace sécurisé, puis partagez un lien unique avec les
          agences et plateformes de votre choix. Chaque destinataire demande l’accès ; vous validez
          ou retirez la consultation à tout moment.
        </p>
        <ol className="pa">
          <li>
            <span className="pn">1</span>
            <div className="card">
              <div className="ui">
                <p>
                  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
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
                  Pièce d’identité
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
                <p>
                  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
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
                  Justificatif de domicile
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
                <p>
                  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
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
                  Justificatif de revenus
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
              <h3>Je m’inscris</h3>
              <p>Je charge mes documents une seule fois.</p>
              <p className="sec">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </g>
                </svg>
                Vous gardez la main sur vos pièces
              </p>
            </div>
          </li>
          <li>
            <span className="pn">2</span>
            <div className="card">
              <div className="ui">
                <div className="ac" data-on={acces ? "1" : "0"}>
                  <span className="ac-h">
                    <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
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
                    <b>Une agence</b>
                    <small>
                      {acces ? "peut consulter votre dossier" : "demande l’accès à votre dossier"}
                    </small>
                  </span>
                  <button type="button" onClick={() => setAcces((v) => !v)}>
                    {acces ? "Retirer l’accès" : "Autoriser l’accès"}
                  </button>
                </div>
              </div>
              <h3>Je postule</h3>
              <p>Aux annonces sur Hublify ou sur les autres plateformes, avec un lien unique.</p>
              <p className="sec">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </g>
                </svg>
                Aucun accès sans votre accord
              </p>
            </div>
          </li>
          <li>
            <span className="pn">3</span>
            <div className="card">
              <div className="ui">
                <div className="sg">
                  <i></i>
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
                  <small>Lu et signé par le locataire</small>
                </div>
              </div>
              <h3>Je signe mon bail</h3>
              <p>En ligne, depuis mon espace.</p>
              <p className="sec">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </g>
                </svg>
                Vous relisez avant de signer
              </p>
            </div>
          </li>
          <li>
            <span className="pn">4</span>
            <div className="card">
              <div className="ui">
                <p>
                  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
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
                <p>
                  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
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
                <p>
                  <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true">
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
                  Mes pièces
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
              <h3>Je retrouve tout</h3>
              <p>Je consulte mes documents depuis mon espace.</p>
              <p className="sec">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <g
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </g>
                </svg>
                Accès retirable à tout moment
              </p>
            </div>
          </li>
        </ol>
        <div className="be">
          <div>
            <img
              src="/vitrine/illustration-dossier.webp"
              width={175}
              height={132}
              loading="lazy"
              decoding="async"
              alt=""
            />
            <p>
              <b>Pièces envoyées une fois</b>Fini les pièces d’identité envoyées par e-mail sur des
              messageries inconnues.
            </p>
          </div>
          <div>
            <svg viewBox="0 0 72 56" aria-hidden="true">
              <ellipse cx="36" cy="28" rx="34" ry="26" fill="#dce9f5" />
              <rect x="14" y="9" width="30" height="40" rx="4" fill="#f0932b" />
              <rect x="18" y="14" width="22" height="31" rx="2" fill="#fff" />
              <rect x="23" y="6" width="12" height="6" rx="2" fill="#b8651a" />
              <path
                d="M21 20h12M21 25h9M21 30h7"
                stroke="#b9c6e2"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path d="M44 14l15 5v11c0 10-7 16-15 20-8-4-15-10-15-20V19z" fill="#002fa7" />
              <path d="M44 14l15 5v11c0 10-7 16-15 20z" fill="#00227a" />
              <rect x="38" y="29" width="12" height="10" rx="2" fill="#fff" />
              <path
                d="M40.500 29v-3a3.500 3.500 0 0 1 7 0v3"
                fill="none"
                stroke="#fff"
                strokeWidth="2"
              />
              <circle cx="58" cy="15" r="8" fill="#1e9b4b" />
              <path
                d="m54.500 15 2.500 2.500 4.500-5"
                fill="none"
                stroke="#fff"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <p>
              <b>Documents confidentiels</b>Seuls les destinataires que vous autorisez peuvent les
              consulter.
            </p>
          </div>
          <div>
            <img
              src="/vitrine/carte-2.webp"
              width={364}
              height={200}
              loading="lazy"
              decoding="async"
              alt=""
            />
            <p>
              <b>Annonces au même endroit</b>Suivez vos candidatures sans disperser vos pièces entre
              plusieurs plateformes.
            </p>
          </div>
        </div>
        <div className="act">
          <Link className="btn" to="/choix-du-profil">
            Je m’inscris gratuitement
          </Link>
          <span className="rg-l">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </g>
            </svg>
            Données hébergées dans l’UE · Connexion chiffrée
          </span>
        </div>
      </div>
    </section>
  );
}
