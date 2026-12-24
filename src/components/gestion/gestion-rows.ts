import type { DocMo1, VueDocuments } from "@/data/documents-mo1";
import type { EtatSession } from "@/data/etat-session";

export type CategorieGestionDetail =
  "occupants" | "edl" | "logements" | "prestataires" | "proprietaires" | "acces";

export interface FiltreOption {
  cle: string;
  libelle: string;
}

export interface ConfigCategorieGestion {
  titre: string;
  sousTitre: string;
  colonnePersonne: string;
  boutonCreer: string;
  filtres: FiltreOption[];
}

export const CONFIG_CATEGORIES_GESTION: Record<CategorieGestionDetail, ConfigCategorieGestion> = {
  occupants: {
    titre: "Gestion - Occupants logements",
    sousTitre: "Tous les baux, dossiers locataires, documents voyageurs classés par catégorie.",
    colonnePersonne: "Occupant",
    boutonCreer: "+ Créer un occupant",
    filtres: [
      { cle: "bail", libelle: "Baux" },
      { cle: "appel", libelle: "Appels de loyer" },
      { cle: "loc", libelle: "Fiches locataire" },
      { cle: "voy", libelle: "Fiches voyageur" },
      { cle: "quit", libelle: "Quittances" },
      { cle: "caut", libelle: "Caution" },
      { cle: "fvoy", libelle: "Facture" },
      { cle: "att", libelle: "Attestations" },
      { cle: "autre", libelle: "Autres" },
    ],
  },
  edl: {
    titre: "Gestion - États des lieux, Inventaire",
    sousTitre:
      "Tous les états des lieux d’entrée et de sortie, les inventaires logement et mobilier.",
    colonnePersonne: "Occupant",
    boutonCreer: "+ Créer",
    filtres: [
      { cle: "ee", libelle: "EDL entrée" },
      { cle: "es", libelle: "EDL sortie" },
      { cle: "il", libelle: "Inventaire logement" },
      { cle: "im", libelle: "Inventaire mobilier" },
    ],
  },
  logements: {
    titre: "Gestion - Documents logements",
    sousTitre:
      "Toutes les factures, diagnostics et divers documents relatifs à la gestion des logements.",
    colonnePersonne: "Immeuble",
    boutonCreer: "+ Créer",
    filtres: [
      { cle: "ent", libelle: "Factures entretien" },
      { cle: "diag", libelle: "Diagnostics immo." },
      { cle: "syn", libelle: "Syndic" },
      { cle: "autre", libelle: "Autres" },
    ],
  },
  prestataires: {
    titre: "Gestion - Prestataires",
    sousTitre: "Tous les rapports de prestation, factures, contrats…",
    colonnePersonne: "Prestataire",
    boutonCreer: "+ Créer prestataire",
    filtres: [
      { cle: "fp", libelle: "Prestataire" },
      { cle: "rap", libelle: "Rapport de prestation" },
      { cle: "fact", libelle: "Facture prestataire" },
      { cle: "ctr", libelle: "Contrat" },
      { cle: "autre", libelle: "Autres" },
    ],
  },
  proprietaires: {
    titre: "Gestion - Propriétaire",
    sousTitre: "Tous les justificatifs, attestations de propriété, contrats de gestion…",
    colonnePersonne: "Propriétaire",
    boutonCreer: "+ Créer propriétaire",
    filtres: [
      { cle: "fpr", libelle: "Propriétaire" },
      { cle: "att", libelle: "Attestation de propriété" },
      { cle: "ctr", libelle: "Contrat de gestion" },
      { cle: "autre", libelle: "Autres" },
    ],
  },
  acces: {
    titre: "Gestion - Accès",
    sousTitre:
      "Toutes les instructions d’accès (affichées au résident dans l’application), la gestion des clés et des badges.",
    colonnePersonne: "",
    boutonCreer: "+ Créer",
    filtres: [
      { cle: "fa", libelle: "Instructions d’accès" },
      { cle: "cle", libelle: "Gestion des clés" },
      { cle: "bad", libelle: "Gestion des badges" },
    ],
  },
};

