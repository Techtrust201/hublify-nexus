import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { FaqListe } from "@/components/marketing/FaqListe";

export function Faq() {
  return (
    <section id="ressources" className="scr alt">
      <div className="scr-in grid gap-10 lg:grid-cols-[minmax(0,472px)_minmax(0,1fr)] lg:gap-20">
        <div>
          <p className="inline-flex rounded-full border border-v1-brand px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.8px] text-v1-brand">
            Questions fréquentes
          </p>
          <h2 className="mt-4 font-display text-3xl leading-tight tracking-tight text-v1-ink sm:text-4xl">
            Tout ce que vous voulez savoir avant de vous lancer
          </h2>
          <p className="mt-4 text-base leading-relaxed text-v1-ink-body">
            La réponse courte : Hublify est simple à essayer, simple à quitter et toujours
            disponible pour vous aider.
          </p>
          <div className="mt-7 rounded-[14px] border border-v1-line bg-white p-5">
            <p className="text-sm text-[#111]">Une autre question ?</p>
            <p className="mt-2 text-xs leading-relaxed text-[#111]">
              Échangez avec un spécialiste de la gestion locative, sans discours commercial.
            </p>
            <Link
              to="/faq"
              className="mt-4 inline-flex h-12 items-center gap-2 rounded-[10px] bg-v1-brand px-5 text-sm text-white"
            >
              Nous écrire
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
        <FaqListe />
      </div>
    </section>
  );
}
