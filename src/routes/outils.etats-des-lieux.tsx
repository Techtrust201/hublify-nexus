import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Camera, ChevronLeft, Columns2, Copy, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { EspaceRedaction } from "@/components/documents/EspaceRedaction";
import { AppShell } from "@/components/layout/AppShell";
import { OngletsOutilsNav } from "@/components/outils/OngletsOutilsNav";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ajouterDocument } from "@/data/documents-store";

import {
  dateEdlAffichee,
  pairesComparaison,
  piecesModele,
  type DossierEdl,
  type EtatPiece,
  type PieceEdl,
} from "@/data/edl-mo1";
import { poserCollection, useSession } from "@/data/session";
import {
  choisirFichierComplet,
  confirmer,
  exporterFichier,
  toastErreur,
  toastOk,
} from "@/lib/feedback";
import { cn } from "@/lib/utils";

function isoAujourdHui() {
  const date = new Date();
  const mois = String(date.getMonth() + 1).padStart(2, "0");
  const jour = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mois}-${jour}`;
}

export const Route = createFileRoute("/outils/etats-des-lieux")({
  head: () => ({
    meta: [{ title: "États des lieux — Hücasa" }],
  }),
  component: PageEdl,
});

type Filtre = "Tous" | "Entrée" | "Sortie" | "Comparer";

function PageEdl() {
  const navigate = useNavigate();
  const session = useSession();
  const [filtre, setFiltre] = useState<Filtre>("Tous");
  const tousDossiers = session.edl;
  const setTousDossiers = (maj: Parameters<typeof poserCollection<"edl">>[1]) =>
    poserCollection("edl", maj);
  const [dossierId, setDossierId] = useState<string | null>(null);
  const [pieceId, setPieceId] = useState<string | null>(null);
  const [logementCompare, setLogementCompare] = useState<string | null>(null);
  const [creer, setCreer] = useState(false);
  const [nomPiece, setNomPiece] = useState("");
  const logements = session.biens.length ? session.biens.map((b) => b.nom) : ["Suzette"];
  const [form, setForm] = useState({
    logement: logements[0] ?? "Suzette",
    type: "Entrée" as DossierEdl["type"],
    occupant: "",
    date: isoAujourdHui(),
  });
  const dossier = tousDossiers.find((d) => d.id === dossierId) ?? null;
  const piece = dossier?.pieces.find((p) => p.id === pieceId) ?? null;
  const paires = useMemo(() => pairesComparaison(tousDossiers), [tousDossiers]);
  const paire = paires.find((p) => p.logement === logementCompare) ?? null;

  const dossiers = useMemo(
    () =>
      filtre === "Tous" || filtre === "Comparer"
        ? tousDossiers
        : tousDossiers.filter((d) => d.type === filtre),
    [filtre, tousDossiers],
  );

  const majPiece = (mut: (p: PieceEdl) => PieceEdl) => {
    const cible = pieceId ?? dossier?.pieces[0]?.id;
    if (!dossierId || !cible) return;
    setTousDossiers((liste) =>
      liste.map((d) =>
        d.id !== dossierId
          ? d
          : { ...d, pieces: d.pieces.map((p) => (p.id === cible ? mut(p) : p)) },
      ),
    );
  };

  const archiver = async (id: string) => {
    const d = tousDossiers.find((x) => x.id === id);
    if (!d) return;
    const ok = await confirmer({
      titre: `Archiver l'état des lieux ${d.type} de ${d.logement} ?`,
      description:
        "Le dossier quitte la liste de travail et devient un document dans Documents → États des lieux.",
      libelleConfirmer: "Archiver",
    });
    if (!ok) return;
    ajouterDocument({
      id: `edl-arch-${d.id}`,
      titre: `EDL ${d.type} — ${d.logement} (${d.occupant})`,
      type: "EDL",
      filtre: "États des lieux",
      logement: d.logement,
      date: dateEdlAffichee(d.id, d.date),
      taille: "PDF",
      modifiePar: "Vous",
      photos: d.pieces.reduce((n, p) => n + p.photos.length, 0),
      vue: "logements",
    });
    setTousDossiers((liste) => liste.filter((x) => x.id !== id));
    if (dossierId === id) {
      setDossierId(null);
      setPieceId(null);
    }
    toastOk("Dossier archivé. Ouverture de Documents → États des lieux.");
    void navigate({ to: "/documents", search: { vue: "etats" } });
  };

  const creerDossier = () => {
    const id = `edl-${Date.now()}`;
    const nouveau: DossierEdl = {
      id,
      logement: form.logement,
      type: form.type,
      occupant: form.occupant.trim() || "Occupant à préciser",
      date: form.date,
      pieces: piecesModele(id),
    };
    setTousDossiers((liste) => [nouveau, ...liste]);
    setCreer(false);
    setFiltre("Tous");
    setDossierId(id);
    setPieceId(null);
    toastOk("État des lieux créé. Complétez chaque pièce puis archivez.");
  };

  const ajouterPiece = () => {
    const nom = nomPiece.trim();
    if (!dossier || !nom) {
      toastErreur("Nommez la pièce avant de l'ajouter.");
      return;
    }
    const id = `p-${Date.now()}`;
    setTousDossiers((liste) =>
      liste.map((d) =>
        d.id !== dossier.id
          ? d
          : {
              ...d,
              pieces: [
                ...d.pieces,
                {
                  id,
                  nom,
                  etat: "ok" as const,
                  commentaire: "À renseigner lors de la visite.",
                  points: [{ id: `pt-${id}`, libelle: "État général", etat: "ok" as const }],
                  photos: [],
                },
              ],
            },
      ),
    );
    setNomPiece("");
    setPieceId(id);
    toastOk(`Pièce « ${nom} » ajoutée.`);
  };

  const copierModifier = () => {
    if (!dossier) return;
    const id = `edl-${Date.now()}`;
    const copie: DossierEdl = {
      ...dossier,
      id,
      type: dossier.type === "Entrée" ? "Sortie" : "Entrée",
      date: new Date().toISOString().slice(0, 10),
      pieces: dossier.pieces.map((p, i) => ({
        ...p,
        id: `${id}-p${i}`,
        photos: [],
        points: p.points.map((pt, j) => ({ ...pt, id: `${id}-pt${i}-${j}` })),
      })),
    };
    setTousDossiers((liste) => [copie, ...liste]);
    setDossierId(id);
    setPieceId(copie.pieces[0]?.id ?? null);
    toastOk("Copie créée. Modifiez-la sans toucher au dossier d'origine.");
  };

  const reprendreAnterieur = (sourceId: string) => {
    if (!dossier) return;
    const source = tousDossiers.find((d) => d.id === sourceId);
    if (!source) return;
    setTousDossiers((liste) =>
      liste.map((d) =>
        d.id !== dossier.id
          ? d
          : {
              ...d,
              pieces: source.pieces.map((p, i) => ({
                ...p,
                id: `${dossier.id}-reprise-${i}`,
                photos: [],
                points: p.points.map((pt, j) => ({
                  ...pt,
                  id: `${dossier.id}-reprise-${i}-${j}`,
                })),
              })),
            },
      ),
    );
    setPieceId(null);
    toastOk(
      `Pièces reprises depuis l'état des lieux du ${dateEdlAffichee(source.id, source.date)}.`,
    );
  };

  return (
    <AppShell
      attendDonnees
      titre="États des lieux"
      sousTitre="Entrée, sortie, salon, cuisine, chambre"
    >
      <section className="mb-4 rounded-2xl border border-[#e3e6ef] bg-white px-4 py-3 sm:px-5">
        <OngletsOutilsNav actif="" />
      </section>
      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-[#e3e6ef]">
        {(["Tous", "Entrée", "Sortie", "Comparer"] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => {
              setFiltre(f);
              setDossierId(null);
              setPieceId(null);
              setLogementCompare(f === "Comparer" ? (paires[0]?.logement ?? null) : null);
            }}
            className={cn(
              "h-11 shrink-0 border-b-2 px-4 text-sm font-medium md:h-[46px]",
              filtre === f
                ? "border-ink bg-tab-active text-[#151a33]"
                : "border-transparent text-[#646a8a]",
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {filtre === "Comparer" && paire && (
        <Comparaison
          paire={paire}
          logements={paires.map((p) => p.logement)}
          onLogement={setLogementCompare}
        />
      )}

      {filtre === "Comparer" && !paire && (
        <div className="rounded-[10px] border border-[#e3e6ef] bg-white p-5">
          <p className="text-sm text-[#151a33]">
            Aucune paire entrée / sortie à comparer. Créez les deux dossiers pour un même logement.
          </p>
          <button
            type="button"
            onClick={() => {
              setFiltre("Tous");
              setCreer(true);
            }}
            className="mt-3 inline-flex h-11 items-center rounded-[10px] bg-[#002fa7] px-3 text-xs font-medium text-white md:h-9"
          >
            Créer un état des lieux
          </button>
        </div>
      )}

      {filtre !== "Comparer" && !dossier && (
        <section className="overflow-hidden rounded-[10px] border border-[#e3e6ef] bg-white">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e3e6ef] px-5 py-4">
            <div>
              <h2 className="text-sm font-medium text-[#151a33]">Dossiers</h2>
              <p className="text-xs text-[#646a8a]">
                Créer, comparer et archiver les états des lieux
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setCreer(true)}
                className="inline-flex h-11 items-center gap-1 rounded-[10px] bg-[#002fa7] px-3 text-xs font-medium text-white md:h-9"
              >
                <Plus className="size-3" /> Créer
              </button>
              <Link
                to="/documents"
                search={{ vue: "etats" }}
                className="inline-flex h-11 items-center text-xs font-medium text-[#002fa7] md:h-9"
              >
                Documents archivés
              </Link>
            </div>
          </header>
          <ul>
            {dossiers.map((d) => (
              <li key={d.id}>
                <div className="flex items-stretch border-b border-[#e3e6ef] last:border-b-0">
                  <button
                    type="button"
                    onClick={() => {
                      setDossierId(d.id);
                      setPieceId("bail-type");
                    }}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#f0f3fc]"
                  >
                    <span>
                      <span className="block text-sm text-[#151a33]">{d.logement}</span>
                      <span className="text-xs text-[#646a8a]">
                        {d.type} · {d.occupant} · {dateEdlAffichee(d.id, d.date)}
                      </span>
                    </span>
                    <span className="rounded border border-[#e3e6ef] px-2 py-0.5 text-xs text-[#646a8a]">
                      {d.pieces.length} pièces
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => archiver(d.id)}
                    className="flex min-h-11 min-w-11 shrink-0 items-center justify-center px-4 text-xs font-medium text-[#646a8a] hover:bg-[#f0f3fc] hover:text-[#151a33]"
                    aria-label={`Archiver ${d.logement} ${d.type}`}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {filtre !== "Comparer" && dossier && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              setDossierId(null);
              setPieceId(null);
            }}
            className="inline-flex min-h-11 items-center gap-1 text-sm text-[#151a33] md:min-h-0"
          >
            <ChevronLeft className="size-4" /> Retour aux dossiers
          </button>
          <EspaceRedaction
            titre={`Bail ${dossier.occupant}`}
            badge="Brouillon"
            sousTitre={dossier.logement}
            meta={
              <span className="text-xs text-[#646a8a]">
                Date de rédaction {dateEdlAffichee(dossier.id, dossier.date)}
              </span>
            }
            unite="pièces renseignées"
            pages={[
              { id: "bail-type", label: "Type de Bail", fait: true },
              { id: "bail-sous", label: "Soussignés", fait: Boolean(dossier.occupant.trim()) },
              {
                id: "bail-loyer",
                label: "Loyer et charges",
                fait: dossier.pieces.some(
                  (p) => p.nom === "Loyer et charges" && p.commentaire.trim(),
                ),
              },
              ...dossier.pieces.map((p) => ({
                id: p.id,
                label: p.nom,
                detail: `${p.photos.length} photo${p.photos.length > 1 ? "s" : ""}`,
                fait: p.photos.length > 0 || !p.commentaire.startsWith("À renseigner"),
              })),
            ]}
            pageActive={pieceId ?? "bail-type"}
            onPage={setPieceId}
            onAjouter={ajouterPiece}
            libelleAjouter="Ajouter une pièce"
            pied={
              <div className="mt-3 space-y-2 border-t border-[#e3e6ef] px-2 pt-3">
                <label className="block text-[11px] text-[#646a8a]">
                  Nom de la pièce
                  <input
                    value={nomPiece}
                    onChange={(e) => setNomPiece(e.target.value)}
                    placeholder="Buanderie"
                    className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] px-2 text-sm text-[#151a33] outline-none md:h-9"
                  />
                </label>
                <p className="text-[11px] text-[#646a8a]">
                  Le nombre de pièces suit la configuration du logement. Saisissez le nom puis «
                  Ajouter une pièce ».
                </p>
                <button
                  type="button"
                  onClick={copierModifier}
                  className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-[#151a33]"
                >
                  <Copy className="size-3" /> Copier et modifier
                </button>
                {tousDossiers.some(
                  (d) => d.logement === dossier.logement && d.id !== dossier.id,
                ) ? (
                  <label className="block text-[11px] text-[#646a8a]">
                    Reprendre un état antérieur
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) reprendreAnterieur(e.target.value);
                      }}
                      className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-2 text-sm text-[#151a33] md:h-9"
                    >
                      <option value="">Choisir…</option>
                      {tousDossiers
                        .filter((d) => d.logement === dossier.logement && d.id !== dossier.id)
                        .map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.type} · {dateEdlAffichee(d.id, d.date)}
                          </option>
                        ))}
                    </select>
                  </label>
                ) : null}
                <button
                  type="button"
                  onClick={() => archiver(dossier.id)}
                  className="inline-flex min-h-11 items-center text-xs text-[#646a8a] hover:text-[#151a33]"
                >
                  Archiver ce dossier
                </button>
              </div>
            }
            apercu={
              pieceId === "bail-type" || pieceId === "bail-sous" || pieceId === "bail-loyer" ? (
                <div className="space-y-3 text-sm text-[#151a33]">
                  {pieceId === "bail-type" && (
                    <label className="block text-xs text-[#646a8a]">
                      Type de bail
                      <select
                        aria-label="Type de bail"
                        value={dossier.type}
                        onChange={(e) =>
                          setTousDossiers((liste) =>
                            liste.map((d) =>
                              d.id === dossier.id
                                ? { ...d, type: e.target.value as DossierEdl["type"] }
                                : d,
                            ),
                          )
                        }
                        className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm text-[#151a33]"
                      >
                        <option>Entrée</option>
                        <option>Sortie</option>
                      </select>
                    </label>
                  )}
                  {pieceId === "bail-sous" && (
                    <label className="block text-xs text-[#646a8a]">
                      Soussignés
                      <input
                        aria-label="Soussignés"
                        value={dossier.occupant}
                        onChange={(e) =>
                          setTousDossiers((liste) =>
                            liste.map((d) =>
                              d.id === dossier.id ? { ...d, occupant: e.target.value } : d,
                            ),
                          )
                        }
                        className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm text-[#151a33] outline-none"
                      />
                    </label>
                  )}
                  {pieceId === "bail-loyer" && (
                    <label className="block text-xs text-[#646a8a]">
                      Loyer et charges
                      <textarea
                        aria-label="Loyer et charges"
                        value={
                          dossier.pieces.find((p) => p.nom === "Loyer et charges")?.commentaire ??
                          ""
                        }
                        onChange={(e) => {
                          const texte = e.target.value;
                          setTousDossiers((liste) =>
                            liste.map((d) => {
                              if (d.id !== dossier.id) return d;
                              const existe = d.pieces.some((p) => p.nom === "Loyer et charges");
                              if (!existe) {
                                return {
                                  ...d,
                                  pieces: [
                                    ...d.pieces,
                                    {
                                      id: `loyer-${d.id}`,
                                      nom: "Loyer et charges",
                                      etat: "ok" as const,
                                      commentaire: texte,
                                      points: [],
                                      photos: [],
                                    },
                                  ],
                                };
                              }
                              return {
                                ...d,
                                pieces: d.pieces.map((p) =>
                                  p.nom === "Loyer et charges" ? { ...p, commentaire: texte } : p,
                                ),
                              };
                            }),
                          );
                        }}
                        className="mt-1 h-24 w-full rounded-[10px] border border-[#e3e6ef] px-3 py-2 text-sm text-[#151a33] outline-none"
                      />
                    </label>
                  )}
                  <label className="block text-xs text-[#646a8a]">
                    Date de rédaction
                    <input
                      type="date"
                      aria-label="Date de rédaction"
                      value={dossier.date}
                      onChange={(e) =>
                        setTousDossiers((liste) =>
                          liste.map((d) =>
                            d.id === dossier.id ? { ...d, date: e.target.value } : d,
                          ),
                        )
                      }
                      className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm text-[#151a33] outline-none"
                    />
                  </label>
                </div>
              ) : (piece ?? dossier.pieces[0]) ? (
                <FichePiece
                  piece={(piece ?? dossier.pieces[0])!}
                  logement={dossier.logement}
                  occupant={dossier.occupant}
                  date={dossier.date}
                  integre
                  onRetour={() => setPieceId(null)}
                  onPhoto={() => {
                    choisirFichierComplet((fichier) => {
                      majPiece((p) => ({
                        ...p,
                        photos: [
                          ...p.photos,
                          {
                            id: `ph-${Date.now()}`,
                            legend: fichier.nom,
                            mime: fichier.mime,
                            base64: fichier.base64,
                          },
                        ],
                      }));
                      toastOk(
                        `Photo ajoutée : ${fichier.nom}. Recto et verso si la pièce l'exige.`,
                      );
                    });
                  }}
                  onValider={() => {
                    majPiece((p) => ({ ...p, etat: "ok" }));
                    toastOk(`${(piece ?? dossier.pieces[0])?.nom ?? "Pièce"} validée.`);
                  }}
                  onPoint={(id) => {
                    majPiece((p) => ({
                      ...p,
                      points: p.points.map((pt) =>
                        pt.id === id ? { ...pt, etat: etatSuivant(pt.etat) } : pt,
                      ),
                    }));
                  }}
                />
              ) : (
                <p className="text-sm text-[#646a8a]">
                  Ajoutez une pièce pour commencer la rédaction.
                </p>
              )
            }
          />
        </div>
      )}

      <Dialog
        open={creer && !dossierId}
        onOpenChange={(o) => {
          if (!o) setCreer(false);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogTitle>Nouvel état des lieux</DialogTitle>
          <DialogDescription>
            Créez un dossier d'entrée ou de sortie, puis renseignez chaque pièce.
          </DialogDescription>
          <label className="mt-3 block text-xs text-[#646a8a]">
            Logement
            <select
              value={form.logement}
              onChange={(e) => setForm((f) => ({ ...f, logement: e.target.value }))}
              className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm text-[#151a33] md:h-9"
            >
              {logements.map((nom) => (
                <option key={nom}>{nom}</option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-xs text-[#646a8a]">
            Type
            <select
              value={form.type}
              onChange={(e) =>
                setForm((f) => ({ ...f, type: e.target.value as DossierEdl["type"] }))
              }
              className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] bg-white px-3 text-sm text-[#151a33] md:h-9"
            >
              <option>Entrée</option>
              <option>Sortie</option>
            </select>
          </label>
          <label className="mt-3 block text-xs text-[#646a8a]">
            Occupant
            <input
              value={form.occupant}
              onChange={(e) => setForm((f) => ({ ...f, occupant: e.target.value }))}
              className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm text-[#151a33] outline-none md:h-9"
              placeholder="Nom du locataire ou voyageur"
            />
          </label>
          <label className="mt-3 block text-xs text-[#646a8a]">
            Date
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              className="mt-1 h-11 w-full rounded-[10px] border border-[#e3e6ef] px-3 text-sm text-[#151a33] outline-none md:h-9"
            />
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreer(false)}
              className="h-11 rounded-[10px] border border-[#e3e6ef] px-4 text-sm md:h-9"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={creerDossier}
              className="h-11 rounded-[10px] bg-[#002fa7] px-4 text-sm font-medium text-white md:h-9"
            >
              Créer le dossier
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function Comparaison({
  paire,
  logements,
  onLogement,
}: {
  paire: { logement: string; entree: DossierEdl; sortie: DossierEdl };
  logements: string[];
  onLogement: (nom: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Columns2 className="size-4 text-[#646a8a]" />
        <label className="text-xs text-[#646a8a]">
          Logement
          <select
            value={paire.logement}
            onChange={(e) => onLogement(e.target.value)}
            className="ml-2 h-9 rounded-[10px] border border-[#e3e6ef] bg-white px-2 text-sm text-[#151a33]"
          >
            {logements.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <p className="text-xs text-[#646a8a]">
          Entrée {dateEdlAffichee(paire.entree.id, paire.entree.date)} · Sortie{" "}
          {dateEdlAffichee(paire.sortie.id, paire.sortie.date)}
        </p>
      </div>
      {paire.entree.pieces.map((entree) => {
        const sortie = paire.sortie.pieces.find((p) => p.nom === entree.nom);
        if (!sortie) return null;
        return (
          <section key={entree.id} className="rounded-[10px] border border-[#e3e6ef] bg-white p-4">
            <h2 className="text-sm font-medium text-[#151a33]">{entree.nom}</h2>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <ColonneCompare titre="Entrée" piece={entree} />
              <ColonneCompare titre="Sortie" piece={sortie} />
            </div>
          </section>
        );
      })}
    </div>
  );
}

function ColonneCompare({ titre, piece }: { titre: string; piece: PieceEdl }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-[#646a8a]">{titre}</p>
      <p className={cn("mt-1 text-sm", classeEtat(piece.etat))}>{libelleEtat(piece.etat)}</p>
      <p className="mt-1 text-xs text-[#151a33]">{piece.commentaire}</p>
      <ul className="mt-2 space-y-1">
        {piece.points.map((pt) => (
          <li key={pt.id} className="flex justify-between text-xs">
            <span className="text-[#151a33]">{pt.libelle}</span>
            <span className={classeEtat(pt.etat)}>{libelleEtat(pt.etat)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FichePiece({
  piece,
  logement,
  occupant,
  date,
  onRetour,
  onPhoto,
  onValider,
  onPoint,
  integre,
}: {
  piece: PieceEdl;
  logement: string;
  occupant: string;
  date: string;
  integre?: boolean;
  onRetour: () => void;
  onPhoto: () => void;
  onValider: () => void;
  onPoint: (id: string) => void;
}) {
  return (
    <div>
      {integre ? null : (
        <button
          type="button"
          onClick={onRetour}
          className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-[#151a33] md:min-h-0"
        >
          <ChevronLeft className="size-4" /> Retour aux pièces
        </button>
      )}
      <article className={integre ? "" : "rounded-[10px] border border-[#e3e6ef] bg-white p-5"}>
        <p className="text-xs text-[#646a8a]">{logement}</p>
        <h2 className="mt-1 text-lg text-[#151a33]">{piece.nom}</h2>
        <p className={cn("mt-2 text-sm", classeEtat(piece.etat))}>{libelleEtat(piece.etat)}</p>
        <p className="mt-3 text-sm text-[#151a33]">{piece.commentaire}</p>
        <ul className="mt-4 space-y-2">
          {piece.points.map((pt) => (
            <li
              key={pt.id}
              className="flex items-center justify-between rounded-[10px] border border-[#e3e6ef] px-3 py-2 text-sm"
            >
              <span className="text-[#151a33]">{pt.libelle}</span>
              <button
                type="button"
                onClick={() => onPoint(pt.id)}
                className={cn(
                  "min-h-11 rounded-[10px] px-2 text-xs font-medium md:min-h-0",
                  classeEtat(pt.etat),
                )}
              >
                {libelleEtat(pt.etat)}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-[#646a8a]">
          Touchez un état pour le faire passer de bon à usure, puis à réparer.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {piece.photos.map((ph) => (
            <button
              key={ph.id}
              type="button"
              onClick={() =>
                exporterFichier(
                  {
                    nom: ph.base64 ? ph.legend : `Photo ${piece.nom} — ${ph.legend}`,
                    ...(ph.mime ? { mime: ph.mime } : {}),
                    ...(ph.base64 ? { base64: ph.base64 } : {}),
                  },
                  {
                    extra: [
                      `Légende : ${ph.legend}`,
                      `Pièce : ${piece.nom}`,
                      `Logement : ${logement}`,
                      `Locataire : ${occupant}`,
                      `Date : ${date}`,
                    ],
                    adresse: logement,
                    logement,
                    locataire: occupant,
                    piece: piece.nom,
                    legende: ph.legend,
                    date,
                  },
                )
              }
              className="flex aspect-square flex-col items-center justify-center gap-1 overflow-hidden rounded-[10px] border border-dashed border-[#e3e6ef] bg-[#f7f8fc] text-xs text-[#646a8a]"
            >
              {ph.base64 && (ph.mime?.startsWith("image/") ?? false) ? (
                <img
                  src={`data:${ph.mime};base64,${ph.base64}`}
                  alt={ph.legend}
                  className="h-full w-full object-cover"
                />
              ) : (
                <>
                  <Camera className="size-4" />
                  {ph.legend}
                </>
              )}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onPhoto}
            className="h-11 rounded-[10px] border border-[#e3e6ef] px-4 text-sm text-[#151a33] md:h-9"
          >
            Ajouter une photo
          </button>
          <button
            type="button"
            onClick={onValider}
            className="h-11 rounded-[10px] bg-[#002fa7] px-4 text-sm font-medium text-white md:h-9"
          >
            Valider la pièce
          </button>
        </div>
      </article>
    </div>
  );
}

function etatSuivant(etat: EtatPiece): EtatPiece {
  if (etat === "ok") return "usure";
  if (etat === "usure") return "a_reparer";
  return "ok";
}

function libelleEtat(etat: EtatPiece) {
  if (etat === "ok") return "Bon état";
  if (etat === "usure") return "Usure normale";
  return "À réparer";
}

function classeEtat(etat: EtatPiece) {
  if (etat === "ok") return "text-[#151a33]";
  if (etat === "usure") return "text-[#646a8a]";
  return "text-danger-loyer";
}
