import { Fragment, useEffect, useRef, useState } from "react";
import {
  FONCTIONNALITES_TARIFS,
  PLANS_TARIFS,
  type FonctionnaliteTarif,
  type PlanTarif,
} from "./tarifs-data";

const CATEGORIES = [...new Set(FONCTIONNALITES_TARIFS.map((f) => f.c))];

function eur(v: number): string {
  return (
    v.toLocaleString("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " €"
  );
}

function st(f: FonctionnaliteTarif, i: number): string {
  return f.s[i] ?? "x";
}

function has(s: string): boolean {
  return s !== "x" && s !== "o";
}

function lab(s: string): string {
  return s.startsWith("l:") ? s.slice(2) : "";
}

/**
 * Tarifs de la vitrine : reproduction fidèle de la maquette « Hücasa — landing de travail »
 * (bascule Particuliers / Professionnels, interrupteur Mensuel / Annuel −20 % ou Engagement 3 ans,
 * 3 cartes par profil, modale Récapitulatif et modale Comparer les forfaits).
 */
export function Tarifs() {
  const [mode, setMode] = useState<"par" | "pro">("par");
  const [red, setRed] = useState(false);
  const [modale, setModale] = useState<{ type: "recap"; pi: number } | { type: "compare" } | null>(
    null,
  );
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);

  const indices = mode === "par" ? ([0, 1, 2] as const) : ([3, 4, 5] as const);
  const price = (p: PlanTarif) => (red ? Math.round(p.p * 80) / 100 : p.p);

  const per =
    mode === "par"
      ? {
          a: "Mensuel",
          b: "Annuel",
          sub: (p: PlanTarif) =>
            red
              ? `Facturé ${eur(price(p) * 12)} par an`
              : "Sans engagement, résiliable chaque mois",
        }
      : {
          a: "Mensuel",
          b: "Engagement 3 ans",
          sub: () => (red ? "Engagement de 36 mois, payé chaque mois" : ""),
        };

  const note =
    (mode === "par"
      ? "Remise de 20 % pour un paiement annuel. "
      : "Pas de remise annuelle pour les professionnels : 20 % de remise pour un engagement de 3 ans. ") +
    (mode === "par" ? "Prix TTC. Essai gratuit de 3 mois, sans engagement." : "Prix TTC.");

  useEffect(() => {
    if (!modale) {
      document.documentElement.style.overflow = "";
      return;
    }
    document.documentElement.style.overflow = "hidden";
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModale(null);
        lastFocusRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [modale]);

  const fermer = () => {
    setModale(null);
    lastFocusRef.current?.focus();
  };

  const ouvrirRecap = (pi: number, el: HTMLElement | null) => {
    lastFocusRef.current = el;
    setModale({ type: "recap", pi });
  };

  const ouvrirCompare = (el: HTMLElement | null) => {
    lastFocusRef.current = el;
    setModale({ type: "compare" });
  };

  return (
    <section id="tarifs" className="scr">
      <div className="scr-in tz">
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

        <div className="tz-bar">
          <div className="tz-seg" role="group" aria-label="Type de compte">
            <button
              type="button"
              data-m="par"
              aria-pressed={mode === "par"}
              onClick={() => setMode("par")}
            >
              Particuliers
            </button>
            <button
              type="button"
              data-m="pro"
              aria-pressed={mode === "pro"}
              onClick={() => setMode("pro")}
            >
              Professionnels
            </button>
          </div>
          <button
            type="button"
            className="tz-sw"
            role="switch"
            aria-checked={red}
            onClick={() => setRed((v) => !v)}
          >
            <span className="tz-a">{per.a}</span>
            <i aria-hidden="true" />
            <span className="tz-b">{per.b}</span>
            <em>−20 %</em>
          </button>
        </div>

        <div className="tz-cards" aria-live="polite">
          {indices.map((pi, j) => {
            const p = PLANS_TARIFS[pi]!;
            const prev = j > 0 ? PLANS_TARIFS[indices[j - 1]!]! : null;
            const feats = FONCTIONNALITES_TARIFS.filter(
              (f) =>
                has(st(f, pi)) &&
                (!prev || !has(st(f, pi - 1)) || (st(f, pi - 1) !== "i" && st(f, pi) === "i")),
            );
            const show = feats.slice(0, 5);
            const more = feats.length - show.length;

            return (
              <article key={p.k} className={`tz-c${p.pop ? " pop" : ""}`}>
                {p.pop ? <p className="tz-pop">Le plus populaire</p> : null}
                <h3>{p.n}</h3>
                <p className="tz-d">{p.d}</p>
                <p className="tz-pr">
                  {red ? <s>{eur(p.p)} / mois</s> : null}
                  <span className="tz-pr-main">
                    <b>{eur(price(p))}</b>
                    <small>/&nbsp;mois&nbsp;TTC</small>
                  </span>
                </p>
                <p className="tz-sub">{per.sub(p)}</p>
                <p className="tz-lg">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
                  </svg>
                  Jusqu’à{" "}
                  <b>
                    {p.l} logement{p.l > 1 ? "s" : ""}
                  </b>
                </p>
                <div className="tz-bt">
                  <button
                    type="button"
                    className="tz-go"
                    data-p={pi}
                    onClick={(e) => ouvrirRecap(pi, e.currentTarget)}
                  >
                    Commencer l’aventure
                  </button>
                  <button
                    type="button"
                    className="tz-mo"
                    data-p={pi}
                    onClick={(e) => ouvrirCompare(e.currentTarget)}
                  >
                    En savoir +
                  </button>
                </div>
                {mode === "par" ? (
                  <p className="tz-gift">
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="8" width="18" height="4" rx="1" />
                      <path d="M12 8v13M19 12v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
                    </svg>
                    <span>
                      <b>3 mois d’essai gratuit</b>
                    </span>
                  </p>
                ) : null}
                <h4>
                  {prev ? (
                    <>
                      Les fonctionnalités {prev.n}, <span className="tz-plus">+&nbsp;:</span>
                    </>
                  ) : (
                    `Inclus dans ${p.n}\u00A0:`
                  )}
                </h4>
                <ul>
                  {show.map((f) => {
                    const s = st(f, pi);
                    const l = lab(s);
                    return (
                      <li key={f.n} className={s === "i" ? "" : "l"}>
                        {f.n}
                        {l ? ` (${l})` : ""}
                      </li>
                    );
                  })}
                </ul>
                {more > 0 ? (
                  <button
                    type="button"
                    className="tz-more"
                    data-p={pi}
                    onClick={(e) => ouvrirCompare(e.currentTarget)}
                  >
                    Et {more} autres fonctionnalités
                  </button>
                ) : null}
              </article>
            );
          })}
        </div>

        <p className="tz-n">{note}</p>
      </div>

      <div
        className="tz-ov"
        hidden={!modale}
        onClick={(e) => {
          if (e.target === e.currentTarget) fermer();
        }}
      >
        <div className="tz-dlg" role="dialog" aria-modal="true" aria-labelledby="tz-t">
          <button
            ref={closeBtnRef}
            type="button"
            className="tz-x"
            aria-label="Fermer"
            onClick={fermer}
          >
            ×
          </button>
          <div className="tz-body">
            {modale?.type === "recap" ? (
              (() => {
                const pi = modale.pi;
                const p = PLANS_TARIFS[pi]!;
                const v = price(p);
                const y = red && mode === "par";
                const periode = red ? (mode === "par" ? "annuel" : "3ans") : "mensuel";
                const url = `/choix-du-profil?offre=${p.k}&periode=${periode}`;
                return (
                  <>
                    <h2 id="tz-t">Récapitulatif : forfait {p.n}</h2>
                    <p className="lead">
                      Vérifiez votre forfait et ce qu’il comprend avant de passer au paiement.
                    </p>
                    <div className="rc">
                      <div>
                        {CATEGORIES.map((c) => {
                          const L = FONCTIONNALITES_TARIFS.filter(
                            (f) => f.c === c && st(f, pi) !== "x",
                          );
                          if (!L.length) return null;
                          return (
                            <div key={c} className="rc-g">
                              <h3>{c}</h3>
                              <dl>
                                {L.map((f) => {
                                  const s = st(f, pi);
                                  return (
                                    <div key={f.n}>
                                      <dt>
                                        {f.n}
                                        {s === "o" ? (
                                          <span className="rc-t o">Option payante</span>
                                        ) : s !== "i" ? (
                                          <span className="rc-t l">
                                            {lab(s) || f.q || "Inclus avec limite"}
                                          </span>
                                        ) : null}
                                      </dt>
                                      <dd>{f.d}</dd>
                                    </div>
                                  );
                                })}
                              </dl>
                            </div>
                          );
                        })}
                      </div>
                      <aside className="rc-side">
                        <div className="rc-sum">
                          <p>
                            <span>Forfait</span>
                            <b>{p.n}</b>
                          </p>
                          <p>
                            <span>Logements</span>
                            <b>Jusqu’à {p.l}</b>
                          </p>
                          <p>
                            <span>Formule</span>
                            <b>{red ? per.b : per.a}</b>
                          </p>
                          <p className="big">
                            <span>Prix mensuel</span>
                            <b>
                              {red ? <s>{eur(p.p)}</s> : null}
                              {eur(v)}
                            </b>
                          </p>
                          {y ? (
                            <>
                              <p>
                                <span>Total payé par an</span>
                                <b>{eur(v * 12)}</b>
                              </p>
                              <p>
                                <span>Vous économisez</span>
                                <b>{eur((p.p - v) * 12)} par an</b>
                              </p>
                            </>
                          ) : red ? (
                            <p>
                              <span>Économie sur 3 ans</span>
                              <b>{eur((p.p - v) * 36)}</b>
                            </p>
                          ) : null}
                          <a className="rc-pay" href={url}>
                            Passer au paiement
                          </a>
                          <small>
                            Prix TTC. {mode === "par" ? "Essai gratuit de 3 mois. " : ""}Vous pouvez
                            changer de forfait à tout moment.
                          </small>
                        </div>
                      </aside>
                    </div>
                  </>
                );
              })()
            ) : modale?.type === "compare" ? (
              <>
                <h2 id="tz-t">
                  Comparer les forfaits {mode === "par" ? "particuliers" : "professionnels"}
                </h2>
                <p className="tz-lgd">
                  <span>
                    <b className="ck">✓</b> Inclus
                  </span>
                  <span>
                    <b className="cl">Limité</b> Inclus avec limite
                  </span>
                  <span>
                    <b className="co">Option</b> Payante
                  </span>
                  <span>
                    <b className="cx">—</b> Non disponible
                  </span>
                </p>
                <table className="cp">
                  <thead>
                    <tr>
                      <th scope="col" style={{ textAlign: "left" }}>
                        Fonctionnalité
                      </th>
                      {indices.map((i) => (
                        <th key={i} scope="col">
                          {PLANS_TARIFS[i]!.n}
                          <small
                            style={{
                              display: "block",
                              font: '400 12px "Plus Jakarta Sans", sans-serif',
                              color: "#646a8a",
                            }}
                          >
                            {eur(price(PLANS_TARIFS[i]!))} / mois
                          </small>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {CATEGORIES.map((c) => (
                      <Fragment key={c}>
                        <tr className="cg">
                          <td colSpan={4}>{c}</td>
                        </tr>
                        {FONCTIONNALITES_TARIFS.filter((f) => f.c === c).map((f) => (
                          <tr key={`${c}-${f.n}`}>
                            <th scope="row">{f.n}</th>
                            {indices.map((i) => {
                              const s = st(f, i);
                              return (
                                <td key={i}>
                                  {s === "i" ? (
                                    <span className="ck" aria-label="Inclus">
                                      ✓
                                    </span>
                                  ) : s === "x" ? (
                                    <span className="cx" aria-label="Non disponible">
                                      —
                                    </span>
                                  ) : s === "o" ? (
                                    <span className="co">Option</span>
                                  ) : (
                                    <span className="cl">{lab(s) || "Limité"}</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
