import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Menu } from "lucide-react";
import { Logo } from "@/components/marque/Logo";
import { LogoVitrine } from "@/components/marque/LogoVitrine";
import { cn } from "@/lib/utils";
import { inscrireListeBailleurs } from "@/lib/liste-bailleurs.functions";
import { CLE_SITE_TURNSTILE } from "@/components/marque/cle-turnstile";
import { WidgetTurnstile } from "@/components/marque/WidgetTurnstile";

const LIENS = [
  { href: "/#produit", label: "Produit" },
  { href: "/#fonctionnalites", label: "Fonctionnalités" },
  { href: "/#tarifs", label: "Tarifs" },
  { href: "/#ressources", label: "Ressources" },
] as const;

/**
 * Cadre des pages publiques. `vitrine` : accueil `/` au design de la maquette « hublify-landing »
 * (classe `lp` qui porte `vitrine.css`, logo dessiné).
 */
export function SitePublic({
  children,
  vitrine = false,
}: {
  children: ReactNode;
  vitrine?: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [liste, setListe] = useState<"attente" | "envoye" | "enregistre" | "erreur">("attente");
  const [enCours, setEnCours] = useState(false);
  const [messageErreur, setMessageErreur] = useState("Indiquez une adresse e-mail valide.");
  const [pret, setPret] = useState(false);
  const ouvertLe = useRef(0);
  const [jeton, setJeton] = useState<string | undefined>();
  const recevoirJeton = useCallback((j: string | undefined) => setJeton(j), []);
  useEffect(() => {
    ouvertLe.current = Date.now();
    setPret(true);
  }, []);

  async function inscrireListe(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulaire = new FormData(e.currentTarget);
    const email = String(formulaire.get("email") ?? "");
    const site = String(formulaire.get("site") ?? "");
    setEnCours(true);
    try {
      const res = await inscrireListeBailleurs({
        data: { email, site, ouvertLe: ouvertLe.current, ...(jeton ? { jeton } : {}) },
      });
      setListe(res.envoye ? "envoye" : "enregistre");
    } catch (erreur) {
      const message = erreur instanceof Error ? erreur.message : "";
      setMessageErreur(
        /tentatives|anti-robot/i.test(message) ? message : "Indiquez une adresse e-mail valide.",
      );
      setListe("erreur");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div
      data-surface="public"
      className={cn("min-h-dvh bg-v1-canvas text-v1-ink", vitrine && "lp")}
    >
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-toast focus:rounded-lg focus:bg-v1-brand focus:px-3 focus:py-2 focus:text-white"
      >
        Aller au contenu
      </a>
      <header className="sticky top-0 z-sticky border-b border-v1-line bg-v1-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-4 px-5 lg:px-[72px]">
          {vitrine ? <LogoVitrine signature /> : <Logo />}
          <nav className="hidden items-center gap-8 text-sm text-[#111] lg:flex" aria-label="Pages">
            {LIENS.map((l) => (
              <a key={l.href} href={l.href} className="hover:text-v1-brand">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-3 lg:flex">
            <Link to="/connexion" className="px-3 text-sm text-[#111]">
              Se connecter
            </Link>
            <Link
              to="/choix-du-profil"
              className="inline-flex h-12 items-center rounded-lg bg-v1-brand px-5 text-sm text-white"
            >
              Essayer gratuitement
            </Link>
          </div>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-lg border border-v1-line lg:hidden"
            aria-expanded={ouvert}
            aria-label="Ouvrir le menu"
            onClick={() => setOuvert((v) => !v)}
          >
            <Menu className="size-4" />
          </button>
        </div>
        <nav
          id="menu-mobile"
          hidden={!ouvert}
          aria-label="Menu mobile"
          style={{ padding: "8px 20px 20px" }}
        >
          {LIENS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              style={{ display: "block", padding: "12px 0" }}
              onClick={() => setOuvert(false)}
            >
              {l.label}
            </a>
          ))}
          <Link
            to="/connexion"
            style={{ display: "block", padding: "12px 0" }}
            onClick={() => setOuvert(false)}
          >
            Se connecter
          </Link>
        </nav>
      </header>
      <main id="contenu">{children}</main>
      <footer className="border-t border-v1-line bg-v1-canvas">
        <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-10 sm:grid-cols-2 lg:grid-cols-4 lg:px-[72px]">
          <div>
            {vitrine ? <LogoVitrine /> : <Logo />}
            {vitrine ? (
              <p className="acr" lang="en">
                <b style={{ color: "#002fa7" }}>H</b>ybrid <b style={{ color: "#0e9f6e" }}>U</b>
                nified <b style={{ color: "#c4552e" }}>C</b>alendar{" "}
                <b style={{ color: "#0a6e7c" }}>A</b>nd <b style={{ color: "#002fa7" }}>S</b>tays{" "}
                <b style={{ color: "#0e9f6e" }}>A</b>nywhere
              </p>
            ) : null}
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-v1-ink-body">
              La gestion locative claire, fiable et humaine pour les propriétaires bailleurs et les
              petites agences.
            </p>
            {vitrine ? (
              <p className="sig">« Un logement, tous ses acteurs enfin connectés »</p>
            ) : null}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-v1-ink">Produit</p>
            <ul className="mt-3 space-y-2 text-sm text-v1-ink-body">
              <li>
                <a href="/#fonctionnalites">Fonctionnalités</a>
              </li>
              <li>
                <a href="/#tarifs">Tarifs</a>
              </li>
              <li>
                <Link to="/confidentialite">Sécurité</Link>
              </li>
              <li>
                <Link to="/nouveautes">Nouveautés</Link>
              </li>
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-v1-ink">
                Ressources
              </p>
              <ul className="mt-3 space-y-2 text-sm text-v1-ink-body">
                <li>
                  <Link to="/faq">Centre d'aide</Link>
                </li>
                <li>
                  <Link to="/guides">Guides bailleurs</Link>
                </li>
                <li>
                  <Link to="/modeles">Modèles gratuits</Link>
                </li>
                <li>
                  <Link to="/blog">Blog</Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-v1-ink">À propos</p>
              <ul className="mt-3 space-y-2 text-sm text-v1-ink-body">
                <li>
                  <Link to="/choix-du-profil">Nous rejoindre</Link>
                </li>
                <li>
                  <Link to="/parrainage">Partenaires</Link>
                </li>
                <li>
                  <Link to="/faq">Contact</Link>
                </li>
              </ul>
            </div>
          </div>
          <form onSubmit={inscrireListe}>
            <p className="text-sm font-semibold text-v1-ink">
              Le rendez-vous des bailleurs sereins
            </p>
            <p className="mt-1 text-xs text-v1-ink-muted">
              Un conseil utile par mois. Aucun bruit.
            </p>
            {/* Champ piège : invisible et hors tabulation ; un humain ne le remplit pas. */}
            <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
              <label htmlFor="liste-bailleurs-site">Site web (laisser vide)</label>
              <input
                id="liste-bailleurs-site"
                name="site"
                type="text"
                tabIndex={-1}
                autoComplete="off"
              />
            </div>
            <div className="mt-3 flex gap-2">
              <label className="sr-only" htmlFor="liste-bailleurs">
                Adresse e-mail
              </label>
              <input
                id="liste-bailleurs"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="vous@exemple.fr"
                className="h-11 min-w-0 flex-1 rounded-lg border border-v1-line bg-white px-3 text-sm"
              />
              <button
                type="submit"
                disabled={!pret || enCours || (Boolean(CLE_SITE_TURNSTILE) && !jeton)}
                className="inline-flex size-11 items-center justify-center rounded-lg bg-v1-brand text-white disabled:opacity-60"
                aria-label="S'inscrire à la liste"
              >
                →
              </button>
            </div>
            <WidgetTurnstile onJeton={recevoirJeton} />
            {liste === "envoye" ? (
              <p className="mt-2 text-xs text-v1-ink-body" role="status">
                Inscription enregistrée. Un e-mail de confirmation vient de partir.
              </p>
            ) : null}
            {liste === "enregistre" ? (
              <p className="mt-2 text-xs text-v1-ink-body" role="status">
                Inscription enregistrée. La confirmation est conservée et partira dès que l'envoi
                est ouvert.
              </p>
            ) : null}
            {liste === "erreur" ? (
              <p className="mt-2 text-xs text-v1-ink" role="alert">
                {messageErreur}
              </p>
            ) : null}
          </form>
        </div>
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 border-t border-v1-line px-5 py-4 text-xs text-v1-ink-muted lg:px-[72px]">
          <p>{"© " + new Date().getFullYear() + " Hücasa. Tous droits réservés."}</p>
          <p className="flex flex-wrap gap-4">
            <Link to="/cgu">Mentions légales</Link>
            <Link to="/confidentialite">Confidentialité</Link>
            <Link to="/cgu">CGU</Link>
            <a href="#statut-services">Statut des services</a>
          </p>
          <p id="statut-services" className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-v1-brand"></span>
            Tous les systèmes sont opérationnels
          </p>
        </div>
      </footer>
    </div>
  );
}
