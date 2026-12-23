import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ChevronLeft, Plus, Search, Star } from "lucide-react";
import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import {
  CIBLES_MESSAGE,
  DECLENCHEURS,
  ajouterParcours,
  ajouterTypeMessage,
  basculerParcours,
  basculerType,
  libelleDeclencheur,
  retirerTypeMessage,
  type CibleMessage,
  type DeclencheurId,
  type ParcoursAuto,
} from "@/data/messagerie-auto";
import { toastErreur, toastOk } from "@/lib/feedback";
import { cn } from "@/lib/utils";

export function PanneauMessagesAuto({
  parcours,
  onChange,
  onRetour,
  className,
  dansOutils = false,
}: {
  parcours: ParcoursAuto[];
  onChange: (parcours: ParcoursAuto[]) => void;
  onRetour: () => void;
  className?: string;
  dansOutils?: boolean;
}) {
  const [recherche, setRecherche] = useState("");
  const [ouvert, setOuvert] = useState(parcours[0]?.id ?? "");
  const q = recherche.trim().toLowerCase();
  const visibles = q
    ? parcours.filter(
        (p) =>
          p.nom.toLowerCase().includes(q) ||
          p.types.some((t) => `${t.libelle} ${t.modele}`.toLowerCase().includes(q)),
      )
    : parcours;
  const detail = visibles.find((p) => p.id === ouvert) ?? visibles[0];

  return (
    <section className={cn("flex min-h-0 min-w-0 flex-1 flex-col bg-white", className)}>
      {!dansOutils ? (
        <div className="relative border-b border-[#e3e6ef] px-6 py-6 text-center">
          <button
            type="button"
            onClick={onRetour}
            className="absolute left-4 top-4 flex size-11 items-center justify-center rounded-[10px] border border-[#e3e6ef] text-[#151a33]"
            aria-label="Retour à la conversation"
          >
            <ChevronLeft className="size-4" />
          </button>
          <h2 className="font-sans text-[28px] font-medium leading-tight text-[#151a33]">
            Automatisation des messages
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-5 text-[#646a8a]">
            Créez et gérez vos parcours de messages automatiques, les messages apparaîtront
            également dans votre messagerie.
          </p>
          <button
            type="button"
            onClick={() => {
              const suivants = ajouterParcours(parcours);
              const cree = suivants[suivants.length - 1];
              if (cree) setOuvert(cree.id);
              onChange(suivants);
            }}
            className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-[#002fa7] hover:bg-[#002382] px-5 text-sm font-medium text-white"
          >
            <Plus className="size-4" />
            Créer un nouveau parcours
          </button>
          <div className="mt-2">
            <Link
              to="/outils/automatisation"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#002fa7] hover:underline"
            >
              Ouvrir dans Outils <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>
      ) : null}
      <div
        className={cn(
          "min-h-0 flex-1 space-y-4 overflow-y-auto",
          dansOutils ? "py-1" : "px-6 py-5",
        )}
      >
        <label className="flex h-[46px] items-center gap-3 rounded-[10px] border border-[#e3e6ef] px-4">
          <Search className="size-4 text-[#646a8a]" aria-hidden />
          <span className="sr-only">Rechercher</span>
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un modèle ou un document..."
            className="h-full w-full bg-transparent text-sm outline-none placeholder:text-[#646a8a]"
          />
        </label>
        <p className="flex items-start gap-2 text-xs text-[#151a33]">
          <Star className="mt-0.5 size-3.5 shrink-0 fill-[#002fa7] text-[#151a33]" aria-hidden />
          Modèle de parcours de message automatique, vous pouvez attribuer un parcours différent à
          chacun depuis la fenêtre de discussion commune.
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {visibles.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={detail?.id === p.id}
              onClick={() => setOuvert(p.id)}
              className={cn(
                "rounded-[10px] border px-4 py-3 text-left text-sm text-[#151a33]",
                detail?.id === p.id ? "border-ink bg-[#f7f8fc]" : "border-[#e3e6ef]",
              )}
            >
              {p.nom}
            </button>
          ))}
        </div>
        <p className="text-xs text-[#646a8a]">
          Configuration des envois automatiques, les messages apparaîtront également dans votre
          discussion commune.
        </p>
        {detail ? (
          <ParcoursCarte parcours={detail} onChange={onChange} tous={parcours} />
        ) : (
          <p className="text-sm text-[#646a8a]">Aucun parcours ne correspond à cette recherche.</p>
        )}
      </div>
    </section>
  );
}

