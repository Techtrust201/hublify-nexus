import type { BienSession } from "@/data/etat-session";
import type { AccesSaisie, FicheLieu } from "@/data/patrimoine-fiche";

export type OngletLieu = "info" | "bail" | "sais" | "imm" | "media";

export const LF_TABS: readonly [OngletLieu, string][] = [
  ["info", "Informations générales"],
  ["bail", "Bail"],
  ["sais", "Saisonnier"],
  ["imm", "Immeuble"],
  ["media", "Photos & Médias"],
];

export const BEDS_MAQUETTE: Record<string, readonly [string, string]> = {
  d160: [
    "160cm",
    '<rect x="3" y="9" width="24" height="10" rx="1.5"/><rect x="5" y="5" width="8" height="5" rx="1"/><rect x="17" y="5" width="8" height="5" rx="1"/><path d="M3 19v3M27 19v3"/>',
  ],
  d140: [
    "140cm",
    '<rect x="4" y="9" width="22" height="10" rx="1.5"/><rect x="6" y="5" width="7" height="5" rx="1"/><rect x="17" y="5" width="7" height="5" rx="1"/><path d="M4 19v3M26 19v3"/>',
  ],
  s90: [
    "90cm",
    '<rect x="9" y="9" width="12" height="10" rx="1.5"/><rect x="11" y="5" width="8" height="5" rx="1"/><path d="M9 19v3M21 19v3"/>',
  ],
  sofa: [
    "Canapé",
    '<rect x="3" y="11" width="24" height="7" rx="1.5"/><path d="M5 11V7h20v4M3 18v3M27 18v3"/>',
  ],
  s80: [
    "80cm",
    '<rect x="10" y="9" width="10" height="10" rx="1.5"/><rect x="11.5" y="5" width="7" height="5" rx="1"/><path d="M10 19v3M20 19v3"/>',
  ],
  s100: [
    "100cm",
    '<rect x="8" y="9" width="14" height="10" rx="1.5"/><rect x="10" y="5" width="10" height="5" rx="1"/><path d="M8 19v3M22 19v3"/>',
  ],
  k180: [
    "180cm",
    '<rect x="2" y="9" width="26" height="10" rx="1.5"/><rect x="4" y="5" width="9" height="5" rx="1"/><rect x="17" y="5" width="9" height="5" rx="1"/><path d="M2 19v3M28 19v3"/>',
  ],
  p120: [
    "120cm",
    '<rect x="6" y="9" width="18" height="10" rx="1.5"/><rect x="8" y="5" width="14" height="5" rx="1"/><path d="M6 19v3M24 19v3"/>',
  ],
  bunk: [
    "Superp.",
    '<path d="M8 2v21M22 2v21"/><rect x="8" y="6" width="14" height="4" rx="1"/><rect x="8" y="15" width="14" height="4" rx="1"/>',
  ],
  can: [
    "Canapé",
    '<rect x="3" y="12" width="24" height="6" rx="1.5"/><path d="M5 12V8h20v4M3 12v6M27 12v6M5 18v3M25 18v3" fill="none" stroke="currentColor" stroke-width="2"/>',
  ],
  mat: [
    "Matelas",
    '<rect x="3" y="14" width="24" height="6" rx="1.5"/><rect x="5" y="11" width="7" height="3" rx="1"/>',
  ],
  matg: [
    "Gonflable",
    '<rect x="3" y="13" width="24" height="7" rx="3.5"/><path d="M8 13v7M13 13v7M18 13v7M23 13v7" stroke="#fff" stroke-width="1"/>',
  ],
  baby: [
    "Bébé",
    '<path d="M7 6v15M23 6v15M7 9h16M7 18h16M11 9v9M15 9v9M19 9v9" fill="none" stroke="currentColor" stroke-width="2"/>',
  ],
  kid: [
    "Enfant",
    '<rect x="7" y="10" width="16" height="9" rx="1.5"/><rect x="9" y="6" width="6" height="5" rx="1"/><path d="M7 19v3M23 19v3"/>',
  ],
  ham: [
    "Hamac",
    '<path d="M3 6l4 6h16l4-6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 12q8 9 16 0z"/>',
  ],
};

