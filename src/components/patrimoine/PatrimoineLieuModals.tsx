import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BienSession, ImmeubleSession } from "@/data/etat-session";
import { idNouveau, poserCollection, useSession } from "@/data/session";
import {
  DPEC,
  eur,
  parseAdresseComplete,
  type DpeInfoMaquette,
  type LieuDraft,
  type PhotoMaquette,
} from "@/components/patrimoine/lieu-maquette-const";
import { toastOk } from "@/lib/feedback";
import "@/components/patrimoine/patrimoine-lieu.css";

export type ImmeubleMeta = {
  cp: string;
  ville: string;
  etages: number;
  digi: string;
  syndic: string;
  asc: boolean;
};

const CLE_IMM_META = "hucasa.immeubles-meta.v1";

export function lireImmeublesMeta(): Record<string, ImmeubleMeta> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(CLE_IMM_META);
    return raw ? (JSON.parse(raw) as Record<string, ImmeubleMeta>) : {};
  } catch {
    return {};
  }
}

export function sauverImmeubleMeta(id: string, meta: ImmeubleMeta) {
  if (typeof localStorage === "undefined") return;
  try {
    const all = lireImmeublesMeta();
    all[id] = meta;
    localStorage.setItem(CLE_IMM_META, JSON.stringify(all));
  } catch {
    /* ignore */
  }
}

/* ---------- Icônes de la maquette (const ic) ---------- */
const ICONES: Record<string, string> = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  share:
    '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
  users:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.8 3.1 2.6 3.5 5.2"/>',
  bed: '<path d="M3 18V8M3 14h18v4M21 14v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11" r="2"/>',
  pin: '<path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  building: '<path d="M4 21V6l8-3 8 3v15M3 21h18M9 9h1M14 9h1M9 13h1M14 13h1M10 21v-4h4v4"/>',
};

function IconeMaquette({ nom }: { nom: keyof typeof ICONES | string }) {
  return (
    <svg
      className="i"
      viewBox="0 0 24 24"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ICONES[nom] ?? "" }}
    />
  );
}

/** Bouton × de la maquette (const X). */
function CroixMaquette() {
  return (
    <DialogClose className="plm-x" aria-label="Fermer">
      ×
    </DialogClose>
  );
}

/* ======================= + Créer un immeuble ======================= */

