import type { CSSProperties, ReactNode } from "react";
import { CalendarDays, ClipboardList, Plus, Search, Tag } from "lucide-react";
import {
  PHOTO_BIEN,
  bienEnLigne,
  libellePastille,
  nomCourtBien,
  positionPhotoBien,
  stylePastille,
  type MissionMo1,
  type OngletPlanning,
} from "@/data/planning-mo1";
import { MissionsPlusPopover } from "@/components/dashboard/DashboardDialogs";
import { cn } from "@/lib/utils";
import type { RepereJour } from "@/lib/reperes-planning";

export type BienCalendrierChrome = {
  id: string;
  nom: string;
  typologie?: string | undefined;
  statut?: string | undefined;
};

/** Frise du mois : largeur minimale d'un jour (px), en dessous de laquelle la frise défile. */
const JOUR_MIN_FRISE_MOIS = 28;

/** Les jours gardent une largeur lisible sans imposer de défilement : 3 jours tiennent
 *  sur un téléphone (colonne des biens resserrée) et 5 jours tiennent dès 1 024 px. */
export function grilleJours(nbJours: number, friseMois = false) {
  // Frise du mois (maquette PC) : colonne des logements de 200 px, puis des jours fluides.
  // Largeur d'un jour = max(28 px, (largeur disponible − colonne des logements) / nbJours).
  // Les 31 jours du mois tiennent ainsi dans le cadre dès 1 440 px d'écran ; sur un écran
  // plus étroit, la frise défile horizontalement et la colonne des logements reste fixe
  // (sticky).
  const jour = friseMois ? JOUR_MIN_FRISE_MOIS : nbJours > 3 ? 108 : 150;
  const jourMobile = friseMois ? JOUR_MIN_FRISE_MOIS : nbJours > 3 ? 96 : 88;
  const logement = 200;
  const logementMobile = friseMois ? 200 : 128;
  const colonneJour = (px: number) => `minmax(${px}px, 1fr)`;
  return {
    className:
      "grid min-w-[var(--grille-min-mobile)] [grid-template-columns:var(--grille-cols-mobile)] sm:min-w-[var(--grille-min)] sm:[grid-template-columns:var(--grille-cols)]",
    style: {
      "--grille-cols": `${logement}px repeat(${nbJours}, ${colonneJour(jour)})`,
      "--grille-min": `${logement + nbJours * jour}px`,
      "--grille-cols-mobile": `${logementMobile}px repeat(${nbJours}, ${colonneJour(jourMobile)})`,
      "--grille-min-mobile": `${logementMobile + nbJours * jourMobile}px`,
    } as CSSProperties,
  };
}