export const BT: readonly (readonly [string, string, number])[] = [
  ["s90", "Lit simple 90 cm", 1],
  ["d140", "Lit double 140 cm", 2],
  ["d160", "Lit double 160 cm", 2],
  ["k180", "Lit « king size » 180 cm", 2],
  ["p120", "Petit lit deux places 120 cm", 2],
  ["bunk", "Lit superposé", 2],
  ["sofa", "Canapé-lit 160 cm", 2],
  ["can", "Canapé", 1],
  ["mat", "Matelas au sol", 1],
  ["matg", "Matelas gonflable", 1],
  ["baby", "Lit pour bébé", 1],
  ["kid", "Lit pour jeune enfant", 1],
  ["ham", "Hamac", 1],
];

export const TWIN: readonly (readonly [string, string])[] = [
  ["", "Pas d’autre configuration"],
  ["s80", "Deux lits simples 80 cm"],
  ["s90", "Deux lits simples 90 cm"],
  ["s100", "Deux lits simples 100 cm"],
];

export const PK: readonly string[] = [
  "Salon",
  "Chambre",
  "Pièce principale",
  "Mezzanine",
  "Bureau",
  "Cuisine",
  "Salle de bain",
  "WC",
  "Balcon",
  "Terrasse",
  "Buanderie",
  "Cave",
  "Jardin",
  "Stationnement",
];

export const PKBED: readonly string[] = [
  "Salon",
  "Chambre",
  "Pièce principale",
  "Mezzanine",
  "Bureau",
];

export const PARK: readonly string[] = [
  "Parking gratuit sur place",
  "Parking privé / garage",
  "Parking dans la rue",
  "Place de parking privée extérieure",
  "Borne de recharge véhicule électrique",
  "Accès PMR",
  "Local à vélos",
];

export const TYPES_MAQUETTE: readonly (readonly [string, readonly string[]])[] = [
  [
    "Logements",
    [
      "Appartement",
      "Studio",
      "Duplex / triplex",
      "Loft",
      "Maison individuelle",
      "Villa",
      "Maison de ville",
      "Chalet",
      "Bastide",
      "Toit-terrasse",
      "Chambre",
      "Maison de campagne / longère",
      "Château / manoir",
    ],
  ],
  [
    "Locations saisonnières et atypiques",
    [
      "Gîte",
      "Mobil-home",
      "Caravane",
      "Camping-car",
      "Péniche",
      "Cabane / tiny house / roulotte",
      "Yourte",
    ],
  ],
  [
    "Locaux professionnels et commerciaux",
    [
      "Bureau",
      "Local commercial / boutique",
      "Local d’activité",
      "Entrepôt",
      "Espace de coworking",
      "Cabinet médical ou paramédical",
      "Restaurant",
      "Fonds de commerce (location-gérance)",
    ],
  ],
  [
    "Autres",
    ["Garage", "Box", "Place de parking", "Cave", "Jardin", "Extérieur", "Terrain agricole"],
  ],
];

export const EQ_MAQUETTE: readonly (readonly [string, string, string])[] = [
  ["clim", "Clim. réversible", '<path d="M12 2v20M4 7l16 10M4 17L20 7M9 3l3 2 3-2M9 21l3-2 3 2"/>'],
  [
    "wifi",
    "Wi-Fi",
    '<path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0M12 20h.01"/>',
  ],
  [
    "ll",
    "Lave-linge",
    '<rect x="4" y="2" width="16" height="20" rx="2"/><circle cx="12" cy="13" r="5"/><path d="M8 6h.01M11 6h.01"/>',
  ],
  [
    "lv",
    "Lave-vaisselle",
    '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M4 7h16M8 4.5h.01M8 12h8M8 16h8"/>',
  ],
  ["tv", "Télévision", '<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M8 21h8"/>'],
  ["cuis", "Cuisine équipée", '<path d="M4 3v18M4 10h5V3M15 3c-2 2-2 7 0 8v10M15 3c2 2 2 7 0 8"/>'],
  ["chauf", "Chauffage", '<path d="M5 4v16M9 4v16M13 4v16M17 4v16M3 20h18"/>'],
  [
    "cafe",
    "Cafetière",
    '<path d="M5 8h11v7a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2 2 0 0 1 0 4h-2M8 2v3M12 2v3"/>',
  ],
  [
    "mo",
    "Micro-ondes",
    '<rect x="2" y="5" width="20" height="14" rx="2"/><rect x="5" y="8" width="10" height="8" rx="1"/><path d="M18 9v.01M18 13v.01"/>',
  ],
  [
    "sc",
    "Sèche-cheveux",
    '<path d="M3 7a5 5 0 0 1 5-5h9v10H8a5 5 0 0 1-5-5zM11 12l-2 10h4l1-10M20 5h2M20 9h2"/>',
  ],
  ["fer", "Fer à repasser", '<path d="M3 18h18v-3a7 7 0 0 0-7-7H9M3 18l3-7h10"/>'],
  [
    "asc",
    "Ascenseur",
    '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 9l3-3 3 3M9 15l3 3 3-3"/>',
  ],
  [
    "park",
    "Parking",
    '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/>',
  ],
  [
    "bal",
    "Balcon",
    '<path d="M3 12h18M5 12v8M9 12v8M13 12v8M17 12v8M21 12v8M3 20h18M7 12V4h10v8"/>',
  ],
  [
    "coffre",
    "Coffre-fort",
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="4"/><path d="M12 8v1M16 12h-1"/>',
  ],
  ["fum", "Détecteur de fumée", '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>'],
];