export function ImmeubleModal({
  ouvert,
  immeuble,
  biens,
  onFermer,
  onEnregistrer,
  onSupprimer,
}: {
  ouvert: boolean;
  immeuble: ImmeubleSession | null;
  biens: readonly BienSession[];
  onFermer: () => void;
  onEnregistrer: (data: {
    id: string | null;
    nom: string;
    adr: string;
    cp: string;
    ville: string;
    etages: number;
    digi: string;
    syndic: string;
    asc: boolean;
    bienIds: string[];
    appliquerAdresse: boolean;
  }) => void;
  onSupprimer?: (id: string) => void;
}) {
  const session = useSession();
  const [nom, setNom] = useState("");
  const [adr, setAdr] = useState("");
  const [cp, setCp] = useState("");
  const [ville, setVille] = useState("Paris");
  const [etages, setEtages] = useState("5");
  const [digi, setDigi] = useState("");
  const [syndic, setSyndic] = useState("");
  const [asc, setAsc] = useState(true);
  const [bienIds, setBienIds] = useState<string[]>([]);
  const [appliquerAdresse, setAppliquerAdresse] = useState(true);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!ouvert) return;
    setErr("");
    if (immeuble) {
      const parsed = parseAdresseComplete(immeuble.adresse);
      const meta = lireImmeublesMeta()[immeuble.id];
      setNom(immeuble.nom);
      setAdr(parsed.adr);
      setCp(meta?.cp ?? parsed.cp);
      setVille(meta?.ville ?? parsed.ville);
      setEtages(String(meta?.etages ?? 0));
      setDigi(meta?.digi ?? "");
      setSyndic(meta?.syndic ?? "");
      setAsc(Boolean(meta?.asc));
      setBienIds(biens.filter((b) => b.immeubleId === immeuble.id).map((b) => b.id));
    } else {
      // Valeurs par défaut de la maquette : ville Paris, 5 étages, ascenseur coché.
      setNom("");
      setAdr("");
      setCp("");
      setVille("Paris");
      setEtages("5");
      setDigi("");
      setSyndic("");
      setAsc(true);
      setBienIds([]);
    }
    setAppliquerAdresse(true);
  }, [ouvert, immeuble, biens]);

  const toggleBien = (id: string) => {
    setBienIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // Maquette : « Tout sélectionner » ajouté dès que la liste compte plus de 3 logements.
  const avecTout = biens.length > 3;
  const tousCoches = biens.length > 0 && biens.every((b) => bienIds.includes(b.id));

  const soumettre = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nom.trim() || !adr.trim()) {
      setErr("Indiquez un nom et une adresse.");
      return;
    }
    onEnregistrer({
      id: immeuble?.id ?? null,
      nom: nom.trim(),
      adr: adr.trim(),
      cp: cp.trim(),
      ville: ville.trim(),
      etages: Number(etages) || 0,
      digi: digi.trim(),
      syndic: syndic.trim(),
      asc,
      bienIds,
      appliquerAdresse,
    });
  };

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="plm-box plm-imm" masquerFermeture>
        <CroixMaquette />
        <DialogTitle className="plm-h2">
          {immeuble ? "Modifier l’immeuble" : "Créer un immeuble"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Formulaire de création ou modification d’un immeuble
        </DialogDescription>

        <form onSubmit={soumettre} noValidate className="plm-form">
          <div className="plm-fld">
            <label htmlFor="im-n">Nom de l’immeuble</label>
            <input
              id="im-n"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="ex. Résidence du Marais"
              autoFocus
            />
          </div>
          <div className="plm-fld">
            <label htmlFor="im-a">Adresse</label>
            <input id="im-a" value={adr} onChange={(e) => setAdr(e.target.value)} />
          </div>
          <div className="plm-two">
            <div className="plm-fld">
              <label htmlFor="im-cp">Code postal</label>
              <input id="im-cp" value={cp} onChange={(e) => setCp(e.target.value)} />
            </div>
            <div className="plm-fld">
              <label htmlFor="im-v">Ville</label>
              <input id="im-v" value={ville} onChange={(e) => setVille(e.target.value)} />
            </div>
          </div>
          <div className="plm-two">
            <div className="plm-fld">
              <label htmlFor="im-e">Nombre d’étages</label>
              <input
                id="im-e"
                type="number"
                min={0}
                value={etages}
                onChange={(e) => setEtages(e.target.value)}
              />
            </div>
            <div className="plm-fld">
              <label htmlFor="im-d">Digicode</label>
              <input id="im-d" value={digi} onChange={(e) => setDigi(e.target.value)} />
            </div>
          </div>
          <div className="plm-fld">
            <label htmlFor="im-s">Syndic / gardien</label>
            <input id="im-s" value={syndic} onChange={(e) => setSyndic(e.target.value)} />
          </div>
          <label className="plm-lck plm-lck-asc">
            <input type="checkbox" checked={asc} onChange={(e) => setAsc(e.target.checked)} />{" "}
            Ascenseur
          </label>

          <div className="plm-flab">Logements rattachés</div>
          <div className="plm-imlist">
            {avecTout ? (
              <label className="plm-imall">
                <input
                  type="checkbox"
                  checked={tousCoches}
                  onChange={(e) => setBienIds(e.target.checked ? biens.map((b) => b.id) : [])}
                />{" "}
                Tout sélectionner
              </label>
            ) : null}
            {biens.map((b) => {
              const autre =
                b.immeubleId && b.immeubleId !== immeuble?.id
                  ? session.immeubles.find((x) => x.id === b.immeubleId)?.nom || ""
                  : null;
              return (
                <label key={b.id}>
                  <input
                    type="checkbox"
                    checked={bienIds.includes(b.id)}
                    onChange={() => toggleBien(b.id)}
                  />{" "}
                  {b.nom}{" "}
                  <small className="plm-mute">
                    {b.adresse && b.adresse !== "—" ? b.adresse : ""}
                    {autre !== null ? ` · déjà dans ${autre}` : ""}
                  </small>
                </label>
              );
            })}
          </div>
          <label className="plm-lck plm-lck-adr">
            <input
              type="checkbox"
              checked={appliquerAdresse}
              onChange={(e) => setAppliquerAdresse(e.target.checked)}
            />{" "}
            Appliquer l’adresse de l’immeuble aux logements rattachés
          </label>
          <div className="plm-err">{err}</div>
          <div className="plm-acts">
            <button className="plm-btn" type="submit">
              {immeuble ? "Enregistrer" : "Créer l’immeuble"}
            </button>
            {immeuble && onSupprimer ? (
              <button
                className="plm-btn ghost"
                type="button"
                onClick={() => onSupprimer(immeuble.id)}
              >
                Supprimer l’immeuble
              </button>
            ) : null}
            <button className="plm-btn ghost" type="button" onClick={onFermer}>
              Annuler
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ======================= Importer ======================= */

export function ImporterLogementsModal({
  ouvert,
  onFermer,
  onImporterCsv,
}: {
  ouvert: boolean;
  onFermer: () => void;
  onImporterCsv?: (fichier: File) => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="plm-box plm-imp" masquerFermeture>
        <CroixMaquette />
        <DialogTitle className="plm-h2">Importer des logements</DialogTitle>
        <DialogDescription className="plm-mute">
          Depuis une plateforme ou un fichier
        </DialogDescription>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.txt"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f && onImporterCsv) {
              onImporterCsv(f);
              onFermer();
            }
          }}
        />
        <div className="plm-list">
          {(["Airbnb", "Booking.com", "Fichier Excel / CSV"] as const).map((source) => (
            <div key={source} className="plm-item">
              <b>{source}</b>
              <button
                type="button"
                className="plm-btn sm ghost"
                onClick={() => {
                  if (source === "Fichier Excel / CSV" && onImporterCsv) {
                    fileRef.current?.click();
                    return;
                  }
                  onFermer();
                  toastOk(
                    `Import depuis ${source} : aucune nouvelle annonce trouvée (simulation).`,
                  );
                }}
              >
                Importer
              </button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ======================= Aperçu Market Place ======================= */

const MAB = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];
const CH: Record<string, string> = { A: "Airbnb", B: "Booking", E: "Expedia", D: "Direct" };

function isoLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function addJours(s: string, n: number): string {
  const d = new Date(s + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function addMois(s: string, n: number): string {
  const d = new Date(s + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}
function shortD(s: string): string {
  const d = new Date(s + "T00:00:00Z");
  return `${d.getUTCDate()} ${MAB[d.getUTCMonth()]}`;
}
function hashMaquette(s: string): number {
  return [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 100000, 7);
}

function fondPhoto(p: PhotoMaquette | null): CSSProperties {
  if (!p) return { background: "linear-gradient(135deg,#c7d7fe,#002fa7)" };
  if (p.url)
    return {
      backgroundImage: `url('${p.url}')`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    };
  return { background: p.g || "#e9ebf3" };
}

export function MarketplacePreviewModal({
  ouvert,
  draft,
  onFermer,
}: {
  ouvert: boolean;
  draft: LieuDraft;
  onFermer: () => void;
}) {
  const session = useSession();
  const bailOK = Number(draft.loyer) > 0;
  const saisOK = Number(draft.base) > 0;
  const modeInitial: "sais" | "bail" = saisOK ? "sais" : "bail";
  const [mode, setMode] = useState<"sais" | "bail" | null>(null);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [voirPlus, setVoirPlus] = useState(false);

  useEffect(() => {
    if (ouvert) {
      setMode(null);
      setPhotoIdx(0);
      setVoirPlus(false);
    }
  }, [ouvert]);

  const bail = (mode ?? modeInitial) === "bail";

  // Photos dans l’ordre de la fiche, en commençant par la couverture.
  const ordre = draft.photos.length
    ? draft.photos.map((_, i) => (i + (draft.cover || 0)) % draft.photos.length)
    : [];
  const PH: (PhotoMaquette | null)[] = ordre.length
    ? ordre.map((i) => draft.photos[i] ?? null)
    : [null];
  const k = Math.min(photoIdx, PH.length - 1);
  const cur = PH[k] ?? null;
  const lab = (p: PhotoMaquette | null) => (p ? p.nom || p.lab || "Photo" : "Photo à ajouter");

  const type = draft.kind === "Appartement" ? draft.typo.replace(" et plus", "+") : draft.kind;
  const cap = Math.max(1, Number(draft.cap) || 1);
  const surf = Number(draft.surf) || 0;
  const base = Math.max(10, Number(draft.base) || 10);
  const ch = draft.compo.filter((x) => x.k === "Chambre").length;
  const sdb = Math.max(1, draft.compo.filter((x) => x.k === "Salle de bain").length);
  const km = (((hashMaquette(draft.name || "x") % 25) + 3) / 10).toString().replace(".", ",");
  const im = session.immeubles.find((x) => x.id === draft.imm);
  const asc = im ? Boolean(lireImmeublesMeta()[im.id]?.asc) : Number(draft.etage) > 1;
  const clim = draft.equip.includes("clim");

  const ota: [string, number][] = (
    [
      ["Hücasa (direct)", base],
      ...["A", "B"]
        .filter((c) => c !== "D")
        .map((c, i): [string, number] => [CH[c] ?? c, Math.round(base * (1.09 + i * 0.03))]),
    ] as [string, number][]
  ).sort((a, b) => a[1] - b[1]);
  const loyer = (Number(draft.loyer) || 0) + (Number(draft.charges) || 0);
  const bt = draft.bail?.baux ?? ["meu"];
  const TG: [string, string][] = [
    ["Saisonnier", "sais"],
    ["Étudiant", "etu"],
    ["Mobilité", "mob"],
    ["Meublé", "meu"],
    ["Vide", "vide"],
    ["Autres", "aut"],
  ];
  const pill = bail ? "Professionnel vérifié" : "via " + ota[0]![0].replace(" (direct)", "");
  const today = isoLocal(new Date());
  const d1 = addJours(today, 14);
  const d2 = addJours(today, 19);
  const apercu = () => toastOk("Aperçu : c’est ce que verra le résident dans l’application.");

  const gal = (h: number, big: boolean) => (
    <div className="img" style={{ height: h, ...fondPhoto(cur) }}>
      {cur ? null : <IconeMaquette nom="home" />}
      {bail && big ? (
        <button type="button" className="src" onClick={apercu}>
          <span>{pill} ›</span>
          <small>Toutes ses annonces</small>
        </button>
      ) : (
        <span className="src">{pill}</span>
      )}
      <span className="gb">
        <button type="button" onClick={apercu} aria-label="Partager">
          <IconeMaquette nom="share" />
        </button>
        <button type="button" onClick={apercu} aria-label="Enregistrer">
          ♡
        </button>
      </span>
      <span className="rm">
        {lab(cur)} · {k + 1}/{PH.length}
      </span>
      {PH.length > 1 ? (
        <>
          <button
            type="button"
            className="ar l"
            aria-label="Photo précédente"
            onClick={() => setPhotoIdx((k - 1 + PH.length) % PH.length)}
          >
            ‹
          </button>
          <button
            type="button"
            className="ar r"
            aria-label="Photo suivante"
            onClick={() => setPhotoIdx((k + 1) % PH.length)}
          >
            ›
          </button>
        </>
      ) : null}
      <span className="dts">
        {PH.slice(0, 8).map((_, j) => (
          <i key={j} className={j === k ? "on" : ""} />
        ))}
      </span>
    </div>
  );

  const meta = (
    <div className="meta">
      <span>
        <IconeMaquette nom="users" />
        {cap}
      </span>
      <span>
        <IconeMaquette nom="bed" />
        {ch}
      </span>
      {ch ? (
        <span>
          <IconeMaquette nom="home" />
          {type}
        </span>
      ) : null}
      <span>▢ {surf} m²</span>
      <span>
        <IconeMaquette nom="pin" />
        {km} km
      </span>
    </div>
  );

  const nomAff = draft.name || "Sans nom";
  const desc =
    draft.desc.trim() ||
    "Ajoutez une description dans l’onglet Informations générales : elle apparaîtra ici.";
  const cut =
    desc.length > 220 && !voirPlus ? desc.slice(0, 220).replace(/\s\S*$/, "") + "…" : desc;

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="plm-box plm-mp" masquerFermeture>
        <CroixMaquette />
        <div className="plm-mpw">
          <div className="plm-mph">
            <div>
              <DialogTitle className="plm-h2">Aperçu Market Place</DialogTitle>
              <DialogDescription className="plm-mute">
                Exactement ce que verra le résident dans l’application Hücasa
                {bail ? " (recherche d’un bail)" : " (location saisonnière)"}.
              </DialogDescription>
            </div>
            {bailOK && saisOK ? (
              <div className="plm-seg" style={{ width: 280 }}>
                <button
                  type="button"
                  className={!bail ? "on" : ""}
                  onClick={() => {
                    setMode("sais");
                    setPhotoIdx(0);
                  }}
                >
                  Saisonnier
                </button>
                <button
                  type="button"
                  className={bail ? "on" : ""}
                  onClick={() => {
                    setMode("bail");
                    setPhotoIdx(0);
                  }}
                >
                  Bail
                </button>
              </div>
            ) : null}
          </div>
          <div className="plm-mpph">
            <figure>
              <figcaption>Dans les résultats de recherche</figcaption>
              <div className="plm-mphone">
                <div className="mkt">
                  <div className="top">
                    <span>‹</span>
                    <h1>{bail ? "Rechercher un bail" : "Location saisonnière"}</h1>
                    <span></span>
                  </div>
                  <div className="sum">
                    <div style={{ flex: 1 }}>
                      <b>{draft.ville || "Cannes"}, France</b>
                      <small>
                        {shortD(d1)} – {shortD(bail ? addMois(d1, 3) : d2)} {d1.slice(0, 4)}
                      </small>
                    </div>
                    <span style={{ fontSize: 11, color: "var(--mu)" }}>
                      2 voy. · 1 ch. · 10 km ✎
                    </span>
                  </div>
                  <div className="chip2s">
                    <span className="chip on">Prix</span>
                    <span className="chip">Surface</span>
                    <span className="chip">Chambres</span>
                    <span className="chip">Distance</span>
                    <span className="chip">♡ Favoris</span>
                  </div>
                  <div className="mcount">
                    <span>
                      <b>1 offre</b> pour votre période
                    </span>
                    <span className="chip">
                      <IconeMaquette nom="pin" /> Carte
                    </span>
                  </div>
                  {bail ? null : (
                    <p className="fine">
                      Annonces issues de plusieurs sites partenaires. Hücasa peut percevoir une
                      commission si vous réservez via ces liens, sans frais supplémentaires pour
                      vous.
                    </p>
                  )}
                  <div className="of">
                    {gal(150, false)}
                    <div className="in2">
                      <h3>
                        {nomAff}
                        <span
                          style={{
                            color: "var(--mu)",
                            fontSize: 12,
                            fontWeight: 500,
                            whiteSpace: "nowrap",
                          }}
                        >
                          Nouveau
                        </span>
                      </h3>
                      {meta}
                      <div className="pr">
                        <div>
                          <b>
                            {bail ? "" : "dès "}
                            {eur(bail ? loyer : ota[0]![1])}
                            {bail ? " /mois" : " /nuit"}
                          </b>
                          <small>
                            {bail
                              ? "Loyer forfaitaire"
                              : "Meilleur prix · " +
                                ota[0]![0] +
                                (ota.length > 1
                                  ? " · +" +
                                    (ota.length - 1) +
                                    " site" +
                                    (ota.length > 2 ? "s" : "")
                                  : "")}
                          </small>
                        </div>
                        <button type="button" onClick={apercu}>
                          Voir l’offre
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </figure>
            <figure>
              <figcaption>Page de l’annonce</figcaption>
              <div className="plm-mphone">
                <div className="mkt">
                  <div className="top">
                    <span>‹</span>
                    <h1>Annonce</h1>
                    <span></span>
                  </div>
                  <div className="pad" style={{ paddingTop: 14 }}>
                    {gal(220, true)}
                    <div className="th">
                      {PH.slice(0, 6).map((p, j) => (
                        <button
                          key={j}
                          type="button"
                          className={j === k ? "on" : ""}
                          title={lab(p)}
                          onClick={() => setPhotoIdx(j)}
                          style={p ? fondPhoto(p) : { background: "#c7d7fe" }}
                        />
                      ))}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        margin: "12px 0 4px",
                      }}
                    >
                      <b style={{ fontSize: 16 }}>{nomAff}</b>
                      <small style={{ color: "var(--mu)" }}>Nouveau</small>
                    </div>
                    <div className="meta" style={{ margin: "0 0 6px" }}>
                      <span>
                        <IconeMaquette nom="users" />
                        {cap} voyageurs
                      </span>
                      <span>
                        <IconeMaquette nom="bed" />
                        {ch} ch.
                      </span>
                      {ch ? (
                        <span>
                          <IconeMaquette nom="home" />
                          {type}
                        </span>
                      ) : null}
                      <span>▢ {surf} m²</span>
                      <span>
                        <IconeMaquette nom="pin" />
                        {km} km du centre
                      </span>
                    </div>
                    {bail ? (
                      <>
                        <div className="bxs">
                          <div className="bx">
                            <small>Disponible à partir du</small>
                            <b>
                              {shortD(d1)} {d1.slice(0, 4)}
                            </b>
                          </div>
                          <div className="bx">
                            <small>Loyer · charges comprises</small>
                            <b style={{ fontSize: 16 }}>{eur(loyer)} /mois</b>
                            <span className="mlink">Plus de détails</span>
                          </div>
                        </div>
                        <div className="in" style={{ justifyContent: "space-between" }}>
                          <span>
                            Type de loyer : <b>Forfaitaire</b> (tout inclus)
                          </span>
                          <span>ⓘ</span>
                        </div>
                        <div className="tg">
                          {TG.map(([t, c]) => (
                            <span key={c} className={bt.includes(c) ? "on" : ""}>
                              {t}
                            </span>
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="pr" style={{ margin: "8px 0" }}>
                          <div>
                            <b>dès {eur(ota[0]![1])} /nuit</b>
                            <small>
                              {shortD(d1)} – {shortD(d2)} {d2.slice(0, 4)} · 2 voyageurs
                            </small>
                          </div>
                        </div>
                        <div className="lbl">COMPARAISON DES SITES</div>
                        {ota.map((o, j) => (
                          <div className="cmp" key={o[0]}>
                            <div>
                              <b>{o[0]}</b>{" "}
                              {j === 0 ? <span className="tag">Meilleur prix</span> : ""}
                              <br />
                              <small style={{ color: "var(--mu)" }}>{eur(o[1])} /nuit</small>
                            </div>
                            <button type="button" onClick={apercu}>
                              Voir ↗
                            </button>
                          </div>
                        ))}
                      </>
                    )}
                    <div className="ft">
                      <div>
                        <IconeMaquette nom="bed" />
                        {ch || 1}
                        <small>{type}</small>
                      </div>
                      <div>
                        ▢<span>{surf} m²</span>
                      </div>
                      <div>
                        🛁<span>{sdb} salle de bain</span>
                      </div>
                      <div>
                        {clim ? "❄" : "♨"}
                        <span>{clim ? "Climatisation" : "Chauffage"}</span>
                      </div>
                      <div>
                        <IconeMaquette nom="building" />
                        <span>Étage {Number(draft.etage) ? draft.etage : "RDC"}</span>
                        <small>{Number(draft.etage) && asc ? "avec ascenseur" : ""}</small>
                      </div>
                    </div>
                    <div className="desc">
                      Description :
                      <br />
                      {cut}
                      {desc.length > 220 ? (
                        <>
                          <br />
                          <button
                            type="button"
                            className="mlink"
                            style={{ margin: "6px 0 0 auto", display: "block" }}
                            onClick={() => setVoirPlus((v) => !v)}
                          >
                            {voirPlus ? "Voir moins" : "Voir plus"}
                          </button>
                        </>
                      ) : null}
                    </div>
                    {bail ? (
                      <button type="button" className="btn" onClick={apercu}>
                        Je propose ma candidature
                      </button>
                    ) : null}
                    <div style={{ height: 16 }} />
                  </div>
                </div>
              </div>
            </figure>
          </div>
          <p className="plm-note">
            Les photos défilent dans l’ordre de la fiche, en commençant par la couverture ; le nom
            de chaque pièce s’affiche sur la photo.{" "}
            {!draft.photos.length ? <b>Ajoutez des photos dans Photos & Médias.</b> : null}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ======================= Récapitulatif du DPE ======================= */

const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

function medDate(s: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s || "—";
  const d = new Date(s.slice(0, 10) + "T00:00:00Z");
  return `${String(d.getUTCDate()).padStart(2, "0")} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** « 23/12/2026 » + « 20:11 » → « 23/12/26 - 20:11 » (format fdt de la maquette). */
function fdt(d: string, t: string): string {
  const m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return `${d} - ${t}`;
  return `${m[1]!.padStart(2, "0")}/${m[2]!.padStart(2, "0")}/${m[3]!.slice(-2)} - ${t}`;
}

function BarresDpe({ valeur, libelle }: { valeur: string; libelle: string }) {
  return (
    <div className="plm-dpes">
      {"ABCDEFG".split("").map((c, i) => (
        <div
          key={c}
          className={`plm-dpeb${c === valeur ? " on" : ""}`}
          style={{ background: DPEC[c], width: `${34 + i * 9}%` }}
        >
          <b>{c}</b>
          {c === valeur ? <span>{libelle}</span> : null}
        </div>
      ))}
    </div>
  );
}

export function DpeRecapModal({
  ouvert,
  draft,
  dpeInfo,
  lieuId,
  onFermer,
  onAjoutDoc,
}: {
  ouvert: boolean;
  draft: LieuDraft;
  dpeInfo: DpeInfoMaquette | null;
  lieuId?: string | undefined;
  onFermer: () => void;
  onAjoutDoc?: (date: string) => void;
}) {
  if (!dpeInfo) return null;
  const x = dpeInfo;
  const today = isoLocal(new Date());
  const exp = Boolean(x.fin) && x.fin < today;
  const M = x.match;
  const emis = x.emis ?? x.gesVal;

  const ajouterDoc = () => {
    if (!lieuId) return;
    poserCollection("documents", (liste) => [
      {
        id: idNouveau("doc"),
        titre: `Récapitulatif DPE ${x.num} - ${draft.name}.pdf`,
        type: "pdf",
        filtre: "logements",
        logement: draft.name,
        date: today,
        taille: "—",
        modifiePar: "",
        photos: 0,
        vue: "logements" as const,
      },
      ...liste,
    ]);
    onAjoutDoc?.(today);
    toastOk("Récapitulatif ajouté aux documents du logement.");
  };

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="plm-box plm-dpe" masquerFermeture>
        <CroixMaquette />
        <DialogTitle className="plm-h2 plm-dperec">Récapitulatif du DPE</DialogTitle>
        <DialogDescription className="plm-mute">
          {draft.name || "Logement"} · {draft.adr}, {draft.cp} {draft.ville}
        </DialogDescription>
        <div className={`${x.src === "ademe" ? "plm-gok" : "plm-gwarn"} plm-dpe-src`}>
          {x.src === "ademe"
            ? `Données récupérées sur l’observatoire DPE de l’ADEME le ${fdt(x.at.d, x.at.t)}.`
            : "Données simulées : l’observatoire ADEME n’a pas pu être interrogé depuis la maquette (accès réseau bloqué). Sur la plateforme réelle, la recherche interroge l’API ouverte de l’ADEME avec ce numéro."}
        </div>
        <div className="plm-two">
          <div className="plm-anc">
            <h3>Identification</h3>
            <dl className="plm-kv">
              <dt>Numéro DPE</dt>
              <dd>{x.num}</dd>
              <dt>Type de bâtiment</dt>
              <dd>{x.type || "Appartement"}</dd>
              <dt>Surface habitable</dt>
              <dd>{x.surf ? x.surf + " m²" : "—"}</dd>
              <dt>Année de construction</dt>
              <dd>{x.annee || "—"}</dd>
            </dl>
          </div>
          <div className="plm-anc">
            <h3>Dates</h3>
            <dl className="plm-kv">
              <dt>Établi le</dt>
              <dd>{medDate(x.etab)}</dd>
              <dt>Valide jusqu’au</dt>
              <dd>{medDate(x.fin)}</dd>
              <dt>Statut</dt>
              <dd>
                {exp ? (
                  <span className="plm-badge plm-b-wait">Expiré : nouveau DPE à faire</span>
                ) : (
                  <span className="plm-badge plm-b-ok">Valide</span>
                )}
              </dd>
            </dl>
          </div>
        </div>
        <div className="plm-two" style={{ marginTop: 12 }}>
          <div className="plm-anc">
            <h3>Performance énergétique</h3>
            <BarresDpe valeur={x.etq} libelle={`${x.conso || "—"} kWh/m²/an`} />
          </div>
          <div className="plm-anc">
            <h3>Émissions de gaz à effet de serre</h3>
            <BarresDpe valeur={x.ges || x.etq} libelle={`${emis || "—"} kg CO₂/m²/an`} />
          </div>
        </div>
        <div className="plm-anc" style={{ marginTop: 12 }}>
          <h3>Vérification de l’adresse</h3>
          <dl className="plm-kv">
            <dt>Adresse du logement</dt>
            <dd>
              {draft.adr}, {draft.cp} {draft.ville}
            </dd>
            <dt>Adresse du DPE</dt>
            <dd>
              {x.adr}, {x.cp} {x.ville ?? ""}
            </dd>
            <dt>Code postal</dt>
            <dd>{M.cp ? "✓ identique" : "⚠ différent"}</dd>
            <dt>Numéro et rue</dt>
            <dd>
              {M.num && M.rue ? "✓ concordants" : M.rue ? "⚠ numéro différent" : "⚠ rue différente"}
            </dd>
          </dl>
          {M.ok ? (
            <div className="plm-gok">Le DPE correspond bien à ce logement.</div>
          ) : (
            <div className="plm-gwarn">
              L’adresse du DPE ne correspond pas exactement : vérifiez le numéro saisi ou l’adresse
              du logement.
            </div>
          )}
          {x.etq === "G" ? (
            <div className="plm-gwarn" style={{ marginTop: 8 }}>
              Logement classé G : il ne peut plus être proposé en location longue durée (décence
              énergétique).
            </div>
          ) : null}
        </div>
        <div className="plm-anc" style={{ marginTop: 12 }}>
          <h3>Attestation DPE</h3>
          <p className="plm-mute" style={{ margin: 0 }}>
            Téléchargement automatique : <b>non réalisé</b>. L’observatoire ADEME n’offre pas de
            téléchargement direct de l’attestation depuis une autre plateforme. Téléchargez-la sur
            l’observatoire puis ajoutez-la aux documents du logement.
          </p>
          <div className="plm-row" style={{ margin: "8px 0 0", gap: 8 }}>
            <a
              className="plm-btn sm ghost"
              href="https://observatoire-dpe-audit.ademe.fr/accueil"
              target="_blank"
              rel="noopener"
            >
              Ouvrir l’observatoire ADEME
            </a>
            {lieuId ? (
              <button type="button" className="plm-btn sm" onClick={ajouterDoc}>
                Ajouter ce récapitulatif aux documents du logement
              </button>
            ) : null}
          </div>
          {x.doc ? (
            <small className="plm-mute" style={{ display: "block", marginTop: 6 }}>
              Récapitulatif ajouté aux documents le {medDate(x.doc)}.
            </small>
          ) : null}
        </div>
        <div className="plm-acts">
          <button type="button" className="plm-btn" onClick={onFermer}>
            Fermer
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