export function ColonneBienCalendrier({
  bien,
  friseMois = false,
  periodes,
  onPeriodes,
  selecteurPeriodes,
}: {
  selecteurPeriodes?: ReactNode;
  bien: BienCalendrierChrome;
  /** Frise du mois (maquette PC) : petite photo à gauche, puis nom et type à droite. */
  friseMois?: boolean;
  /** Écarts lot 3 : pastille « Période N » (nombre de périodes bail / saisonnier). */
  periodes?: number | undefined;
  /** Clic sur la pastille : ouvre « Définir période de location » pour ce logement. */
  onPeriodes?: (() => void) | undefined;
}) {
  const enLigne = bienEnLigne(bien);
  if (friseMois) {
    // Pas de nombre de voyageurs (donnée absente des logements) ; « Période N » compte les
    // périodes de bail et saisonnières définies (écarts lot 3).
    return (
      <div className="sticky left-0 z-[5] flex min-w-0 items-center gap-2.5 border-b border-r border-line bg-white px-3 py-2 text-left">
        <div className="size-10 shrink-0 overflow-hidden rounded-[10px] bg-surface-soft">
          <img
            src={PHOTO_BIEN}
            alt=""
            className="size-full object-cover"
            style={{ objectPosition: positionPhotoBien(bien.id) }}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <p
            className="truncate text-[14px] font-semibold leading-5 text-ink"
            title={bien.nom}
            data-nom-bien={bien.nom}
          >
            {nomCourtBien(bien.nom)}
          </p>
          <p
            className="truncate text-[12px] leading-4 text-ink-muted"
            title={bien.typologie || "Appartement"}
          >
            {bien.typologie || "Appartement"}
          </p>
          {selecteurPeriodes ??
            (periodes !== undefined ? (
              <PastillePeriodes nombre={periodes} nom={bien.nom} onClick={onPeriodes} />
            ) : null)}
        </div>
      </div>
    );
  }
  return (
    <div className="sticky left-0 z-[5] flex min-w-0 items-center gap-1.5 border-b border-r border-line bg-white px-1.5 py-2 text-left sm:gap-2.5 sm:px-3">
      <div className="block size-7 shrink-0 overflow-hidden rounded-[8px] bg-surface-soft sm:size-10 sm:rounded-[10px]">
        <img
          src={PHOTO_BIEN}
          alt=""
          className="size-full object-cover"
          style={{ objectPosition: positionPhotoBien(bien.id) }}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <p
          className="truncate text-[14px] font-bold leading-5 text-ink"
          title={bien.nom}
          data-nom-bien={bien.nom}
        >
          {nomCourtBien(bien.nom)}
        </p>
        <p
          className="truncate text-[12px] leading-4 text-ink-muted"
          title={bien.typologie || "Appartement"}
        >
          {bien.typologie || "Appartement"}
          {!enLigne ? " · En pause" : ""}
        </p>
        {selecteurPeriodes ??
          (periodes !== undefined ? (
            <PastillePeriodes nombre={periodes} nom={bien.nom} onClick={onPeriodes} />
          ) : null)}
      </div>
    </div>
  );
}

/** Pastille « Période N ▾ » sous le nom du logement (maquette vidéo 1, 01:44). */
function PastillePeriodes({
  nombre,
  nom,
  onClick,
}: {
  nombre: number;
  nom: string;
  onClick?: (() => void) | undefined;
}) {
  const contenu = (
    <>
      Période
      <span
        className={cn(
          "inline-flex min-w-[16px] justify-center rounded-full px-1 text-[10px] font-bold",
          nombre > 0 ? "bg-[#2c45d1] text-white" : "bg-[#dfe2ee] text-[#5f6278]",
        )}
      >
        {nombre}
      </span>
      {onClick ? <span aria-hidden>▾</span> : null}
    </>
  );
  const classe =
    "mt-0.5 inline-flex w-fit items-center gap-1 rounded-full bg-[#eef0fa] px-2 py-px text-[10.5px] font-semibold text-[#2c3aa8]";
  const libelle = `${nombre} période${nombre > 1 ? "s" : ""} définie${nombre > 1 ? "s" : ""} pour ${nom}`;
  return onClick ? (
    <button
      type="button"
      data-testid="pastille-periodes"
      aria-label={`${libelle} : définir une période`}
      title="Définir période de location"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(classe, "hover:bg-[#e1e5f7]")}
    >
      {contenu}
    </button>
  ) : (
    <span data-testid="pastille-periodes" aria-label={libelle} className={classe}>
      {contenu}
    </span>
  );
}

export function PastilleCalendrier({
  mission,
  onClick,
  selectionnee = false,
  attenuee = false,
}: {
  mission: MissionMo1;
  onClick: () => void;
  selectionnee?: boolean | undefined;
  attenuee?: boolean | undefined;
}) {
  const style = stylePastille(mission);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      title={libellePastille(mission)}
      className={cn(
        "flex h-11 w-full min-w-0 items-center gap-1 overflow-hidden rounded-gest-barre border px-1.5 text-left font-sans text-[10px] font-medium leading-5 text-gest-item lg:h-[21px]",
        selectionnee
          ? "border-ink shadow-[0_0_0_2px_rgba(17,17,17,0.35)]"
          : "border-gest-barre-bord",
        attenuee && !selectionnee && "opacity-45",
      )}
      style={{ backgroundColor: style.fond }}
    >
      <span className="shrink-0">{mission.emoji}</span>
      <span className={cn("min-w-0 flex-1 truncate", style.barre && "line-through")}>
        {libellePastille(mission)}
      </span>
      <span className="shrink-0 rounded border border-line-strong bg-white px-1.5 py-px text-[10px] text-ink-body">
        {style.badge}
      </span>
    </button>
  );
}