export const RULES_MAQUETTE: readonly string[] = [
  "Animaux acceptés",
  "Animaux non acceptés",
  "Fêtes / événements autorisés",
  "Fêtes / événements interdits",
  "Logement non-fumeur",
  "Fumeur autorisé",
  "Séjours longue durée acceptés",
  "Caméras de sécurité extérieures (déclarées)",
  "Autre…",
];

export const BAUX_MAQUETTE: readonly (readonly [string, string, string, string])[] = [
  ["vide", "Bail vide", "3 ans (6 si société)", '<path d="M3 11l9-7 9 7M5 10v10h14V10"/>'],
  ["meu", "Bail meublé", "1 an", '<path d="M3 11l9-7 9 7M5 10v10h14V10M8 20v-4h8v4M8 13h8"/>'],
  [
    "etu",
    "Bail étudiant",
    "9 mois, meublé",
    '<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6"/>',
  ],
  [
    "mob",
    "Bail mobilité",
    "1 à 10 mois",
    '<path d="M4 20V10l8-6 8 6v10zM9 20v-6h6v6"/><path d="M16 4h4v4"/>',
  ],
  [
    "colo",
    "Colocation",
    "bail unique ou individuel",
    '<path d="M3 11l9-7 9 7M5 10v10h14V10"/><circle cx="10" cy="15" r="1.5"/><circle cx="14" cy="15" r="1.5"/>',
  ],
  [
    "civ",
    "Bail code civil",
    "résidence secondaire, fonction",
    '<path d="M4 20h16M6 20V9l6-5 6 5v11M10 20v-5h4v5"/>',
  ],
  ["com", "Bail commercial", "3-6-9 ans", '<path d="M3 9l2-5h14l2 5M4 9h16v11H4zM9 20v-6h6v6"/>'],
  [
    "pro",
    "Bail professionnel",
    "6 ans",
    '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 12h18"/>',
  ],
  [
    "der",
    "Bail dérogatoire",
    "3 ans maximum",
    '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3"/>',
  ],
];

export const ACCES_MAQUETTE: readonly string[] = [
  "Boîte à clés",
  "Serrure connectée",
  "Digicode",
  "Remise en main propre",
  "Conciergerie",
];

export const INSTR_MAQUETTE: readonly string[] = [
  "Rassemblez vos affaires et vérifiez les placards",
  "Éteignez lumières, chauffage ou climatisation",
  "Fermez fenêtres et volets",
  "Sortez les poubelles dans la cour",
  "Laissez les clés dans la boîte à clés",
  "Fermez la porte à clé en partant",
];

export const CHARGESTXT_FORFAIT = `Les charges locatives incluses dans le loyer forfaitaire comprennent :
- l’utilisation normale d’eau froide
- la production d’eau chaude
- la consommation normale d’électricité du logement
- l’utilisation et l’entretien des éléments électriques fournis, dont la climatisation réversible
- l’utilisation et l’entretien des moyens de communication fournis (TNT et Wi-Fi)
- l’utilisation et l’entretien de l’électroménager à caractère commun (buanderie)
- les prestations d’entretien des espaces à caractère commun de l’immeuble.

Le bailleur se réserve le droit d’appliquer une demande de régularisation de charges en cas de surconsommation manifeste d’eau ou d’électricité, après en avoir averti le locataire par écrit.`;

