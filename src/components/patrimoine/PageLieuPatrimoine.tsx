import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Building2, Car, FileText, MapPin, Pencil, Search, Upload } from "lucide-react";
import { useAuth, useDroit } from "@/auth/auth-context";
import {
  ACCES_MAQUETTE,
  BAUX_MAQUETTE,
  BEDS_MAQUETTE,
  BT,
  DPEC,
  EQ_MAQUETTE,
  LF_TABS,
  PARK,
  PHG,
  PK,
  PKBED,
  RULES_MAQUETTE,
  SUG_SECTIONS,
  TWIN,
  TYPES_MAQUETTE,
  bedCap,
  bienVersDraft,
  deriveBedOpts,
  draftVersFicheLieu,
  draftVierge,
  eur,
  formatAdresseComplete,
  parseAdresseComplete,
  type DpeInfoMaquette,
  type LieuDraft,
  type OngletLieu,
  type PieceMaquette,
  CHG_MAQUETTE,
  chgMode,
  chgSel,
  chgText,
} from "@/components/patrimoine/lieu-maquette-const";
import {
  DpeRecapModal,
  ImmeubleModal,
  ImporterLogementsModal,
  MarketplacePreviewModal,
  lireImmeublesMeta,
  sauverImmeubleMeta,
} from "@/components/patrimoine/PatrimoineLieuModals";
import "@/components/patrimoine/patrimoine-lieu.css";
import type { ImmeubleSession } from "@/data/etat-session";
import {
  accesVide,
  ficheEffective,
  ficheVierge,
  initialesDe,
  patchBienDepuisFiche,
  useFichesLieu,
  type AccesSaisie,
} from "@/data/patrimoine-fiche";
import { ajouterBien, idNouveau, poserCollection, useSession } from "@/data/session";
import { chargerAccesLieux, sauverAccesLieu } from "@/data/session-remote";
import { toastErreur, toastOk } from "@/lib/feedback";
import { ficheDepuisOccupation, importerAnnonces } from "@/lib/gestionnaire-planning";

function BedSvg({ bedKey }: { bedKey: string }) {
  const b = BEDS_MAQUETTE[bedKey];
  if (!b) return null;
  return (
    <div className="bx">
      {b[0]}
      <svg
        viewBox="0 0 30 24"
        fill="currentColor"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: b[1] }}
      />
    </div>
  );
}

function MiniBedSvg({ bedKey }: { bedKey: string }) {
  const b = BEDS_MAQUETTE[bedKey];
  if (!b) return null;
  return (
    <svg
      viewBox="0 0 30 24"
      fill="currentColor"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: b[1] }}
    />
  );
}