function ParcoursCarte({
  parcours,
  tous,
  onChange,
}: {
  parcours: ParcoursAuto;
  tous: ParcoursAuto[];
  onChange: (parcours: ParcoursAuto[]) => void;
}) {
  return (
    <article className="rounded-[10px] border border-[#e3e6ef]">
      <div className="flex items-center justify-between gap-3 border-b border-[#e3e6ef] px-4 py-3">
        <div>
          <h3 className="text-sm text-[#151a33]">{parcours.nom}</h3>
          <p className="text-[11px] text-[#646a8a]">
            {parcours.types.filter((t) => t.actif).length} actif
            {parcours.types.filter((t) => t.actif).length > 1 ? "s" : ""} sur{" "}
            {parcours.types.length}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-[#151a33]">
          <span className="sr-only">Activer {parcours.nom}</span>
          <Switch
            checked={parcours.actif}
            onCheckedChange={(actif) => onChange(basculerParcours(tous, parcours.id, actif))}
            aria-label={`Activer ${parcours.nom}`}
          />
        </label>
      </div>
      <ul>
        {parcours.types.map((type, index) => (
          <li
            key={type.id}
            className="flex flex-col gap-2 border-b border-[#e3e6ef] px-4 py-3 last:border-b-0 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#151a33]">Etape {index + 1}</p>
              <p className="text-xs text-[#151a33]">{type.libelle}</p>
              <p className="text-[11px] text-[#646a8a]">
                {libelleDeclencheur(type.declencheur)} ·{" "}
                {CIBLES_MESSAGE.find((c) => c.id === type.cible)?.libelle}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#646a8a]">{type.modele}</p>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                checked={type.actif}
                onCheckedChange={(actif) => onChange(basculerType(tous, type.id, actif))}
                aria-label={`${type.actif ? "Désactiver" : "Activer"} ${type.libelle}`}
              />
              <button
                type="button"
                className="text-xs text-[#646a8a] underline-offset-2 hover:underline"
                onClick={() => onChange(retirerTypeMessage(tous, type.id))}
              >
                Retirer
              </button>
            </div>
          </li>
        ))}
      </ul>
      <FormulaireType
        onAjouter={(type) => {
          const resultat = ajouterTypeMessage(tous, parcours.id, type);
          if (resultat.erreur) {
            toastErreur(resultat.erreur);
            return false;
          }
          onChange(resultat.parcours);
          toastOk("Message type ajouté.");
          return true;
        }}
      />
    </article>
  );
}

function FormulaireType({
  onAjouter,
}: {
  onAjouter: (type: {
    libelle: string;
    declencheur: DeclencheurId;
    cible: CibleMessage;
    modele: string;
  }) => boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [libelle, setLibelle] = useState("");
  const [declencheur, setDeclencheur] = useState<DeclencheurId>("demande-location");
  const [cible, setCible] = useState<CibleMessage>("tous");
  const [modele, setModele] = useState("Bonjour {nom}, ");

  if (!ouvert) {
    return (
      <button
        type="button"
        onClick={() => setOuvert(true)}
        className="flex w-full items-center gap-1.5 px-4 py-3 text-left text-xs text-[#151a33]"
      >
        <Plus className="size-3.5" />
        Ajouter un message type
      </button>
    );
  }

  return (
    <form
      className="space-y-3 border-t border-[#e3e6ef] px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault();
        const ok = onAjouter({ libelle, declencheur, cible, modele });
        if (!ok) return;
        setLibelle("");
        setModele("Bonjour {nom}, ");
        setOuvert(false);
      }}
    >
      <p className="text-xs text-[#151a33]">Nouveau message type</p>
      <label className="block text-[11px] text-[#646a8a]">
        Libellé
        <input
          value={libelle}
          onChange={(e) => setLibelle(e.target.value)}
          required
          className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-xs text-[#151a33] outline-none"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-[11px] text-[#646a8a]">
          Déclencheur
          <select
            value={declencheur}
            onChange={(e) => setDeclencheur(e.target.value as DeclencheurId)}
            className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-xs text-[#151a33]"
          >
            {DECLENCHEURS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.libelle}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-[11px] text-[#646a8a]">
          Destinataires
          <select
            value={cible}
            onChange={(e) => setCible(e.target.value as CibleMessage)}
            className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-xs text-[#151a33]"
          >
            {CIBLES_MESSAGE.map((c) => (
              <option key={c.id} value={c.id}>
                {c.libelle}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block text-[11px] text-[#646a8a]">
        Texte
        <textarea
          value={modele}
          onChange={(e) => setModele(e.target.value)}
          required
          rows={3}
          className="mt-1 w-full rounded-[10px] border border-[#e3e6ef] px-3 py-2 text-xs text-[#151a33] outline-none"
        />
        <span className="mt-1 block">
          Variables : {"{nom}"} {"{bien}"} {"{heure}"} {"{date}"}
        </span>
      </label>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setOuvert(false)}
          className="h-11 rounded-[10px] border border-[#e3e6ef] px-3 text-xs text-[#151a33]"
        >
          Annuler
        </button>
        <button
          type="submit"
          className="h-11 rounded-[10px] bg-[#002fa7] px-3 text-xs font-medium text-white"
        >
          Ajouter
        </button>
      </div>
    </form>
  );
}