export const CHARGESTXT_CLASSIQUE = `Loyer + provisions sur charges (régime classique) :
Le locataire verse chaque mois, en plus du loyer, une provision sur charges. Elle est régularisée une fois par an au vu des dépenses réellement engagées (décret n° 87-713 du 26 août 1987 fixant la liste des charges récupérables).

Charges récupérables :
- eau froide, eau chaude et chauffage collectifs
- entretien et électricité des parties communes, ascenseur
- espaces verts et nettoyage de l’immeuble
- taxe d’enlèvement des ordures ménagères
- menues réparations des équipements d’usage commun

Un mois avant la régularisation, le bailleur communique le décompte par nature de charges et tient les justificatifs à disposition du locataire pendant six mois.`;

export const DPEC: Record<string, string> = {
  A: "#009c6d",
  B: "#52b153",
  C: "#a5cc74",
  D: "#f4e70f",
  E: "#f0b50f",
  F: "#eb8235",
  G: "#d7221f",
};

export const PHG: readonly string[] = [
  "linear-gradient(135deg,#c9d5f5,#8aa5ea)",
  "linear-gradient(135deg,#f3dccb,#d9a77f)",
  "linear-gradient(135deg,#d7ecd9,#8cc49a)",
  "linear-gradient(135deg,#e7e2f5,#a99bd8)",
  "linear-gradient(135deg,#f6e7b8,#e0b94f)",
  "linear-gradient(135deg,#d6eef2,#7fbccb)",
];

export const SUG_SECTIONS: readonly string[] = [
  "Séjour",
  "Cuisine",
  "Chambre",
  "Salle de bains",
  "Extérieur",
  "Vue",
  "Parking",
  "Cave",
  "Piscine de la résidence",
  "Plage à proximité",
];

export type PieceMaquette = {
  k: string;
  info: string;
  bed?: string;
  alt?: string;
  svc?: string;
};

export type PhotoMaquette = {
  lab: string;
  nom?: string;
  g?: string;
  url?: string;
};

export type SectionMediaMaquette = {
  nom: string;
  notable: boolean;
};

export type DpeInfoMaquette = {
  num: string;
  etq: string;
  ges?: string;
  conso?: number;
  gesVal?: number;
  etab: string;
  fin: string;
  type?: string;
  surf?: number;
  annee?: string;
  adr?: string;
  cp?: string;
  ville?: string;
  emis?: number;
  doc?: string;
  src: "ademe" | "simule";
  at: { d: string; t: string };
  match: { cp: boolean; num: boolean; rue: boolean; ok: boolean };
};

export type LieuDraft = {
  name: string;
  kind: string;
  typo: string;
  adr: string;
  cp: string;
  ville: string;
  etage: number;
  porte: string;
  autre: string;
  asc: boolean;
  gest: "mandat" | "propre";
  prop: [string, string, string];
  dpe: string;
  dpeC: string;
  dpeInfo: DpeInfoMaquette | null;
  surf: number;
  pieces: number;
  etages: number;
  annee: string;
  cap: number;
  wifi: string;
  wifiCode: string;
  compo: PieceMaquette[];
  bedDef: number[];
  bedOffDef: string[];
  equip: string[];
  desc: string;
  regles: string[];
  rdocs: string[];
  loyer: number;
  charges: number;
  tloyer: "Forfaitaire" | "Classique";
  bail: {
    regul: boolean;
    txt: string;
    txtC: string;
    chgF?: string[];
    chgC?: string[];
    chgX?: string[];
    depot: number;
    baux: string[];
    autoCin: boolean;
    autoCout: boolean;
    cinFrom: string;
    cinTo: string;
    coutFrom: string;
    coutTo: string;
    autoEdl: boolean;
  };
  base: number;
  minStay: number;
  sais: {
    mairie: string;
    recep: { file: string; d: string } | null;
    arr: string;
    arrMax: string;
    dep: string;
    portail: boolean;
    pvCi: boolean;
    pvAcc: boolean;
    pvLiv: boolean;
    pvUps: boolean;
    pvPay: boolean;
    pvAct: boolean;
    autoCin: boolean;
    autoCout: boolean;
    autoMen: boolean;
    auto: boolean;
    autoOut: boolean;
    acces: string;
    code: string;
    kbName: string;
    entree: string;
    instr: string[];
  };
  imm: string;
  photos: PhotoMaquette[];
  secs: SectionMediaMaquette[];
  cover: number;
  visite: string;
  video: string;
};