export const MOIS_GESTION = [
  { valeur: "", libelle: "Tous les mois" },
  { valeur: "01", libelle: "Janvier" },
  { valeur: "02", libelle: "Février" },
  { valeur: "03", libelle: "Mars" },
  { valeur: "04", libelle: "Avril" },
  { valeur: "05", libelle: "Mai" },
  { valeur: "06", libelle: "Juin" },
  { valeur: "07", libelle: "Juillet" },
  { valeur: "08", libelle: "Août" },
  { valeur: "09", libelle: "Septembre" },
  { valeur: "10", libelle: "Octobre" },
  { valeur: "11", libelle: "Novembre" },
  { valeur: "12", libelle: "Décembre" },
] as const;

export const ANNEES_GESTION = ["2025", "2026", "2027"] as const;

export type SourceLigneGestion =
  | { kind: "doc"; docId: string }
  | { kind: "occupant"; occupantId: string }
  | {
      kind: "reservation";
      reservationId: string;
      docType: "bail" | "appel" | "quit" | "fvoy" | "caut";
    }
  | { kind: "loyer"; loyerId: string; docType: "appel" | "quit" }
  | { kind: "edl"; edlId: string }
  | { kind: "inventaire"; logement: string }
  | { kind: "prestataire"; prestataireId: string }
  | { kind: "rapport"; rapportId: string }
  | { kind: "proprietaire"; nom: string }
  | { kind: "mission"; missionId: string }
  | { kind: "copro"; coproId: string };

export interface LigneGestion {
  id: string;
  ref: string;
  nom: string;
  who: string;
  type: string;
  filtre: string;
  filtre2?: string | undefined;
  logement: string;
  immeuble?: string | undefined;
  prestation?: string | undefined;
  dateIso: string;
  dateAffiche: string;
  dateFinIso?: string | undefined;
  modifiePar: string;
  montant?: number | undefined;
  paiementStatut?: "paye" | "partiel" | "a_payer" | undefined;
  statutBadge?: string | undefined;
  photos?: number | undefined;
  separateurBauxPasses?: boolean | undefined;
  source: SourceLigneGestion;
}

export function vueVersCategorieGestion(
  vue?: VueDocuments,
  onglet?: string,
): CategorieGestionDetail | null {
  if (!vue || vue === "hub") return null;
  if (vue === "residents") {
    return onglet === "prestataires" ? "prestataires" : "occupants";
  }
  if (vue === "inventaire-presta") return "prestataires";
  if (vue === "etats") return "edl";
  if (vue === "logements" || vue === "factures" || vue === "syndic") return "logements";
  if (vue === "proprio") return "proprietaires";
  if (vue === "fiches") return "acces";
  return null;
}

