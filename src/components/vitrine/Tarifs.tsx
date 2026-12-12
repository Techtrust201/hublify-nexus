import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  AU_DELA,
  INCLUS_TOUTES_OFFRES,
  OFFRES,
  formaterEuros,
  offreParId,
  prixAnnuelCentimes,
  prixMoisRemise,
  type Offre,
  type PeriodeOffre,
} from "@/design/offres";

/**
 * Grille tarifaire de la vitrine : prix, annonces incluses et points viennent tous de
 * `src/design/offres.ts` (même source que les CGV, le choix du profil et Mon compte).
 */
const PLANS: readonly { cle: string; offre: Offre }[] = [
  { cle: "solo", offre: offreParId("solo") },
  { cle: "standard", offre: offreParId("standard") },
  { cle: "professionnel", offre: offreParId("professionnel") },
  { cle: "au-dela", offre: AU_DELA },
];

const FREEMIUM = OFFRES.find((o) => o.id === "freemium");

function Coche() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
  );
}

export function Tarifs() {
  const [periode, setPeriode] = useState<PeriodeOffre>("mensuel");
  const [plan, setPlan] = useState("standard");
  const choisi = PLANS.find((p) => p.cle === plan) ?? {
    cle: "standard",
    offre: offreParId("standard"),
  };
  const moitie = Math.ceil(INCLUS_TOUTES_OFFRES.length / 2);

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
        <div className="tm-s" role="group" aria-label="Période de facturation">
          <button
            type="button"
            aria-pressed={periode === "mensuel"}
            onClick={() => setPeriode("mensuel")}
          >
            <b>Mensuel</b>
            <small>Sans engagement</small>
          </button>
          <button
            type="button"
            aria-pressed={periode === "annuel"}
            onClick={() => setPeriode("annuel")}
          >
            <b>Annuel –20 %</b>
            <small>Facturé une fois par an</small>
          </button>
        </div>
        <div className="tf tf-4">
          <div role="group" aria-label="Offres">
            {PLANS.map(({ cle, offre }) => {
              const mois = prixMoisRemise(offre.prixMoisCentimes, periode);
              return (
                <button
                  key={cle}
                  type="button"
                  aria-pressed={plan === cle}
                  onClick={() => setPlan(cle)}
                >
                  <span>{offre.titreLanding}</span>
                  {mois == null ? (
                    <b>Sur devis</b>
                  ) : (
                    <>
                      <b>{formaterEuros(mois)}</b>
                      <small>/ mois</small>
                    </>
                  )}
                  <em>
                    {offre.devis
                      ? "Tarif établi avec vous"
                      : periode === "annuel" && offre.prixMoisCentimes != null
                        ? `${offre.annoncesLanding} · ${formaterEuros(prixAnnuelCentimes(offre.prixMoisCentimes))} / an`
                        : offre.annoncesLanding}
                  </em>
                </button>
              );
            })}
          </div>
        </div>
        <div className="card tps">
          <article className="tp" aria-live="polite">
            <div className="tg-c tg-3">
              <div className="tc-c">
                <h3>
                  <i>
                    <Coche />
                  </i>
                  {choisi.offre.titreLanding}
                </h3>
                <ul>
                  {choisi.offre.pointsLanding.map((p) => (
                    <li key={p} className="i">
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="tc-c tc-2">
                <h3>
                  <i>
                    <Coche />
                  </i>
                  Inclus dans toutes les offres
                </h3>
                <div className="tc-2c">
                  <ul>
                    {INCLUS_TOUTES_OFFRES.slice(0, moitie).map((p) => (
                      <li key={p} className="i">
                        {p}
                      </li>
                    ))}
                  </ul>
                  <ul>
                    {INCLUS_TOUTES_OFFRES.slice(moitie).map((p) => (
                      <li key={p} className="i">
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </article>
        </div>
        <div className="act">
          <Link className="btn" to="/choix-du-profil">
            Commencer l’aventure
          </Link>
          {FREEMIUM ? (
            <span>
              <b>{FREEMIUM.titreLanding} :</b> {FREEMIUM.annoncesLanding.charAt(0).toLowerCase()}
              {FREEMIUM.annoncesLanding.slice(1)}
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
