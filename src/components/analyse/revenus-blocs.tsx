// Blocs « Revenus & paiements » de la maquette Hücasa (maquette-clean.html) :
// Facturation prestataires (À payer / Payées), Paiements reçus des occupants,
// Cautions et dépôts de garantie.

import { useState } from "react";
import { FileDown } from "lucide-react";
import { ScrollHint } from "@/components/layout/ScrollHint";
import { Carte } from "@/components/analyse/widgets";
import { cn } from "@/lib/utils";
import type { FacturePrestaVue } from "@/components/analyse/ecrans";
import type { ReservationMo1 } from "@/data/reservations-mo1";
import { normaliserPaiementsDossier } from "@/lib/paiements-dossier";

export type PaiementOccupantVue = {
  id: string;
  date: string;
  occupant: string;
  logement: string;
  motif: string;
  moyen: string;
  montant: number; // centimes
  caution: boolean;
};

export type CautionBlocVue = {
  id: string;
  occupant: string;
  logement: string;
  type: string;
  arrivee: string;
  depart: string;
  demandee: number; // centimes
  versee: number;
  rendue: number;
  statut: string;
  rang: number;
};

const eur = (centimes: number) =>
  (centimes / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " €";
const eurFacture = (euros: number) =>
  euros.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " €";

function courte(iso: string) {
  if (!iso?.includes("-")) return iso || "—";
  const [y, m, d] = iso.split("-");
  return d + "/" + m + "/" + (y ?? "").slice(2);
}

function longue(iso: string) {
  if (!iso?.includes("-")) return iso;
  const d = new Date(iso + "T12:00:00Z");
  return d
    .toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    })
    .toLowerCase();
}

const pluriel = (n: number, mot: string) => n + " " + mot + (n > 1 ? "s" : "");

function Tuile({
  label,
  valeur,
  sous,
  ton,
}: {
  label: string;
  valeur: string;
  sous?: string;
  ton?: "ok" | "due";
}) {
  return (
    <div
      className={cn(
        "rounded-[12px] border px-3 py-2.5",
        ton === "ok"
          ? "border-[#a9d9b9] bg-[#f4fbf6]"
          : ton === "due"
            ? "border-[#f3b4ac] bg-[#fdf0ee]"
            : "border-[#e3e6ef] bg-white",
      )}
    >
      <small className="block text-xs text-[#646a8a]">{label}</small>
      <b
        className={cn(
          "text-[20px]",
          ton === "ok" ? "text-[#1e7b3a]" : ton === "due" ? "text-[#9c2113]" : "text-[#151a33]",
        )}
      >
        {valeur}
      </b>
      {sous ? <span className="block text-xs text-[#646a8a]">{sous}</span> : null}
    </div>
  );
}