function dpeNorm(x: string): string {
  return String(x || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(bis|ter)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function dpeMatch(d: Pick<LieuDraft, "adr" | "cp">, r: { adr?: string; cp?: string }) {
  const a = dpeNorm(d.adr);
  const b = dpeNorm(r.adr || "");
  const num = (a.match(/^\d+/) || [""])[0];
  const cp = String(d.cp || "").trim() === String(r.cp || "").trim();
  const words = a.split(" ").filter((w) => w.length > 3);
  const hit = words.filter((w) => b.includes(w)).length;
  return {
    cp,
    num: Boolean(num) && b.startsWith(num),
    rue: words.length ? hit / words.length >= 0.6 : false,
    ok: cp && (!num || b.startsWith(num)) && (words.length ? hit / words.length >= 0.6 : true),
  };
}

export function PageLieuPatrimoine({ lieuId }: { lieuId?: string }) {
  const navigate = useNavigate();
  const session = useSession();
  const auth = useAuth();
  const peutMod = useDroit("mod-biens");
  const { fiches, sauver } = useFichesLieu();

  const bienExistant = useMemo(
    () => (lieuId ? (session.biens.find((b) => b.id === lieuId) ?? null) : null),
    [lieuId, session.biens],
  );

  const [tab, setTab] = useState<OngletLieu>("info");
  const [maxStep, setMaxStep] = useState(0);
  const [draft, setDraft] = useState<LieuDraft>(() => draftVierge());
  const [initialise, setInitialise] = useState(!lieuId);
  const [srcDup, setSrcDup] = useState("");
  const [newOwner, setNewOwner] = useState(false);
  const [helpOpen, setHelpOpen] = useState<Record<string, boolean>>({});
  const [dpeBusy, setDpeBusy] = useState(false);
  const [errName, setErrName] = useState("");
  const [errAdr, setErrAdr] = useState("");
  const [errProp, setErrProp] = useState("");
  const [adrSearch, setAdrSearch] = useState("");
  const [eqAutre, setEqAutre] = useState("");
  const [ruleSel, setRuleSel] = useState<string>(RULES_MAQUETTE[0] ?? "");
  const [ruleAutre, setRuleAutre] = useState("");
  const [instrAutre, setInstrAutre] = useState("");
  const [renSection, setRenSection] = useState<string | null>(null);
  const [renValue, setRenValue] = useState("");
  const [newSecOpen, setNewSecOpen] = useState(false);
  const [newSecNom, setNewSecNom] = useState("");
  const [newSecNotable, setNewSecNotable] = useState(false);

  // Modales
  const [mpOuvert, setMpOuvert] = useState(false);
  const [impOuvert, setImpOuvert] = useState(false);
  const [immModalOuvert, setImmModalOuvert] = useState(false);
  const [immEdite, setImmEdite] = useState<ImmeubleSession | null>(null);
  const [dpeRecapOuvert, setDpeRecapOuvert] = useState(false);
  const [accesParBien, setAccesParBien] = useState<Record<string, AccesSaisie>>({});

  useEffect(() => {
    let vivant = true;
    void chargerAccesLieux().then((res) => {
      if (!vivant || !res.ok) return;
      const parBien: Record<string, AccesSaisie> = {};
      for (const a of res.acces) {
        parBien[a.bienId] = {
          codeCles: a.codeCles,
          wifi: a.wifi,
          wifiMdp: a.wifiMdp,
          alarme: a.alarme,
          consignes: a.consignes,
        };
      }
      setAccesParBien(parBien);
    });
    return () => {
      vivant = false;
    };
  }, []);

  useEffect(() => {
    if (!lieuId || !bienExistant || initialise) return;
    const f = ficheEffective(bienExistant, fiches);
    setDraft(bienVersDraft(bienExistant, f, accesParBien[bienExistant.id]));
    setInitialise(true);
  }, [lieuId, bienExistant, fiches, accesParBien, initialise]);

  const societeNom = "Hücasa";
  const gerantNom = auth ? `${auth.prenom} ${auth.nom}`.trim() || "Gérant" : "Gérant";

  // Propriétaires existants (réels en base, jamais de démo)
  const owners = useMemo(() => {
    const map = new Map<string, { nom: string; tel: string; email: string; count: number }>();
    for (const b of session.biens) {
      const nom = (b.proprietaire || "").trim();
      if (!nom || nom === "—") continue;
      const f = ficheEffective(b, fiches);
      const prev = map.get(nom);
      if (prev) {
        prev.count += 1;
        if (!prev.tel && f.proprietaireTel) prev.tel = f.proprietaireTel;
        if (!prev.email && f.proprietaireEmail) prev.email = f.proprietaireEmail;
      } else {
        map.set(nom, {
          nom,
          tel: f.proprietaireTel || "",
          email: f.proprietaireEmail || "",
          count: 1,
        });
      }
    }
    return [...map.values()];
  }, [session.biens, fiches]);

  const curOwner = owners.find((o) => o.nom === draft.prop[0]) ?? null;
  const knownOwner = Boolean(curOwner);
  const showNewOwner =
    newOwner || (Boolean(draft.prop[0]) && !knownOwner && draft.gest !== "propre");

  const cap = bedCap(draft);
  const bedOpts = useMemo(() => deriveBedOpts(draft.compo), [draft.compo]);
  const tabIndex = LF_TABS.findIndex(([k]) => k === tab);

  const patch = (maj: Partial<LieuDraft>) => setDraft((d) => ({ ...d, ...maj }));
  const [chgAutre, setChgAutre] = useState("");
  const patchBail = (maj: Partial<LieuDraft["bail"]>) =>
    setDraft((d) => ({ ...d, bail: { ...d.bail, ...maj } }));
  const patchSais = (maj: Partial<LieuDraft["sais"]>) =>
    setDraft((d) => ({ ...d, sais: { ...d.sais, ...maj } }));

  const toggleHelp = (k: string) => setHelpOpen((h) => ({ ...h, [k]: !h[k] }));

  const dupliquerLogement = () => {
    if (!srcDup) {
      toastErreur("Choisissez le logement à dupliquer.");
      return;
    }
    const src = session.biens.find((b) => b.id === srcDup);
    if (!src) return;
    const f = ficheEffective(src, fiches);
    const copie = bienVersDraft(src, f, accesParBien[src.id]);
    copie.name = `${src.nom} (copie)`;
    copie.porte = "";
    copie.sais.mairie = "";
    setDraft(copie);
    setNewOwner(false);
    toastOk(`Paramètres de « ${src.nom} » repris : modifiez le nom, l’adresse et ce qui change.`);
  };

  const rechercherDpe = async () => {
    const num = draft.dpe.trim().toUpperCase().replace(/\s+/g, "");
    patch({ dpe: num });
    if (!/^[0-9]{4}[A-Z][0-9]{7}[A-Z]$/.test(num)) {
      toastErreur("Numéro DPE invalide : 13 caractères, ex. 2306E0123456Z.");
      return;
    }
    if (!draft.adr.trim() || !draft.cp.trim()) {
      toastErreur(
        "Renseignez d’abord l’adresse et le code postal du logement pour vérifier le DPE.",
      );
      return;
    }
    setDpeBusy(true);
    const now = new Date();
    const at = {
      d: now.toLocaleDateString("fr-FR"),
      t: now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
    };
    let info: DpeInfoMaquette | null = null;
    try {
      const ac = new AbortController();
      const tm = setTimeout(() => ac.abort(), 6000);
      const q = await fetch(
        "https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines?size=1&qs=" +
          encodeURIComponent(`numero_dpe:"${num}"`),
        { signal: ac.signal },
      );
      clearTimeout(tm);
      if (q.ok) {
        const j = (await q.json()) as { results?: Record<string, unknown>[]; total?: number };
        const x = j.results?.[0];
        if (x) {
          const etq = String(x["etiquette_dpe"] ?? draft.dpeC ?? "C");
          const adrR = String(x["adresse_ban"] ?? x["adresse_brut"] ?? "");
          const cpR = String(x["code_postal_ban"] ?? x["code_postal_brut"] ?? "");
          info = {
            src: "ademe",
            num,
            etq,
            ges: String(x["etiquette_ges"] ?? ""),
            ...(Math.round(Number(x["conso_5_usages_par_m2_ep"] ?? 0))
              ? { conso: Math.round(Number(x["conso_5_usages_par_m2_ep"] ?? 0)) }
              : {}),
            etab: String(x["date_etablissement_dpe"] ?? "").slice(0, 10),
            fin: String(x["date_fin_validite_dpe"] ?? "").slice(0, 10),
            type: String(x["type_batiment"] ?? draft.kind),
            ...(Number(x["surface_habitable_logement"] ?? 0)
              ? { surf: Number(x["surface_habitable_logement"] ?? 0) }
              : {}),
            annee: String(x["annee_construction"] ?? ""),
            adr: adrR,
            cp: cpR,
            ville: String(x["nom_commune_ban"] ?? x["nom_commune_brut"] ?? ""),
            ...(Math.round(Number(x["emission_ges_5_usages_par_m2"] ?? 0))
              ? { emis: Math.round(Number(x["emission_ges_5_usages_par_m2"] ?? 0)) }
              : {}),
            at,
            match: dpeMatch(draft, { adr: adrR, cp: cpR }),
          };
        } else if (j.total === 0) {
          setDpeBusy(false);
          toastErreur("Aucun DPE trouvé avec ce numéro sur l’observatoire ADEME.");
          return;
        }
      }
    } catch {
      /* fallback */
    }
    if (!info) {
      const etq = draft.dpeC || "C";
      info = {
        src: "simule",
        num,
        etq,
        ges: etq,
        conso: 165,
        etab: "2023-06-15",
        fin: "2033-06-15",
        type: draft.kind || "Appartement",
        surf: draft.surf,
        annee: draft.annee,
        adr: draft.adr,
        cp: draft.cp,
        ville: draft.ville,
        at,
        match: { cp: true, num: true, rue: true, ok: true },
      };
    }
    patch({
      dpeInfo: info,
      dpeC: "ABCDEFG".includes(info.etq) ? info.etq : draft.dpeC,
    });
    setDpeBusy(false);
    setDpeRecapOuvert(true);
    toastOk(
      info.src === "ademe"
        ? "DPE trouvé sur l’observatoire ADEME."
        : "Aperçu DPE généré (observatoire ADEME indisponible).",
    );
  };

  const validerEtape1 = (): boolean => {
    setErrName("");
    setErrAdr("");
    setErrProp("");
    if (!draft.name.trim()) {
      setTab("info");
      setErrName("Indiquez le nom du logement.");
      return false;
    }
    if (!draft.adr.trim()) {
      setTab("info");
      setErrAdr("Indiquez l’adresse du logement.");
      return false;
    }
    if (draft.gest !== "propre" && !draft.prop[0].trim()) {
      setTab("info");
      setErrProp("Choisissez le propriétaire ou créez-en un nouveau.");
      return false;
    }
    if (draft.gest !== "propre" && showNewOwner && !/@/.test(draft.prop[2] || "")) {
      setTab("info");
      setErrProp("Indiquez l’e-mail du nouveau propriétaire.");
      return false;
    }
    return true;
  };

  const enregistrer = () => {
    if (!peutMod) return;
    if (!validerEtape1()) return;
    const homonyme = session.biens.some(
      (b) => b.nom.toLowerCase() === draft.name.trim().toLowerCase() && b.id !== lieuId,
    );
    if (homonyme) {
      setTab("info");
      setErrName("Un lieu porte déjà ce nom.");
      return;
    }
    const adresseComplete = formatAdresseComplete(draft.adr, draft.cp, draft.ville);
    const typologie = draft.kind === "Appartement" ? draft.typo : draft.kind;
    const proprietaire = draft.gest === "propre" ? gerantNom : draft.prop[0].trim();

    const baseFiche = bienExistant ? ficheEffective(bienExistant, fiches) : ficheVierge();
    const nouvelleFiche = draftVersFicheLieu(draft, baseFiche);

    const acces: AccesSaisie = {
      codeCles: draft.sais.code,
      wifi: draft.wifi,
      wifiMdp: draft.wifiCode,
      alarme: lieuId ? (accesParBien[lieuId]?.alarme ?? "") : "",
      consignes: draft.sais.entree,
    };

    if (lieuId && bienExistant) {
      const p = patchBienDepuisFiche(bienExistant, {
        nom: draft.name.trim(),
        typologie,
        adresse: adresseComplete,
        proprietaire,
        fiche: nouvelleFiche,
      });
      sauver(lieuId, nouvelleFiche);
      poserCollection("biens", (liste) =>
        liste.map((b) =>
          b.id === lieuId ? { ...b, ...p, baseNuit: draft.base || b.baseNuit, id: b.id } : b,
        ),
      );
      void sauverAccesLieu({ data: { bienId: lieuId, ...acces } });
      toastOk(`${draft.name.trim()} enregistré.`);
      void navigate({ to: "/patrimoines" });
      return;
    }

    const newId = idNouveau("bien");
    const p = patchBienDepuisFiche(
      { statut: "libre", meuble: true },
      {
        nom: draft.name.trim(),
        typologie,
        adresse: adresseComplete,
        proprietaire,
        fiche: nouvelleFiche,
      },
    );
    ajouterBien({ id: newId, baseNuit: draft.base || 100, ...p });
    sauver(newId, nouvelleFiche);
    void sauverAccesLieu({ data: { bienId: newId, ...acces } });
    toastOk(`${draft.name.trim()} ajouté au parc.`);
    void navigate({ to: "/patrimoines" });
  };

  const etapeSuivante = () => {
    if (tab === "info" && !validerEtape1()) return;
    const next = Math.min(LF_TABS.length - 1, tabIndex + 1);
    setMaxStep((m) => Math.max(m, next));
    setTab(LF_TABS[next]?.[0] ?? "info");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const etapePrecedente = () => {
    const prev = Math.max(0, tabIndex - 1);
    setTab(LF_TABS[prev]?.[0] ?? "info");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const sauverImmeuble = (data: {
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
  }) => {
    const immId = data.id ?? idNouveau("imm");
    const adresseComplete = formatAdresseComplete(data.adr, data.cp, data.ville);
    sauverImmeubleMeta(immId, {
      cp: data.cp,
      ville: data.ville,
      etages: data.etages,
      digi: data.digi,
      syndic: data.syndic,
      asc: data.asc,
    });
    poserCollection("immeubles", (liste) => {
      if (data.id) {
        return liste.map((i) =>
          i.id === immId
            ? {
                ...i,
                nom: data.nom,
                adresse: adresseComplete,
                logements: data.bienIds.length,
              }
            : i,
        );
      }
      return [
        {
          id: immId,
          nom: data.nom,
          proprietaire: gerantNom,
          initiales: initialesDe(data.nom),
          adresse: adresseComplete,
          statut: "actif" as const,
          logements: data.bienIds.length,
        },
        ...liste,
      ];
    });
    poserCollection("biens", (liste) =>
      liste.map((b) => {
        if (data.bienIds.includes(b.id)) {
          return {
            ...b,
            immeubleId: immId,
            ...(data.appliquerAdresse ? { adresse: adresseComplete } : {}),
          };
        }
        if (b.immeubleId === immId) {
          return { ...b, immeubleId: null };
        }
        return b;
      }),
    );
    patch({
      imm: immId,
      ...(data.appliquerAdresse ? { adr: data.adr, cp: data.cp, ville: data.ville } : {}),
    });
    setImmModalOuvert(false);
    setImmEdite(null);
    toastOk(data.id ? `${data.nom} enregistré.` : `${data.nom} créé et rattaché à ce logement.`);
  };

  const supprimerImmeuble = (id: string) => {
    poserCollection("immeubles", (liste) => liste.filter((i) => i.id !== id));
    poserCollection("biens", (liste) =>
      liste.map((b) => (b.immeubleId === id ? { ...b, immeubleId: null } : b)),
    );
    if (draft.imm === id) patch({ imm: "" });
    setImmModalOuvert(false);
    setImmEdite(null);
    toastOk("Immeuble supprimé, logements conservés.");
  };

  const importerCsv = async (fichier: File) => {
    const { lignes, ignorees } = importerAnnonces(await fichier.text());
    let ajoutees = 0;
    for (const ligne of lignes) {
      if (session.biens.some((b) => b.nom.toLowerCase() === ligne.nom.toLowerCase())) continue;
      const fiche = ficheDepuisOccupation(ligne.type, ligne.occupation);
      ajouterBien({
        id: idNouveau("bien"),
        nom: ligne.nom,
        baseNuit: 100,
        typologie: fiche.typologie,
        statut: fiche.statut,
        meuble: fiche.meuble,
        note: ligne.note,
        initiales: initialesDe(ligne.nom),
        ...(ligne.adresse ? { adresse: ligne.adresse } : {}),
      });
      ajoutees += 1;
    }
    toastOk(
      `${ajoutees} annonce${ajoutees > 1 ? "s" : ""} importée${ajoutees > 1 ? "s" : ""}${ignorees ? `, ${ignorees} ligne${ignorees > 1 ? "s" : ""} ignorée${ignorees > 1 ? "s" : ""}` : ""}.`,
    );
  };

  const updatePiece = (index: number, maj: Partial<PieceMaquette>) => {
    setDraft((d) => ({
      ...d,
      compo: d.compo.map((p, i) => (i === index ? { ...p, ...maj } : p)),
    }));
  };

  // Photos groupées par section
  const photoGroups = useMemo(() => {
    const G: { lab: string; notable: boolean; it: [LieuDraft["photos"][number], number][] }[] = [];
    draft.photos.forEach((p, i) => {
      const lb = (p.lab || "").trim() || "Sans nom";
      let g = G.find((x) => x.lab === lb);
      if (!g) {
        g = { lab: lb, notable: false, it: [] };
        G.push(g);
      }
      g.it.push([p, i]);
    });
    draft.secs.forEach((s) => {
      if (!G.find((g) => g.lab === s.nom)) {
        G.push({ lab: s.nom, notable: s.notable, it: [] });
      }
    });
    G.forEach((g) => {
      const s = draft.secs.find((x) => x.nom === g.lab);
      if (s) g.notable = s.notable;
    });
    return G;
  }, [draft.photos, draft.secs]);

  const sugSections = SUG_SECTIONS.filter((s) => !photoGroups.some((g) => g.lab === s));

  const ajouterPhotos = (room: string, files: FileList | null) => {
    if (!files || !files.length) return;
    Array.from(files).forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = () => {
        const url = typeof reader.result === "string" ? reader.result : undefined;
        setDraft((d) => ({
          ...d,
          photos: [
            ...d.photos,
            {
              lab: room,
              nom: file.name.replace(/\.[^.]+$/, ""),
              ...(url ? { url } : {}),
              g: PHG[(d.photos.length + idx) % PHG.length] ?? PHG[0]!,
            },
          ],
        }));
      };
      reader.readAsDataURL(file);
    });
  };

  const immeubleActuel = session.immeubles.find((i) => i.id === draft.imm) ?? null;
  const immeubleMeta = immeubleActuel ? lireImmeublesMeta()[immeubleActuel.id] : undefined;
  const autresLogementsImm = immeubleActuel
    ? session.biens.filter((b) => b.immeubleId === immeubleActuel.id && b.id !== lieuId)
    : [];

  return (
    <div className="hucasa-lieu">
      {/* En-tête (.pagehead) */}
      <div className="pagehead">
        <div>
          <button
            type="button"
            className="link"
            style={{ padding: 0, marginBottom: 4 }}
            onClick={() => void navigate({ to: "/patrimoines" })}
          >
            ← Patrimoine
          </button>
          <h1>
            Patrimoine -{" "}
            {lieuId ? `Fiche logement · ${bienExistant?.nom ?? draft.name}` : "Ajouter un lieu"}
          </h1>
          <p>Tous les lieux et les immeubles.</p>
        </div>

        <div className="row" style={{ margin: 0 }}>
          <button type="button" className="btn sm" onClick={() => setMpOuvert(true)}>
            <Search className="size-4" aria-hidden="true" />
            Voir l’annonce sur la Market Place
          </button>
          <button
            type="button"
            className="btn sm ghost"
            onClick={() => {
              setImmEdite(null);
              setImmModalOuvert(true);
            }}
          >
            + Créer un immeuble
          </button>
          <button type="button" className="btn sm ghost" onClick={() => setImpOuvert(true)}>
            <Upload className="size-4" aria-hidden="true" />
            Importer
          </button>
        </div>
      </div>

      {/* Stepper 5 étapes (création) ou Onglets (édition) */}
      {lieuId ? (
        <div className="tabs" role="tablist">
          {LF_TABS.map(([k, titre]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              className={`tab ${tab === k ? "on" : ""}`}
              onClick={() => setTab(k)}
            >
              {titre}
            </button>
          ))}
        </div>
      ) : (
        <ol className="lfst" aria-label="Étapes de création">
          {LF_TABS.map(([k, titre], i) => {
            const mx = Math.max(maxStep, tabIndex);
            const isCur = i === tabIndex;
            const isDone = i < tabIndex || (i <= mx && !isCur);
            return (
              <li key={k} className={`${isDone ? "done" : ""} ${isCur ? "cur" : ""}`}>
                <button type="button" disabled={i > mx} onClick={() => setTab(k)}>
                  <span>{isDone ? "✓" : i + 1}</span>
                  <b>{titre}</b>
                  <small>
                    {isCur ? `Étape ${i + 1} sur ${LF_TABS.length}` : i <= mx ? "Modifier" : ""}
                  </small>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {/* Corps du formulaire (.lform) */}
      <div className="lform">
        {/* ================= ÉTAPE 1 : INFORMATIONS GÉNÉRALES ================= */}
        {tab === "info" ? (
          <>
            {!lieuId ? (
              <div className="lc dupc">
                <div>
                  <b>Partir d’un logement existant</b>
                  <p className="mute" style={{ margin: "2px 0 0", fontSize: 13 }}>
                    Dupliquez une annonce pour reprendre tous ses paramètres (composition,
                    équipements, bail, saisonnier, photos), puis modifiez ce qui change.
                  </p>
                </div>
                <div className="row" style={{ margin: 0 }}>
                  <select
                    aria-label="Logement à dupliquer"
                    value={srcDup}
                    onChange={(e) => setSrcDup(e.target.value)}
                  >
                    <option value="">
                      {session.biens.length === 0
                        ? "Aucun logement existant"
                        : "Choisir un logement…"}
                    </option>
                    {session.biens.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.nom}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn sm"
                    disabled={session.biens.length === 0}
                    onClick={dupliquerLogement}
                  >
                    Dupliquer
                  </button>
                </div>
              </div>
            ) : null}

            {/* Nom */}
            <div className="lc">
              <label className="lab" htmlFor="lf-name">
                Nom du lieu / logement - ce nom sera public
              </label>
              <input
                id="lf-name"
                value={draft.name}
                onChange={(e) => patch({ name: e.target.value })}
                placeholder="ex. Colette"
              />
              {errName ? <div className="err">{errName}</div> : null}
            </div>

            {/* Type */}
            <div className="lc" style={{ maxWidth: 640 }}>
              <label className="lab" htmlFor="lf-kind">
                Type
              </label>
              <div className="row" style={{ margin: 0 }}>
                <select
                  id="lf-kind"
                  value={draft.kind}
                  onChange={(e) => patch({ kind: e.target.value })}
                >
                  {TYPES_MAQUETTE.map(([groupe, items]) => (
                    <optgroup key={groupe} label={groupe}>
                      {items.map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {draft.kind === "Appartement" ? (
                  <select
                    aria-label="Typologie"
                    value={draft.typo}
                    onChange={(e) => patch({ typo: e.target.value })}
                  >
                    {["T1", "T2", "T3", "T4", "T5", "T6 et plus"].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                ) : null}
                {immeubleActuel ? (
                  <span className="mute" style={{ fontSize: 13 }}>
                    Immeuble : {immeubleActuel.nom}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Adresse */}
            <div className="lc">
              <label className="lab" htmlFor="lf-as">
                Adresse
              </label>
              <div className="adrg">
                <div>
                  <input
                    id="lf-as"
                    className="lf-as"
                    value={adrSearch}
                    onChange={(e) => setAdrSearch(e.target.value)}
                    onBlur={() => {
                      if (!adrSearch.trim()) return;
                      const parsed = parseAdresseComplete(adrSearch);
                      if (parsed.cp) {
                        patch({ adr: parsed.adr, cp: parsed.cp, ville: parsed.ville });
                      } else {
                        patch({ adr: adrSearch.trim() });
                      }
                    }}
                    placeholder="Veuillez saisir l’adresse du logement (ex. 4 rue Frochot, 75009 Paris)"
                    aria-label="Rechercher une adresse"
                  />
                  <div className="row" style={{ margin: "8px 0 0" }}>
                    <input
                      value={draft.adr}
                      onChange={(e) => patch({ adr: e.target.value })}
                      placeholder="N° et rue"
                      aria-label="Rue"
                      style={{ flex: 2 }}
                    />
                    <label className="lmini">
                      Ville
                      <input
                        value={draft.ville}
                        onChange={(e) => patch({ ville: e.target.value })}
                        aria-label="Ville"
                      />
                    </label>
                    <label className="lmini">
                      CP
                      <input
                        value={draft.cp}
                        onChange={(e) => patch({ cp: e.target.value })}
                        aria-label="Code postal"
                        style={{ width: 90 }}
                      />
                    </label>
                  </div>
                  <div className="row" style={{ margin: "8px 0 0" }}>
                    <label className="lmini">
                      Étage
                      <input
                        type="number"
                        value={draft.etage}
                        onChange={(e) => patch({ etage: Number(e.target.value) || 0 })}
                        aria-label="Étage"
                        style={{ width: 70 }}
                      />
                    </label>
                    <label className="lmini">
                      Numéro de porte
                      <input
                        value={draft.porte}
                        onChange={(e) => patch({ porte: e.target.value })}
                        aria-label="Numéro de porte"
                        style={{ width: 90 }}
                      />
                    </label>
                    <label className="lmini" style={{ flex: 1 }}>
                      Autre
                      <input
                        value={draft.autre}
                        onChange={(e) => patch({ autre: e.target.value })}
                        placeholder="Bâtiment, escalier, digicode…"
                        aria-label="Autre"
                      />
                    </label>
                    <label className="lmini lck">
                      <input
                        type="checkbox"
                        checked={draft.asc}
                        onChange={(e) => patch({ asc: e.target.checked })}
                      />
                      Ascenseur
                    </label>
                  </div>
                </div>
                <button
                  type="button"
                  className="pin"
                  aria-label="Localiser l’adresse"
                  title="Localiser l’adresse"
                  onClick={() => {
                    if (!draft.adr.trim()) {
                      toastErreur("Saisissez d’abord une adresse.");
                      return;
                    }
                    toastOk(
                      `Adresse localisée : ${formatAdresseComplete(draft.adr, draft.cp, draft.ville)}.`,
                    );
                  }}
                >
                  <MapPin aria-hidden="true" />
                </button>
              </div>
              {errAdr ? <div className="err">{errAdr}</div> : null}
            </div>

            {/* Détention du bien / Propriétaire */}
            <div className="lc">
              <div className="lab">Détention du bien</div>
              <div className="row" style={{ margin: 0, gap: 22, flexWrap: "wrap" }}>
                <label className="lmini lck">
                  <input
                    type="radio"
                    name="lfgest"
                    checked={draft.gest !== "propre"}
                    onChange={() => {
                      setNewOwner(false);
                      patch({ gest: "mandat" });
                    }}
                  />
                  En gestion pour un propriétaire (mandat {societeNom})
                </label>
                <label className="lmini lck">
                  <input
                    type="radio"
                    name="lfgest"
                    checked={draft.gest === "propre"}
                    onChange={() => {
                      setNewOwner(false);
                      patch({ gest: "propre", prop: [gerantNom, "", auth?.email || ""] });
                    }}
                  />
                  Bien en propre ({gerantNom} · {societeNom})
                </label>
              </div>

              {draft.gest === "propre" ? (
                <p className="note">
                  Ce logement vous appartient : pas de contrat de gestion, pas de commission ni de
                  facture propriétaire. Les revenus apparaissent dans l’analyse sans honoraires.
                </p>
              ) : (
                <>
                  <label className="lab" htmlFor="lf-ow" style={{ marginTop: 12 }}>
                    Propriétaire
                  </label>
                  <div className="row" style={{ margin: 0, gap: 10, alignItems: "center" }}>
                    <select
                      id="lf-ow"
                      style={{ minWidth: 280 }}
                      value={showNewOwner ? "__new" : draft.prop[0]}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === "__new") {
                          setNewOwner(true);
                          patch({ prop: ["", "", ""] });
                        } else {
                          setNewOwner(false);
                          const o = owners.find((x) => x.nom === v);
                          patch({ prop: o ? [o.nom, o.tel, o.email] : ["", "", ""] });
                        }
                      }}
                    >
                      <option value="">Choisir un propriétaire…</option>
                      {owners.map((o) => (
                        <option key={o.nom} value={o.nom}>
                          {o.nom}
                          {o.count ? ` · ${o.count} bien${o.count > 1 ? "s" : ""}` : ""}
                        </option>
                      ))}
                      <option value="__new">+ Nouveau propriétaire</option>
                    </select>
                    {curOwner && !showNewOwner ? (
                      <span className="mute" style={{ fontSize: 13 }}>
                        {curOwner.tel || "—"} · {curOwner.email || "—"}
                      </span>
                    ) : null}
                  </div>
                  {showNewOwner ? (
                    <>
                      <div className="row" style={{ margin: "10px 0 0" }}>
                        <input
                          value={draft.prop[0]}
                          onChange={(e) =>
                            patch({ prop: [e.target.value, draft.prop[1], draft.prop[2]] })
                          }
                          placeholder="Nom, prénom ou société"
                          style={{ flex: 1 }}
                        />
                        <input
                          value={draft.prop[1]}
                          onChange={(e) =>
                            patch({ prop: [draft.prop[0], e.target.value, draft.prop[2]] })
                          }
                          placeholder="Téléphone"
                          aria-label="Téléphone du propriétaire"
                        />
                        <input
                          value={draft.prop[2]}
                          onChange={(e) =>
                            patch({ prop: [draft.prop[0], draft.prop[1], e.target.value] })
                          }
                          placeholder="E-mail"
                          aria-label="E-mail du propriétaire"
                          style={{ flex: 1 }}
                        />
                      </div>
                      <p className="note">
                        Une fiche propriétaire est créée à l’enregistrement du logement ; il recevra
                        ses identifiants par e-mail.
                      </p>
                    </>
                  ) : null}
                  {errProp ? <div className="err">{errProp}</div> : null}
                </>
              )}
            </div>

            {/* DPE */}
            <div className="lc">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <label className="lab" htmlFor="lf-dpe">
                  Numéro DPE · optionnel
                </label>
                <button
                  type="button"
                  className="hlp"
                  aria-expanded={Boolean(helpOpen["dpe"])}
                  aria-label="Aide"
                  onClick={() => toggleHelp("dpe")}
                >
                  ?
                </button>
                {helpOpen["dpe"] ? (
                  <div className="hbox">
                    Le diagnostic de performance énergétique est remis au locataire avec le bail. Sa
                    classe énergie (A à G) apparaît sur l’annonce. Les logements classés G ne
                    peuvent plus être proposés à la location longue durée.
                  </div>
                ) : null}
              </div>
              <div className="row" style={{ margin: 0 }}>
                <input
                  id="lf-dpe"
                  value={draft.dpe}
                  onChange={(e) => patch({ dpe: e.target.value })}
                  placeholder="ex. 2306E0123456Z"
                  style={{ maxWidth: 320 }}
                />
                <select
                  aria-label="Classe énergie"
                  value={draft.dpeC}
                  onChange={(e) => patch({ dpeC: e.target.value })}
                >
                  <option value="">Classe énergie</option>
                  {["A", "B", "C", "D", "E", "F", "G"].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn sm"
                  disabled={dpeBusy}
                  onClick={() => void rechercherDpe()}
                >
                  <Search className="size-3.5" aria-hidden="true" />
                  {dpeBusy ? "Recherche…" : "Rechercher sur l’observatoire ADEME"}
                </button>
              </div>
              {draft.dpeInfo ? (
                <div className="dpec">
                  <span className="dpel" style={{ background: DPEC[draft.dpeInfo.etq] || "#999" }}>
                    {draft.dpeInfo.etq}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b>
                      DPE {draft.dpeInfo.num} · classe {draft.dpeInfo.etq}
                      {draft.dpeInfo.ges ? ` · GES ${draft.dpeInfo.ges}` : ""}
                    </b>
                    <small>
                      Établi le {draft.dpeInfo.etab} · valide jusqu’au {draft.dpeInfo.fin} ·{" "}
                      {draft.dpeInfo.match.ok ? (
                        <span style={{ color: "#1d6630" }}>adresse concordante ✓</span>
                      ) : (
                        <span style={{ color: "#b3271a" }}>adresse à vérifier ⚠</span>
                      )}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="btn sm ghost"
                    onClick={() => setDpeRecapOuvert(true)}
                  >
                    Voir le récapitulatif
                  </button>
                </div>
              ) : null}
            </div>

            {/* Données du bien */}
            <div className="lc">
              <div className="lab">Données du bien</div>
              <div className="row" style={{ margin: 0, gap: 18 }}>
                <div className="nbx">
                  <label htmlFor="nbx-surf">Surface totale (m²)</label>
                  <div>
                    <span>m²</span>
                    <input
                      id="nbx-surf"
                      type="number"
                      value={draft.surf}
                      onChange={(e) => patch({ surf: Number(e.target.value) || 0 })}
                    />
                  </div>
                </div>
                <div className="nbx">
                  <label htmlFor="nbx-pieces">Nombre de pièces</label>
                  <div>
                    <span>Pi.</span>
                    <input
                      id="nbx-pieces"
                      type="number"
                      value={draft.pieces}
                      onChange={(e) => patch({ pieces: Number(e.target.value) || 0 })}
                    />
                  </div>
                </div>
                <div className="nbx">
                  <label htmlFor="nbx-etages">Nombre d’étages</label>
                  <div>
                    <span>Ét.</span>
                    <input
                      id="nbx-etages"
                      type="number"
                      value={draft.etages}
                      onChange={(e) => patch({ etages: Number(e.target.value) || 0 })}
                    />
                  </div>
                </div>
                <div className="nbx">
                  <label htmlFor="nbx-annee">Année de construction</label>
                  <div>
                    <span>An.</span>
                    <input
                      id="nbx-annee"
                      type="number"
                      value={draft.annee}
                      onChange={(e) => patch({ annee: e.target.value })}
                    />
                  </div>
                </div>
                <div className="nbx">
                  <label htmlFor="nbx-cap">Nombre d’occupants max.</label>
                  <div>
                    <span>Nbr</span>
                    <input
                      id="nbx-cap"
                      type="number"
                      value={draft.cap}
                      onChange={(e) => patch({ cap: Number(e.target.value) || 0 })}
                    />
                  </div>
                </div>
              </div>
              <p className="note" style={{ margin: "8px 0 0" }}>
                Couchages déclarés dans la composition : {cap} personne{cap > 1 ? "s" : ""}
                {cap < Number(draft.cap) ? (
                  <>
                    {" "}
                    · <b style={{ color: "var(--red)" }}>inférieur au nombre d’occupants max.</b>
                  </>
                ) : null}
              </p>
            </div>

            {/* Wi-Fi */}
            <div className="two">
              <div className="lc">
                <label className="lab" htmlFor="lf-w">
                  Nom du Wi-Fi
                </label>
                <input
                  id="lf-w"
                  value={draft.wifi}
                  onChange={(e) => patch({ wifi: e.target.value })}
                  style={{ width: "100%" }}
                />
              </div>
              <div className="lc">
                <label className="lab" htmlFor="lf-wc">
                  Code du Wi-Fi
                </label>
                <input
                  id="lf-wc"
                  value={draft.wifiCode}
                  onChange={(e) => patch({ wifiCode: e.target.value })}
                  style={{ width: "100%" }}
                />
              </div>
            </div>

            {/* Composition du logement */}
            <div className="lc">
              <div className="lab">Composition du logement</div>
              <div className="compo">
                {draft.compo.map((p, i) => {
                  const hasBed = PKBED.includes(p.k);
                  const isPark = p.k === "Stationnement";
                  return (
                    <div key={i} className="pc2">
                      <div className="pch">
                        <select
                          aria-label="Type de pièce"
                          value={p.k}
                          onChange={(e) => updatePiece(i, { k: e.target.value })}
                        >
                          {PK.map((k) => (
                            <option key={k} value={k}>
                              {k}
                            </option>
                          ))}
                        </select>
                        <span className="mute">-</span>
                        <input
                          value={p.info}
                          onChange={(e) => updatePiece(i, { info: e.target.value })}
                          placeholder="Ajouter nom ou information"
                          aria-label="Nom ou information"
                        />
                        <button
                          type="button"
                          className="x2"
                          aria-label="Supprimer la pièce"
                          onClick={() =>
                            patch({ compo: draft.compo.filter((_, idx) => idx !== i) })
                          }
                        >
                          ×
                        </button>
                      </div>

                      {hasBed ? (
                        <>
                          <div className="flab">Type de lit</div>
                          <div className="bedr">
                            <select
                              aria-label="Type de lit"
                              value={p.bed || ""}
                              onChange={(e) => updatePiece(i, { bed: e.target.value })}
                            >
                              <option value="">Aucun couchage</option>
                              {BT.map(([k, lab]) => (
                                <option key={k} value={k}>
                                  {lab}
                                </option>
                              ))}
                            </select>
                            {p.bed ? (
                              <span className="bprev">
                                <span>1</span>
                                <BedSvg bedKey={p.bed} />
                              </span>
                            ) : null}
                          </div>

                          <div className="flab">ou, configuration hôtel</div>
                          <div className="bedr">
                            <select
                              aria-label="Configuration deux lits simples"
                              value={p.alt || ""}
                              onChange={(e) => updatePiece(i, { alt: e.target.value })}
                            >
                              {TWIN.map(([k, lab]) => (
                                <option key={k} value={k}>
                                  {lab}
                                </option>
                              ))}
                            </select>
                            {p.alt ? (
                              <span className="bprev">
                                <span>2</span>
                                <BedSvg bedKey={p.alt} />
                                <em>+</em>
                                <BedSvg bedKey={p.alt} />
                              </span>
                            ) : null}
                          </div>
                          {p.bed && p.alt ? (
                            <small className="mute">
                              Le résident choisit la configuration au check-in.
                            </small>
                          ) : null}
                        </>
                      ) : isPark ? (
                        <>
                          <div className="flab">Type de service</div>
                          <div className="bedr">
                            <select
                              aria-label="Type de service"
                              value={p.svc || PARK[3]}
                              onChange={(e) => updatePiece(i, { svc: e.target.value })}
                            >
                              {PARK.map((x) => (
                                <option key={x} value={x}>
                                  {x}
                                </option>
                              ))}
                            </select>
                            <span className="pkic" aria-hidden="true">
                              <Car />
                            </span>
                          </div>
                        </>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                className="btn wide"
                onClick={() =>
                  patch({
                    compo: [...draft.compo, { k: "Chambre", info: "", bed: "d140", alt: "" }],
                  })
                }
              >
                + Ajouter élément
              </button>
            </div>

            {/* Organisation des lits par défaut */}
            <div className="lc">
              <div className="lab">Organisation des lits par défaut</div>
              <p className="note" style={{ margin: "0 0 8px" }}>
                Appliquée à la création des missions de ménage et tant que l’occupant n’a pas fait
                son check-in. Il peut ensuite la modifier, et vous aussi depuis la réservation.
              </p>
              {bedOpts.length === 0 ? (
                <p className="mute">Ajoutez des couchages dans la composition du logement.</p>
              ) : (
                <div className="bcfg">
                  {bedOpts.map(([room, opts], i) => {
                    const sel = Math.min(opts.length - 1, draft.bedDef[i] ?? 0);
                    const ks = (opts[sel] ?? opts[0])?.[1] ?? [];
                    const preps = ks.filter(
                      (_, j) => !draft.bedOffDef.includes(`${i}-${j}`),
                    ).length;
                    return (
                      <div key={i} className="broom">
                        <div className="brh">
                          <b>{room}</b>
                          <small>
                            {preps}/{ks.length} lit{ks.length > 1 ? "s" : ""} préparé
                            {ks.length > 1 ? "s" : ""} par défaut
                          </small>
                        </div>
                        {opts.length > 1 ? (
                          <div className="bopts">
                            {opts.map((o, j) => (
                              <button
                                key={j}
                                type="button"
                                className={`bopt ${j === sel ? "on" : ""}`}
                                onClick={() => {
                                  const nextDef = [...draft.bedDef];
                                  nextDef[i] = j;
                                  patch({
                                    bedDef: nextDef,
                                    bedOffDef: draft.bedOffDef.filter(
                                      (k) => !k.startsWith(`${i}-`),
                                    ),
                                  });
                                }}
                              >
                                {o[1].map((bk, idx) => (
                                  <MiniBedSvg key={idx} bedKey={bk} />
                                ))}
                                {o[0]}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <small className="mute">{opts[0]?.[0]}</small>
                        )}
                        <div className="bsel">
                          {ks.map((bk, j) => {
                            const key = `${i}-${j}`;
                            const isOff = draft.bedOffDef.includes(key);
                            return (
                              <label key={key} className={`bchk ${isOff ? "off" : ""}`}>
                                <BedSvg bedKey={bk} />
                                <span>
                                  <input
                                    type="checkbox"
                                    checked={!isOff}
                                    onChange={(e) => {
                                      patch({
                                        bedOffDef: e.target.checked
                                          ? draft.bedOffDef.filter((x) => x !== key)
                                          : [...draft.bedOffDef, key],
                                      });
                                    }}
                                  />
                                  {isOff ? "Non préparé" : "Préparé"}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Équipements */}
            <div className="lc">
              <div className="lab">Équipements</div>
              <p style={{ margin: "0 0 8px", fontSize: 14 }}>
                Sélectionnez les équipements présents dans le logement :
              </p>
              <div className="eqs">
                {[
                  ...EQ_MAQUETTE.map((e) => e[0]),
                  ...draft.equip.filter((k) => !EQ_MAQUETTE.some((e) => e[0] === k)),
                ].map((k) => {
                  const found = EQ_MAQUETTE.find((e) => e[0] === k);
                  const actif = draft.equip.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      className={`eq ${actif ? "on" : ""}`}
                      aria-pressed={actif}
                      onClick={() =>
                        patch({
                          equip: actif ? draft.equip.filter((x) => x !== k) : [...draft.equip, k],
                        })
                      }
                    >
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        dangerouslySetInnerHTML={{
                          __html: found ? found[2] : '<circle cx="12" cy="12" r="4"/>',
                        }}
                      />
                      <span>{found ? found[1] : k}</span>
                    </button>
                  );
                })}
              </div>
              <div className="row" style={{ margin: "10px 0 0" }}>
                <input
                  value={eqAutre}
                  onChange={(e) => setEqAutre(e.target.value)}
                  placeholder="Autre équipement (ex. Barbecue)"
                  aria-label="Autre équipement"
                  style={{ maxWidth: 300 }}
                />
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    const v = eqAutre.trim();
                    if (!v) return;
                    if (!draft.equip.includes(v)) patch({ equip: [...draft.equip, v] });
                    setEqAutre("");
                  }}
                >
                  + Ajouter élément
                </button>
              </div>
            </div>

            {/* Description */}
            <div className="lc">
              <label className="lab" htmlFor="lf-desc">
                Description
              </label>
              <textarea
                id="lf-desc"
                rows={6}
                value={draft.desc}
                onChange={(e) => patch({ desc: e.target.value })}
                placeholder="Décrivez le logement tel qu’il apparaîtra sur l’annonce"
              />
            </div>

            {/* Règlement intérieur */}
            <div className="lc">
              <div className="lab">Règlement intérieur</div>
              <div className="lgrid2">
                <div>
                  <div className="chips2">
                    {draft.regles.length === 0 ? (
                      <span className="mute">Aucune règle.</span>
                    ) : (
                      draft.regles.map((r, i) => (
                        <span key={i} className="tagx">
                          {r}
                          <button
                            type="button"
                            aria-label={`Retirer ${r}`}
                            onClick={() =>
                              patch({ regles: draft.regles.filter((_, idx) => idx !== i) })
                            }
                          >
                            ×
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                  <div className="row" style={{ margin: "10px 0 0" }}>
                    <select
                      aria-label="Règle"
                      value={ruleSel}
                      onChange={(e) => setRuleSel(e.target.value)}
                    >
                      {RULES_MAQUETTE.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <input
                      value={ruleAutre}
                      onChange={(e) => setRuleAutre(e.target.value)}
                      placeholder="Si « Autre » : précisez"
                      aria-label="Autre règle"
                      style={{ maxWidth: 240 }}
                    />
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => {
                        const v = ruleSel === "Autre…" ? ruleAutre.trim() : ruleSel;
                        if (!v) return;
                        if (!draft.regles.includes(v)) patch({ regles: [...draft.regles, v] });
                        setRuleAutre("");
                      }}
                    >
                      + Ajouter élément
                    </button>
                  </div>
                </div>
                <div>
                  <div className="chips2">
                    {draft.rdocs.map((doc, i) => (
                      <span key={i} className="tagx">
                        <FileText className="size-3.5" aria-hidden="true" />
                        {doc}
                        <button
                          type="button"
                          aria-label={`Retirer ${doc}`}
                          onClick={() =>
                            patch({ rdocs: draft.rdocs.filter((_, idx) => idx !== i) })
                          }
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <label
                    className="btn sm"
                    style={{ marginTop: 10, display: "inline-flex", cursor: "pointer" }}
                  >
                    + Ajouter document
                    <input
                      type="file"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f) patch({ rdocs: [...draft.rdocs, f.name] });
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Visualiser l'annonce */}
            <div className="lc">
              <div className="lab">
                Visualiser l’annonce telle qu’elle apparaîtra dans la Market Place
              </div>
              <button type="button" className="btn" onClick={() => setMpOuvert(true)}>
                Visualiser
              </button>
            </div>
          </>
        ) : null}

        {/* ================= ÉTAPE 2 : BAIL ================= */}
        {tab === "bail" ? (
          <>
            <div className="lc">
              <div className="lab">Paramétrage des tarifs</div>
              <div className="row" style={{ margin: 0, gap: 18, alignItems: "flex-end" }}>
                <label className="lmini">
                  Montant du loyer mensuel hors charges (€)
                  <input
                    type="number"
                    value={draft.loyer}
                    onChange={(e) => patch({ loyer: Number(e.target.value) || 0 })}
                    style={{ width: 110 }}
                  />
                </label>
                <label className="lmini">
                  Montant des charges (€)
                  <input
                    type="number"
                    value={draft.charges}
                    onChange={(e) => patch({ charges: Number(e.target.value) || 0 })}
                    style={{ width: 90 }}
                  />
                </label>
                <label className="lmini lck">
                  <input
                    type="checkbox"
                    checked={draft.bail.regul}
                    onChange={(e) => patchBail({ regul: e.target.checked })}
                  />
                  Régularisation des charges annuellement
                </label>
                <label className="lmini">
                  Type de loyer
                  <select
                    value={draft.tloyer}
                    onChange={(e) =>
                      patch({ tloyer: e.target.value as "Forfaitaire" | "Classique" })
                    }
                  >
                    <option value="Forfaitaire">Forfaitaire (charges comprises)</option>
                    <option value="Classique">Classique (loyer + charges)</option>
                  </select>
                </label>
              </div>
              <p className="note" style={{ margin: "8px 0 0" }}>
                Loyer charges comprises :{" "}
                <b>{eur((Number(draft.loyer) || 0) + (Number(draft.charges) || 0))}</b> / mois
              </p>
            </div>

            <div className="lc">
              <label className="lab" htmlFor="lf-ct">
                Paramétrage des charges ·{" "}
                {draft.tloyer === "Classique"
                  ? "loyer + charges (provisions régularisées)"
                  : "loyer forfaitaire"}
              </label>
              <p className="mute" style={{ fontSize: 13, margin: "2px 0 8px" }}>
                Cochez les charges{" "}
                {chgMode(draft) === "F"
                  ? "comprises dans le loyer forfaitaire"
                  : "récupérables provisionnées"}{" "}
                : elles sont reprises automatiquement dans le bail.
              </p>
              <div className="chgl">
                {CHG_MAQUETTE.map(([k, n]) => {
                  const sel = chgSel(draft);
                  const on = sel.includes(k);
                  return (
                    <label key={k} className={"chgi" + (on ? " on" : "")}>
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => {
                          const next = on ? sel.filter((x) => x !== k) : [...sel, k];
                          const txt = chgText(draft, next);
                          patchBail(
                            chgMode(draft) === "C"
                              ? { chgC: next, txtC: txt }
                              : { chgF: next, txt },
                          );
                        }}
                      />{" "}
                      {n}
                    </label>
                  );
                })}
                {(draft.bail.chgX ?? []).map((x, i) => (
                  <span key={x + i} className="chgi on chgx">
                    ✓ {x}
                    <button
                      type="button"
                      aria-label={"Retirer " + x}
                      onClick={() => {
                        const chgX = (draft.bail.chgX ?? []).filter((_, j) => j !== i);
                        const txt = chgText(draft, chgSel(draft), chgX);
                        patchBail(chgMode(draft) === "C" ? { chgX, txtC: txt } : { chgX, txt });
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="row chga" style={{ margin: "8px 0 10px", gap: 8 }}>
                <input
                  className="ctrl"
                  id="lf-chgx"
                  value={chgAutre}
                  onChange={(e) => setChgAutre(e.target.value)}
                  placeholder="Autre charge (ex. entretien de la piscine, eau de la terrasse…)"
                  style={{ flex: 1, minWidth: 240 }}
                />
                <button
                  type="button"
                  className="btn sm ghost"
                  onClick={() => {
                    const v = chgAutre.trim();
                    if (!v) {
                      document.getElementById("lf-chgx")?.focus();
                      return;
                    }
                    const chgX = [...(draft.bail.chgX ?? []), v];
                    const txt = chgText(draft, chgSel(draft), chgX);
                    patchBail(chgMode(draft) === "C" ? { chgX, txtC: txt } : { chgX, txt });
                    setChgAutre("");
                    toastOk("Charge ajoutée : " + v);
                  }}
                >
                  + Ajouter la charge
                </button>
              </div>
            </div>

            <div className="lc">
              <label className="lab" htmlFor="lf-dep">
                Garantie
              </label>
              <label className="lmini">
                Montant du dépôt de garantie (€)
                <input
                  id="lf-dep"
                  type="number"
                  value={draft.bail.depot}
                  onChange={(e) => patchBail({ depot: Number(e.target.value) || 0 })}
                  style={{ width: 110 }}
                />
              </label>
            </div>

            <div className="lc">
              <div className="lab">Types de bail disponibles</div>
              <p style={{ margin: "0 0 8px", fontSize: 14 }}>
                Sélectionnez les baux proposés pour ce logement :
              </p>
              <div className="eqs">
                {BAUX_MAQUETTE.map(([k, nom, dur, svg]) => {
                  const actif = draft.bail.baux.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      className={`eq big ${actif ? "on" : ""}`}
                      aria-pressed={actif}
                      onClick={() =>
                        patchBail({
                          baux: actif
                            ? draft.bail.baux.filter((x) => x !== k)
                            : [...draft.bail.baux, k],
                        })
                      }
                    >
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        dangerouslySetInnerHTML={{ __html: svg }}
                      />
                      <span>{nom}</span>
                      <small>{dur}</small>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lc">
              <div className="lab">Missions automatiques</div>
              <label className="lmini lck" style={{ marginBottom: 6 }}>
                <input
                  type="checkbox"
                  checked={draft.bail.autoCin}
                  onChange={(e) => patchBail({ autoCin: e.target.checked })}
                />
                Inscrire automatiquement le check-in au bail (entrée du locataire)
              </label>
              <br />
              <label className="lmini lck">
                <input
                  type="checkbox"
                  checked={draft.bail.autoCout}
                  onChange={(e) => patchBail({ autoCout: e.target.checked })}
                />
                Inscrire automatiquement le check-out au bail (sortie du locataire)
              </label>
              <div className="row" style={{ margin: "10px 0 0", gap: 18, flexWrap: "wrap" }}>
                <span className="lmini">
                  Période d’intervention entrée
                  <span className="row" style={{ margin: 0, gap: 6 }}>
                    <input
                      type="time"
                      aria-label="Entrée de"
                      value={draft.bail.cinFrom}
                      onChange={(e) => patchBail({ cinFrom: e.target.value })}
                      style={{ width: 135 }}
                    />{" "}
                    à{" "}
                    <input
                      type="time"
                      aria-label="Entrée à"
                      value={draft.bail.cinTo}
                      onChange={(e) => patchBail({ cinTo: e.target.value })}
                      style={{ width: 135 }}
                    />
                  </span>
                </span>
                <span className="lmini">
                  Période d’intervention sortie
                  <span className="row" style={{ margin: 0, gap: 6 }}>
                    <input
                      type="time"
                      aria-label="Sortie de"
                      value={draft.bail.coutFrom}
                      onChange={(e) => patchBail({ coutFrom: e.target.value })}
                      style={{ width: 135 }}
                    />{" "}
                    à{" "}
                    <input
                      type="time"
                      aria-label="Sortie à"
                      value={draft.bail.coutTo}
                      onChange={(e) => patchBail({ coutTo: e.target.value })}
                      style={{ width: 135 }}
                    />
                  </span>
                </span>
              </div>
              <label className="lmini lck" style={{ marginTop: 10 }}>
                <input
                  type="checkbox"
                  checked={draft.bail.autoEdl}
                  onChange={(e) => patchBail({ autoEdl: e.target.checked })}
                />
                Réaliser l’état des lieux d’entrée et de sortie pendant ces missions
              </label>
              <p className="note" style={{ margin: "8px 0 0" }}>
                Pour chaque nouveau bail, une mission de check-in (remise des clés
                {draft.bail.autoEdl ? ", état des lieux d’entrée" : ""}) et de check-out
                (restitution des clés{draft.bail.autoEdl ? ", état des lieux de sortie" : ""}) est
                créée aux dates du bail, sur la période indiquée, puis proposée aux prestataires qui
                choisissent leur créneau.
              </p>
            </div>
          </>
        ) : null}

        {/* ================= ÉTAPE 3 : SAISONNIER ================= */}
        {tab === "sais" ? (
          <>
            <div className="lc">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <label className="lab" htmlFor="lf-mai">
                  Numéro d’enregistrement mairie, en cas de location touristique · obligatoire
                </label>
                <button
                  type="button"
                  className="hlp"
                  aria-expanded={Boolean(helpOpen["mairie"])}
                  aria-label="Aide"
                  onClick={() => toggleHelp("mairie")}
                >
                  ?
                </button>
                {helpOpen["mairie"] ? (
                  <div className="hbox">
                    <b>Le principe légal</b>
                    <br />
                    L’article L. 324-1-1 du Code du tourisme impose à toute personne qui loue un
                    meublé de tourisme de le déclarer au préalable ; dans les communes qui l’ont
                    mise en place, c’est une déclaration soumise à enregistrement, sans condition de
                    commune pour les meublés de tourisme. Le numéro obtenu doit figurer sur toute
                    annonce touristique.
                    <br />
                    <br />
                    <b>Qui est concerné</b>
                    <ul>
                      <li>
                        Les résidences secondaires et logements d’investissement proposés en meublé
                        de tourisme, ainsi que les résidences principales.
                      </li>
                      <li>
                        Les loueurs en direct comme ceux qui passent par une conciergerie ou une
                        plateforme.
                      </li>
                      <li>
                        Les hôtels classés, résidences de tourisme et chambres d’hôtes relèvent de
                        régimes distincts. Les chambres d’hôtes restent soumises à une déclaration
                        en mairie.
                      </li>
                    </ul>
                  </div>
                ) : null}
              </div>

              <input
                id="lf-mai"
                value={draft.sais.mairie}
                onChange={(e) => patchSais({ mairie: e.target.value })}
                placeholder="ex. 75103000123456"
                style={{ maxWidth: 360, width: "100%" }}
              />
              {!draft.sais.mairie.trim() ? (
                <p className="err" style={{ marginTop: 6 }}>
                  Sans ce numéro, l’annonce ne peut pas être diffusée sur les plateformes.
                </p>
              ) : null}

              <div className={`recep ${draft.sais.recep ? "ok" : ""}`}>
                <FileText className="size-5 text-[#002fa7]" aria-hidden="true" />
                <div>
                  <b>Récépissé d’inscription en mairie</b>
                  <small>
                    {draft.sais.recep
                      ? `${draft.sais.recep.file} · déposé le ${draft.sais.recep.d}`
                      : "PDF ou photo du récépissé de déclaration du meublé de tourisme (Cerfa 14004 ou téléservice de la commune). Facultatif, conseillé en cas de contrôle."}
                  </small>
                </div>
                {draft.sais.recep ? (
                  <button
                    type="button"
                    className="btn sm ghost"
                    onClick={() => patchSais({ recep: null })}
                  >
                    Retirer
                  </button>
                ) : null}
                <label
                  className={`btn sm ${draft.sais.recep ? "ghost" : ""}`}
                  style={{ cursor: "pointer" }}
                >
                  <Upload className="size-3.5" aria-hidden="true" />
                  {draft.sais.recep ? "Remplacer" : "Ajouter le récépissé"}
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) {
                        patchSais({
                          recep: {
                            file: f.name,
                            d: new Date().toLocaleDateString("fr-FR"),
                          },
                        });
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Horaires */}
            <div className="lc">
              <div className="lab">Paramétrage location saisonnière</div>
              <div className="row" style={{ margin: 0, gap: 18 }}>
                <div className="nbx">
                  <label htmlFor="sais-arr">Arrivée à partir de</label>
                  <div>
                    <span>⏱</span>
                    <input
                      id="sais-arr"
                      type="time"
                      value={draft.sais.arr}
                      onChange={(e) => patchSais({ arr: e.target.value })}
                    />
                  </div>
                </div>
                <div className="nbx">
                  <label htmlFor="sais-arrmax">Arrivée jusqu’à</label>
                  <div>
                    <span>⏱</span>
                    <input
                      id="sais-arrmax"
                      type="time"
                      value={draft.sais.arrMax}
                      onChange={(e) => patchSais({ arrMax: e.target.value })}
                    />
                  </div>
                </div>
                <div className="nbx">
                  <label htmlFor="sais-dep">Départ avant</label>
                  <div>
                    <span>⏱</span>
                    <input
                      id="sais-dep"
                      type="time"
                      value={draft.sais.dep}
                      onChange={(e) => patchSais({ dep: e.target.value })}
                    />
                  </div>
                </div>
              </div>
              <div className="hbox" style={{ margin: "10px 0 0" }}>
                ⏰ En dehors de ces horaires, l’arrivée (après {draft.sais.arrMax}) ou le départ
                (après {draft.sais.dep}) est considéré comme <b>tardif</b> (le voyageur ne peut pas
                saisir dans l’application un horaire de départ après {draft.sais.dep}, sauf en
                choisissant l’option « Départ tardif » ; l’upsell « Gardiennage de valise » lui
                permet de laisser ses bagages après son départ) : l’upsell « Arrivée tardive » (20
                €) ou « Départ tardif » (30 €) est ajouté automatiquement à la réservation dès que
                le résident indique son horaire dans l’application.
                <br />
                <b>Ne s’applique pas à l’arrivée autonome (boîte à clés)</b> : l’arrivée tardive
                reste alors gratuite ; le départ tardif reste facturé.
                {draft.sais.auto ? (
                  <>
                    <br />
                    <span style={{ color: "#1f7a55" }}>
                      Ce logement est en arrivée autonome : pas d’upsell d’arrivée tardive.
                    </span>
                  </>
                ) : null}
              </div>
            </div>

            {/* Portail voyageur */}
            <div className="lc">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <div className="lab" style={{ margin: 0 }}>
                    Portail voyageur
                  </div>
                  <p className="mute" style={{ margin: "2px 0 0", fontSize: 13 }}>
                    L’espace du voyageur dans l’application Hücasa : check-in en ligne, accès,
                    livret d’accueil et options.
                  </p>
                </div>
                <label className="lmini lck">
                  <input
                    type="checkbox"
                    checked={draft.sais.portail}
                    onChange={(e) => patchSais({ portail: e.target.checked })}
                  />
                  Activer le portail voyageur
                </label>
              </div>
              {draft.sais.portail ? (
                <div className="pvg">
                  <label className="lmini lck">
                    <input
                      type="checkbox"
                      checked={draft.sais.pvCi}
                      onChange={(e) => patchSais({ pvCi: e.target.checked })}
                    />
                    Check-in en ligne obligatoire avant l’arrivée
                  </label>
                  <label className="lmini lck">
                    <input
                      type="checkbox"
                      checked={draft.sais.pvAcc}
                      onChange={(e) => patchSais({ pvAcc: e.target.checked })}
                    />
                    Adresse, Wi-Fi et code visibles 24 h avant l’arrivée
                  </label>
                  <label className="lmini lck">
                    <input
                      type="checkbox"
                      checked={draft.sais.pvLiv}
                      onChange={(e) => patchSais({ pvLiv: e.target.checked })}
                    />
                    Livret d’accueil
                  </label>
                  <label className="lmini lck">
                    <input
                      type="checkbox"
                      checked={draft.sais.pvUps}
                      onChange={(e) => patchSais({ pvUps: e.target.checked })}
                    />
                    Proposer les upsells au check-in
                  </label>
                  <label className="lmini lck">
                    <input
                      type="checkbox"
                      checked={draft.sais.pvPay}
                      onChange={(e) => patchSais({ pvPay: e.target.checked })}
                    />
                    Paiement du solde et de la caution en ligne
                  </label>
                  <label className="lmini lck">
                    <input
                      type="checkbox"
                      checked={draft.sais.pvAct}
                      onChange={(e) => patchSais({ pvAct: e.target.checked })}
                    />
                    Réservation d’activités locales
                  </label>
                </div>
              ) : (
                <p className="note" style={{ margin: "8px 0 0" }}>
                  Portail désactivé : le voyageur reçoit seulement les messages automatiques (e-mail
                  et SMS), sans accès à l’application.
                </p>
              )}
            </div>

            {/* Missions automatiques */}
            <div className="lc">
              <div className="lab">Missions automatiques</div>
              <label className="lmini lck" style={{ marginBottom: 6 }}>
                <input
                  type="checkbox"
                  checked={draft.sais.autoCin}
                  onChange={(e) => patchSais({ autoCin: e.target.checked })}
                />
                Inscrire automatiquement le check-in à la réservation
              </label>
              <br />
              <label className="lmini lck">
                <input
                  type="checkbox"
                  checked={draft.sais.autoCout}
                  onChange={(e) => patchSais({ autoCout: e.target.checked })}
                />
                Inscrire automatiquement le check-out à la réservation
              </label>
              <br />
              <label className="lmini lck">
                <input
                  type="checkbox"
                  checked={draft.sais.autoMen}
                  onChange={(e) => patchSais({ autoMen: e.target.checked })}
                />
                Inscrire automatiquement un ménage à la fin du séjour
              </label>
              <p className="note" style={{ margin: "8px 0 0" }}>
                Une mission de check-in (début de séjour), de check-out et de ménage (fin de séjour)
                est créée pour chaque nouvelle réservation, puis proposée aux prestataires.
              </p>
            </div>

            {/* Accès */}
            <div className="lc">
              <div className="lab">Accès</div>
              <div className="row" style={{ margin: 0 }}>
                <label className="lmini lck">
                  <input
                    type="checkbox"
                    checked={draft.sais.auto}
                    onChange={(e) => patchSais({ auto: e.target.checked })}
                  />
                  Entrée autonome configurée
                </label>
                <label className="lmini lck">
                  <input
                    type="checkbox"
                    checked={draft.sais.autoOut}
                    onChange={(e) => patchSais({ autoOut: e.target.checked })}
                  />
                  Sortie autonome configurée
                </label>
                <label className="lmini">
                  Type
                  <select
                    value={draft.sais.acces}
                    onChange={(e) => patchSais({ acces: e.target.value })}
                  >
                    {ACCES_MAQUETTE.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="lmini">
                  Code
                  <input
                    value={draft.sais.code}
                    onChange={(e) => patchSais({ code: e.target.value })}
                    style={{ width: 140 }}
                  />
                </label>
                {draft.sais.auto || draft.sais.autoOut ? (
                  <label className="lmini">
                    Nom de la boîte
                    <input
                      value={draft.sais.kbName || (draft.name ? `Boîte ${draft.name}` : "")}
                      onChange={(e) => patchSais({ kbName: e.target.value })}
                      aria-label="Nom de la boîte à clés"
                      style={{ width: 200 }}
                    />
                  </label>
                ) : null}
                <label className="lmini">
                  Entrée de l’immeuble
                  <input
                    value={draft.sais.entree}
                    onChange={(e) => patchSais({ entree: e.target.value })}
                    placeholder="ex. code 5566 ou badge"
                    aria-label="Mode d’entrée de l’immeuble"
                    style={{ width: 230 }}
                  />
                </label>
              </div>
              <p className="note" style={{ margin: "8px 0 0" }}>
                Si l’entrée ou la sortie est autonome, la mission de check-in ou de check-out
                l’indique avec le nom de la boîte à clés, dans la version PC comme dans
                l’application mobile. Le code est transmis à l’occupant dans l’application après
                validation de son check-in.
              </p>
            </div>

            {/* Instructions de départ */}
            <div className="lc">
              <div className="lab">Instructions de départ</div>
              <p style={{ margin: "0 0 8px", fontSize: 14 }}>
                Indiquez les instructions de départ :
              </p>
              <div className="instr">
                {draft.sais.instr.map((x, i) => (
                  <div key={i} className="ins">
                    <span>{x}</span>
                    <button
                      type="button"
                      className="x2"
                      aria-label="Retirer"
                      onClick={() =>
                        patchSais({ instr: draft.sais.instr.filter((_, idx) => idx !== i) })
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <div className="row" style={{ margin: "10px 0 0" }}>
                <input
                  value={instrAutre}
                  onChange={(e) => setInstrAutre(e.target.value)}
                  placeholder="Nouvelle instruction"
                  aria-label="Nouvelle instruction"
                  style={{ maxWidth: 380, flex: 1 }}
                />
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => {
                    const v = instrAutre.trim();
                    if (!v) return;
                    patchSais({ instr: [...draft.sais.instr, v] });
                    setInstrAutre("");
                  }}
                >
                  Ajouter
                </button>
              </div>
            </div>
          </>
        ) : null}

        {/* ================= ÉTAPE 4 : IMMEUBLE ================= */}
        {tab === "imm" ? (
          <>
            <div className="lc">
              <label className="lab" htmlFor="lf-imm">
                Rattacher ce logement à un immeuble
              </label>
              <div className="row" style={{ margin: 0 }}>
                <select
                  id="lf-imm"
                  value={draft.imm}
                  onChange={(e) => patch({ imm: e.target.value })}
                  style={{ minWidth: 340 }}
                >
                  <option value="">Aucun immeuble (logement indépendant)</option>
                  {session.immeubles.map((im) => (
                    <option key={im.id} value={im.id}>
                      {im.nom} · {im.adresse}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn sm ghost"
                  onClick={() => {
                    setImmEdite(null);
                    setImmModalOuvert(true);
                  }}
                >
                  + Créer un immeuble
                </button>
              </div>
            </div>

            {immeubleActuel ? (
              <div className="lc">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div
                      className="lab"
                      style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                    >
                      <Building2 className="size-4" aria-hidden="true" />
                      {immeubleActuel.nom}
                    </div>
                    <p style={{ margin: 0 }}>{immeubleActuel.adresse}</p>
                    <p className="mute" style={{ margin: "4px 0 0", fontSize: 13 }}>
                      {immeubleMeta?.etages ?? 0} étages ·{" "}
                      {immeubleMeta?.asc ? "ascenseur" : "sans ascenseur"}
                      {immeubleMeta?.digi ? ` · digicode ${immeubleMeta.digi}` : ""}
                      {immeubleMeta?.syndic ? ` · syndic ${immeubleMeta.syndic}` : ""}
                    </p>
                  </div>
                  <div className="acts" style={{ margin: 0 }}>
                    <button
                      type="button"
                      className="btn sm ghost"
                      onClick={() => {
                        const parsed = parseAdresseComplete(immeubleActuel.adresse);
                        patch({
                          adr: parsed.adr,
                          cp: immeubleMeta?.cp ?? parsed.cp,
                          ville: immeubleMeta?.ville ?? parsed.ville,
                        });
                        toastOk("Adresse de l’immeuble reprise.");
                      }}
                    >
                      Reprendre l’adresse de l’immeuble
                    </button>
                    <button
                      type="button"
                      className="btn sm ghost"
                      onClick={() => {
                        setImmEdite(immeubleActuel);
                        setImmModalOuvert(true);
                      }}
                    >
                      Modifier l’immeuble
                    </button>
                  </div>
                </div>

                <div className="sec">Autres logements de l’immeuble</div>
                {autresLogementsImm.length > 0 ? (
                  <div className="list">
                    {autresLogementsImm.map((l) => (
                      <div key={l.id} className="item">
                        <div>
                          <b>{l.nom}</b>
                          <small>
                            {l.typologie || "Logement"} · {l.adresse || "—"}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="link"
                          onClick={() =>
                            void navigate({
                              to: "/patrimoines/$lieuId",
                              params: { lieuId: l.id },
                            })
                          }
                        >
                          Ouvrir la fiche
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mute">
                    Aucun autre logement rattaché pour l’instant. Utilisez « Modifier l’immeuble »
                    pour en rattacher plusieurs.
                  </p>
                )}
              </div>
            ) : (
              <p className="note">
                Regrouper les logements par immeuble permet de les afficher ensemble dans le
                patrimoine et de partager les informations communes (adresse, accès, syndic).
              </p>
            )}
          </>
        ) : null}

        {/* ================= ÉTAPE 5 : PHOTOS & MÉDIAS ================= */}
        {tab === "media" ? (
          <>
            <div className="lc">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <div className="lab" style={{ margin: 0 }}>
                    Photos par section
                  </div>
                  <p className="mute" style={{ margin: "2px 0 0", fontSize: 13 }}>
                    Une section par pièce ou par élément (extérieur, vue…), avec autant de photos
                    que vous voulez. Cliquez sur le nom d’une section pour la renommer, et nommez
                    chaque photo sous son image. La photo « Couverture » apparaît en premier sur
                    l’annonce.
                  </p>
                </div>
                <span className="badge-info">
                  {draft.photos.length} photo{draft.photos.length > 1 ? "s" : ""} ·{" "}
                  {photoGroups.length} section{photoGroups.length > 1 ? "s" : ""}
                </span>
              </div>

              {photoGroups.map((g) => (
                <div key={g.lab} className={`phg ${g.notable ? "notable" : ""}`}>
                  <div className="phgh">
                    {renSection === g.lab ? (
                      <input
                        className="phren"
                        autoFocus
                        value={renValue}
                        onChange={(e) => setRenValue(e.target.value)}
                        aria-label="Nouveau nom de la section"
                        onBlur={() => {
                          const n = renValue.trim();
                          if (n && n !== g.lab) {
                            patch({
                              photos: draft.photos.map((p) =>
                                p.lab === g.lab ? { ...p, lab: n } : p,
                              ),
                              secs: draft.secs.map((s) => (s.nom === g.lab ? { ...s, nom: n } : s)),
                            });
                          }
                          setRenSection(null);
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        className="phroom"
                        title="Renommer la section"
                        onClick={() => {
                          setRenSection(g.lab);
                          setRenValue(g.lab);
                        }}
                      >
                        {g.lab}
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </button>
                    )}
                    {g.notable ? (
                      <span
                        className="badge-wait"
                        title="Élément notable non inclus dans le logement loué"
                      >
                        Hors annonce · élément notable
                      </span>
                    ) : null}
                    <small className="mute">
                      {g.it.length} photo{g.it.length > 1 ? "s" : ""}
                    </small>
                    {g.it.length === 0 ? (
                      <button
                        type="button"
                        className="link"
                        style={{ color: "#b42318" }}
                        onClick={() => patch({ secs: draft.secs.filter((s) => s.nom !== g.lab) })}
                      >
                        Supprimer la section
                      </button>
                    ) : null}
                  </div>

                  <div className="phs">
                    {g.it.map(([p, idx], n) => (
                      <figure key={idx} className="phf">
                        <div
                          className="ph"
                          style={
                            p.url
                              ? { backgroundImage: `url(${p.url})` }
                              : { background: p.g || PHG[idx % PHG.length] }
                          }
                        >
                          {idx === draft.cover ? (
                            <b className="cov">Couverture</b>
                          ) : (
                            <button
                              type="button"
                              className="cvb"
                              onClick={() => patch({ cover: idx })}
                            >
                              Mettre en couverture
                            </button>
                          )}
                          <button
                            type="button"
                            className="x2 phx"
                            aria-label="Supprimer la photo"
                            onClick={() => {
                              const next = draft.photos.filter((_, k) => k !== idx);
                              patch({
                                photos: next,
                                cover: draft.cover >= next.length ? 0 : draft.cover,
                              });
                            }}
                          >
                            ×
                          </button>
                        </div>
                        <input
                          className="phnm"
                          value={p.nom || ""}
                          placeholder={`${g.lab} ${n + 1}`}
                          aria-label="Nom de la photo"
                          onChange={(e) =>
                            patch({
                              photos: draft.photos.map((ph, k) =>
                                k === idx ? { ...ph, nom: e.target.value } : ph,
                              ),
                            })
                          }
                        />
                      </figure>
                    ))}
                    <label className="ph add phbig">
                      <span className="phplus">+</span>
                      <b>Ajouter des photos</b>
                      <small>dans « {g.lab} »</small>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        hidden
                        onChange={(e) => {
                          ajouterPhotos(g.lab, e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                </div>
              ))}

              <div className="phnew">
                {newSecOpen ? (
                  <>
                    <div className="phnewf">
                      <input
                        className="lf-secn"
                        value={newSecNom}
                        onChange={(e) => setNewSecNom(e.target.value)}
                        placeholder="Nom de la section (ex. Parking, Cave, Piscine de la résidence)"
                        aria-label="Nom de la section"
                      />
                      <label className="lmini lck">
                        <input
                          type="checkbox"
                          checked={newSecNotable}
                          onChange={(e) => setNewSecNotable(e.target.checked)}
                        />
                        Élément notable non inclus dans l’annonce
                      </label>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => {
                          const nom = newSecNom.trim();
                          if (!nom) return;
                          if (!draft.secs.some((s) => s.nom === nom)) {
                            patch({
                              secs: [...draft.secs, { nom, notable: newSecNotable }],
                            });
                          }
                          setNewSecNom("");
                          setNewSecNotable(false);
                          setNewSecOpen(false);
                        }}
                      >
                        Créer la section
                      </button>
                      <button
                        type="button"
                        className="btn sm ghost"
                        onClick={() => setNewSecOpen(false)}
                      >
                        Annuler
                      </button>
                    </div>
                    <div className="bkws">
                      {sugSections.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className="bkw"
                          onClick={() => setNewSecNom(s)}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <button type="button" className="phnewb" onClick={() => setNewSecOpen(true)}>
                    <span className="phplus">+</span>
                    <span>
                      <b>Créer une section</b>
                      <small>
                        Une pièce de plus, ou un élément notable qui n’est pas inclus dans l’annonce
                        (parking, cave, piscine de la résidence, plage…)
                      </small>
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="two">
              <div className="lc">
                <label className="lab" htmlFor="lf-vv">
                  Visite virtuelle (lien)
                </label>
                <input
                  id="lf-vv"
                  value={draft.visite}
                  onChange={(e) => patch({ visite: e.target.value })}
                  placeholder="https://…"
                  style={{ width: "100%" }}
                />
              </div>
              <div className="lc">
                <label className="lab" htmlFor="lf-vd">
                  Vidéo de présentation (lien)
                </label>
                <input
                  id="lf-vd"
                  value={draft.video}
                  onChange={(e) => patch({ video: e.target.value })}
                  placeholder="https://…"
                  style={{ width: "100%" }}
                />
              </div>
            </div>
          </>
        ) : null}

        {/* Actions pied de page (.acts) */}
        <div className="acts">
          {lieuId ? (
            <>
              <button
                type="button"
                className="btn ghost"
                onClick={() => void navigate({ to: "/patrimoines" })}
              >
                Annuler
              </button>
              <button type="button" className="btn" disabled={!peutMod} onClick={enregistrer}>
                Enregistrer
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn ghost"
                onClick={() => void navigate({ to: "/patrimoines" })}
              >
                Annuler
              </button>
              <span className="sp" />
              {tabIndex > 0 ? (
                <button type="button" className="btn ghost" onClick={etapePrecedente}>
                  ← Précédent
                </button>
              ) : null}
              {tabIndex < LF_TABS.length - 1 ? (
                <>
                  <button
                    type="button"
                    className="btn ghost"
                    disabled={!peutMod}
                    onClick={enregistrer}
                  >
                    Ajouter maintenant
                  </button>
                  <button type="button" className="btn" onClick={etapeSuivante}>
                    Valider et continuer →
                  </button>
                </>
              ) : (
                <button type="button" className="btn" disabled={!peutMod} onClick={enregistrer}>
                  + Ajouter le logement
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modales */}
      <MarketplacePreviewModal
        ouvert={mpOuvert}
        draft={draft}
        onFermer={() => setMpOuvert(false)}
      />
      <ImporterLogementsModal
        ouvert={impOuvert}
        onFermer={() => setImpOuvert(false)}
        onImporterCsv={(f) => void importerCsv(f)}
      />
      <ImmeubleModal
        ouvert={immModalOuvert}
        immeuble={immEdite}
        biens={session.biens}
        onFermer={() => {
          setImmModalOuvert(false);
          setImmEdite(null);
        }}
        onEnregistrer={sauverImmeuble}
        onSupprimer={supprimerImmeuble}
      />
      <DpeRecapModal
        ouvert={dpeRecapOuvert}
        draft={draft}
        dpeInfo={draft.dpeInfo}
        lieuId={lieuId}
        onAjoutDoc={(date) =>
          patch({ dpeInfo: draft.dpeInfo ? { ...draft.dpeInfo, doc: date } : null })
        }
        onFermer={() => setDpeRecapOuvert(false)}
      />
    </div>
  );
}
