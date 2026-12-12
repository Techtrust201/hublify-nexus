import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

/** Arc de chaque étape sur la roue (degrés de début, de fin) et durée de lecture (ms). */
const ARCS: readonly (readonly [number, number, number])[] = [
  [0, 270, 6000],
  [270, 288, 2800],
  [288, 342, 4500],
  [342, 360, 2800],
];

export function Cycle() {
  const [etape, setEtape] = useState(0);
  const [lecture, setLecture] = useState(true);
  const conteneur = useRef<HTMLDivElement>(null);
  const point = useRef<SVGGElement>(null);
  const progression = useRef({ etape: 0, f: 0 });

  const placer = useCallback(() => {
    const { etape: e, f } = progression.current;
    const [debut, fin] = ARCS[e] ?? [0, 0];
    point.current?.setAttribute("transform", `rotate(${debut + (fin - debut) * f} 260 260)`);
  }, []);

  const aller = useCallback(
    (e: number, f: number) => {
      progression.current = { etape: e, f };
      setEtape(e);
      placer();
    },
    [placer],
  );

  // Lecture automatique : seulement si la roue est visible et sans « mouvement réduit ».
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLecture(false);
      progression.current.f = 0.5;
      placer();
    }
  }, [placer]);

  useEffect(() => {
    const el = conteneur.current;
    if (!el || !lecture) return;
    let visible = false;
    let raf = 0;
    let dernier = 0;
    const tic = (t: number) => {
      const d = Math.min(t - dernier, 60);
      dernier = t;
      if (!visible) return;
      const p = progression.current;
      p.f += d / (ARCS[p.etape]?.[2] ?? 3000);
      if (p.f >= 1) aller((p.etape + 1) % ARCS.length, 0);
      else placer();
      raf = requestAnimationFrame(tic);
    };
    const oeil = new IntersectionObserver((entrees) => {
      const v = entrees[0]?.isIntersecting ?? false;
      if (v === visible) return;
      visible = v;
      if (v) {
        dernier = performance.now();
        raf = requestAnimationFrame(tic);
      }
    });
    oeil.observe(el);
    return () => {
      oeil.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [lecture, aller, placer]);

  const choisir = (e: number) => {
    setLecture(false);
    aller(e, 0.5);
  };

  return (
    <section className="scr">
      <div ref={conteneur} className={`scr-in cyc${lecture ? "" : " stop"}`} data-step={etape}>
        <div className="cyc-w">
          <svg
            className="wh"
            viewBox="-76 -6 626 512"
            role="img"
            aria-label="Cycle de l’année : bail étudiant ou mobilité, courte préparation, locations saisonnières, courte préparation, puis nouveau bail"
          >
            <g className="mo">
              <text x="299" y="118">
                Sept
              </text>
              <text x="367" y="157">
                Oct
              </text>
              <text x="406" y="225">
                Nov
              </text>
              <text x="406" y="303">
                Déc
              </text>
              <text x="367" y="371">
                Janv
              </text>
              <text x="299" y="410">
                Févr
              </text>
              <text x="221" y="410">
                Mars
              </text>
              <text x="153" y="371">
                Avr
              </text>
              <text x="114" y="303">
                Mai
              </text>
              <text x="114" y="225">
                Juin
              </text>
              <text x="153" y="157">
                Juil
              </text>
              <text x="221" y="118">
                Août
              </text>
              <g className="pl-l">
                <text x="13" y="226" textAnchor="end">
                  Préparation
                </text>
                <text x="232" y="17" textAnchor="end">
                  Préparation
                </text>
              </g>
            </g>
            <defs>
              <path id="w-b" d="M120.8 414.6A208 208 0 0 0 414.6 120.8" />
              <path id="w-s" d="M73.6 199.4A196 196 0 0 1 199.4 73.6" />
            </defs>
            <g className={`wh-s${etape === 0 ? " on" : ""}`} data-s="0" onClick={() => choisir(0)}>
              <path
                d="M263.2 28.0A232 232 0 1 1 28.0 263.2L90.0 262.4A170 170 0 1 0 262.4 90.0Z"
                fill="#002fa7"
              />
              <text className="wt" fill="#fff">
                <textPath href="#w-b" startOffset="50%">
                  Bail étudiant ou mobilité
                </textPath>
              </text>
            </g>
            <g className={`wh-s${etape === 1 ? " on" : ""}`} data-s="1" onClick={() => choisir(1)}>
              <path
                d="M28.0 256.8A232 232 0 0 1 38.4 191.4L97.6 209.7A170 170 0 0 0 90.0 257.6Z"
                fill="#d63a28"
              />
              <svg x="49" y="217" width="24" height="24" viewBox="0 0 24 24" color="#fff">
                <g
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 2v9M7 11h10l2 10H5zM10 21v-4M14 21v-4" />
                </g>
              </svg>
            </g>
            <g className={`wh-s${etape === 2 ? " on" : ""}`} data-s="2" onClick={() => choisir(2)}>
              <path
                d="M40.4 185.2A232 232 0 0 1 185.2 40.4L205.2 99.1A170 170 0 0 0 99.1 205.2Z"
                fill="#f0a92b"
              />
              <text className="wt" fill="#151a33">
                <textPath href="#w-s" startOffset="50%">
                  Saisonnier
                </textPath>
              </text>
            </g>
            <g className={`wh-s${etape === 3 ? " on" : ""}`} data-s="3" onClick={() => choisir(3)}>
              <path
                d="M191.4 38.4A232 232 0 0 1 256.8 28.0L257.6 90.0A170 170 0 0 0 209.7 97.6Z"
                fill="#d63a28"
              />
              <svg x="217" y="49" width="24" height="24" viewBox="0 0 24 24" color="#fff">
                <g
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 2v9M7 11h10l2 10H5zM10 21v-4M14 21v-4" />
                </g>
              </svg>
            </g>
            <g className="spin">
              <path
                d="M284.5 144.6A118 118 0 0 1 304.2 369.4"
                fill="none"
                stroke="#002fa7"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M288.4 375.8L308.7 380.5L299.7 358.3Z"
                fill="#002fa7"
                stroke="#002fa7"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M235.5 375.4A118 118 0 0 1 215.8 150.6"
                fill="none"
                stroke="#002fa7"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <path
                d="M231.6 144.2L211.3 139.5L220.3 161.7Z"
                fill="#002fa7"
                stroke="#002fa7"
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </g>
            <g>
              <path
                d="M222 228 260 199l38 29"
                fill="none"
                stroke="#e2412e"
                strokeWidth="8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M230 227 260 204l30 23v37h-60z"
                fill="#fff"
                stroke="#002fa7"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <rect x="253" y="242" width="14" height="22" rx="2" fill="#002fa7" />
              <text className="ct" x="260" y="293">
                Tout se
              </text>
              <text className="ct" x="260" y="315">
                renouvelle
              </text>
            </g>
            <g ref={point} className="dot" transform="rotate(0 260 260)">
              <circle cx="260" cy="28" r="11" fill="#fff" stroke="#151a33" strokeWidth="4" />
            </g>
          </svg>
        </div>
        <div>
          <p className="hero-tag">Un cycle de vie</p>
          <h2>Un appartement, un cycle qui se renouvelle.</h2>
          <p className="lead">
            De la location sous bail à la location étudiante, une plateforme pour tout gérer
            simplement.
          </p>
          <div className="cyc-t" role="group" aria-label="Étapes du cycle">
            <button
              type="button"
              data-s="0"
              className={etape === 0 ? "on" : undefined}
              aria-pressed={etape === 0}
              onClick={() => choisir(0)}
              style={{ "--c": "#002fa7", "--t": "#fff" } as CSSProperties}
            >
              <i>1</i>Bail étudiant ou mobilité
            </button>
            <button
              type="button"
              data-s="1"
              className={etape === 1 ? "on" : undefined}
              aria-pressed={etape === 1}
              onClick={() => choisir(1)}
              style={{ "--c": "#d63a28", "--t": "#fff" } as CSSProperties}
            >
              <i>2</i>Préparer la saison
            </button>
            <button
              type="button"
              data-s="2"
              className={etape === 2 ? "on" : undefined}
              aria-pressed={etape === 2}
              onClick={() => choisir(2)}
              style={{ "--c": "#f0a92b", "--t": "#151a33" } as CSSProperties}
            >
              <i>3</i>Locations saisonnières
            </button>
            <button
              type="button"
              data-s="3"
              className={etape === 3 ? "on" : undefined}
              aria-pressed={etape === 3}
              onClick={() => choisir(3)}
              style={{ "--c": "#d63a28", "--t": "#fff" } as CSSProperties}
            >
              <i>4</i>Préparer le nouveau bail
            </button>
          </div>
          <div className="card cyc-p">
            <button type="button" className="cyc-play" onClick={() => setLecture((v) => !v)}>
              {lecture ? "Pause" : "Lecture"}
            </button>
            <article className={`wp${etape === 0 ? " on" : ""}`} data-s="0" hidden={etape !== 0}>
              <p className="wp-d" style={{ "--c": "#002fa7" } as CSSProperties}>
                De septembre à mai
              </p>
              <h3>Bail étudiant ou mobilité</h3>
              <p>L’appartement accueille un étudiant ou un locataire en bail mobilité.</p>
              <ul>
                <li>Dossiers des candidats étudiés au même endroit</li>
                <li>Quittances automatiques et suivi des loyers</li>
                <li>Relances personnalisables</li>
              </ul>
            </article>
            <article className={`wp${etape === 1 ? " on" : ""}`} data-s="1" hidden={etape !== 1}>
              <p className="wp-d" style={{ "--c": "#d63a28" } as CSSProperties}>
                Quelques jours en juin
              </p>
              <h3>Préparer la saison</h3>
              <p>À la fin du bail, reprenez la location saisonnière de manière fluide.</p>
              <ul>
                <li>Ménage et prestataires assignés</li>
                <li>Photos et fiche du bien déjà prêtes</li>
                <li>Tarifs de la saison saisis dans Hublify</li>
              </ul>
            </article>
            <article className={`wp${etape === 2 ? " on" : ""}`} data-s="2" hidden={etape !== 2}>
              <p className="wp-d" style={{ "--c": "#f0a92b" } as CSSProperties}>
                Tout l’été
              </p>
              <h3>Locations saisonnières</h3>
              <p>L’appartement accueille vos vacanciers aux périodes que vous choisissez.</p>
              <ul>
                <li>Séjours et ménages dans un seul calendrier</li>
                <li>Check-in et check-out suivis</li>
                <li>Messagerie avec les voyageurs</li>
              </ul>
            </article>
            <article className={`wp${etape === 3 ? " on" : ""}`} data-s="3" hidden={etape !== 3}>
              <p className="wp-d" style={{ "--c": "#d63a28" } as CSSProperties}>
                Quelques jours fin août
              </p>
              <h3>Préparer le nouveau bail</h3>
              <p>
                À la fin de la saison, recherchez un étudiant ou un bail mobilité, et le cycle
                recommence.
              </p>
              <ul>
                <li>Candidatures et documents réunis</li>
                <li>Bail préparé dans Hublify</li>
                <li>Logement remis en état par vos prestataires</li>
              </ul>
            </article>
          </div>
          <div className="cyc-f">
            <span>Exemple de calendrier sur une année. Cliquez sur la roue ou sur une étape.</span>
          </div>
          <p className="cyc-n">
            <b>Propriétaire, LMNP et professionnels :</b> gérez vos biens à tout moment, pas
            seulement l’été ou en haute saison. Hublify gère les deux modes au même endroit, avec un
            seul calendrier, une seule comptabilité et des documents toujours à jour.
          </p>
        </div>
      </div>
    </section>
  );
}