export function ChampRechercheCalendrier({
  valeur,
  onChange,
  placeholder = "Rechercher un logement, un occupant ou une prestation…",
  className,
}: {
  valeur: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "flex h-11 w-full items-center gap-2 rounded-card border border-line bg-white px-3 md:h-9",
        className,
      )}
    >
      <Search className="size-3.5 shrink-0 text-ink-muted" />
      <input
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-full w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
      />
    </label>
  );
}

export function BandeauPlanning({
  actif,
  onChoisir,
  extra,
  apparence = "cartes",
  libelleMissions = "Missions",
}: {
  actif: OngletPlanning;
  onChoisir: (v: OngletPlanning) => void;
  extra?: ReactNode;
  apparence?: "cartes" | "pilules";
  libelleMissions?: string;
}) {
  const items = [
    {
      id: "missions" as const,
      label: libelleMissions,
      hint: "Interventions par bien",
      icone: ClipboardList,
    },
    {
      id: "reservations" as const,
      label: "Réservations",
      hint: "Séjours et check-in",
      icone: CalendarDays,
    },
    {
      id: "tarifs" as const,
      label: "Tarifs",
      hint: "Prix et règles",
      icone: Tag,
    },
  ];
  if (apparence === "pilules") {
    return (
      <div
        role="tablist"
        aria-label="Planning"
        className="flex flex-wrap items-center justify-center gap-3"
      >
        {items.map((it) => {
          const Icone = it.icone;
          const sel = actif === it.id;
          return (
            <button
              key={it.id}
              type="button"
              role="tab"
              aria-selected={sel}
              onClick={() => onChoisir(it.id)}
              className={cn(
                "inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-medium shadow-sm",
                sel ? "bg-[#cacece] text-ink" : "border border-line bg-white text-ink-body",
              )}
            >
              <Icone className="size-4" />
              {it.label}
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 py-2">
      <div
        role="tablist"
        aria-label="Planning"
        className="grid min-w-0 flex-[1_1_30rem] grid-cols-3 gap-1.5 sm:gap-2"
      >
        {items.map((it) => {
          const Icone = it.icone;
          const sel = actif === it.id;
          return (
            <button
              key={it.id}
              type="button"
              role="tab"
              aria-selected={sel}
              onClick={() => onChoisir(it.id)}
              className={cn(
                "flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border px-2 py-2 text-left sm:justify-start sm:gap-2.5 sm:px-3",
                sel
                  ? "border-ink bg-ink text-white shadow-sm"
                  : "border-line bg-white text-ink-body hover:border-ink-muted",
              )}
            >
              <span
                className={cn(
                  "hidden size-8 shrink-0 items-center justify-center rounded-lg sm:flex",
                  sel ? "bg-white/15" : "bg-surface-soft",
                )}
              >
                <Icone className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{it.label}</span>
                <span
                  className={cn(
                    "hidden truncate text-[10px] md:block",
                    sel ? "text-white/70" : "text-ink-muted",
                  )}
                >
                  {it.hint}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {extra ? (
        <div className="ml-auto flex shrink-0 flex-wrap justify-end gap-2">{extra}</div>
      ) : null}
    </div>
  );
}

export function CadreGrilleCalendrier({
  children,
  className,
}: {
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <div
      className={cn(
        "max-h-[min(72vh,calc(100dvh-12rem))] overflow-auto overscroll-contain [-webkit-overflow-scrolling:touch]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function BandMissionsJour({
  bienNom,
  date,
  dateLabel,
  missions,
  onMission,
  onAjouter,
  selectedMissionId,
  selectionActive = false,
  clicZone = true,
  libelleAjout = "Ajouter une prestation",
  masquerBoutonAjout = false,
}: {
  bienNom: string;
  date: string;
  dateLabel: string;
  /** Faux quand la ligne gère elle-même l'appui (sélection d'une plage au glisser). */
  clicZone?: boolean;
  libelleAjout?: string;
  missions: MissionMo1[];
  onMission: (m: MissionMo1) => void;
  onAjouter?: ((date: string) => void) | undefined;
  selectedMissionId?: string | null | undefined;
  selectionActive?: boolean | undefined;
  /** Frise du mois : pas de bouton « + » dans la case (le clic, le glisser ou Entrée suffisent). */
  masquerBoutonAjout?: boolean | undefined;
}) {
  const visible = missions[0];
  return (
    <div
      className={cn(
        "relative flex flex-1 flex-col gap-1 px-1.5 pt-0.5",
        masquerBoutonAjout ? "min-h-0 pb-1.5" : "min-h-[56px] pb-14 lg:pb-8",
      )}
      onClick={onAjouter && clicZone ? () => onAjouter(date) : undefined}
    >
      {visible ? (
        <PastilleCalendrier
          mission={visible}
          onClick={() => onMission(visible)}
          selectionnee={visible.id === selectedMissionId}
          attenuee={selectionActive}
        />
      ) : null}
      {missions.length > 1 && (
        <MissionsPlusPopover
          bienNom={bienNom}
          dateLabel={dateLabel}
          missions={missions}
          onChoisir={onMission}
          {...(onAjouter ? { onAjouter: () => onAjouter(date) } : {})}
        />
      )}
      {onAjouter && !masquerBoutonAjout ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAjouter(date);
          }}
          className="absolute bottom-1 right-1 z-[2] flex size-11 items-center justify-center rounded-md border border-line bg-white text-ink-muted shadow-sm hover:border-ink hover:bg-surface hover:text-ink lg:size-6"
          aria-label={`${libelleAjout} — ${bienNom} — ${dateLabel}`}
        >
          <Plus className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

const INITIALES_JOURS = ["D", "L", "M", "M", "J", "V", "S"] as const;

export function EnteteJoursCalendrier({
  jours,
  aujourdHui,
  isoJour,
  friseMois = false,
  maquetteSemaine = false,
  nbLieux,
  tri,
  joursEvenement,
  reperes,
}: {
  jours: Date[];
  aujourdHui: string;
  /** Jours (AAAA-MM-JJ) couverts par un événement spécial actif : soulignés en rouge. */
  joursEvenement?: ReadonlySet<string> | undefined;
  /** Vacances scolaires, jours fériés et événements locaux affichés dans l'en-tête. */
  reperes?: ReadonlyMap<string, readonly RepereJour[]> | undefined;
  isoJour: (d: Date) => string;
  /** Frise du mois (maquette PC) : initiale du jour et numéro sur deux chiffres côte à côte (« S 01 »). */
  friseMois?: boolean;
  /** Vue 6 jours maquette PC (« Dimanche 20 », « Lundi 21 » + « LIEUX · N » et « A–Z »). */
  maquetteSemaine?: boolean;
  /** Nombre de logements affiché dans l'en-tête « LIEUX · N ». */
  nbLieux?: number | undefined;
  /** Tri A–Z des logements, placé à droite de « LIEUX · N » comme la maquette PC. */
  tri?: { actif: boolean; basculer: () => void } | undefined;
}) {
  const afficherLieux = (friseMois || maquetteSemaine) && nbLieux !== undefined;
  return (
    <>
      <div className="sticky left-0 top-0 z-[15] flex items-center justify-between gap-2 border-b border-r border-[#e3e6ef] bg-white px-3 py-2">
        {afficherLieux ? (
          <p className="text-[12px] font-bold uppercase tracking-wide text-[#646a8a]">
            LIEUX · {nbLieux}
          </p>
        ) : null}
        {(friseMois || maquetteSemaine) && tri ? (
          <button
            type="button"
            aria-pressed={tri.actif}
            onClick={tri.basculer}
            className={cn(
              "ml-auto rounded-md px-1 text-[13px] font-bold text-[#002fa7] hover:bg-surface",
              tri.actif && "bg-[#ecf0fa] underline underline-offset-2",
            )}
          >
            {tri.actif ? "Ordre initial" : "A–Z"}
          </button>
        ) : null}
      </div>
      {jours.map((d) => {
        const key = isoJour(d);
        const auj = key === aujourdHui;
        const reperesJour = reperes?.get(key) ?? [];
        const vacances = reperesJour.filter((r) => r.type === "vac");
        const feries = reperesJour.filter((r) => r.type === "fer");
        const locaux = reperesJour.filter((r) => r.type === "loc");
        const nomJourLong = d.toLocaleDateString("fr-FR", { weekday: "long" });
        const jourCap = nomJourLong.charAt(0).toUpperCase() + nomJourLong.slice(1);
        return (
          <div
            key={key}
            title={reperesJour.length ? reperesJour.map((r) => r.libelle).join(", ") : undefined}
            className={cn(
              "sticky top-0 z-[10] snap-start border-b border-r border-[#e3e6ef] bg-white py-2.5 text-center",
              friseMois && "@container min-w-0 py-1.5",
              auj && (maquetteSemaine ? "bg-[#e8eeff]" : "bg-[#f8f8f8]"),
            )}
          >
            {reperes ? (
              <>
                {vacances.length ? (
                  <span
                    aria-hidden
                    data-testid="repere-vacances"
                    className="absolute bottom-[3px] h-[3px] rounded-[2px] bg-[#3aa54a]"
                    style={{
                      left: vacances.some((r) => r.debut < key) ? 0 : 6,
                      right: vacances.some((r) => r.fin > key) ? 0 : 6,
                    }}
                  />
                ) : null}
                {feries.length ? (
                  <span
                    aria-hidden
                    data-testid="repere-ferie"
                    className="absolute inset-x-1.5 bottom-[7px] h-[3px] rounded-[2px] bg-[#f0a92b]"
                  />
                ) : null}
                {locaux.length ? (
                  <span
                    aria-hidden
                    data-testid="entete-evenement"
                    className="absolute h-[3px] rounded-[2px] bg-[#a0522d]"
                    style={{
                      left: locaux.some((r) => r.debut < key) ? 0 : 6,
                      right: locaux.some((r) => r.fin > key) ? 0 : 6,
                      bottom: feries.length ? 11 : 7,
                    }}
                  />
                ) : null}
              </>
            ) : joursEvenement?.has(key) ? (
              <span
                aria-hidden
                data-testid="entete-evenement"
                className="absolute inset-x-1.5 bottom-0.5 h-[3px] rounded-full bg-[#a0522d]"
              />
            ) : null}
            {friseMois ? (
              <p className="flex items-baseline justify-center gap-0.5 whitespace-nowrap leading-tight @min-[42px]:gap-1">
                <span className="hidden text-[10px] uppercase text-[#646a8a] @min-[29px]:inline @min-[42px]:text-[11px]">
                  {INITIALES_JOURS[d.getDay()]}
                </span>
                <span
                  className={cn(
                    "text-[11px] font-semibold text-[#151a33] @min-[42px]:text-[13px]",
                    auj && "rounded-md bg-[#002fa7] px-1 text-white",
                  )}
                >
                  {String(d.getDate()).padStart(2, "0")}
                </span>
              </p>
            ) : maquetteSemaine ? (
              <p
                className={cn(
                  "whitespace-nowrap text-[13px] font-semibold leading-tight",
                  auj ? "font-extrabold text-[#002fa7]" : "text-[#151a33]",
                )}
              >
                {jourCap} {d.getDate()}
              </p>
            ) : (
              <>
                <p className="text-[11px] uppercase leading-tight text-ink-muted">
                  {d.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "")}
                </p>
                <p className={cn("text-sm text-ink-body", auj && "font-semibold text-ink")}>
                  {d.getDate()}
                </p>
              </>
            )}
            {!friseMois && reperesJour.length ? (
              <small
                data-testid="repere-jour"
                className="block overflow-hidden text-ellipsis whitespace-nowrap px-1 text-[10px] font-semibold leading-[15px] text-[#a0522d]"
              >
                {reperesJour[0]!.libelle}
              </small>
            ) : null}
          </div>
        );
      })}
    </>
  );
}
