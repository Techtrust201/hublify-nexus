import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  AU_DELA,
  OFFRES,
  categoriesTarif,
  formaterEuros,
  offreParId,
  prixAnnuelCentimes,
  prixMoisRemise,
  type IdCategorieTarif,
  type Offre,
  type PeriodeOffre,
} from "@/design/offres";

/**
 * Grille tarifaire de la vitrine, au gabarit du zip « hublify-landing » (légende, 3 cartes,
 * détail en 6 catégories). Prix, annonces et points viennent tous de `src/design/offres.ts`
 * (même source que les CGV, le choix du profil et Mon compte) : rien n'est inventé.
 */
const PLANS: readonly { cle: string; offre: Offre }[] = [
  { cle: "solo", offre: offreParId("solo") },
  { cle: "standard", offre: offreParId("standard") },
  { cle: "professionnel", offre: offreParId("professionnel") },
];

const FREEMIUM = OFFRES.find((o) => o.id === "freemium");

function Icone({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </g>
    </svg>
  );
}

/** Icônes des 6 catégories, reprises telles quelles du zip. */
const ICONES: Record<IdCategorieTarif, ReactNode> = {
  calendrier: (
    <Icone>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </Icone>
  ),
  documents: (
    <Icone>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5" />
    </Icone>
  ),
  prestataires: (
    <Icone>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </Icone>
  ),
  finances: (
    <Icone>
      <path d="M18 6a7 7 0 1 0 0 12M3 10h10M3 14h10" />
    </Icone>
  ),
  automatisation: (
    <Icone>
      <path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" />
    </Icone>
  ),
  support: (
    <Icone>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 10a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.6M12 17h.01" />
    </Icone>
  ),
};

export function Tarifs() {
  const [periode, setPeriode] = useState<PeriodeOffre>("mensuel");
  const [plan, setPlan] = useState("solo");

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
        <div className="tf">
          <div role="group" aria-label="Offres">
            {PLANS.map(({ cle, offre }) => {
              const mois = prixMoisRemise(offre.prixMoisCentimes, periode);
              return (
                <button
                  key={cle}
                  type="button"
                  aria-pressed={plan === cle}
                  aria-controls={`tarif-detail-${cle}`}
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
                    {periode === "annuel" && offre.prixMoisCentimes != null
                      ? `${offre.annoncesLanding} · ${formaterEuros(prixAnnuelCentimes(offre.prixMoisCentimes))} / an`
                      : offre.annoncesLanding}
                  </em>
                </button>
              );
            })}
          </div>
          <p className="tf-n">
            <b>{AU_DELA.titreLanding} :</b> tarif sur devis, établi avec vous.
          </p>
        </div>
        <div className="card tps">
          <p className="tlg">
            <span className="i">Inclus</span>
            <span className="l">Inclus avec limite</span>
          </p>
          {PLANS.map(({ cle, offre }) => (
            <article
              key={cle}
              id={`tarif-detail-${cle}`}
              className="tp"
              hidden={plan !== cle}
              aria-label={`Fonctionnalités de l’offre ${offre.titreLanding}`}
            >
              <div className="tg-c">
                {categoriesTarif(offre).map((c) => (
                  <div key={c.id} className="tc-c">
                    <h3>
                      <i>{ICONES[c.id]}</i>
                      {c.titre}
                      <small>{c.points.length}</small>
                    </h3>
                    <ul>
                      {c.points.length === 0 ? (
                        <li className="x">Non inclus</li>
                      ) : (
                        c.points.map((p) => (
                          <li key={p.libelle} className={p.statut}>
                            {p.libelle}
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                ))}
              </div>
            </article>
          ))}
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
