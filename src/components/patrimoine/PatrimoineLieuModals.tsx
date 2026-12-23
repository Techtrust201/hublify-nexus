import { useEffect, useRef, useState } from "react";
import { Home, MapPin, Users, BedDouble } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { BienSession, ImmeubleSession } from "@/data/etat-session";
import {
  DPEC,
  EQ_MAQUETTE,
  eur,
  formatAdresseComplete,
  parseAdresseComplete,
  type DpeInfoMaquette,
  type LieuDraft,
} from "@/components/patrimoine/lieu-maquette-const";
import { toastOk } from "@/lib/feedback";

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
  const [nom, setNom] = useState("");
  const [adr, setAdr] = useState("");
  const [cp, setCp] = useState("");
  const [ville, setVille] = useState("");
  const [etages, setEtages] = useState("0");
  const [digi, setDigi] = useState("");
  const [syndic, setSyndic] = useState("");
  const [asc, setAsc] = useState(false);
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
      setNom("");
      setAdr("");
      setCp("");
      setVille("");
      setEtages("0");
      setDigi("");
      setSyndic("");
      setAsc(false);
      setBienIds([]);
    }
    setAppliquerAdresse(true);
  }, [ouvert, immeuble, biens]);

  const toggleBien = (id: string) => {
    setBienIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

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
      <DialogContent className="max-h-[90vh] max-w-[580px] overflow-y-auto rounded-[16px] border-[#e3e6ef] bg-white p-6 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#151a33]">
        <DialogTitle className="text-[20px] font-bold text-[#151a33]">
          {immeuble ? "Modifier l’immeuble" : "Créer un immeuble"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Formulaire de création ou modification d’un immeuble
        </DialogDescription>

        <form onSubmit={soumettre} className="mt-3 grid gap-3">
          <label className="grid gap-1 text-[12px] font-semibold text-[#646a8a]">
            Nom de l’immeuble *
            <input
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="ex. Résidence Frochot"
              className="min-h-[42px] rounded-[10px] border border-[#e3e6ef] px-3 text-[15px] font-normal text-[#151a33]"
            />
          </label>

          <label className="grid gap-1 text-[12px] font-semibold text-[#646a8a]">
            Adresse *
            <input
              value={adr}
              onChange={(e) => setAdr(e.target.value)}
              placeholder="ex. 4 rue Frochot"
              className="min-h-[42px] rounded-[10px] border border-[#e3e6ef] px-3 text-[15px] font-normal text-[#151a33]"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-[12px] font-semibold text-[#646a8a]">
              Code postal
              <input
                value={cp}
                onChange={(e) => setCp(e.target.value)}
                placeholder="75009"
                className="min-h-[42px] rounded-[10px] border border-[#e3e6ef] px-3 text-[15px] font-normal text-[#151a33]"
              />
            </label>
            <label className="grid gap-1 text-[12px] font-semibold text-[#646a8a]">
              Ville
              <input
                value={ville}
                onChange={(e) => setVille(e.target.value)}
                placeholder="Paris"
                className="min-h-[42px] rounded-[10px] border border-[#e3e6ef] px-3 text-[15px] font-normal text-[#151a33]"
              />
            </label>
            <label className="grid gap-1 text-[12px] font-semibold text-[#646a8a]">
              Nombre d’étages
              <input
                type="number"
                value={etages}
                onChange={(e) => setEtages(e.target.value)}
                className="min-h-[42px] rounded-[10px] border border-[#e3e6ef] px-3 text-[15px] font-normal text-[#151a33]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-[12px] font-semibold text-[#646a8a]">
              Digicode / accès
              <input
                value={digi}
                onChange={(e) => setDigi(e.target.value)}
                placeholder="ex. 4821B"
                className="min-h-[42px] rounded-[10px] border border-[#e3e6ef] px-3 text-[15px] font-normal text-[#151a33]"
              />
            </label>
            <label className="grid gap-1 text-[12px] font-semibold text-[#646a8a]">
              Syndic
              <input
                value={syndic}
                onChange={(e) => setSyndic(e.target.value)}
                placeholder="Nom du syndic"
                className="min-h-[42px] rounded-[10px] border border-[#e3e6ef] px-3 text-[15px] font-normal text-[#151a33]"
              />
            </label>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-[14px] font-medium text-[#151a33]">
            <input
              type="checkbox"
              checked={asc}
              onChange={(e) => setAsc(e.target.checked)}
              className="size-[18px] accent-[#002fa7]"
            />
            Ascenseur
          </label>

          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-[#646a8a]">
              Logements rattachés
            </div>
            <div className="grid max-h-[200px] gap-1.5 overflow-auto rounded-[10px] border border-[#e3e6ef] p-2.5">
              {biens.length === 0 ? (
                <p className="m-0 text-[13px] text-[#646a8a]">
                  Aucun logement existant pour l’instant.
                </p>
              ) : (
                biens.map((b) => (
                  <label
                    key={b.id}
                    className="flex cursor-pointer items-center gap-2 text-[14px] text-[#151a33]"
                  >
                    <input
                      type="checkbox"
                      checked={bienIds.includes(b.id)}
                      onChange={() => toggleBien(b.id)}
                      className="size-4 accent-[#002fa7]"
                    />
                    <span className="font-medium">{b.nom}</span>
                    <span className="text-[12px] text-[#646a8a]">
                      {b.typologie || "Logement"} · {b.adresse || "—"}
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-[14px] font-medium text-[#151a33]">
            <input
              type="checkbox"
              checked={appliquerAdresse}
              onChange={(e) => setAppliquerAdresse(e.target.checked)}
              className="size-[18px] accent-[#002fa7]"
            />
            Appliquer l’adresse de l’immeuble aux logements rattachés
          </label>

          {err ? <div className="text-[13px] font-semibold text-[#e2412e]">{err}</div> : null}

          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <button
              type="submit"
              className="inline-flex min-h-[42px] cursor-pointer items-center rounded-[10px] bg-[#002fa7] px-4 text-[14px] font-bold text-white hover:bg-[#002382]"
            >
              {immeuble ? "Enregistrer" : "Créer l’immeuble"}
            </button>
            {immeuble && onSupprimer ? (
              <button
                type="button"
                onClick={() => onSupprimer(immeuble.id)}
                className="inline-flex min-h-[42px] cursor-pointer items-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-[14px] font-bold text-[#151a33] hover:border-[#002fa7]"
              >
                Supprimer l’immeuble
              </button>
            ) : null}
            <button
              type="button"
              onClick={onFermer}
              className="inline-flex min-h-[42px] cursor-pointer items-center rounded-[10px] border border-[#e3e6ef] bg-white px-4 text-[14px] font-bold text-[#151a33] hover:border-[#002fa7]"
            >
              Annuler
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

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
      <DialogContent className="max-w-[460px] rounded-[16px] border-[#e3e6ef] bg-white p-6 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#151a33]">
        <DialogTitle className="text-[20px] font-bold text-[#151a33]">
          Importer des logements
        </DialogTitle>
        <DialogDescription className="text-[14px] text-[#646a8a]">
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
        <div className="mt-3 grid gap-2">
          {(["Airbnb", "Booking.com", "Fichier Excel / CSV"] as const).map((source) => (
            <div
              key={source}
              className="flex items-center justify-between rounded-[10px] border border-[#e3e6ef] px-3.5 py-2.5"
            >
              <b className="text-[14px]">{source}</b>
              <button
                type="button"
                onClick={() => {
                  if (source === "Fichier Excel / CSV" && onImporterCsv) {
                    fileRef.current?.click();
                    return;
                  }
                  onFermer();
                  toastOk(`Import depuis ${source} : aucune nouvelle annonce trouvée.`);
                }}
                className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-[13px] font-bold text-[#151a33] hover:border-[#002fa7]"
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

export function MarketplacePreviewModal({
  ouvert,
  draft,
  onFermer,
}: {
  ouvert: boolean;
  draft: LieuDraft;
  onFermer: () => void;
}) {
  const [mode, setMode] = useState<"sais" | "bail">("sais");
  const [photoIdx, setPhotoIdx] = useState(0);
  const [voirPlus, setVoirPlus] = useState(false);

  const photos = draft.photos.length ? draft.photos : [null];
  const cur = photos[Math.min(photoIdx, photos.length - 1)] ?? null;
  const ch = draft.compo.filter((p) => p.k === "Chambre").length;
  const typeCourt = draft.kind === "Appartement" ? draft.typo : draft.kind;
  const loyerCC = (Number(draft.loyer) || 0) + (Number(draft.charges) || 0);
  const desc =
    draft.desc.trim() ||
    "Ajoutez une description dans l’onglet Informations générales : elle apparaîtra ici.";
  const descAff = desc.length > 220 && !voirPlus ? desc.slice(0, 220) + "…" : desc;
  const adresse = formatAdresseComplete(draft.adr, draft.cp, draft.ville) || "Adresse à renseigner";

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="max-h-[90vh] max-w-[820px] overflow-y-auto rounded-[16px] border-[#e3e6ef] bg-white p-6 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#151a33]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <DialogTitle className="text-[20px] font-bold text-[#151a33]">
              Aperçu Market Place
            </DialogTitle>
            <DialogDescription className="text-[13px] text-[#646a8a]">
              Rendu tel que le verra le résident dans l’application Hücasa
            </DialogDescription>
          </div>
          <div className="inline-flex rounded-[10px] border border-[#e3e6ef] bg-[#f3f4f8] p-1">
            <button
              type="button"
              onClick={() => setMode("sais")}
              className={`cursor-pointer rounded-[8px] px-3 py-1.5 text-[13px] font-bold ${
                mode === "sais" ? "bg-[#002fa7] text-white" : "text-[#646a8a]"
              }`}
            >
              Saisonnier
            </button>
            <button
              type="button"
              onClick={() => setMode("bail")}
              className={`cursor-pointer rounded-[8px] px-3 py-1.5 text-[13px] font-bold ${
                mode === "bail" ? "bg-[#002fa7] text-white" : "text-[#646a8a]"
              }`}
            >
              Bail
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Carte résultat */}
          <div className="rounded-[18px] border border-[#e3e6ef] bg-[#f8f9fc] p-4">
            <div className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[#646a8a]">
              Vue liste · {mode === "bail" ? "Rechercher un bail" : "Location saisonnière"}
            </div>
            <div className="overflow-hidden rounded-[14px] border border-[#e3e6ef] bg-white shadow-sm">
              <div
                className="flex h-[150px] items-center justify-center text-white"
                style={
                  cur?.url
                    ? {
                        backgroundImage: `url(${cur.url})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }
                    : { background: cur?.g || "linear-gradient(135deg,#c7d7fe,#002fa7)" }
                }
              >
                {!cur ? <Home className="size-8 opacity-80" /> : null}
              </div>
              <div className="p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <b className="text-[15px]">{draft.name || "Sans nom"}</b>
                  <span className="text-[12px] text-[#646a8a]">Nouveau</span>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12px] text-[#646a8a]">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" /> {draft.cap}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <BedDouble className="size-3.5" /> {ch}
                  </span>
                  <span>{typeCourt}</span>
                  <span>{draft.surf} m²</span>
                </div>
                <div className="mt-3 flex items-baseline justify-between border-t border-[#e3e6ef] pt-2.5">
                  <div>
                    <b className="text-[17px] text-[#002fa7]">
                      {mode === "bail" ? eur(loyerCC) : eur(draft.base || 100)}
                    </b>
                    <span className="ml-1 text-[12px] text-[#646a8a]">
                      {mode === "bail" ? "/ mois CC" : "/ nuit"}
                    </span>
                  </div>
                  <span className="rounded-full bg-[#eef3ff] px-2.5 py-0.5 text-[11px] font-bold text-[#002fa7]">
                    {mode === "bail" ? "Professionnel vérifié" : "Hücasa direct"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Fiche détail */}
          <div className="rounded-[18px] border border-[#e3e6ef] bg-white p-4">
            <div className="mb-2 text-[12px] font-bold uppercase tracking-wider text-[#646a8a]">
              Vue détail annonce
            </div>
            <div
              className="flex h-[180px] items-center justify-center rounded-[12px] text-white"
              style={
                cur?.url
                  ? {
                      backgroundImage: `url(${cur.url})`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }
                  : { background: cur?.g || "linear-gradient(135deg,#c7d7fe,#002fa7)" }
              }
            >
              {!cur ? <Home className="size-9 opacity-80" /> : null}
            </div>
            {photos.length > 1 ? (
              <div className="mt-2 flex gap-1.5 overflow-x-auto">
                {photos.slice(0, 6).map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPhotoIdx(idx)}
                    className={`h-10 w-14 shrink-0 cursor-pointer rounded-[6px] border-2 ${
                      idx === photoIdx ? "border-[#002fa7]" : "border-transparent"
                    }`}
                    style={
                      p?.url
                        ? { backgroundImage: `url(${p.url})`, backgroundSize: "cover" }
                        : { background: p?.g || "#c9d5f5" }
                    }
                    aria-label={p?.nom || p?.lab || `Photo ${idx + 1}`}
                  />
                ))}
              </div>
            ) : null}

            <div className="mt-3 flex items-center justify-between">
              <b className="text-[16px]">{draft.name || "Sans nom"}</b>
              <span className="text-[12px] text-[#646a8a]">Nouveau</span>
            </div>
            <div className="mt-1 flex items-center gap-1 text-[12px] text-[#646a8a]">
              <MapPin className="size-3.5" /> {adresse}
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-[#151a33]">{descAff}</p>
            {desc.length > 220 ? (
              <button
                type="button"
                onClick={() => setVoirPlus((v) => !v)}
                className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-bold text-[#002fa7]"
              >
                {voirPlus ? "Réduire" : "Lire la suite"}
              </button>
            ) : null}

            {draft.equip.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {draft.equip.slice(0, 8).map((k) => {
                  const found = EQ_MAQUETTE.find((e) => e[0] === k);
                  return (
                    <span
                      key={k}
                      className="rounded-full border border-[#e3e6ef] bg-[#f3f4f8] px-2.5 py-0.5 text-[11px] font-semibold text-[#151a33]"
                    >
                      {found ? found[1] : k}
                    </span>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function DpeRecapModal({
  ouvert,
  draft,
  dpeInfo,
  onFermer,
}: {
  ouvert: boolean;
  draft: LieuDraft;
  dpeInfo: DpeInfoMaquette | null;
  onFermer: () => void;
}) {
  if (!dpeInfo) return null;
  const lettres = ["A", "B", "C", "D", "E", "F", "G"] as const;

  return (
    <Dialog open={ouvert} onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="max-h-[90vh] max-w-[640px] overflow-y-auto rounded-[16px] border-[#e3e6ef] bg-white p-6 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#151a33]">
        <DialogTitle className="text-[20px] font-bold text-[#151a33]">
          Récapitulatif du DPE
        </DialogTitle>
        <DialogDescription className="text-[13px] text-[#646a8a]">
          {draft.name || "Logement"} ·{" "}
          {formatAdresseComplete(draft.adr, draft.cp, draft.ville) || "—"}
        </DialogDescription>

        <div
          className={`mt-3 rounded-[10px] p-3 text-[13px] ${
            dpeInfo.src === "ademe" ? "bg-[#f0fdf4] text-[#166534]" : "bg-[#fefce8] text-[#854d0e]"
          }`}
        >
          {dpeInfo.src === "ademe"
            ? `Données récupérées sur l’observatoire DPE de l’ADEME le ${dpeInfo.at.d} à ${dpeInfo.at.t}.`
            : "L’observatoire ADEME n’a pas retourné d’enregistrement pour ce numéro ou n’est pas joignable : aperçu calculé localement."}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-[12px] border border-[#e3e6ef] p-3.5">
            <h3 className="m-0 mb-2 text-[14px] font-bold">Identification</h3>
            <dl className="m-0 grid grid-cols-2 gap-y-1.5 text-[13px]">
              <dt className="text-[#646a8a]">Numéro DPE</dt>
              <dd className="m-0 font-semibold">{dpeInfo.num}</dd>
              <dt className="text-[#646a8a]">Type</dt>
              <dd className="m-0 font-semibold">{dpeInfo.type || "Appartement"}</dd>
              <dt className="text-[#646a8a]">Surface</dt>
              <dd className="m-0 font-semibold">{dpeInfo.surf ? `${dpeInfo.surf} m²` : "—"}</dd>
              <dt className="text-[#646a8a]">Année</dt>
              <dd className="m-0 font-semibold">{dpeInfo.annee || "—"}</dd>
            </dl>
          </div>
          <div className="rounded-[12px] border border-[#e3e6ef] p-3.5">
            <h3 className="m-0 mb-2 text-[14px] font-bold">Classe énergie</h3>
            <div className="grid gap-1">
              {lettres.map((k, i) => (
                <div
                  key={k}
                  className={`flex items-center rounded-r-full px-2 text-[12px] font-bold text-white ${
                    k === dpeInfo.etq ? "h-7 opacity-100 shadow" : "h-5 opacity-45"
                  }`}
                  style={{ background: DPEC[k], width: `${34 + i * 9}%` }}
                >
                  <span>{k}</span>
                  {k === dpeInfo.etq && dpeInfo.conso ? (
                    <span className="ml-auto">{dpeInfo.conso} kWh/m²</span>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