export function btc(k: string): number {
  const f = BT.find((x) => x[0] === k);
  return f ? f[2] : 1;
}

export function btl(k: string): string {
  const f = BT.find((x) => x[0] === k);
  return f ? f[1] : k;
}

export function bedCap(d: Pick<LieuDraft, "compo">): number {
  return d.compo.reduce(
    (a, p) => a + (PKBED.includes(p.k) ? Math.max(p.bed ? btc(p.bed) : 0, p.alt ? 2 : 0) : 0),
    0,
  );
}

export type BedOptionDerived = readonly [string, readonly (readonly [string, readonly string[]])[]];

export function deriveBedOpts(compo: readonly PieceMaquette[]): BedOptionDerived[] {
  const out: BedOptionDerived[] = [];
  let chCount = 0;
  for (const p of compo) {
    if (!PKBED.includes(p.k)) continue;
    const opts: [string, string[]][] = [];
    if (p.bed) opts.push([btl(p.bed), [p.bed]]);
    if (p.alt) {
      const twinLab = TWIN.find((x) => x[0] === p.alt)?.[1] ?? "Deux lits simples";
      opts.push([twinLab, [p.alt, p.alt]]);
    }
    if (!opts.length) continue;
    let label = p.info.trim();
    if (!label) {
      if (p.k === "Chambre") {
        chCount += 1;
        label = `Chambre ${chCount}`;
      } else {
        label = p.k;
      }
    }
    out.push([label, opts]);
  }
  return out;
}

export function draftVierge(): LieuDraft {
  return {
    name: "",
    kind: "Appartement",
    typo: "T2",
    adr: "",
    cp: "",
    ville: "",
    etage: 0,
    porte: "",
    autre: "",
    asc: false,
    gest: "mandat",
    prop: ["", "", ""],
    dpe: "",
    dpeC: "",
    dpeInfo: null,
    surf: 40,
    pieces: 2,
    etages: 1,
    annee: "",
    cap: 4,
    wifi: "",
    wifiCode: "",
    compo: [
      { k: "Salon", info: "", bed: "sofa", alt: "" },
      { k: "Chambre", info: "Chambre 1", bed: "d160", alt: "s90" },
      { k: "Cuisine", info: "" },
      { k: "Salle de bain", info: "" },
    ],
    bedDef: [],
    bedOffDef: [],
    equip: ["wifi"],
    desc: "",
    regles: ["Logement non-fumeur", "Fêtes / événements interdits"],
    rdocs: [],
    loyer: 1000,
    charges: 60,
    tloyer: "Forfaitaire",
    bail: {
      regul: false,
      txt: CHARGESTXT_FORFAIT,
      txtC: CHARGESTXT_CLASSIQUE,
      depot: 1000,
      baux: ["etu", "mob", "meu"],
      autoCin: true,
      autoCout: true,
      cinFrom: "10:00",
      cinTo: "18:00",
      coutFrom: "09:00",
      coutTo: "12:00",
      autoEdl: true,
    },
    base: 100,
    minStay: 2,
    sais: {
      mairie: "",
      recep: null,
      arr: "16:00",
      arrMax: "21:00",
      dep: "11:00",
      portail: true,
      pvCi: true,
      pvAcc: true,
      pvLiv: true,
      pvUps: true,
      pvPay: true,
      pvAct: false,
      autoCin: true,
      autoCout: true,
      autoMen: true,
      auto: true,
      autoOut: true,
      acces: "Boîte à clés",
      code: "",
      kbName: "",
      entree: "",
      instr: [...INSTR_MAQUETTE],
    },
    imm: "",
    photos: [],
    secs: [],
    cover: 0,
    visite: "",
    video: "",
  };
}

