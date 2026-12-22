import { useEffect, useRef, useState, type MouseEvent } from "react";

type Selection = { r: string; g: string } | null;

/** Ordre de la démonstration automatique (rôle, groupe). */
const SEQUENCE: readonly (readonly [string, string])[] = [
  ["conc", "gest"],
  ["agen", "gest"],
  ["aide", "gest"],
  ["mena", "pres"],
  ["chec", "pres"],
  ["plom", "pres"],
  ["mont", "pres"],
  ["voya", "occu"],
  ["loca", "occu"],
];

export function Equipe() {
  const [sel, setSel] = useState<Selection>(null);
  const conteneur = useRef<HTMLDivElement>(null);
  const etat = useRef({ pause: 0, survol: false, visible: false, k: -1 });

  const choisir = (r: string, g: string) =>
    setSel((actuel) => {
      const cle = r || g;
      if (actuel && (actuel.r || actuel.g) === cle) return null;
      return { r, g };
    });

  const actif = (r: string, g: string) => !!sel && (sel.r ? r === sel.r : g === sel.g);
  const groupe = (g: string) => !!sel && sel.g === g;
  const cls = (base: string, on: boolean) => (on ? `${base} on`.trim() : base || undefined);

  const cliquer = (r: string, g: string) => (e: MouseEvent) => {
    e.stopPropagation();
    etat.current.pause = Date.now() + 9000;
    choisir(g === "prop" ? "prop" : r, g);
  };

  useEffect(() => {
    const el = conteneur.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const oeil = new IntersectionObserver(
      (x) => {
        etat.current.visible = x[0]?.isIntersecting ?? false;
      },
      { threshold: 0.2 },
    );
    oeil.observe(el);
    const minuterie = window.setInterval(() => {
      const t = etat.current;
      if (!t.visible || t.survol || document.hidden || Date.now() < t.pause) return;
      t.k = (t.k + 1) % SEQUENCE.length;
      const [r, g] = SEQUENCE[t.k] ?? ["conc", "gest"];
      setSel({ r, g });
    }, 1900);
    return () => {
      oeil.disconnect();
      window.clearInterval(minuterie);
    };
  }, []);

  const survol = {
    onPointerEnter: (e: { pointerType: string }) => {
      etat.current.survol = e.pointerType === "mouse";
    },
    onPointerLeave: () => {
      etat.current.survol = false;
    },
  };

  return (
    <section className="scr">
      <div ref={conteneur} className={`scr-in eq${sel ? " pick" : ""}`}>
        <div className="eq-h">
          <p className="hero-tag">Un travail d’équipe</p>
          <h2>Un travail d’équipe</h2>
          <p className="lead">Hücasa est un écosystème qui rassemble tout le monde au quotidien.</p>
        </div>
        <svg
          {...survol}
          className="or"
          viewBox="0 0 600 600"
          role="img"
          aria-label="Le propriétaire au centre, entouré du gestionnaire, des prestataires et des occupants"
        >
          <circle cx="300" cy="300" r="292" fill="#eef1f7" />
          <circle
            className={cls("rg", groupe("occu"))}
            data-g="occu"
            onClick={cliquer("", "occu")}
            cx="300"
            cy="300"
            r="233"
            fill="#e2e8f8"
          />
          <circle
            className={cls("rg", groupe("pres"))}
            data-g="pres"
            onClick={cliquer("", "pres")}
            cx="300"
            cy="300"
            r="233"
            fill="#e2e8f8"
          />
          <circle
            className={cls("rg", groupe("gest"))}
            data-g="gest"
            onClick={cliquer("", "gest")}
            cx="300"
            cy="300"
            r="168"
            fill="#ccd7f4"
          />
          <circle
            className={cls("rg", groupe("prop"))}
            data-g="prop"
            onClick={cliquer("", "prop")}
            cx="300"
            cy="300"
            r="88"
            fill="#b0c1ee"
          />
          <g className="ln">
            <line
              className={cls("", actif("conc", "gest"))}
              data-r="conc"
              data-g="gest"
              x1="300"
              y1="300"
              x2="261"
              y2="182"
            />
            <line
              className={cls("", actif("aide", "gest"))}
              data-r="aide"
              data-g="gest"
              x1="300"
              y1="300"
              x2="432"
              y2="296"
            />
            <line
              className={cls("", actif("agen", "gest"))}
              data-r="agen"
              data-g="gest"
              x1="300"
              y1="300"
              x2="267"
              y2="413"
            />
            <line
              className={cls("", actif("mena", "pres"))}
              data-r="mena"
              data-g="pres"
              x1="300"
              y1="300"
              x2="117"
              y2="212"
            />
            <line
              className={cls("", actif("plom", "pres"))}
              data-r="plom"
              data-g="pres"
              x1="300"
              y1="300"
              x2="475"
              y2="203"
            />
            <line
              className={cls("", actif("mont", "pres"))}
              data-r="mont"
              data-g="pres"
              x1="300"
              y1="300"
              x2="160"
              y2="435"
            />
            <line
              className={cls("", actif("chec", "pres"))}
              data-r="chec"
              data-g="pres"
              x1="300"
              y1="300"
              x2="389"
              y2="481"
            />
            <line
              className={cls("", actif("voya", "occu"))}
              data-r="voya"
              data-g="occu"
              x1="300"
              y1="300"
              x2="406"
              y2="68"
            />
            <line
              className={cls("", actif("loca", "occu"))}
              data-r="loca"
              data-g="occu"
              x1="300"
              y1="300"
              x2="127"
              y2="103"
            />
            <line
              className={cls("", actif("loca", "occu"))}
              data-r="loca"
              data-g="occu"
              x1="300"
              y1="300"
              x2="559"
              y2="264"
            />
            <line
              className={cls("", actif("voya", "occu"))}
              data-r="voya"
              data-g="occu"
              x1="300"
              y1="300"
              x2="57"
              y2="393"
            />
            <line
              className={cls("", actif("voya", "occu"))}
              data-r="voya"
              data-g="occu"
              x1="300"
              y1="300"
              x2="475"
              y2="497"
            />
            <line
              className={cls("", actif("loca", "occu"))}
              data-r="loca"
              data-g="occu"
              x1="300"
              y1="300"
              x2="267"
              y2="561"
            />
          </g>
          <g
            className={cls("nd", actif("prop", "prop"))}
            data-r="prop"
            data-g="prop"
            onClick={cliquer("prop", "prop")}
          >
            <rect x="264" y="262" width="72" height="72" rx="18" fill="#0E9F6E" />
            <svg x="280" y="278" width="40" height="40" viewBox="0 0 24 24" color="#fff">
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
            <circle cx="331" cy="262" r="20" fill="#0A6E7C" />
            <svg x="320" y="250" width="22" height="22" viewBox="0 0 24 24" color="#fff">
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
          </g>
          <g className="tx">
            <text x="300" y="357">
              Propriétaire
            </text>
            <text x="390" y="386">
              Gestionnaire
            </text>
            <text x="461" y="420">
              Prestataires
            </text>
            <text x="529" y="446">
              Occupants
            </text>
          </g>
          <g
            className={cls("nd", actif("conc", "gest"))}
            data-r="conc"
            data-g="gest"
            onClick={cliquer("conc", "gest")}
          >
            <circle cx="261" cy="182" r="23" fill="#002fa7" />
            <svg x="249" y="170" width="24" height="24" viewBox="0 0 24 24" color="#fff">
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="8" cy="15" r="5" />
                <path d="m12 11 9-9M17 6l3 3" />
              </g>
            </svg>
          </g>
          <g
            className={cls("nd", actif("aide", "gest"))}
            data-r="aide"
            data-g="gest"
            onClick={cliquer("aide", "gest")}
          >
            <circle cx="432" cy="296" r="23" fill="#002fa7" />
            <svg x="420" y="284" width="24" height="24" viewBox="0 0 24 24" color="#fff">
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </g>
            </svg>
          </g>
          <g
            className={cls("nd", actif("agen", "gest"))}
            data-r="agen"
            data-g="gest"
            onClick={cliquer("agen", "gest")}
          >
            <circle cx="267" cy="413" r="23" fill="#002fa7" />
            <svg x="255" y="401" width="24" height="24" viewBox="0 0 24 24" color="#fff">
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
          </g>
          <g
            className={cls("nd", actif("mena", "pres"))}
            data-r="mena"
            data-g="pres"
            onClick={cliquer("mena", "pres")}
          >
            <circle cx="117" cy="212" r="23" fill="#0A6E7C" />
            <svg x="105" y="200" width="24" height="24" viewBox="0 0 24 24" color="#fff">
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
          <g
            className={cls("nd", actif("plom", "pres"))}
            data-r="plom"
            data-g="pres"
            onClick={cliquer("plom", "pres")}
          >
            <circle cx="475" cy="203" r="23" fill="#0A6E7C" />
            <svg x="463" y="191" width="24" height="24" viewBox="0 0 24 24" color="#fff">
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14.700 6.300a1 1 0 0 0 0 1.400l1.600 1.600a1 1 0 0 0 1.400 0l3.800-3.800a6 6 0 0 1-7.900 7.900l-6.900 6.900a2.100 2.100 0 0 1-3-3l6.900-6.900a6 6 0 0 1 7.900-7.900z" />
              </g>
            </svg>
          </g>
          <g
            className={cls("nd", actif("mont", "pres"))}
            data-r="mont"
            data-g="pres"
            onClick={cliquer("mont", "pres")}
          >
            <circle cx="160" cy="435" r="23" fill="#0A6E7C" />
            <svg x="148" y="423" width="24" height="24" viewBox="0 0 24 24" color="#fff">
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 5h11v6H3zM14 7h4v2h-4M18 8h4M6 11l1 9h4l-1-9" />
              </g>
            </svg>
          </g>
          <g
            className={cls("nd", actif("chec", "pres"))}
            data-r="chec"
            data-g="pres"
            onClick={cliquer("chec", "pres")}
          >
            <circle cx="389" cy="481" r="23" fill="#0A6E7C" />
            <svg x="377" y="469" width="24" height="24" viewBox="0 0 24 24" color="#fff">
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="8" cy="15" r="5" />
                <path d="m12 11 9-9M17 6l3 3" />
              </g>
            </svg>
          </g>
          <g
            className={cls("nd", actif("voya", "occu"))}
            data-r="voya"
            data-g="occu"
            onClick={cliquer("voya", "occu")}
          >
            <circle cx="406" cy="68" r="23" fill="#F4C3AF" />
            <svg x="394" y="56" width="24" height="24" viewBox="0 0 24 24" color="#7A3018">
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="11" r="4" />
                <path d="M12 2v2M4.500 4.500 6 6M19.500 4.500 18 6M2 11h2M20 11h2M3 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0" />
              </g>
            </svg>
          </g>
          <g
            className={cls("nd", actif("loca", "occu"))}
            data-r="loca"
            data-g="occu"
            onClick={cliquer("loca", "occu")}
          >
            <circle cx="127" cy="103" r="23" fill="#C4552E" />
            <svg x="115" y="91" width="24" height="24" viewBox="0 0 24 24" color="#fff">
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
          </g>
          <g
            className={cls("nd", actif("loca", "occu"))}
            data-r="loca"
            data-g="occu"
            onClick={cliquer("loca", "occu")}
          >
            <circle cx="559" cy="264" r="23" fill="#C4552E" />
            <svg x="547" y="252" width="24" height="24" viewBox="0 0 24 24" color="#fff">
              <g
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M22 10 12 5 2 10l10 5zM6 12v5c3 3 9 3 12 0v-5M22 10v6" />
              </g>
            </svg>
          </g>
          <g
            className={cls("nd", actif("voya", "occu"))}
            data-r="voya"
            data-g="occu"
            onClick={cliquer("voya", "occu")}
          >
            <circle cx="57" cy="393" r="23" fill="#F4C3AF" />
            <svg x="45" y="381" width="24" height="24" viewBox="0 0 24 24" color="#7A3018">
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
          </g>
          <g
            className={cls("nd", actif("voya", "occu"))}
            data-r="voya"
            data-g="occu"
            onClick={cliquer("voya", "occu")}
          >
            <circle cx="475" cy="497" r="23" fill="#F4C3AF" />
            <svg x="463" y="485" width="24" height="24" viewBox="0 0 24 24" color="#7A3018">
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
          </g>
          <g
            className={cls("nd", actif("loca", "occu"))}
            data-r="loca"
            data-g="occu"
            onClick={cliquer("loca", "occu")}
          >
            <circle cx="267" cy="561" r="23" fill="#C4552E" />
            <svg x="255" y="549" width="24" height="24" viewBox="0 0 24 24" color="#fff">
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
          </g>
        </svg>
        <article
          {...survol}
          className={cls("card tc tc-occu", groupe("occu"))}
          data-g="occu"
          onClick={cliquer("", "occu")}
        >
          <div className="th">
            <i>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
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
              <h3>Occupants</h3>
              <p>Séjournent ou vivent dans le bien</p>
            </div>
          </div>
          <button
            type="button"
            className={cls("", actif("voya", "occu"))}
            aria-pressed={!!sel?.r && actif("voya", "occu")}
            onClick={cliquer("voya", "occu")}
            data-r="voya"
            data-g="occu"
            style={{ background: "#F4C3AF", color: "#7A3018" }}
          >
            Voyageurs
          </button>
          <button
            type="button"
            className={cls("", actif("loca", "occu"))}
            aria-pressed={!!sel?.r && actif("loca", "occu")}
            onClick={cliquer("loca", "occu")}
            data-r="loca"
            data-g="occu"
            style={{ background: "#C4552E", color: "#fff" }}
          >
            Locataires
          </button>
        </article>
        <article
          {...survol}
          className={cls("card tc tc-gest", groupe("gest"))}
          data-g="gest"
          onClick={cliquer("", "gest")}
        >
          <div className="th">
            <i>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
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
              <h3>Gestionnaire</h3>
              <p>Pilote les biens au quotidien</p>
            </div>
          </div>
          <button
            type="button"
            className={cls("", actif("conc", "gest"))}
            aria-pressed={!!sel?.r && actif("conc", "gest")}
            onClick={cliquer("conc", "gest")}
            data-r="conc"
            data-g="gest"
            style={{ background: "#002fa7", color: "#fff" }}
          >
            Conciergerie
          </button>
          <button
            type="button"
            className={cls("", actif("agen", "gest"))}
            aria-pressed={!!sel?.r && actif("agen", "gest")}
            onClick={cliquer("agen", "gest")}
            data-r="agen"
            data-g="gest"
            style={{ background: "#E3E9F8", color: "#002fa7" }}
          >
            Agence immobilière
          </button>
          <button
            type="button"
            className={cls("", actif("aide", "gest"))}
            aria-pressed={!!sel?.r && actif("aide", "gest")}
            onClick={cliquer("aide", "gest")}
            data-r="aide"
            data-g="gest"
          >
            Aide ponctuelle
          </button>
        </article>
        <article
          {...survol}
          className={cls("card tc tc-pres", groupe("pres"))}
          data-g="pres"
          onClick={cliquer("", "pres")}
        >
          <div className="th">
            <i>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <g
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14.700 6.300a1 1 0 0 0 0 1.400l1.600 1.600a1 1 0 0 0 1.400 0l3.800-3.800a6 6 0 0 1-7.900 7.900l-6.900 6.900a2.100 2.100 0 0 1-3-3l6.900-6.900a6 6 0 0 1 7.900-7.900z" />
                </g>
              </svg>
            </i>
            <div>
              <h3>Prestataires</h3>
              <p>Interviennent dans le logement</p>
            </div>
          </div>
          <button
            type="button"
            className={cls("", actif("mena", "pres"))}
            aria-pressed={!!sel?.r && actif("mena", "pres")}
            onClick={cliquer("mena", "pres")}
            data-r="mena"
            data-g="pres"
            style={{ background: "#0A6E7C", color: "#fff" }}
          >
            Équipe de ménage
          </button>
          <button
            type="button"
            className={cls("", actif("chec", "pres"))}
            aria-pressed={!!sel?.r && actif("chec", "pres")}
            onClick={cliquer("chec", "pres")}
            data-r="chec"
            data-g="pres"
            style={{ background: "#DDEEF0", color: "#08515B" }}
          >
            Check-in / check-out
          </button>
          <button
            type="button"
            className={cls("", actif("plom", "pres"))}
            aria-pressed={!!sel?.r && actif("plom", "pres")}
            onClick={cliquer("plom", "pres")}
            data-r="plom"
            data-g="pres"
          >
            Plombier
          </button>
          <button
            type="button"
            className={cls("", actif("mont", "pres"))}
            aria-pressed={!!sel?.r && actif("mont", "pres")}
            onClick={cliquer("mont", "pres")}
            data-r="mont"
            data-g="pres"
          >
            Montage de meubles
          </button>
        </article>
      </div>
    </section>
  );
}
