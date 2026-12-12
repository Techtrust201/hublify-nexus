import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

/**
 * Tarifs de la vitrine : reproduction exacte du zip « hublify-landing » (bascule Particuliers /
 * Professionnels, 6 offres, légende, grille de 6 catégories, mention Freemium), demande de Hugo
 * du 12/12/2026. Comportement repris du script du zip : changer de type de compte sélectionne la
 * 1re offre du groupe (0 ou 3), puis un « resize » réapplique l'ajustement d'écran.
 */
export function Tarifs() {
  const [mode, setMode] = useState<"par" | "pro">("par");
  const [plan, setPlan] = useState(0);
  // Avant tout clic, le balisage du zip marque Solo (0) et Starter Pro (3) comme choisis.
  const [touche, setTouche] = useState(false);
  const choisirPlan = (p: number) => {
    setTouche(true);
    setPlan(p);
  };
  const choisirMode = (m: "par" | "pro") => {
    setMode(m);
    choisirPlan(m === "par" ? 0 : 3);
  };
  const choisi = (p: number) => (touche ? plan === p : p === 0 || p === 3);
  useEffect(() => {
    window.dispatchEvent(new Event("resize"));
  }, [mode, plan]);

  return (
    <section id="tarifs" className="scr">
      <div className="scr-in">
        <div className="vs-h">
          <div>
            <p className="hero-tag">Un tarif lisible</p>
            <h2>Payez pour vos biens, pas pour des options</h2>
          </div>
          <p className="lead">
            Découvrez les fonctionnalités incluses dans les forfaits. Votre tarif évolue simplement
            avec votre portefeuille.
          </p>
        </div>
        <div className="tm-s" role="group" aria-label="Type de compte">
          <button
            type="button"
            data-m="par"
            aria-pressed={mode === "par"}
            onClick={() => choisirMode("par")}
          >
            <b>Particuliers</b>
            <small>1 à 8 logements</small>
          </button>
          <button
            type="button"
            data-m="pro"
            aria-pressed={mode === "pro"}
            onClick={() => choisirMode("pro")}
          >
            <b>Professionnels</b>
            <small>10 logements et plus</small>
          </button>
        </div>
        <div className="tf">
          <div data-m="par" hidden={mode !== "par"}>
            <button
              type="button"
              data-p="0"
              aria-pressed={choisi(0)}
              onClick={() => choisirPlan(0)}
            >
              <span>Solo</span>
              <b>14,90 €</b>
              <small>/ mois</small>
              <em>1 logement</em>
            </button>
            <button
              type="button"
              data-p="1"
              aria-pressed={choisi(1)}
              onClick={() => choisirPlan(1)}
            >
              <span>Multi</span>
              <b>24,90 €</b>
              <small>/ mois</small>
              <em>3 logements</em>
            </button>
            <button
              type="button"
              data-p="2"
              aria-pressed={choisi(2)}
              onClick={() => choisirPlan(2)}
            >
              <span>Premium</span>
              <b>39,90 €</b>
              <small>/ mois</small>
              <em>8 logements</em>
            </button>
          </div>
          <div data-m="pro" hidden={mode !== "pro"}>
            <button
              type="button"
              data-p="3"
              aria-pressed={choisi(3)}
              onClick={() => choisirPlan(3)}
            >
              <span>Starter Pro</span>
              <b>69,90 €</b>
              <small>/ mois</small>
              <em>10 logements</em>
            </button>
            <button
              type="button"
              data-p="4"
              aria-pressed={choisi(4)}
              onClick={() => choisirPlan(4)}
            >
              <span>Business</span>
              <b>129 €</b>
              <small>/ mois</small>
              <em>25 logements</em>
            </button>
            <button
              type="button"
              data-p="5"
              aria-pressed={choisi(5)}
              onClick={() => choisirPlan(5)}
            >
              <span>Enterprise</span>
              <b>249 €</b>
              <small>/ mois</small>
              <em>50 logements</em>
            </button>
          </div>
        </div>
        <div className="card tps">
          <p className="tlg">
            <span className="i">Inclus</span>
            <span className="l">Inclus avec limite</span>
            <span className="o">En option, payant</span>
          </p>
          <article className="tp" data-p="0" hidden={plan !== 0}>
            <div className="tg-c">
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Calendrier et gestion<small>7</small>
                </h3>
                <ul>
                  <li className="i">Dashboard général</li>
                  <li className="i">Gestion des réservations</li>
                  <li className="i">Moteur de réservation direct</li>
                  <li className="i">Alternance saisonnier / bail</li>
                  <li className="l">Synchronisation OTA / iCal</li>
                  <li className="l">Gestion des annonces</li>
                  <li className="l">Analyse du taux d’occupation</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Location et documents<small>7</small>
                </h3>
                <ul>
                  <li className="i">Gestion des documents</li>
                  <li className="i">Dossier de location sécurisé</li>
                  <li className="l">Rédaction de bail</li>
                  <li className="l">Espace locataire / voyageur</li>
                  <li className="l">Validation profil candidat</li>
                  <li className="o">Signature électronique</li>
                  <li className="o">Recherche de candidats</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Prestataires et communication<small>5</small>
                </h3>
                <ul>
                  <li className="i">Messagerie interne</li>
                  <li className="i">Pré-check-in en ligne</li>
                  <li className="i">Signalement d’incident</li>
                  <li className="i">Infos d’arrivée et de départ</li>
                  <li className="o">Livret d’accueil</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Pilotage et finances<small>0</small>
                </h3>
                <ul>
                  <li className="x">Non inclus</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Automatisation et services<small>6</small>
                </h3>
                <ul>
                  <li className="i">Automatisation des tâches</li>
                  <li className="i">Comparateur de prix Airbnb / Booking</li>
                  <li className="i">Sécurité biométrique</li>
                  <li className="i">Multilingue et contacts d’urgence</li>
                  <li className="i">Programme de parrainage</li>
                  <li className="o">Mise en avant des annonces</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <g
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M9 10a3 3 0 1 1 4 2.800c-.700.300-1 .900-1 1.600M12 17h.01" />
                      </g>
                    </svg>
                  </i>
                  Support<small>1</small>
                </h3>
                <ul>
                  <li className="i">Support par e-mail</li>
                </ul>
              </div>
            </div>
          </article>
          <article className="tp" data-p="1" hidden={plan !== 1}>
            <div className="tg-c">
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Calendrier et gestion<small>10</small>
                </h3>
                <ul>
                  <li className="i">Dashboard général</li>
                  <li className="i">Calendrier multi-logements</li>
                  <li className="i">Synchronisation OTA / iCal</li>
                  <li className="i">Gestion des réservations</li>
                  <li className="i">Gestion des annonces</li>
                  <li className="i">Alternance saisonnier / bail</li>
                  <li className="l">Calendrier de tarification</li>
                  <li className="l">Analyse du taux d’occupation</li>
                  <li className="l">Modèles de règles tarifaires (3 modèles enregistrés)</li>
                  <li className="o">Moteur de réservation direct</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Location et documents<small>10</small>
                </h3>
                <ul>
                  <li className="i">Rédaction de bail</li>
                  <li className="i">Gestion des documents</li>
                  <li className="i">Dossier de location sécurisé</li>
                  <li className="l">Création d’état des lieux</li>
                  <li className="l">Création d’inventaire</li>
                  <li className="l">Inventaire du mobilier</li>
                  <li className="l">Espace locataire / voyageur</li>
                  <li className="l">Validation profil candidat</li>
                  <li className="o">Signature électronique</li>
                  <li className="o">Recherche de candidats</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Prestataires et communication<small>12</small>
                </h3>
                <ul>
                  <li className="i">Messagerie interne</li>
                  <li className="i">Pré-check-in en ligne</li>
                  <li className="i">Livret d’accueil</li>
                  <li className="i">Automatisation des messages</li>
                  <li className="i">Vente d’options aux voyageurs</li>
                  <li className="i">Signalement d’incident</li>
                  <li className="i">Infos d’arrivée et de départ</li>
                  <li className="l">Marketplace prestataires</li>
                  <li className="l">Gestion des interventions</li>
                  <li className="l">Demandes de devis prestataires (2 devis par mois)</li>
                  <li className="l">Rapport de mission</li>
                  <li className="o">Bourse aux missions</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Pilotage et finances<small>1</small>
                </h3>
                <ul>
                  <li className="i">Facturation automatique</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Automatisation et services<small>6</small>
                </h3>
                <ul>
                  <li className="i">Automatisation des tâches</li>
                  <li className="i">Comparateur de prix Airbnb / Booking</li>
                  <li className="i">Sécurité biométrique</li>
                  <li className="i">Multilingue et contacts d’urgence</li>
                  <li className="i">Programme de parrainage</li>
                  <li className="o">Mise en avant des annonces</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <g
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M9 10a3 3 0 1 1 4 2.800c-.700.300-1 .900-1 1.600M12 17h.01" />
                      </g>
                    </svg>
                  </i>
                  Support<small>2</small>
                </h3>
                <ul>
                  <li className="i">Support par e-mail</li>
                  <li className="l">Accompagnement personnalisé</li>
                </ul>
              </div>
            </div>
          </article>
          <article className="tp" data-p="2" hidden={plan !== 2}>
            <div className="tg-c">
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Calendrier et gestion<small>11</small>
                </h3>
                <ul>
                  <li className="i">Dashboard général</li>
                  <li className="i">Calendrier multi-logements</li>
                  <li className="i">Calendrier de tarification</li>
                  <li className="i">Synchronisation OTA / iCal</li>
                  <li className="i">Gestion des réservations</li>
                  <li className="i">Moteur de réservation direct</li>
                  <li className="i">Gestion des annonces</li>
                  <li className="i">Analyse du taux d’occupation</li>
                  <li className="i">Gestion des immeubles / résidences</li>
                  <li className="i">Modèles de règles tarifaires</li>
                  <li className="i">Alternance saisonnier / bail</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Location et documents<small>10</small>
                </h3>
                <ul>
                  <li className="i">Rédaction de bail</li>
                  <li className="i">Signature électronique</li>
                  <li className="i">Création d’état des lieux</li>
                  <li className="i">Création d’inventaire</li>
                  <li className="i">Inventaire du mobilier</li>
                  <li className="i">Gestion des documents</li>
                  <li className="i">Espace locataire / voyageur</li>
                  <li className="i">Recherche de candidats</li>
                  <li className="i">Dossier de location sécurisé</li>
                  <li className="l">Validation profil candidat</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Prestataires et communication<small>15</small>
                </h3>
                <ul>
                  <li className="i">Paramétrage prestataire complet</li>
                  <li className="i">Marketplace prestataires</li>
                  <li className="i">Gestion des interventions</li>
                  <li className="i">Messagerie interne</li>
                  <li className="i">Pré-check-in en ligne</li>
                  <li className="i">Livret d’accueil</li>
                  <li className="i">Livret d’accueil visuel</li>
                  <li className="i">Automatisation des messages</li>
                  <li className="i">Vente d’options aux voyageurs</li>
                  <li className="i">Gestion des consommables</li>
                  <li className="i">Demandes de devis prestataires</li>
                  <li className="i">Rapport de mission</li>
                  <li className="i">Bourse aux missions</li>
                  <li className="i">Signalement d’incident</li>
                  <li className="i">Infos d’arrivée et de départ</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Pilotage et finances<small>9</small>
                </h3>
                <ul>
                  <li className="i">Gestion multi-propriétaires</li>
                  <li className="i">Accès propriétaire</li>
                  <li className="i">Dashboard propriétaire</li>
                  <li className="i">Export comptable</li>
                  <li className="i">Gestion des commissions</li>
                  <li className="i">Facturation automatique</li>
                  <li className="i">Relevé de gestion propriétaire</li>
                  <li className="l">Utilisateurs</li>
                  <li className="l">Rôles et permissions</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Automatisation et services<small>6</small>
                </h3>
                <ul>
                  <li className="i">Automatisation des tâches</li>
                  <li className="i">Comparateur de prix Airbnb / Booking</li>
                  <li className="i">Sécurité biométrique</li>
                  <li className="i">Multilingue et contacts d’urgence</li>
                  <li className="i">Programme de parrainage</li>
                  <li className="o">Mise en avant des annonces</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <g
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M9 10a3 3 0 1 1 4 2.800c-.700.300-1 .900-1 1.600M12 17h.01" />
                      </g>
                    </svg>
                  </i>
                  Support<small>4</small>
                </h3>
                <ul>
                  <li className="i">Support par e-mail</li>
                  <li className="i">Support par chat</li>
                  <li className="i">Accompagnement personnalisé</li>
                  <li className="l">Formation équipe</li>
                </ul>
              </div>
            </div>
          </article>
          <article className="tp" data-p="3" hidden={plan !== 3}>
            <div className="tg-c">
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Calendrier et gestion<small>11</small>
                </h3>
                <ul>
                  <li className="i">Dashboard général</li>
                  <li className="i">Calendrier multi-logements</li>
                  <li className="i">Calendrier de tarification</li>
                  <li className="i">Synchronisation OTA / iCal</li>
                  <li className="i">Gestion des réservations</li>
                  <li className="i">Moteur de réservation direct</li>
                  <li className="i">Gestion des annonces</li>
                  <li className="i">Gestion des immeubles / résidences</li>
                  <li className="i">Alternance saisonnier / bail</li>
                  <li className="l">Analyse du taux d’occupation</li>
                  <li className="l">Modèles de règles tarifaires (3 modèles enregistrés)</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Location et documents<small>10</small>
                </h3>
                <ul>
                  <li className="i">Rédaction de bail</li>
                  <li className="i">Signature électronique</li>
                  <li className="i">Création d’état des lieux</li>
                  <li className="i">Création d’inventaire</li>
                  <li className="i">Inventaire du mobilier</li>
                  <li className="i">Gestion des documents</li>
                  <li className="i">Espace locataire / voyageur</li>
                  <li className="i">Recherche de candidats</li>
                  <li className="i">Dossier de location sécurisé</li>
                  <li className="l">Validation profil candidat</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Prestataires et communication<small>15</small>
                </h3>
                <ul>
                  <li className="i">Paramétrage prestataire complet</li>
                  <li className="i">Marketplace prestataires</li>
                  <li className="i">Gestion des interventions</li>
                  <li className="i">Messagerie interne</li>
                  <li className="i">Pré-check-in en ligne</li>
                  <li className="i">Livret d’accueil</li>
                  <li className="i">Livret d’accueil visuel</li>
                  <li className="i">Vente d’options aux voyageurs</li>
                  <li className="i">Gestion des consommables</li>
                  <li className="i">Demandes de devis prestataires</li>
                  <li className="i">Rapport de mission</li>
                  <li className="i">Bourse aux missions</li>
                  <li className="i">Signalement d’incident</li>
                  <li className="i">Infos d’arrivée et de départ</li>
                  <li className="l">Automatisation des messages</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Pilotage et finances<small>9</small>
                </h3>
                <ul>
                  <li className="i">Gestion multi-propriétaires</li>
                  <li className="i">Accès propriétaire</li>
                  <li className="i">Dashboard propriétaire</li>
                  <li className="i">Utilisateurs : 2 utilisateurs</li>
                  <li className="i">Rôles et permissions : Basique</li>
                  <li className="i">Export comptable</li>
                  <li className="i">Gestion des commissions</li>
                  <li className="i">Facturation automatique</li>
                  <li className="i">Relevé de gestion propriétaire</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Automatisation et services<small>6</small>
                </h3>
                <ul>
                  <li className="i">Comparateur de prix Airbnb / Booking</li>
                  <li className="i">Sécurité biométrique</li>
                  <li className="i">Multilingue et contacts d’urgence</li>
                  <li className="i">Programme de parrainage</li>
                  <li className="l">Automatisation des tâches</li>
                  <li className="o">Mise en avant des annonces</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <g
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M9 10a3 3 0 1 1 4 2.800c-.700.300-1 .900-1 1.600M12 17h.01" />
                      </g>
                    </svg>
                  </i>
                  Support<small>4</small>
                </h3>
                <ul>
                  <li className="i">Support par e-mail</li>
                  <li className="i">Support par chat</li>
                  <li className="o">Accompagnement personnalisé</li>
                  <li className="o">Formation équipe</li>
                </ul>
              </div>
            </div>
          </article>
          <article className="tp" data-p="4" hidden={plan !== 4}>
            <div className="tg-c">
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Calendrier et gestion<small>11</small>
                </h3>
                <ul>
                  <li className="i">Dashboard général</li>
                  <li className="i">Calendrier multi-logements</li>
                  <li className="i">Calendrier de tarification</li>
                  <li className="i">Synchronisation OTA / iCal</li>
                  <li className="i">Gestion des réservations</li>
                  <li className="i">Moteur de réservation direct</li>
                  <li className="i">Gestion des annonces</li>
                  <li className="i">Analyse du taux d’occupation</li>
                  <li className="i">Gestion des immeubles / résidences</li>
                  <li className="i">Modèles de règles tarifaires</li>
                  <li className="i">Alternance saisonnier / bail</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Location et documents<small>10</small>
                </h3>
                <ul>
                  <li className="i">Rédaction de bail</li>
                  <li className="i">Signature électronique</li>
                  <li className="i">Création d’état des lieux</li>
                  <li className="i">Création d’inventaire</li>
                  <li className="i">Inventaire du mobilier</li>
                  <li className="i">Gestion des documents</li>
                  <li className="i">Espace locataire / voyageur</li>
                  <li className="i">Recherche de candidats</li>
                  <li className="i">Dossier de location sécurisé</li>
                  <li className="l">Validation profil candidat</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Prestataires et communication<small>15</small>
                </h3>
                <ul>
                  <li className="i">Paramétrage prestataire complet</li>
                  <li className="i">Marketplace prestataires</li>
                  <li className="i">Gestion des interventions</li>
                  <li className="i">Messagerie interne</li>
                  <li className="i">Pré-check-in en ligne</li>
                  <li className="i">Livret d’accueil</li>
                  <li className="i">Livret d’accueil visuel</li>
                  <li className="i">Automatisation des messages</li>
                  <li className="i">Vente d’options aux voyageurs</li>
                  <li className="i">Gestion des consommables</li>
                  <li className="i">Demandes de devis prestataires</li>
                  <li className="i">Rapport de mission</li>
                  <li className="i">Bourse aux missions</li>
                  <li className="i">Signalement d’incident</li>
                  <li className="i">Infos d’arrivée et de départ</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Pilotage et finances<small>9</small>
                </h3>
                <ul>
                  <li className="i">Gestion multi-propriétaires</li>
                  <li className="i">Accès propriétaire</li>
                  <li className="i">Dashboard propriétaire</li>
                  <li className="i">Utilisateurs : 5 utilisateurs</li>
                  <li className="i">Rôles et permissions : Avancé</li>
                  <li className="i">Export comptable</li>
                  <li className="i">Gestion des commissions</li>
                  <li className="i">Facturation automatique</li>
                  <li className="i">Relevé de gestion propriétaire</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Automatisation et services<small>7</small>
                </h3>
                <ul>
                  <li className="i">Automatisation des tâches</li>
                  <li className="i">Comparateur de prix Airbnb / Booking</li>
                  <li className="i">Sécurité biométrique</li>
                  <li className="i">Multilingue et contacts d’urgence</li>
                  <li className="i">Programme de parrainage</li>
                  <li className="o">API / intégrations avancées</li>
                  <li className="o">Mise en avant des annonces</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <g
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M9 10a3 3 0 1 1 4 2.800c-.700.300-1 .900-1 1.600M12 17h.01" />
                      </g>
                    </svg>
                  </i>
                  Support<small>4</small>
                </h3>
                <ul>
                  <li className="i">Support par e-mail</li>
                  <li className="i">Support par chat</li>
                  <li className="o">Accompagnement personnalisé</li>
                  <li className="o">Formation équipe</li>
                </ul>
              </div>
            </div>
          </article>
          <article className="tp" data-p="5" hidden={plan !== 5}>
            <div className="tg-c">
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Calendrier et gestion<small>11</small>
                </h3>
                <ul>
                  <li className="i">Dashboard général</li>
                  <li className="i">Calendrier multi-logements</li>
                  <li className="i">Calendrier de tarification</li>
                  <li className="i">Synchronisation OTA / iCal</li>
                  <li className="i">Gestion des réservations</li>
                  <li className="i">Moteur de réservation direct</li>
                  <li className="i">Gestion des annonces</li>
                  <li className="i">Analyse du taux d’occupation</li>
                  <li className="i">Gestion des immeubles / résidences</li>
                  <li className="i">Modèles de règles tarifaires</li>
                  <li className="i">Alternance saisonnier / bail</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Location et documents<small>10</small>
                </h3>
                <ul>
                  <li className="i">Rédaction de bail</li>
                  <li className="i">Signature électronique</li>
                  <li className="i">Création d’état des lieux</li>
                  <li className="i">Création d’inventaire</li>
                  <li className="i">Inventaire du mobilier</li>
                  <li className="i">Gestion des documents</li>
                  <li className="i">Espace locataire / voyageur</li>
                  <li className="i">Validation profil candidat</li>
                  <li className="i">Recherche de candidats</li>
                  <li className="i">Dossier de location sécurisé</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Prestataires et communication<small>15</small>
                </h3>
                <ul>
                  <li className="i">Paramétrage prestataire complet</li>
                  <li className="i">Marketplace prestataires</li>
                  <li className="i">Gestion des interventions</li>
                  <li className="i">Messagerie interne</li>
                  <li className="i">Pré-check-in en ligne</li>
                  <li className="i">Livret d’accueil</li>
                  <li className="i">Livret d’accueil visuel</li>
                  <li className="i">Automatisation des messages</li>
                  <li className="i">Vente d’options aux voyageurs</li>
                  <li className="i">Gestion des consommables</li>
                  <li className="i">Demandes de devis prestataires</li>
                  <li className="i">Rapport de mission</li>
                  <li className="i">Bourse aux missions</li>
                  <li className="i">Signalement d’incident</li>
                  <li className="i">Infos d’arrivée et de départ</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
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
                  </i>
                  Pilotage et finances<small>10</small>
                </h3>
                <ul>
                  <li className="i">Gestion multi-propriétaires</li>
                  <li className="i">Accès propriétaire</li>
                  <li className="i">Dashboard propriétaire</li>
                  <li className="i">Utilisateurs : Illimité</li>
                  <li className="i">Rôles et permissions : Avancé</li>
                  <li className="i">Export comptable</li>
                  <li className="i">Gestion des commissions</li>
                  <li className="i">Facturation automatique</li>
                  <li className="i">Relevé de gestion propriétaire</li>
                  <li className="i">Multi-agences / entités</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
                  Automatisation et services<small>7</small>
                </h3>
                <ul>
                  <li className="i">Automatisation des tâches</li>
                  <li className="i">API / intégrations avancées</li>
                  <li className="i">Comparateur de prix Airbnb / Booking</li>
                  <li className="i">Sécurité biométrique</li>
                  <li className="i">Multilingue et contacts d’urgence</li>
                  <li className="i">Programme de parrainage</li>
                  <li className="o">Mise en avant des annonces</li>
                </ul>
              </div>
              <div className="tc-c">
                <h3>
                  <i>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <g
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M9 10a3 3 0 1 1 4 2.800c-.700.300-1 .900-1 1.600M12 17h.01" />
                      </g>
                    </svg>
                  </i>
                  Support<small>4</small>
                </h3>
                <ul>
                  <li className="i">Support par e-mail</li>
                  <li className="i">Support par chat</li>
                  <li className="i">Accompagnement personnalisé</li>
                  <li className="i">Formation équipe</li>
                </ul>
              </div>
            </div>
          </article>
        </div>
        <div className="act">
          <Link className="btn" to="/choix-du-profil">
            Commencer l’aventure
          </Link>
          <span>
            <b>Freemium :</b> découverte de la plateforme en version limitée, pour une durée
            d’essai.
          </span>
        </div>
      </div>
    </section>
  );
}