export function parseAdresseComplete(adresse: string): { adr: string; cp: string; ville: string } {
  const brut = (adresse ?? "").trim();
  if (!brut || brut === "—") return { adr: "", cp: "", ville: "" };
  const m = brut.match(/^(.*?),?\s*(\d{5})\s*(.*)$/);
  if (m) {
    return {
      adr: (m[1] ?? "").trim(),
      cp: m[2] ?? "",
      ville: (m[3] ?? "").trim(),
    };
  }
  return { adr: brut, cp: "", ville: "" };
}

export function formatAdresseComplete(adr: string, cp: string, ville: string): string {
  const r = adr.trim();
  const c = cp.trim();
  const v = ville.trim();
  if (r && (c || v)) return `${r}, ${[c, v].filter(Boolean).join(" ")}`;
  return r || [c, v].filter(Boolean).join(" ");
}

export function bienVersDraft(bien: BienSession, fiche: FicheLieu, acces?: AccesSaisie): LieuDraft {
  const base = draftVierge();
  const saved = (fiche as FicheLieu & { maquette?: Partial<LieuDraft> }).maquette;
  if (saved && typeof saved === "object") {
    return {
      ...base,
      ...saved,
      name: bien.nom || saved.name || "",
      imm: bien.immeubleId ?? saved.imm ?? "",
      bail: { ...base.bail, ...(saved.bail ?? {}) },
      sais: {
        ...base.sais,
        ...(saved.sais ?? {}),
        code: acces?.codeCles || saved.sais?.code || "",
      },
      wifi: acces?.wifi || saved.wifi || "",
      wifiCode: acces?.wifiMdp || saved.wifiCode || "",
    };
  }
  const parsed = parseAdresseComplete(bien.adresse ?? "");
  const typoMatch = (bien.typologie ?? "").match(/^T\d/);
  const surfNum = Number((fiche.surfaceM2 || bien.surface || "40").replace(/[^\d.]/g, "")) || 40;
  return {
    ...base,
    name: bien.nom,
    kind: typoMatch ? "Appartement" : bien.typologie || "Appartement",
    typo: typoMatch ? (bien.typologie ?? "T2") : "T2",
    adr: parsed.adr,
    cp: parsed.cp,
    ville: parsed.ville,
    etage: Number(fiche.etage) || 0,
    porte: fiche.porte || "",
    asc: fiche.ascenseur === "O",
    prop: [
      bien.proprietaire && bien.proprietaire !== "—" ? bien.proprietaire : "",
      fiche.proprietaireTel || "",
      fiche.proprietaireEmail || "",
    ],
    dpe: fiche.numeroDpe || "",
    dpeC: fiche.classementEnergetique || "",
    surf: surfNum,
    pieces: fiche.pieces || 2,
    etages: fiche.nombreEtages || 1,
    annee: fiche.anneeConstruction || "",
    cap: fiche.occupantsMax || 4,
    wifi: acces?.wifi || "",
    wifiCode: acces?.wifiMdp || "",
    desc: fiche.description || "",
    loyer: Number(fiche.loyerHorsCharges) || 1000,
    charges: Number(fiche.charges) || 60,
    tloyer: fiche.typeLoyer === "classique" ? "Classique" : "Forfaitaire",
    base: bien.baseNuit || 100,
    sais: {
      ...base.sais,
      mairie: fiche.enregistrementMairie || "",
      arr: fiche.heureArrivee || "16:00",
      dep: fiche.heureDepart || "11:00",
      code: acces?.codeCles || "",
    },
    imm: bien.immeubleId ?? fiche.immeubleId ?? "",
  };
}

