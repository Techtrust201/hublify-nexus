import { useState } from "react";
import { useAuth, useDroit } from "@/auth/auth-context";
import { Carte } from "@/components/analyse/widgets";
import { dateCourte, euro } from "@/components/analyse/presentation";
import { ScrollHint } from "@/components/layout/ScrollHint";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ajouterDocument } from "@/data/documents-store";
import type { DocMo1 } from "@/data/documents-mo1";
import { useFichesLieu } from "@/data/patrimoine-fiche";
import { ajouterNotif, idNouveau, useSession } from "@/data/session";
import type { AnalyseVue } from "@/lib/analyse-vue";
import { telechargerPdf, toastErreur, toastOk } from "@/lib/feedback";
import { donneesCarteFiche } from "@/lib/patrimoine-donnees-carte";

const TYPE_ANNEXE = "Facture annexe hors contrat";

type Annexe = {
  id: string;
  proprietaire: string;
  bienId: string;
  objet: string;
  montant: number;
  date: string;
};

function encoder(a: Annexe) {
  const octets = new TextEncoder().encode(JSON.stringify(a));
  let binaire = "";
  for (const o of octets) binaire += String.fromCharCode(o);
  return btoa(binaire);
}

function lireAnnexe(d: DocMo1): Annexe | null {
  if (d.type !== TYPE_ANNEXE || !d.fichier || d.fichier.mime !== "application/json") return null;
  try {
    const binaire = atob(d.fichier.base64);
    const octets = Uint8Array.from(binaire, (c) => c.charCodeAt(0));
    const a = JSON.parse(new TextDecoder().decode(octets)) as Annexe;
    if (
      typeof a.proprietaire !== "string" ||
      typeof a.objet !== "string" ||
      typeof a.montant !== "number" ||
      typeof a.date !== "string"
    )
      return null;
    return { ...a, id: d.id };
  } catch {
    return null;
  }
}

const bouton =
  "inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-[10px] border border-[#e3e6ef] bg-white px-3 py-1.5 text-[13px] font-bold text-[#151a33] hover:border-[#002fa7] disabled:opacity-45";
const champ =
  "mt-1 h-10 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm text-[#151a33]";
const td = "border-b border-[#eef0f5] px-2 py-3 align-top text-[#151a33]";

function Entete({ colonnes }: { colonnes: string[] }) {
  return (
    <thead className="border-b border-[#e3e6ef] text-[#646a8a]">
      <tr>
        {colonnes.map((c, i) => (
          <th key={c} scope="col" className={`px-2 py-2 font-medium ${i === 0 ? "text-left" : ""}`}>
            {c}
          </th>
        ))}
      </tr>
    </thead>
  );
}

