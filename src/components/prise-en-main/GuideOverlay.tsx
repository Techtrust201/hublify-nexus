import { useEffect, useLayoutEffect, useState } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/auth/auth-context";
import { guideParId, routeEtape, type CibleGuide } from "@/lib/guides-prise-en-main";
import { toastOk } from "@/lib/feedback";
import { definirGuide, useGuideEnCours } from "./guide-en-cours";
import { useGuidesTermines } from "./progression";

type Cadre = { l: number; t: number; w: number; h: number };

function visible(el: Element) {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/** Élément réel encadré par l'étape : sélecteur CSS, ou bouton / lien portant ce texte. */
function trouverCible(cible: CibleGuide | undefined, racine: ParentNode = document) {
  if (!cible) return null;
  if (cible.css) {
    const el = [...racine.querySelectorAll(cible.css)].find(visible);
    if (el) return el;
  }
  if (cible.texte) {
    const t = cible.texte.trim();
    const el = [...racine.querySelectorAll("button, a, [role=tab]")].find(
      (e) => visible(e) && (e.textContent ?? "").replace(/\s+/g, " ").trim().startsWith(t),
    );
    if (el) return el;
  }
  return null;
}

/**
 * Bulle du guide pas à pas (maquette : encadré de l'élément, voile autour, « Précédent »,
 * « Suivant », « Terminer ✓ », « × » et Échap pour quitter).
 */
export function GuideOverlay() {
  const enCours = useGuideEnCours();
  const auth = useAuth();
  const { marquer } = useGuidesTermines(auth?.userId);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [cadre, setCadre] = useState<Cadre | null>(null);
  const [taille, setTaille] = useState(() =>
    typeof window === "undefined"
      ? { w: 1280, h: 800 }
      : { w: window.innerWidth, h: window.innerHeight },
  );

  const guide = guideParId(enCours?.id);
  const index = enCours ? Math.min(enCours.etape, (guide?.etapes.length ?? 1) - 1) : 0;
  const etape = guide?.etapes[index];
  const route = guide ? routeEtape(guide, index) : undefined;
  const cheminRoute = route ? (route.split("?")[0] ?? route) : undefined;

  useEffect(() => {
    if (!guide || !route || pathname === cheminRoute) return;
    void navigate({ to: route as "/" });
  }, [guide, route, cheminRoute, pathname, navigate]);

  useLayoutEffect(() => {
    if (!etape) return;
    let essais = 0;
    let minuterie: number | undefined;
    const mesurer = () => {
      setTaille({ w: window.innerWidth, h: window.innerHeight });
      const el = trouverCible(etape.cible);
      if (!el) {
        setCadre(null);
        if (etape.cible && essais < 20) {
          essais += 1;
          minuterie = window.setTimeout(mesurer, 120);
        }
        return;
      }
      const r0 = el.getBoundingClientRect();
      if (r0.top < 0 || r0.bottom > window.innerHeight) {
        el.scrollIntoView({ block: "center" });
      }
      const r = el.getBoundingClientRect();
      const pd = 6;
      setCadre({
        l: Math.max(4, r.left - pd),
        t: Math.max(4, r.top - pd),
        w: Math.min(window.innerWidth - 8, r.width + pd * 2),
        h: Math.min(window.innerHeight - 8, r.height + pd * 2),
      });
    };
    setCadre(null);
    minuterie = window.setTimeout(mesurer, 80);
    window.addEventListener("resize", mesurer);
    return () => {
      window.clearTimeout(minuterie);
      window.removeEventListener("resize", mesurer);
    };
  }, [etape, pathname]);

  useEffect(() => {
    if (!guide) return;
    const echap = (e: KeyboardEvent) => {
      if (e.key === "Escape") definirGuide(null);
    };
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [guide]);

  useEffect(() => {
    if (enCours && !guide) definirGuide(null);
  }, [enCours, guide]);

  if (!enCours || !guide || !etape) return null;
  const n = guide.etapes.length;
  const derniere = index === n - 1;
  const bw = Math.min(340, taille.w - 24);
  let bl = (taille.w - bw) / 2;
  let bt = taille.h / 2 - 100;
  if (cadre) {
    bl = Math.min(taille.w - bw - 12, Math.max(12, cadre.l));
    bt = cadre.t + cadre.h + 14;
    if (bt + 210 > taille.h) {
      bt = cadre.t - 14 - 200;
      if (bt < 12) {
        bt = Math.min(taille.h - 220, Math.max(12, cadre.t + 20));
        bl =
          cadre.l + cadre.w + 14 + bw < taille.w
            ? cadre.l + cadre.w + 14
            : Math.max(12, cadre.l - bw - 14);
      }
    }
  }
  const voile = "fixed bg-[rgba(10,14,35,.55)] z-[90]";
  const terminer = () => {
    marquer(guide.id);
    definirGuide(null);
    toastOk(`Bravo ! Guide « ${guide.titre} » terminé.`);
    void navigate({ to: "/prise-en-main" });
  };

  return (
    <div data-guide-overlay="">
      {cadre ? (
        <>
          <div className={voile} style={{ left: 0, top: 0, width: "100%", height: cadre.t }} />
          <div
            className={voile}
            style={{ left: 0, top: cadre.t + cadre.h, width: "100%", bottom: 0 }}
          />
          <div
            className={voile}
            style={{ left: 0, top: cadre.t, width: cadre.l, height: cadre.h }}
          />
          <div
            className={voile}
            style={{ left: cadre.l + cadre.w, top: cadre.t, right: 0, height: cadre.h }}
          />
          <div
            className="pointer-events-none fixed z-[91] rounded-xl border-2 border-[#f4c430] shadow-[0_0_0_4px_rgba(244,196,48,.35)]"
            style={{ left: cadre.l, top: cadre.t, width: cadre.w, height: cadre.h }}
          />
        </>
      ) : (
        <div className={voile} style={{ inset: 0 }} />
      )}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Guide ${guide.titre}`}
        aria-live="polite"
        className="fixed z-[92] rounded-2xl bg-white p-4 text-[#151a33] shadow-[0_20px_60px_rgba(0,0,0,.3)]"
        style={{ left: bl, top: bt, width: bw }}
      >
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#646a8a]">
          <span>
            {guide.titre} · étape {index + 1} / {n}
          </span>
          <button
            type="button"
            aria-label="Quitter le guide"
            className="grid size-8 place-items-center rounded-lg text-lg hover:bg-[#eff1f7]"
            onClick={() => definirGuide(null)}
          >
            ×
          </button>
        </div>
        <div className="my-2 flex gap-1" aria-hidden>
          {guide.etapes.map((_, j) => (
            <i
              key={j}
              className={`h-1 flex-1 rounded-full ${j < index ? "bg-[#1e7b3a]" : j === index ? "bg-[#1d2fa0]" : "bg-[#e3e6ef]"}`}
            />
          ))}
        </div>
        <b className="block text-[15px]">{etape.titre}</b>
        <p className="mt-1 text-sm text-[#646a8a]">{etape.texte}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          {index > 0 ? (
            <button
              type="button"
              className="min-h-9 rounded-[10px] px-3 text-[13px] font-bold text-[#151a33] hover:bg-[#eff1f7]"
              onClick={() => definirGuide({ id: guide.id, etape: index - 1 })}
            >
              ← Précédent
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="min-h-9 rounded-[10px] bg-[#1d2fa0] px-4 text-[13px] font-bold text-white hover:bg-[#2c45d1]"
            onClick={() =>
              derniere ? terminer() : definirGuide({ id: guide.id, etape: index + 1 })
            }
          >
            {derniere ? "Terminer ✓" : "Suivant →"}
          </button>
        </div>
      </div>
    </div>
  );
}