export function draftVersFicheLieu(draft: LieuDraft, baseFiche: FicheLieu): FicheLieu {
  const chambres = draft.compo.filter((p) => p.k === "Chambre").length;
  const sdb = Math.max(1, draft.compo.filter((p) => p.k === "Salle de bain").length);
  const fiche: FicheLieu & { maquette?: LieuDraft } = {
    ...baseFiche,
    etage: String(draft.etage ?? 0),
    porte: draft.porte,
    ascenseur: draft.asc ? "O" : "N",
    gestionnaire: draft.prop[0],
    proprietaireTel: draft.prop[1],
    proprietaireEmail: draft.prop[2],
    numeroDpe: draft.dpe,
    classementEnergetique: draft.dpeC,
    surfaceM2: String(draft.surf || ""),
    pieces: Number(draft.pieces) || 1,
    nombreEtages: Number(draft.etages) || 1,
    anneeConstruction: draft.annee,
    occupantsMax: Number(draft.cap) || 0,
    chambres,
    sallesDeBain: sdb,
    equipements: [...draft.equip],
    description: draft.desc,
    typeLoyer: draft.tloyer === "Classique" ? "classique" : "forfaitaire",
    loyerHorsCharges: String(draft.loyer || ""),
    charges: String(draft.charges || ""),
    commentaireCharges: draft.tloyer === "Classique" ? draft.bail.txtC : draft.bail.txt,
    enregistrementMairie: draft.sais.mairie,
    meubleTourisme: Boolean(draft.sais.mairie.trim()),
    heureArrivee: draft.sais.arr || "16:00",
    heureDepart: draft.sais.dep || "11:00",
    immeubleId: draft.imm || null,
    maquette: draft,
  };
  return fiche;
}

export function eur(n: number): string {
  return `${Math.round(n).toLocaleString("fr-FR")} €`;
}

/* ---------- Charges locatives (maquette : CHG / CHGD / chgText / chgHTML) ---------- */
export const CHG_MAQUETTE: [string, string][] = [
  ["eauf", "Eau froide"],
  ["eauc", "Eau chaude"],
  ["chauf", "Chauffage collectif"],
  ["elec", "Électricité du logement"],
  ["elecc", "Électricité des parties communes"],
  ["asc", "Ascenseur (entretien et fonctionnement)"],
  ["menc", "Entretien et nettoyage des parties communes"],
  ["verts", "Entretien des espaces verts"],
  ["teom", "Taxe d’enlèvement des ordures ménagères"],
  ["gard", "Gardiennage, concierge"],
  ["inter", "Interphone, digicode"],
  ["tv", "Internet, Wi-Fi et TNT"],
  ["clim", "Équipements électriques fournis (dont climatisation)"],
  ["buand", "Électroménager commun (buanderie)"],
  ["chaud", "Entretien annuel de la chaudière, ramonage"],
  ["assain", "Assainissement"],
];
export const CHGD_MAQUETTE: Record<"F" | "C", string[]> = {
  F: ["eauf", "eauc", "elec", "clim", "tv", "buand", "menc"],
  C: ["eauf", "eauc", "chauf", "elecc", "asc", "menc", "teom"],
};
export const chgMode = (d: Pick<LieuDraft, "tloyer">): "F" | "C" =>
  d.tloyer === "Classique" ? "C" : "F";
export const chgSel = (d: Pick<LieuDraft, "tloyer" | "bail">): string[] => {
  const m = chgMode(d);
  return (m === "C" ? d.bail.chgC : d.bail.chgF) ?? [...CHGD_MAQUETTE[m]];
};
export function chgText(
  d: Pick<LieuDraft, "tloyer" | "bail">,
  sel: string[] = chgSel(d),
  extra: string[] = d.bail.chgX ?? [],
): string {
  const L = [...CHG_MAQUETTE.filter((x) => sel.includes(x[0])).map((x) => x[1]), ...extra];
  const lst = L.map((x) => "- " + x.charAt(0).toLowerCase() + x.slice(1)).join("\n");
  if (chgMode(d) === "F")
    return (
      "Les charges locatives incluses dans le loyer forfaitaire comprennent :\n" +
      lst +
      "\n\nLe bailleur se réserve le droit d’appliquer une demande de régularisation de charges en cas de surconsommation manifeste d’eau ou d’électricité, après en avoir averti le locataire par écrit."
    );
  return (
    "Loyer + provisions sur charges (régime classique) :\nLe locataire verse chaque mois, en plus du loyer, une provision sur charges. Elle est régularisée une fois par an au vu des dépenses réellement engagées (décret n° 87-713 du 26 août 1987 fixant la liste des charges récupérables).\n\nCharges récupérables provisionnées :\n" +
    lst +
    "\n\nLe décompte annuel des charges est adressé au locataire un mois avant la régularisation ; les justificatifs sont tenus à sa disposition pendant six mois."
  );
}