export function TableauxProprietaires({ vue }: { vue: AnalyseVue }) {
  const session = useSession();
  const auth = useAuth();
  const voirFinances = useDroit("voir-finances");
  const modFinances = useDroit("mod-finances");
  const voirDocuments = useDroit("voir-documents");
  const { fiches } = useFichesLieu();
  const [ouvert, setOuvert] = useState(false);
  const [bienId, setBienId] = useState("");
  const [objet, setObjet] = useState("");
  const [montant, setMontant] = useState("");
  const [date, setDate] = useState(vue.filtre.aujourdhui);
  const [erreur, setErreur] = useState("");

  if (!voirFinances) return null;

  const proprietaireDe = (id: string) => {
    const b = session.biens.find((x) => x.id === id);
    const nom = b?.proprietaire?.trim() ?? "";
    if (!b || !nom || nom === "—" || donneesCarteFiche(fiches[id]).enPropre) return null;
    return nom;
  };

  const sommes = new Map<
    string,
    {
      proprietaire: string;
      logements: Set<string>;
      encaisse: number;
      deductions: number;
      details: string[];
    }
  >();
  const honoraires = new Map<
    string,
    { proprietaire: string; montant: number; logements: Set<string>; details: string[] }
  >();

  for (const l of vue.lignes) {
    if (l.statut === "Annulé") continue;
    const proprietaire = proprietaireDe(l.bienId);
    if (!proprietaire) continue;
    if (l.percoit) {
      const g = sommes.get(proprietaire) ?? {
        proprietaire,
        logements: new Set<string>(),
        encaisse: 0,
        deductions: 0,
        details: [],
      };
      const deductions = l.ventilation.commissionOta + l.ventilation.commissionAgenceTtc;
      g.logements.add(l.logement);
      g.encaisse += l.encaisse;
      g.deductions += deductions;
      g.details.push(
        `${l.reference} · ${l.logement} · ${dateCourte(l.checkIn)} → ${dateCourte(l.checkOut)} · encaissé ${euro(l.encaisse)} · déductions ${euro(deductions)}`,
      );
      sommes.set(proprietaire, g);
    } else if (l.ventilation.commissionAgenceTtc > 0) {
      const g = honoraires.get(proprietaire) ?? {
        proprietaire,
        montant: 0,
        logements: new Set<string>(),
        details: [],
      };
      g.montant += l.ventilation.commissionAgenceTtc;
      g.logements.add(l.logement);
      g.details.push(
        `${l.reference} · ${l.logement} · honoraires ${euro(l.ventilation.commissionAgenceTtc)}`,
      );
      honoraires.set(proprietaire, g);
    }
  }

  const annexes = session.documents
    .map(lireAnnexe)
    .filter((a): a is Annexe => a !== null)
    .filter(
      (a) =>
        a.date >= vue.filtre.debut &&
        a.date <= vue.filtre.fin &&
        (!vue.filtre.bienId || vue.filtre.bienId === "tous" || a.bienId === vue.filtre.bienId),
    );

  const biensFacturables = session.biens.filter((b) => proprietaireDe(b.id));

  const relancer = (proprietaire: string, objetFacture: string) => {
    void ajouterNotif({
      titre: `Relance — ${proprietaire}`,
      detail: objetFacture,
      href: "/analyse?onglet=gestionnaires",
    }).then((ok) => {
      if (ok) toastOk(`Relance enregistrée pour ${proprietaire}.`);
      else toastErreur("La relance n'a pas été enregistrée.");
    });
  };

  const enregistrer = () => {
    if (!modFinances || !voirDocuments) return;
    const bien = biensFacturables.find((b) => b.id === bienId);
    const proprietaire = bien ? proprietaireDe(bien.id) : null;
    const valeur = Number(montant.replace(",", "."));
    if (
      !bien ||
      !proprietaire ||
      !objet.trim() ||
      !Number.isFinite(valeur) ||
      valeur <= 0 ||
      !date
    ) {
      setErreur("Renseignez le logement, l’objet, un montant positif et la date d’émission.");
      return;
    }
    const id = idNouveau("facture-annexe");
    const a: Annexe = {
      id,
      proprietaire,
      bienId: bien.id,
      objet: objet.trim(),
      montant: Math.round(valeur * 100),
      date,
    };
    ajouterDocument({
      id,
      titre: `Facture annexe — ${a.objet}`,
      type: TYPE_ANNEXE,
      filtre: "Tous",
      logement: bien.nom,
      date,
      taille: "—",
      modifiePar: [auth?.prenom, auth?.nom].filter(Boolean).join(" "),
      photos: 0,
      vue: "proprio",
      fichier: { nom: `${id}.json`, mime: "application/json", base64: encoder(a) },
    });
    setOuvert(false);
    setObjet("");
    setMontant("");
    setErreur("");
    toastOk(
      date >= vue.filtre.debut && date <= vue.filtre.fin
        ? "Facture annexe enregistrée."
        : "Facture annexe enregistrée. Sa date est hors de la période affichée.",
    );
  };

  return (
    <>
      <Carte className="min-w-0" id="sommes-dues-proprietaires">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[17px] font-bold text-[#151a33]">Sommes dues aux propriétaires</h2>
          <small className="text-xs text-[#646a8a]">Le gestionnaire encaisse les loyers</small>
        </div>
        <p className="mt-1 text-xs text-[#646a8a]">
          Net à reverser après déduction des commissions OTA et agence. Le relevé détaille chaque
          réservation.
        </p>
        <ScrollHint className="mt-3">
          <table className="w-full min-w-[850px] text-left text-xs">
            <Entete
              colonnes={[
                "Propriétaire",
                "Période",
                "Encaissé pour le compte",
                "Déductions",
                "Net à reverser",
                "Reste à reverser",
                "Statut",
                "Actions",
              ]}
            />
            <tbody>
              {[...sommes.values()].map((g) => {
                const net = g.encaisse - g.deductions;
                return (
                  <tr key={g.proprietaire}>
                    <td className={td}>
                      <b>{g.proprietaire}</b>
                      <small className="block text-[#646a8a]">{[...g.logements].join(", ")}</small>
                    </td>
                    <td className={td}>
                      {dateCourte(vue.filtre.debut)}
                      <br />
                      {dateCourte(vue.filtre.fin)}
                    </td>
                    <td className={td}>{euro(g.encaisse)}</td>
                    <td className={td}>− {euro(g.deductions)}</td>
                    <td className={td}>
                      <b>{euro(net)}</b>
                    </td>
                    <td className={td} title="Aucun suivi des reversements n’est enregistré">
                      —
                    </td>
                    <td className={td}>
                      {net <= 0 ? (
                        <span className="text-[#646a8a]">Rien à reverser</span>
                      ) : (
                        <span className="rounded-full bg-[#fff0cc] px-2 py-0.5 font-semibold text-[#7d5200]">
                          Reversement non renseigné
                        </span>
                      )}
                    </td>
                    <td className={td}>
                      <button
                        type="button"
                        className={bouton}
                        onClick={() =>
                          void telechargerPdf(`Relevé propriétaire — ${g.proprietaire}`, [
                            `Période : ${dateCourte(vue.filtre.debut)} → ${dateCourte(vue.filtre.fin)}`,
                            ...g.details,
                            `Encaissé pour le compte : ${euro(g.encaisse)}`,
                            `Déductions : ${euro(g.deductions)}`,
                            `Net à reverser : ${euro(net)}`,
                          ])
                        }
                      >
                        Relevé
                      </button>
                    </td>
                  </tr>
                );
              })}
              {sommes.size === 0 && (
                <tr>
                  <td colSpan={8} className="px-2 py-6 text-[#646a8a]">
                    Aucun propriétaire dont le gestionnaire encaisse les loyers.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </ScrollHint>
      </Carte>

      <Carte className="min-w-0" id="factures-dues-proprietaires">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[17px] font-bold text-[#151a33]">
            Factures dues par les propriétaires
          </h2>
          {modFinances && voirDocuments && (
            <button
              type="button"
              className={bouton}
              onClick={() => {
                setBienId(
                  biensFacturables.find((b) => b.id === vue.filtre.bienId)?.id ??
                    biensFacturables[0]?.id ??
                    "",
                );
                setErreur("");
                setOuvert(true);
              }}
            >
              + Facture annexe hors contrat
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-[#646a8a]">
          Le propriétaire encaisse lui-même les loyers : honoraires de gestion facturés selon le
          contrat, et factures annexes hors contrat.
        </p>
        <ScrollHint className="mt-3">
          <table className="w-full min-w-[720px] text-left text-xs">
            <Entete
              colonnes={[
                "Propriétaire",
                "Objet",
                "Montant facture",
                "Restant dû",
                "Émise le",
                "Actions",
              ]}
            />
            <tbody>
              {[...honoraires.values()].map((g) => (
                <tr key={`honoraires-${g.proprietaire}`}>
                  <td className={td}>
                    <b>{g.proprietaire}</b>
                    <small className="block text-[#646a8a]">{[...g.logements].join(", ")}</small>
                  </td>
                  <td className={td}>Honoraires de gestion</td>
                  <td className={td}>{euro(g.montant)}</td>
                  <td className={td} title="Aucun règlement de ces honoraires n’est enregistré">
                    —
                  </td>
                  <td className={td}>
                    <span className="text-[#646a8a]">Non émise</span>
                  </td>
                  <td className={td}>
                    <button
                      type="button"
                      className={bouton}
                      onClick={() =>
                        void telechargerPdf(`Honoraires — ${g.proprietaire}`, [
                          ...g.details,
                          `Total : ${euro(g.montant)}`,
                        ])
                      }
                    >
                      Relevé
                    </button>
                  </td>
                </tr>
              ))}
              {annexes.map((a) => (
                <tr key={a.id}>
                  <td className={td}>
                    <b>{a.proprietaire}</b>
                  </td>
                  <td className={td}>{a.objet}</td>
                  <td className={td}>{euro(a.montant)}</td>
                  <td className={td}>
                    <b>{euro(a.montant)}</b>
                  </td>
                  <td className={td}>{dateCourte(a.date)}</td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={bouton}
                        onClick={() =>
                          void telechargerPdf(`Facture annexe — ${a.proprietaire}`, [
                            a.objet,
                            `Émise le ${dateCourte(a.date)}`,
                            `Montant TTC : ${euro(a.montant)}`,
                          ])
                        }
                      >
                        Voir
                      </button>
                      {modFinances && (
                        <button
                          type="button"
                          className={bouton}
                          onClick={() => relancer(a.proprietaire, a.objet)}
                        >
                          Relancer
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {honoraires.size === 0 && annexes.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-2 py-6 text-[#646a8a]">
                    Aucune facture due par un propriétaire sur la période.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </ScrollHint>
        {!voirDocuments && (
          <p className="mt-2 text-xs text-[#646a8a]">
            Les factures annexes ne sont pas affichées : votre compte n’a pas accès aux documents.
          </p>
        )}
      </Carte>

      <Dialog open={ouvert} onOpenChange={setOuvert}>
        <DialogContent>
          <DialogTitle>Facture annexe hors contrat</DialogTitle>
          <DialogDescription>
            Facture ponctuelle au propriétaire (travaux, achat d’équipement, intervention
            exceptionnelle…).
          </DialogDescription>
          <form
            className="grid gap-3 text-sm"
            onSubmit={(e) => {
              e.preventDefault();
              enregistrer();
            }}
          >
            <label>
              Propriétaire et logement
              <select className={champ} value={bienId} onChange={(e) => setBienId(e.target.value)}>
                <option value="">Choisir un logement</option>
                {biensFacturables.map((b) => (
                  <option key={b.id} value={b.id}>
                    {proprietaireDe(b.id)} — {b.nom}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Objet
              <input
                className={champ}
                value={objet}
                onChange={(e) => setObjet(e.target.value)}
                placeholder="Ex : Remplacement du chauffe-eau"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label>
                Montant TTC (€)
                <input
                  className={champ}
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={montant}
                  onChange={(e) => setMontant(e.target.value)}
                />
              </label>
              <label>
                Date d’émission
                <input
                  className={champ}
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
            </div>
            {erreur && (
              <p role="alert" className="text-sm text-[#b42318]">
                {erreur}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" className={bouton} onClick={() => setOuvert(false)}>
                Annuler
              </button>
              <button
                type="submit"
                className="min-h-9 rounded-[10px] bg-[#002fa7] px-3 py-1.5 text-[13px] font-bold text-white"
              >
                Émettre la facture
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