function hashStable(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function refGestion(prefixe: string, seed: string): string {
  return `#${prefixe}${String((hashStable(seed) % 9000) + 1000)}`;
}

const MOIS_COURT_EN: Record<string, string> = {
  jan: "01",
  feb: "02",
  fev: "02",
  mar: "03",
  apr: "04",
  avr: "04",
  may: "05",
  mai: "05",
  jun: "06",
  juin: "06",
  jul: "07",
  juil: "07",
  aug: "08",
  aou: "08",
  sep: "09",
  sept: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

const MOIS_LONG_FR = [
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

function sansAccents(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function normaliserDateIso(raw?: string): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  const frSlash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (frSlash && frSlash[1] && frSlash[2] && frSlash[3]) {
    return `${frSlash[3]}-${frSlash[2].padStart(2, "0")}-${frSlash[1].padStart(2, "0")}`;
  }
  const textMatch = /^(\d{1,2})\s+([A-Za-zÀ-ÿ.]+)\s+(\d{4})$/.exec(trimmed);
  if (textMatch && textMatch[1] && textMatch[2] && textMatch[3]) {
    const d = textMatch[1];
    const mRaw = textMatch[2];
    const y = textMatch[3];
    const key = sansAccents(mRaw.replace(".", ""));
    const monthKey =
      MOIS_COURT_EN[key] ??
      MOIS_COURT_EN[key.slice(0, 3)] ??
      (() => {
        const idx = MOIS_LONG_FR.findIndex((m) => sansAccents(m) === key);
        return idx >= 0 ? String(idx + 1).padStart(2, "0") : "";
      })();
    if (monthKey) return `${y}-${monthKey}-${d.padStart(2, "0")}`;
  }
  return "";
}

export function formaterDateGestion(dateIso: string, fallback = "—"): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return fallback;
  const [y, m, d] = dateIso.split("-");
  const idx = Number(m) - 1;
  const mois = MOIS_LONG_FR[idx];
  if (!mois) return fallback;
  return `${d} ${mois} ${y}`;
}

function formaterDateCourte(dateIso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return dateIso || "—";
  const [y, m, d] = dateIso.split("-");
  return `${d}/${m}/${y}`;
}

function classifierDocOccupant(doc: DocMo1): { filtre: string; type: string } {
  const s = sansAccents(`${doc.titre} ${doc.type} ${doc.filtre}`);
  if (/bail/.test(s)) return { filtre: "bail", type: "Bail" };
  if (/appel/.test(s)) return { filtre: "appel", type: "Appel loyer" };
  if (/quittance/.test(s)) return { filtre: "quit", type: "Quitt. loyer" };
  if (/caution|depot de garantie/.test(s)) return { filtre: "caut", type: "Reçu caution" };
  if (/facture/.test(s)) return { filtre: "fvoy", type: "Facture" };
  if (/attestation/.test(s)) return { filtre: "att", type: "Attestation" };
  if (/fiche locataire/.test(s)) return { filtre: "loc", type: "Fiche Loc." };
  if (/fiche voyageur/.test(s)) return { filtre: "voy", type: "Fiche Voy." };
  return { filtre: "autre", type: doc.type || "Autre" };
}

function classifierDocLogement(doc: DocMo1): { filtre: string; type: string } {
  const s = sansAccents(`${doc.titre} ${doc.type} ${doc.filtre}`);
  if (/syndic|copro|appel de fonds/.test(s) || doc.vue === "syndic") {
    return { filtre: "syn", type: "Syndic" };
  }
  if (/dpe|diagnostic|crep|amiante|plomb|gaz|electri|erp|risque/.test(s)) {
    return { filtre: "diag", type: "Diag." };
  }
  if (/facture|entretien|intervention|travaux|reparation/.test(s) || doc.vue === "factures") {
    return { filtre: "ent", type: "Facture entretien" };
  }
  return { filtre: "autre", type: doc.type || "Autre" };
}

function classifierDocPrestataire(doc: DocMo1): { filtre: string; type: string } {
  const s = sansAccents(`${doc.titre} ${doc.type} ${doc.filtre}`);
  if (/rapport/.test(s)) return { filtre: "rap", type: "Rapport" };
  if (/facture/.test(s)) return { filtre: "fact", type: "Facture" };
  if (/contrat/.test(s)) return { filtre: "ctr", type: "Contrat" };
  if (/fiche prestataire/.test(s)) return { filtre: "fp", type: "Fiche Pro." };
  return { filtre: "autre", type: doc.type || "Autre" };
}

function classifierDocProprietaire(doc: DocMo1): { filtre: string; type: string } {
  const s = sansAccents(`${doc.titre} ${doc.type} ${doc.filtre}`);
  if (/attestation|propriete|taxe fonciere/.test(s)) {
    return { filtre: "att", type: "Attest. de pro." };
  }
  if (/contrat|mandat/.test(s)) return { filtre: "ctr", type: "Contrat" };
  if (/fiche proprietaire/.test(s)) return { filtre: "fpr", type: "Fiche Pro." };
  return { filtre: "autre", type: doc.type || "Autre" };
}

function classifierDocAcces(doc: DocMo1): { filtre: string; type: string } | null {
  const s = sansAccents(`${doc.titre} ${doc.type} ${doc.filtre}`);
  if (/badge/.test(s)) return { filtre: "bad", type: "Gest. accès" };
  if (/cle/.test(s)) return { filtre: "cle", type: "Gest. accès" };
  if (/acces|digicode|boite a cles|instructions/.test(s)) {
    return { filtre: "fa", type: "Instr. accès" };
  }
  return null;
}

function classifierDocEdl(doc: DocMo1): { filtre: string; type: string } | null {
  const s = sansAccents(`${doc.titre} ${doc.type} ${doc.filtre}`);
  if (/inventaire mobilier/.test(s)) return { filtre: "im", type: "Inv. mobilier" };
  if (/inventaire/.test(s)) return { filtre: "il", type: "Inv. logement" };
  if (/etat des lieux.*sortie|edl.*sortie/.test(s)) return { filtre: "es", type: "EDL · Sortie" };
  if (/etat des lieux|edl/.test(s)) return { filtre: "ee", type: "EDL · Entrée" };
  return null;
}

function estBailReservation(type?: string): boolean {
  return Boolean(type && /^bail/i.test(type));
}

export function construireLignesGestion(
  categorie: CategorieGestionDetail,
  session: EtatSession,
  aujourdHuiIso: string,
  auteurDefaut: string,
  masques: ReadonlySet<string> = new Set(),
): LigneGestion[] {
  const lignes: LigneGestion[] = [];
  const bienParId = new Map(session.biens.map((b) => [b.id, b]));
  const bienParNom = new Map(session.biens.map((b) => [b.nom.toLowerCase(), b]));
  const immeubleParId = new Map(session.immeubles.map((im) => [im.id, im]));

  const push = (ligne: LigneGestion) => {
    if (!masques.has(ligne.id)) lignes.push(ligne);
  };

  const immeubleDe = (nomLogement: string): string => {
    const b = bienParNom.get(nomLogement.toLowerCase());
    if (!b?.immeubleId) return "—";
    return immeubleParId.get(b.immeubleId)?.nom ?? "—";
  };

  if (categorie === "occupants") {
    for (const occ of session.occupants) {
      const estLoc = occ.type === "Locataire";
      const resas = session.reservationsDossier.filter(
        (r) => r.occupant.toLowerCase() === occ.nom.toLowerCase() && r.statut !== "Annulé",
      );
      const premiere = resas[0];
      const dateIso = normaliserDateIso(premiere?.arrivee) || aujourdHuiIso;
      const logement = premiere
        ? (bienParId.get(premiere.bienId)?.nom ?? occ.logement)
        : occ.logement || "Multi";
      push({
        id: `fo-${occ.id}`,
        ref: refGestion(estLoc ? "FLOC" : "FVOY", occ.id),
        nom: estLoc ? "Fiche locataire" : "Fiche voyageur",
        who: occ.nom,
        type: estLoc ? "Fiche Loc." : "Fiche Voy.",
        filtre: estLoc ? "loc" : "voy",
        logement: logement || "Multi",
        dateIso,
        dateAffiche: formaterDateGestion(dateIso),
        modifiePar: auteurDefaut,
        source: { kind: "occupant", occupantId: occ.id },
      });
    }

    for (const res of session.reservationsDossier) {
      if (res.statut === "Annulé") continue;
      const logement = bienParId.get(res.bienId)?.nom ?? "Multi";
      const arriveeIso = normaliserDateIso(res.arrivee) || aujourdHuiIso;
      const departIso = normaliserDateIso(res.depart);
      const bail = estBailReservation(res.type);

      if (bail) {
        const actif =
          Boolean(arriveeIso && departIso) &&
          arriveeIso <= aujourdHuiIso &&
          departIso >= aujourdHuiIso;
        push({
          id: `bl-${res.id}`,
          ref: refGestion("BA", res.id),
          nom: "Bail",
          who: res.occupant,
          type: "Bail",
          filtre: "bail",
          filtre2: actif ? "bailc" : undefined,
          logement,
          dateIso: arriveeIso,
          dateFinIso: departIso || undefined,
          dateAffiche: departIso
            ? `${formaterDateCourte(arriveeIso)} › ${formaterDateCourte(departIso)}`
            : formaterDateGestion(arriveeIso),
          modifiePar: auteurDefaut,
          source: { kind: "reservation", reservationId: res.id, docType: "bail" },
        });
        push({
          id: `ap-${res.id}`,
          ref: refGestion("APL", res.id),
          nom: "Appel de loyer",
          who: res.occupant,
          type: "Appel loyer",
          filtre: "appel",
          logement,
          dateIso: arriveeIso,
          dateAffiche: formaterDateGestion(arriveeIso),
          modifiePar: auteurDefaut,
          source: { kind: "reservation", reservationId: res.id, docType: "appel" },
        });
        if (res.paye > 0) {
          push({
            id: `qt-${res.id}`,
            ref: refGestion("QUI", res.id),
            nom: "Quittance de loyer",
            who: res.occupant,
            type: "Quitt. loyer",
            filtre: "quit",
            logement,
            dateIso: arriveeIso,
            dateAffiche: formaterDateGestion(arriveeIso),
            modifiePar: auteurDefaut,
            source: { kind: "reservation", reservationId: res.id, docType: "quit" },
          });
        }
      }

      if (res.paye > 0) {
        push({
          id: `fv-${res.id}`,
          ref: refGestion("FVOY", res.id),
          nom: bail ? "Facture de loyer" : "Facture de séjour",
          who: res.occupant,
          type: "Facture",
          filtre: "fvoy",
          logement,
          dateIso: arriveeIso,
          dateAffiche: formaterDateGestion(arriveeIso),
          modifiePar: auteurDefaut,
          montant: res.paye,
          source: { kind: "reservation", reservationId: res.id, docType: "fvoy" },
        });
      }

      if ((res.caution ?? 0) > 0) {
        push({
          id: `rc-${res.id}`,
          ref: refGestion("RCAU", res.id),
          nom: "Reçu de paiement de caution",
          who: res.occupant,
          type: "Reçu caution",
          filtre: "caut",
          logement,
          dateIso: arriveeIso,
          dateAffiche: formaterDateGestion(arriveeIso),
          modifiePar: auteurDefaut,
          montant: res.caution,
          source: { kind: "reservation", reservationId: res.id, docType: "caut" },
        });
      }
    }

    for (const loyer of session.loyers) {
      const dateIso = normaliserDateIso(loyer.payeLe || loyer.echeance) || aujourdHuiIso;
      if (loyer.quittance) {
        push({
          id: `lqt-${loyer.id}`,
          ref: refGestion("QUI", loyer.id),
          nom: "Quittance de loyer",
          who: loyer.locataire,
          type: "Quitt. loyer",
          filtre: "quit",
          logement: loyer.bienNom || "Multi",
          dateIso,
          dateAffiche: formaterDateGestion(dateIso, loyer.echeance || "—"),
          modifiePar: auteurDefaut,
          montant: loyer.montant,
          source: { kind: "loyer", loyerId: loyer.id, docType: "quit" },
        });
      } else {
        push({
          id: `lap-${loyer.id}`,
          ref: refGestion("APL", loyer.id),
          nom: "Appel de loyer",
          who: loyer.locataire,
          type: "Appel loyer",
          filtre: "appel",
          logement: loyer.bienNom || "Multi",
          dateIso,
          dateAffiche: formaterDateGestion(dateIso, loyer.echeance || "—"),
          modifiePar: auteurDefaut,
          montant: loyer.montant,
          source: { kind: "loyer", loyerId: loyer.id, docType: "appel" },
        });
      }
    }

    for (const doc of session.documents) {
      if (doc.vue !== "residents" || doc.occupant === "prestataires") continue;
      const c = classifierDocOccupant(doc);
      const dateIso = normaliserDateIso(doc.date) || aujourdHuiIso;
      push({
        id: `d-${doc.id}`,
        ref: refGestion("DOC", doc.id),
        nom: doc.titre.replace(/\.pdf$/i, ""),
        who: "",
        type: c.type,
        filtre: c.filtre,
        logement: doc.logement || "Multi",
        dateIso,
        dateAffiche: formaterDateGestion(dateIso, doc.date || "—"),
        modifiePar: doc.modifiePar || auteurDefaut,
        source: { kind: "doc", docId: doc.id },
      });
    }
  } else if (categorie === "edl") {
    for (const edl of session.edl) {
      const estEntree = edl.type === "Entrée";
      const dateIso = normaliserDateIso(edl.date) || aujourdHuiIso;
      push({
        id: `e-${edl.id}`,
        ref: refGestion(estEntree ? "ETDLE" : "ETDLS", edl.id),
        nom: estEntree ? "État des lieux d’entrée" : "État des lieux de sortie",
        who: edl.occupant || "",
        type: `EDL · ${edl.type}`,
        filtre: estEntree ? "ee" : "es",
        logement: edl.logement || "Multi",
        dateIso,
        dateAffiche: formaterDateGestion(dateIso, edl.date || "—"),
        modifiePar: auteurDefaut,
        source: { kind: "edl", edlId: edl.id },
      });
    }

    if (session.inventaire.length > 0) {
      const parLogement = new Map<string, number>();
      for (const item of session.inventaire) {
        const key = item.emplacement || session.biens[0]?.nom || "Général";
        parLogement.set(key, (parLogement.get(key) ?? 0) + 1);
      }
      const bienPrincipal = session.biens[0]?.nom ?? "Multi";
      push({
        id: `inv-mob-${bienPrincipal}`,
        ref: refGestion("INVM", bienPrincipal),
        nom: "Inventaire mobilier",
        who: "",
        type: "Inv. mobilier",
        filtre: "im",
        logement: bienPrincipal,
        dateIso: aujourdHuiIso,
        dateAffiche: formaterDateGestion(aujourdHuiIso),
        modifiePar: auteurDefaut,
        source: { kind: "inventaire", logement: bienPrincipal },
      });
    }

    for (const doc of session.documents) {
      const c = classifierDocEdl(doc);
      if (!c) continue;
      const dateIso = normaliserDateIso(doc.date) || aujourdHuiIso;
      push({
        id: `d-${doc.id}`,
        ref: refGestion("DOC", doc.id),
        nom: doc.titre.replace(/\.pdf$/i, ""),
        who: "",
        type: c.type,
        filtre: c.filtre,
        logement: doc.logement || "Multi",
        dateIso,
        dateAffiche: formaterDateGestion(dateIso, doc.date || "—"),
        modifiePar: doc.modifiePar || auteurDefaut,
        source: { kind: "doc", docId: doc.id },
      });
    }
  } else if (categorie === "logements") {
    for (const mission of session.missions) {
      if (
        mission.statut === "terminee" &&
        mission.type !== "Menage" &&
        mission.type !== "Check-in" &&
        mission.type !== "Check-out"
      ) {
        const logement = bienParId.get(mission.bienId)?.nom ?? "Multi";
        const dateIso = normaliserDateIso(mission.date) || aujourdHuiIso;
        push({
          id: `fe-${mission.id}`,
          ref: refGestion("FENT", mission.id),
          nom: `Facture entretien · ${mission.type}`,
          who: "",
          type: "Facture entretien",
          filtre: "ent",
          logement,
          immeuble: immeubleDe(logement),
          dateIso,
          dateAffiche: formaterDateGestion(dateIso, mission.date || "—"),
          modifiePar: mission.assigne || auteurDefaut,
          source: { kind: "mission", missionId: mission.id },
        });
      }
    }

    for (const copro of session.contactsCopro) {
      const logement = "Multi";
      push({
        id: `sy-${copro.id}`,
        ref: refGestion("SYN", copro.id),
        nom: `Syndic · ${copro.nom}`,
        who: "",
        type: "Syndic",
        filtre: "syn",
        logement,
        immeuble: copro.copropriete || immeubleDe(logement),
        dateIso: aujourdHuiIso,
        dateAffiche: formaterDateGestion(aujourdHuiIso),
        modifiePar: auteurDefaut,
        source: { kind: "copro", coproId: copro.id },
      });
    }

    for (const doc of session.documents) {
      if (doc.vue !== "logements" && doc.vue !== "factures" && doc.vue !== "syndic") continue;
      if (classifierDocAcces(doc) || classifierDocEdl(doc)) continue;
      const c = classifierDocLogement(doc);
      const dateIso = normaliserDateIso(doc.date) || aujourdHuiIso;
      const logement = doc.logement || "Multi";
      push({
        id: `d-${doc.id}`,
        ref: refGestion("DOC", doc.id),
        nom: doc.titre.replace(/\.pdf$/i, ""),
        who: "",
        type: c.type,
        filtre: c.filtre,
        logement,
        immeuble: immeubleDe(logement),
        dateIso,
        dateAffiche: formaterDateGestion(dateIso, doc.date || "—"),
        modifiePar: doc.modifiePar || auteurDefaut,
        source: { kind: "doc", docId: doc.id },
      });
    }
  } else if (categorie === "prestataires") {
    for (const p of session.prestataires) {
      const missionsP = session.missions.filter(
        (m) => m.assigne.toLowerCase() === p.nom.toLowerCase(),
      );
      const bienIds = [...new Set(missionsP.map((m) => m.bienId))];
      const logement =
        bienIds.length === 1 && bienIds[0] ? (bienParId.get(bienIds[0])?.nom ?? "MULTI") : "MULTI";
      const dateIso = normaliserDateIso(missionsP[0]?.date) || aujourdHuiIso;
      push({
        id: `fp-${p.id}`,
        ref: refGestion("FPRE", p.id),
        nom: "Fiche prestataire",
        who: p.nom,
        type: "Fiche Pro.",
        filtre: "fp",
        logement,
        prestation: p.categorie || "—",
        dateIso,
        dateAffiche: formaterDateGestion(dateIso),
        modifiePar: auteurDefaut,
        source: { kind: "prestataire", prestataireId: p.id },
      });
    }

    for (const rap of session.rapportsIntervention) {
      const missionLiee = session.missions.find((m) => m.id === rap.missionId);
      const logement =
        (missionLiee ? bienParId.get(missionLiee.bienId)?.nom : undefined) ?? "MULTI";
      const dateIso = normaliserDateIso(rap.date) || aujourdHuiIso;
      push({
        id: `rp-${rap.id}`,
        ref: refGestion("RAP", rap.id),
        nom: "Rapport de prestation",
        who: rap.auteur || "Prestataire",
        type: "Rapport",
        filtre: "rap",
        logement,
        prestation: missionLiee?.type || "Intervention",
        dateIso,
        dateAffiche: formaterDateGestion(dateIso, rap.date || "—"),
        modifiePar: rap.auteur || auteurDefaut,
        source: { kind: "rapport", rapportId: rap.id },
      });
    }

    for (const doc of session.documents) {
      const estPresta =
        (doc.vue === "residents" && doc.occupant === "prestataires") ||
        doc.vue === "inventaire-presta";
      if (!estPresta) continue;
      const c = classifierDocPrestataire(doc);
      const dateIso = normaliserDateIso(doc.date) || aujourdHuiIso;
      push({
        id: `d-${doc.id}`,
        ref: refGestion("DOC", doc.id),
        nom: doc.titre.replace(/\.pdf$/i, ""),
        who: doc.modifiePar || "—",
        type: c.type,
        filtre: c.filtre,
        logement: doc.logement || "MULTI",
        prestation: c.type,
        dateIso,
        dateAffiche: formaterDateGestion(dateIso, doc.date || "—"),
        modifiePar: doc.modifiePar || auteurDefaut,
        source: { kind: "doc", docId: doc.id },
      });
    }
  } else if (categorie === "proprietaires") {
    const parProprio = new Map<string, string[]>();
    for (const bien of session.biens) {
      const nom = bien.proprietaire?.trim();
      if (!nom) continue;
      const liste = parProprio.get(nom) ?? [];
      liste.push(bien.nom);
      parProprio.set(nom, liste);
    }

    for (const [nom, biensProprio] of parProprio.entries()) {
      push({
        id: `fo-${nom}`,
        ref: refGestion("FPRO", nom),
        nom: "Fiche propriétaire",
        who: nom,
        type: "Fiche Pro.",
        filtre: "fpr",
        logement: biensProprio.length === 1 && biensProprio[0] ? biensProprio[0] : "Multi",
        dateIso: aujourdHuiIso,
        dateAffiche: formaterDateGestion(aujourdHuiIso),
        modifiePar: auteurDefaut,
        source: { kind: "proprietaire", nom },
      });
    }

    for (const doc of session.documents) {
      if (doc.vue !== "proprio") continue;
      const c = classifierDocProprietaire(doc);
      const dateIso = normaliserDateIso(doc.date) || aujourdHuiIso;
      push({
        id: `d-${doc.id}`,
        ref: refGestion("DOC", doc.id),
        nom: doc.titre.replace(/\.pdf$/i, ""),
        who: doc.modifiePar || "—",
        type: c.type,
        filtre: c.filtre,
        logement: doc.logement || "Multi",
        dateIso,
        dateAffiche: formaterDateGestion(dateIso, doc.date || "—"),
        modifiePar: doc.modifiePar || auteurDefaut,
        source: { kind: "doc", docId: doc.id },
      });
    }
  } else if (categorie === "acces") {
    for (const doc of session.documents) {
      const c = classifierDocAcces(doc);
      if (!c) continue;
      const dateIso = normaliserDateIso(doc.date) || aujourdHuiIso;
      push({
        id: `d-${doc.id}`,
        ref: refGestion(c.filtre === "fa" ? "ACC" : "KEY", doc.id),
        nom: doc.titre.replace(/\.pdf$/i, ""),
        who: "",
        type: c.type,
        filtre: c.filtre,
        filtre2: c.filtre === "bad" ? "cle" : undefined,
        logement: doc.logement || "Multi",
        dateIso,
        dateAffiche: formaterDateGestion(dateIso, doc.date || "—"),
        modifiePar: doc.modifiePar || auteurDefaut,
        photos: doc.photos || 0,
        source: { kind: "doc", docId: doc.id },
      });
    }
  }

  return lignes;
}

export interface FiltresListeGestion {
  recherche: string;
  filtresActifs: string[];
  mois: string; // "" = Tous les mois, sinon "01".."12"
  annee: string; // "2025" | "2026" | "2027"
  triDate: 1 | -1; // 1 = récent d'abord (↓), -1 = ancien d'abord (↑)
}

export function filtrerEtTrierLignesGestion(
  categorie: CategorieGestionDetail,
  lignes: LigneGestion[],
  f: FiltresListeGestion,
  aujourdHuiIso: string,
): LigneGestion[] {
  const q = sansAccents(f.recherche.trim());
  const periode = f.mois ? `${f.annee}-${f.mois}` : "";

  let res = lignes.filter((r) => {
    if (
      f.filtresActifs.length > 0 &&
      !f.filtresActifs.includes(r.filtre) &&
      (!r.filtre2 || !f.filtresActifs.includes(r.filtre2))
    ) {
      return false;
    }
    if (periode && r.dateIso && r.dateIso.slice(0, 7) !== periode) {
      return false;
    }
    if (q) {
      const hay = sansAccents(
        [r.nom, r.who, r.type, r.logement, r.immeuble ?? "", r.prestation ?? "", r.ref].join(" "),
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  res = [...res].sort((a, b) => {
    const cmp = a.dateIso < b.dateIso ? 1 : a.dateIso > b.dateIso ? -1 : 0;
    const parDate = f.triDate * cmp;
    if (parDate !== 0) return parDate;
    if (categorie === "prestataires") {
      return Number(b.filtre === "fact") - Number(a.filtre === "fact");
    }
    return a.nom.localeCompare(b.nom, "fr");
  });

  if (categorie === "occupants" && f.filtresActifs.includes("bail")) {
    const estPasse = (r: LigneGestion) => Boolean(r.dateFinIso && r.dateFinIso < aujourdHuiIso);
    const ordonne = [
      ...res.filter((r) => r.filtre2 === "bailc"),
      ...res.filter((r) => r.filtre2 !== "bailc" && !estPasse(r)),
      ...res.filter((r) => r.filtre2 !== "bailc" && estPasse(r)),
    ];
    const idxPasse = ordonne.findIndex(estPasse);
    return ordonne.map((r, i) => ({
      ...r,
      separateurBauxPasses: idxPasse > 0 && i === idxPasse,
    }));
  }

  return res;
}

export function decalerMoisGestion(
  annee: string,
  mois: string,
  delta: number,
  aujourdHuiIso: string,
): { annee: string; mois: string } {
  const baseAnnee = Number(mois ? annee : aujourdHuiIso.slice(0, 4));
  const baseMois = Number(mois || aujourdHuiIso.slice(5, 7));
  const d = new Date(Date.UTC(baseAnnee, baseMois - 1 + delta, 1));
  return {
    annee: String(d.getUTCFullYear()),
    mois: String(d.getUTCMonth() + 1).padStart(2, "0"),
  };
}