export function BlocFacturationPrestataires({
  factures,
  debut,
  fin,
  peutPayer = false,
  onPayer,
  onAjouterPaiement,
  onFacture,
}: {
  factures: FacturePrestaVue[];
  debut: string;
  fin: string;
  peutPayer?: boolean;
  onPayer?: (id: string) => void;
  onAjouterPaiement?: (f: FacturePrestaVue) => void;
  onFacture?: (id: string) => void;
}) {
  const aPayer = factures.filter((f) => f.restant > 0).sort((a, b) => a.date.localeCompare(b.date));
  const payees = factures
    .filter((f) => f.restant <= 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  const somme = (l: FacturePrestaVue[]) => l.reduce((s, f) => s + f.du, 0);
  const ligne = (f: FacturePrestaVue) => {
    const payee = f.restant <= 0;
    return (
      <tr key={f.id} className="border-b border-[#eef0f5] align-middle last:border-0">
        <td className="px-2 py-2">
          <b className="text-[#151a33]">{f.titre}</b>
          <small className="block text-[#646a8a]">{courte(f.date)}</small>
        </td>
        <td className="px-2 py-2">
          <b className="text-[#151a33]">{f.prestataire}</b>
        </td>
        <td className="px-2 py-2">1 prestation</td>
        <td className="px-2 py-2">{f.logement}</td>
        <td className="px-2 py-2">{courte(f.date)}</td>
        <td className="px-2 py-2 text-right">
          <b>{eurFacture(f.du)}</b>
        </td>
        <td className="px-2 py-2">
          <span
            className={cn(
              "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
              payee ? "bg-[#e6f6ec] text-[#1e7b3a]" : "bg-[#fdecea] text-[#9c2113]",
            )}
          >
            {payee ? "Payée" : f.paye > 0 ? "Paiement partiel" : "À payer"}
          </span>
        </td>
        <td className="whitespace-nowrap px-2 py-2">
          <div className="flex flex-wrap gap-2">
            {!payee && peutPayer && onPayer && (
              <button
                type="button"
                onClick={() => onPayer(f.id)}
                className="inline-flex h-8 items-center rounded-full bg-[#002fa7] px-3 text-xs font-semibold text-white hover:bg-[#002382]"
              >
                Payer
              </button>
            )}
            {!payee && peutPayer && onAjouterPaiement && (
              <button
                type="button"
                onClick={() => onAjouterPaiement(f)}
                className="inline-flex h-8 items-center rounded-full border border-[#e3e6ef] px-3 text-xs"
              >
                Ajouter paiement
              </button>
            )}
            {onFacture && (
              <button
                type="button"
                onClick={() => onFacture(f.id)}
                aria-label={"Télécharger la facture de " + f.prestataire}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-[#e3e6ef] px-3 text-xs"
              >
                <FileDown className="size-3" />
                {payee ? "Voir" : "Facture"}
              </button>
            )}
          </div>
        </td>
      </tr>
    );
  };
  return (
    <Carte className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-[#151a33]">Facturation prestataires</h2>
        <small className="text-xs text-[#646a8a]">
          Factures regroupées par prestataire selon son rythme (hebdomadaire, quinzaine ou mensuel)
          · {longue(debut)} → {longue(fin)}
        </small>
      </div>
      <div className="my-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Tuile label="Factures sur la période" valeur={String(factures.length)} />
        <Tuile label="Montant total" valeur={eurFacture(somme(factures))} />
        <Tuile
          label="Payées"
          valeur={eurFacture(somme(payees))}
          sous={pluriel(payees.length, "facture")}
          ton="ok"
        />
        <Tuile
          label="À payer"
          valeur={eurFacture(somme(aPayer))}
          sous={pluriel(aPayer.length, "facture")}
          ton="due"
        />
      </div>
      <ScrollHint>
        <table className="w-full min-w-[860px] text-left text-xs">
          <caption className="sr-only">Factures dues aux prestataires</caption>
          <thead className="border-b border-[#eef0f5] text-[#646a8a]">
            <tr>
              {[
                "N° · période",
                "Prestataire",
                "Prestations",
                "Facturée à",
                "Émise le",
                "Montant",
                "Statut",
                "",
              ].map((h, i) => (
                <th
                  key={h || "actions"}
                  scope="col"
                  className={cn("px-2 py-2 font-medium", i === 5 && "text-right")}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td
                colSpan={8}
                className="bg-[#fdf0ee] px-2.5 py-2 text-xs font-bold uppercase tracking-[.03em] text-[#9c2113]"
              >
                À payer · {pluriel(aPayer.length, "facture")} · {eurFacture(somme(aPayer))}
              </td>
            </tr>
            {aPayer.length ? (
              aPayer.map(ligne)
            ) : (
              <tr>
                <td colSpan={8} className="px-2 py-3 text-[#646a8a]">
                  Aucune facture à payer sur la période.
                </td>
              </tr>
            )}
            <tr>
              <td
                colSpan={8}
                className="bg-[#f4fbf6] px-2.5 py-2 text-xs font-bold uppercase tracking-[.03em] text-[#1e7b3a]"
              >
                Payées · {pluriel(payees.length, "facture")} · {eurFacture(somme(payees))}
              </td>
            </tr>
            {payees.length ? (
              payees.map(ligne)
            ) : (
              <tr>
                <td colSpan={8} className="px-2 py-3 text-[#646a8a]">
                  Aucune facture payée sur la période.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </ScrollHint>
    </Carte>
  );
}

export function BlocPaiementsOccupants({ paiements }: { paiements: PaiementOccupantVue[] }) {
  const somme = (f: (p: PaiementOccupantVue) => boolean) =>
    paiements.filter(f).reduce((s, p) => s + p.montant, 0);
  return (
    <Carte className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-[#151a33]">Paiements reçus des occupants</h2>
        <small className="text-xs text-[#646a8a]">
          Séjours, loyers et cautions encaissés sur la période sélectionnée, y compris depuis
          l’application
        </small>
      </div>
      <div className="my-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <Tuile label="Total encaissé" valeur={eur(somme(() => true))} ton="ok" />
        <Tuile label="Séjours et loyers" valeur={eur(somme((p) => !p.caution))} />
        <Tuile label="Cautions" valeur={eur(somme((p) => p.caution))} />
      </div>
      <ScrollHint>
        <table className="w-full min-w-[640px] text-left text-xs">
          <caption className="sr-only">Paiements reçus des occupants</caption>
          <thead className="border-b border-[#eef0f5] text-[#646a8a]">
            <tr>
              {["Date", "Occupant", "Logement", "Motif", "Moyen", "Montant"].map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={cn("px-2 py-2 font-medium", i === 5 && "text-right")}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paiements.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-2 py-3 text-[#646a8a]">
                  Aucun paiement sur la période.
                </td>
              </tr>
            ) : (
              paiements.map((p) => (
                <tr key={p.id} className="border-b border-[#eef0f5] last:border-0">
                  <td className="px-2 py-2">{courte(p.date)}</td>
                  <td className="px-2 py-2 text-[#151a33]">{p.occupant}</td>
                  <td className="px-2 py-2">{p.logement}</td>
                  <td className="px-2 py-2">{p.motif}</td>
                  <td className="px-2 py-2">{p.moyen}</td>
                  <td className="px-2 py-2 text-right">{eur(p.montant)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ScrollHint>
    </Carte>
  );
}

export function BlocCautionsDepots({ cautions }: { cautions: CautionBlocVue[] }) {
  const [tri, setTri] = useState(0);
  const liste = [...cautions].sort(
    (a, b) => (tri ? tri * (a.rang - b.rang) : 0) || a.arrivee.localeCompare(b.arrivee),
  );
  const somme = (f: (c: CautionBlocVue) => number) => cautions.reduce((s, c) => s + f(c), 0);
  return (
    <Carte className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-[#151a33]">Cautions et dépôts de garantie</h2>
        <small className="text-xs text-[#646a8a]">
          Versés et rendus · arrivées de la période sélectionnée
        </small>
      </div>
      <div className="my-3 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Tuile label="Demandées" valeur={eur(somme((c) => c.demandee))} />
        <Tuile label="Versées" valeur={eur(somme((c) => c.versee))} ton="ok" />
        <Tuile label="Rendues" valeur={eur(somme((c) => c.rendue))} />
        <Tuile label="Détenues" valeur={eur(somme((c) => c.versee - c.rendue))} ton="due" />
      </div>
      <ScrollHint>
        <table className="w-full min-w-[820px] text-left text-xs">
          <caption className="sr-only">Cautions et dépôts de garantie</caption>
          <thead className="border-b border-[#eef0f5] text-[#646a8a]">
            <tr>
              {[
                "Occupant",
                "Logement",
                "Type",
                "Arrivée",
                "Départ",
                "Demandée",
                "Versée",
                "Rendue",
              ].map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={cn("px-2 py-2 font-medium", i >= 5 && "text-right")}
                >
                  {h}
                </th>
              ))}
              <th scope="col" className="px-2 py-2 font-medium">
                <button
                  type="button"
                  onClick={() => setTri((t) => (t === 1 ? -1 : 1))}
                  aria-label="Trier par statut"
                  className="font-medium hover:underline"
                >
                  Statut ⇅
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {liste.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-2 py-3 text-[#646a8a]">
                  Aucune caution sur la période.
                </td>
              </tr>
            ) : (
              liste.map((c) => (
                <tr key={c.id} className="border-b border-[#eef0f5]">
                  <td className="px-2 py-2 text-[#151a33]">{c.occupant}</td>
                  <td className="px-2 py-2">{c.logement}</td>
                  <td className="px-2 py-2">{c.type}</td>
                  <td className="px-2 py-2">{courte(c.arrivee)}</td>
                  <td className="px-2 py-2">{courte(c.depart)}</td>
                  <td className="px-2 py-2 text-right">{eur(c.demandee)}</td>
                  <td className="px-2 py-2 text-right">{eur(c.versee)}</td>
                  <td className="px-2 py-2 text-right">{eur(c.rendue)}</td>
                  <td className="px-2 py-2">{c.statut}</td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr className="font-semibold text-[#151a33]">
              <td className="px-2 py-2" colSpan={5}>
                Total
              </td>
              <td className="px-2 py-2 text-right">{eur(somme((c) => c.demandee))}</td>
              <td className="px-2 py-2 text-right">{eur(somme((c) => c.versee))}</td>
              <td className="px-2 py-2 text-right">{eur(somme((c) => c.rendue))}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </ScrollHint>
    </Carte>
  );
}

const estBail = (r: { type?: string }) => Boolean(r.type && r.type.startsWith("Bail"));
const dansPeriode = (d: string | null | undefined, debut: string, fin: string) =>
  Boolean(d) && d! >= debut && d! <= fin;

/** Paiements reçus des occupants sur la période (dates de paiement comprises dans [début, fin]). */
export function paiementsOccupantsDe(
  reservations: ReadonlyArray<ReservationMo1>,
  biens: ReadonlyArray<{ id: string; nom: string }>,
  filtre: { debut: string; fin: string; bienId: string },
  cautions: ReadonlyArray<{
    id: string;
    encaisse: number;
    dateEncaissement: string | null;
  }>,
): PaiementOccupantVue[] {
  const nom = (id: string) => biens.find((b) => b.id === id)?.nom ?? id;
  const out: PaiementOccupantVue[] = [];
  for (const r of reservations) {
    if (r.statut === "Annulé") continue;
    if (filtre.bienId !== "tous" && r.bienId !== filtre.bienId) continue;
    const bail = estBail(r);
    const liste = normaliserPaiementsDossier(r.paiements);
    if (liste.length > 0) {
      for (const p of liste) {
        if (p.montant > 0 && dansPeriode(p.date, filtre.debut, filtre.fin)) {
          out.push({
            id: r.id + "-" + p.id,
            date: p.date,
            occupant: r.occupant,
            logement: nom(r.bienId),
            motif: bail ? "Loyer" : "Séjour",
            moyen: p.methode || "",
            montant: Math.round(p.montant * 100),
            caution: false,
          });
        }
      }
    } else if (r.paye > 0 && dansPeriode(r.arrivee, filtre.debut, filtre.fin)) {
      out.push({
        id: r.id + "-paye",
        date: r.arrivee,
        occupant: r.occupant,
        logement: nom(r.bienId),
        motif: bail ? "Loyer" : "Séjour",
        moyen: r.plateforme === "Direct" ? "" : r.plateforme,
        montant: Math.round(r.paye * 100),
        caution: false,
      });
    }
    const c = cautions.find((x) => x.id === r.id);
    if (c && c.encaisse > 0 && dansPeriode(c.dateEncaissement, filtre.debut, filtre.fin)) {
      out.push({
        id: r.id + "-caution",
        date: c.dateEncaissement!,
        occupant: r.occupant,
        logement: nom(r.bienId),
        motif: bail ? "Dépôt de garantie" : "Caution",
        moyen: "",
        montant: c.encaisse,
        caution: true,
      });
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/** Cautions et dépôts de garantie des arrivées de la période. */
export function cautionsBlocDe(
  cautions: ReadonlyArray<{
    id: string;
    occupant: string;
    logement: string;
    checkIn: string;
    checkOut: string;
    du: number;
    encaisse: number;
    rembourse: number;
    retenu: number;
  }>,
  reservations: ReadonlyArray<ReservationMo1>,
  filtre: { debut: string; fin: string },
): CautionBlocVue[] {
  return cautions
    .filter((c) => dansPeriode(c.checkIn, filtre.debut, filtre.fin))
    .map((c) => {
      const r = reservations.find((x) => x.id === c.id);
      const bail = estBail(r ?? {});
      const statut =
        c.encaisse <= 0
          ? "En attente"
          : c.rembourse > 0 || c.retenu > 0
            ? c.retenu > 0
              ? "Rendue avec retenue"
              : "Rendue"
            : "Détenue";
      return {
        id: c.id,
        occupant: c.occupant,
        logement: c.logement,
        type: bail ? "Dépôt de garantie" : "Caution",
        arrivee: c.checkIn,
        depart: c.checkOut,
        demandee: c.du,
        versee: c.encaisse,
        rendue: c.rembourse,
        statut,
        rang: c.encaisse <= 0 ? 0 : c.rembourse > 0 ? 2 : 1,
      };
    });
}
