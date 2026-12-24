import { useState, type ReactNode } from "react";
import { Camera, Lightbulb } from "lucide-react";
import { ajouterDocument } from "@/data/documents-store";
import type { EtatSession } from "@/data/etat-session";
import { idNouveau, poserCollection } from "@/data/session";
import { toastOk } from "@/lib/feedback";
import { telechargerTexteDocument } from "./GestionModals";
import { BandeauAstuceGestion } from "./GestionSubPage";

const BTN_PRIMARY =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] bg-[#002fa7] px-4 py-2.5 text-[15px] font-bold text-white transition hover:bg-[#00238a] disabled:cursor-not-allowed disabled:opacity-50";
const BTN_GHOST =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[#e3e7f0] bg-white px-4 py-2.5 text-[15px] font-bold text-[#0f172a] transition hover:bg-[#f6f8fd] disabled:cursor-not-allowed disabled:opacity-50";
const CTRL =
  "mt-1 h-10 min-w-0 rounded-[10px] border border-[#e3e7f0] bg-white px-3 text-[14px] font-normal text-[#0f172a] outline-none focus:border-[#002fa7]";
const LMINI = "flex flex-col text-[12.5px] font-semibold text-[#0f172a]";
const PANEL = "rounded-[16px] border border-[#e3e7f0] bg-white p-4";
const ANC = "rounded-[14px] border border-[#e3e7f0] bg-white p-4";

function BarreRetour({ onRetour, children }: { onRetour: () => void; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-[14px] border border-[#e3e7f0] bg-white px-3.5 py-2.5">
      <button type="button" onClick={onRetour} className={BTN_PRIMARY}>
        Retour
      </button>
      <span className="flex-1" />
      {children}
    </div>
  );
}

const EK = [
  ["ee", "État des lieux d’entrée"],
  ["es", "État des lieux de sortie"],
  ["il", "Inventaire logement"],
  ["im", "Inventaire mobilier"],
] as const;
type EkCle = (typeof EK)[number][0];

/** Page « Gestion - États des lieux, Inventaire · créer un document » (maquette edlCreate). */
export function PageCreerEdl({
  session,
  auteur,
  aujourdHuiIso,
  onRetour,
}: {
  session: EtatSession;
  auteur: string;
  aujourdHuiIso: string;
  onRetour: () => void;
}) {
  const [kind, setKind] = useState<EkCle>("ee");
  const [logement, setLogement] = useState(session.biens[0]?.nom ?? "Général");
  const [occupant, setOccupant] = useState("");
  const [source, setSource] = useState<string>("");
  const nomKind = EK.find(([k]) => k === kind)?.[1] ?? "";
  const estEdl = kind === "ee" || kind === "es";

  const existants = estEdl
    ? session.edl
        .filter((e) =>
          kind === "ee" ? e.type === "Entrée" : e.type === "Sortie" || e.type === "Entrée",
        )
        .map((e) => ({
          id: "e-" + e.id,
          logement: e.logement,
          libelle: "État des lieux " + e.type.toLowerCase(),
          date: e.date,
          occ: e.occupant,
          pieces: e.pieces,
          edl: e,
        }))
        .sort((a, b) => (b.logement === logement ? 1 : 0) - (a.logement === logement ? 1 : 0))
    : [];
  void auteur;

  const creer = (pieces: (typeof session.edl)[number]["pieces"]) => {
    if (estEdl) {
      poserCollection("edl", (liste) => [
        {
          id: idNouveau("edl"),
          logement,
          type: kind === "ee" ? "Entrée" : "Sortie",
          occupant: occupant.trim(),
          date: aujourdHuiIso,
          pieces: pieces.map((p) => ({ ...p })),
        },
        ...liste,
      ]);
    } else {
      const lib = kind === "il" ? "Inventaire logement" : "Inventaire mobilier";
      ajouterDocument({
        id: idNouveau("doc"),
        titre: lib + " — " + logement,
        type: lib,
        filtre: lib,
        logement,
        date: aujourdHuiIso,
        taille: "—",
        modifiePar: auteur,
        photos: 0,
        vue: "logements",
      });
    }
  };

  return (
    <div className="space-y-3.5 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#0f172a]">
      <BandeauAstuceGestion />
      <BarreRetour onRetour={onRetour} />
      <h1 className="m-0 text-[clamp(26px,3vw,34px)] font-bold leading-[1.1] text-[#0f172a]">
        Gestion - États des lieux, Inventaire{" "}
        <small className="text-[18px] font-medium text-[#667085]">· créer un document</small>
      </h1>
      <div className={PANEL}>
        <div className="mb-3 flex flex-wrap gap-3.5">
          <label className={LMINI}>
            Type de document
            <select
              aria-label="Type de document"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as EkCle);
                setSource("");
              }}
              className={CTRL}
            >
              {EK.map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label className={LMINI}>
            Logement
            <select
              aria-label="Logement"
              value={logement}
              onChange={(e) => setLogement(e.target.value)}
              className={CTRL}
            >
              {session.biens.length === 0 ? <option value="Général">Général</option> : null}
              {session.biens.map((b) => (
                <option key={b.id} value={b.nom}>
                  {b.nom}
                </option>
              ))}
            </select>
          </label>
          <label className={LMINI}>
            Occupant
            <input
              aria-label="Occupant"
              value={occupant}
              onChange={(e) => setOccupant(e.target.value)}
              placeholder="Nom de l’occupant"
              className={CTRL + " min-w-[220px]"}
            />
          </label>
        </div>
        <div className={ANC}>
          <h3 className="m-0 text-[16px] font-bold">
            {estEdl
              ? "Créer un état des lieux, comprenant l’inventaire du logement et du mobilier."
              : "Créer un " + nomKind.toLowerCase() + "."}
          </h3>
          <p className="mb-0 mt-1.5 text-[14px] leading-relaxed text-[#344054]">
            {estEdl
              ? "L’état des lieux décrit précisément l’état général du logement à une date précise, pièce par pièce : sols, murs, plafonds, menuiseries, inventaire du mobilier et du logement, ainsi que les éventuelles dégradations ou anomalies constatées, afin de servir de référence lors de la sortie du locataire."
              : kind === "il"
                ? "L’inventaire logement recense les équipements fixes attachés au logement (meubles de cuisine, placards intégrés, sanitaires…), pièce par pièce."
                : "L’inventaire mobilier recense les biens déplaçables : meubles, électroménager en pose libre, ustensiles et décoration, pièce par pièce."}
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className={ANC}>
              <h3 className="m-0 mb-2 text-[15px] font-bold">{nomKind}s enregistrés</h3>
              {existants.length === 0 ? (
                <p className="my-2 text-[14px] text-[#667085]">
                  Aucun document de ce type pour l’instant.
                </p>
              ) : (
                <div className="max-h-[320px] space-y-1.5 overflow-y-auto">
                  {existants.map((e) => (
                    <label
                      key={e.id}
                      className="flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-[#e3e7f0] px-3 py-2"
                    >
                      <input
                        type="radio"
                        name="edl-src"
                        value={e.id}
                        checked={source === e.id}
                        onChange={() => setSource(e.id)}
                        className="mt-1"
                      />
                      <span className="min-w-0 flex-1 text-[14px]">
                        <b>{e.logement}</b> · {e.libelle}
                        <small className="block text-[12.5px] text-[#667085]">
                          {e.date}
                          {e.occ ? " · " + e.occ : ""}
                        </small>
                      </span>
                    </label>
                  ))}
                </div>
              )}
              <p className="mb-3 mt-2 text-[12px] text-[#667085]">
                Dupliquez un document existant pour reprendre sa structure (pièces, éléments,
                inventaire) : un nouveau document modifiable est créé pour le logement et l’occupant
                choisis.
              </p>
              <button
                type="button"
                disabled={!existants.length || !source}
                onClick={() => {
                  const src = existants.find((e) => e.id === source);
                  creer(src ? src.pieces : []);
                  toastOk("Document dupliqué pour " + logement + ".");
                  onRetour();
                }}
                className={BTN_PRIMARY}
              >
                Dupliquer
              </button>
            </div>
            <div className={ANC + " flex flex-col items-center justify-center text-center"}>
              <span className="text-[34px] leading-none" aria-hidden>
                📝
              </span>
              <h3 className="mb-1 mt-2 text-[15px] font-bold">
                Créer un nouvel {estEdl ? "état des lieux" : "inventaire"}
              </h3>
              <p className="mb-3 mt-0 text-[14px] text-[#667085]">
                {logement} · {nomKind.toLowerCase()}
              </p>
              <button
                type="button"
                onClick={() => {
                  creer([]);
                  toastOk(nomKind + " créé pour " + logement + ".");
                  onRetour();
                }}
                className={BTN_PRIMARY}
              >
                Commencer
              </button>
            </div>
          </div>
          <div className="mt-3 flex gap-2.5 rounded-[12px] bg-[#f6f8fd] p-3 text-[13.5px]">
            <Lightbulb className="mt-0.5 size-5 shrink-0 text-[#002fa7]" aria-hidden />
            <div>
              <b>La méthode type :</b> vérifiez que l’éclairage des pièces est suffisant, commencez
              la visite par l’entrée puis chaque pièce dans le même ordre, sans revenir en arrière.
              Terminez par les annexes, les compteurs et les clés. Dans chaque pièce, observez
              systématiquement les mêmes éléments : plafond, murs, sol, fenêtres, portes, prises,
              éclairages et équipements.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

type Cle = {
  id: string;
  type: "Clé" | "Badge" | "Boîte à clés" | "Télécommande" | "Bip parking";
  num: string;
  etage: string;
  porte: string;
  serr: string;
  code: string;
  autre: string;
  loc: string;
  prix: string;
  assign: string;
  photos: number;
  perdu: boolean;
};
const KT = ["Clé", "Badge", "Boîte à clés", "Télécommande", "Bip parking"] as const;
const AS = ["Locataire", "Voyageur", "Prestataire", "Propriétaire", "Conciergerie", "Boîte à clés"];
const nouvelleCle = (): Cle => ({
  id: idNouveau("cle"),
  type: "Clé",
  num: "",
  etage: "",
  porte: "",
  serr: "",
  code: "",
  autre: "",
  loc: "",
  prix: "0",
  assign: "Locataire",
  photos: 0,
  perdu: false,
});

/** Page « Gestion clés et badges » (maquette keysEditor), ouverte par « + Créer » sur Gestion - Accès. */
export function PageClesBadges({
  session,
  auteur,
  aujourdHuiIso,
  onRetour,
}: {
  session: EtatSession;
  auteur: string;
  aujourdHuiIso: string;
  onRetour: () => void;
}) {
  const [logement, setLogement] = useState(session.biens[0]?.nom ?? "Général");
  const [onglet, setOnglet] = useState<"info" | "imm">("info");
  const [vue, setVue] = useState<"cles" | "instructions">("cles");
  const [cles, setCles] = useState<Cle[]>(() => [nouvelleCle()]);
  const [ins, setIns] = useState("");
  const [restit, setRestit] = useState("");
  const [etapes, setEtapes] = useState<string[]>([]);
  const bien = session.biens.find((b) => b.nom === logement);
  const immeuble = bien?.immeubleId
    ? session.immeubles.find((x) => x.id === bien.immeubleId)
    : undefined;

  const maj = (id: string, patch: Partial<Cle>) =>
    setCles((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  const enregistrerCles = () => {
    cles.forEach((c) => {
      const estBadge = c.type === "Badge";
      ajouterDocument({
        id: idNouveau("doc"),
        titre:
          "Gestion " +
          (estBadge ? "badges" : "clés") +
          " — " +
          logement +
          (c.num ? " (" + c.num + ")" : ""),
        type: estBadge ? "Gestion des badges" : "Gestion des clés",
        filtre: estBadge ? "Gestion des badges" : "Gestion des clés",
        logement,
        date: aujourdHuiIso,
        taille: "—",
        modifiePar: auteur,
        photos: c.photos,
        vue: "logements",
      });
    });
    toastOk("Clés et badges enregistrés pour " + logement + ".");
    onRetour();
  };

  if (vue === "instructions") {
    return (
      <div className="space-y-3.5 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#0f172a]">
        <BandeauAstuceGestion />
        <BarreRetour onRetour={onRetour}>
          <button type="button" onClick={() => setVue("cles")} className={BTN_GHOST}>
            Clés et badges
          </button>
        </BarreRetour>
        <div>
          <h1 className="m-0 text-[clamp(26px,3vw,34px)] font-bold leading-[1.1]">
            Instructions d’accès{" "}
            <small className="text-[18px] font-medium text-[#667085]">· {logement}</small>
          </h1>
          <p className="mb-0 mt-1 text-[14px] text-[#667085]">
            Ce que le résident voit dans « Instructions d’accès » sur la page d’accueil de
            l’application, après son check-in. Adresse, digicode, boîte à clés, badges et prix de
            remplacement viennent de la fiche logement, de l’immeuble et de la gestion des clés.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className={ANC}>
            <label className={LMINI}>
              Logement
              <select
                aria-label="Logement"
                value={logement}
                onChange={(e) => setLogement(e.target.value)}
                className={CTRL}
              >
                {session.biens.map((b) => (
                  <option key={b.id} value={b.nom}>
                    {b.nom}
                  </option>
                ))}
              </select>
            </label>
            <label className={LMINI + " mt-2.5"}>
              Indications
              <textarea
                rows={3}
                value={ins}
                onChange={(e) => setIns(e.target.value)}
                className={CTRL + " w-full py-2"}
              />
            </label>
            <div className="mt-2.5 text-[12.5px] font-semibold">Étapes en photos</div>
            {etapes.map((t, i) => (
              <div key={i} className="mt-1.5 flex items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#e0e9ff] text-[12px] font-bold text-[#002fa7]">
                  {i + 1}
                </span>
                <input
                  aria-label={"Étape " + (i + 1)}
                  value={t}
                  onChange={(e) =>
                    setEtapes((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))
                  }
                  className={CTRL + " mt-0 flex-1"}
                />
                <label className="inline-flex h-10 cursor-pointer items-center gap-1 rounded-[10px] border border-dashed border-[#c7d2f5] px-3 text-[13px] text-[#002fa7]">
                  <Camera className="size-4" aria-hidden /> Photo
                  <input type="file" accept="image/*" hidden />
                </label>
                <button
                  type="button"
                  aria-label="Retirer l’étape"
                  onClick={() => setEtapes((prev) => prev.filter((_, j) => j !== i))}
                  className="grid size-8 cursor-pointer place-items-center rounded-[8px] text-[18px] text-[#667085] hover:bg-[#f2f4fa]"
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setEtapes((prev) => [...prev, ""])}
              className="mt-2 cursor-pointer text-[13.5px] font-semibold text-[#002fa7] hover:underline"
            >
              + Ajouter une étape
            </button>
            <label className={LMINI + " mt-2.5"}>
              Restitution des clés
              <input
                value={restit}
                onChange={(e) => setRestit(e.target.value)}
                className={CTRL + " w-full"}
              />
            </label>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  ajouterDocument({
                    id: idNouveau("doc"),
                    titre: "Instructions d’accès — " + logement,
                    type: "Instructions d’accès",
                    filtre: "Instructions d’accès",
                    logement,
                    date: aujourdHuiIso,
                    taille: "—",
                    modifiePar: auteur,
                    photos: 0,
                    vue: "logements",
                  });
                  toastOk("Instructions d’accès enregistrées pour " + logement + ".");
                  onRetour();
                }}
                className={BTN_PRIMARY}
              >
                Enregistrer
              </button>
            </div>
          </div>
          <div>
            <small className="text-[12.5px] text-[#667085]">
              Aperçu dans l’application du résident
            </small>
            <div className="mt-1 overflow-hidden rounded-[22px] border-[6px] border-[#0f172a] bg-white">
              <div className="bg-[#002fa7] px-3 py-2 text-[13px] font-bold text-white">
                Instructions d’accès
              </div>
              <dl className="m-0 divide-y divide-[#eef1f7] text-[12.5px]">
                {[
                  ["Adresse", bien?.adresse ?? "—"],
                  ["Digicode", "—"],
                  ["Clés", "Porte d’entrée"],
                  ["Restitution", restit || "—"],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2 px-3 py-1.5">
                    <dt className="text-[#667085]">{k}</dt>
                    <dd className="m-0 text-right font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="px-3 py-2 text-[12px]">
                <b className="block">Indications</b>
                <p className="m-0">{ins || "—"}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5 font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-[#0f172a]">
      <BandeauAstuceGestion />
      <BarreRetour onRetour={onRetour}>
        <button type="button" onClick={() => setVue("instructions")} className={BTN_GHOST}>
          Instructions d’accès
        </button>
        <button
          type="button"
          onClick={() => setCles((prev) => [...prev, nouvelleCle()])}
          className={BTN_PRIMARY}
        >
          + Créer
        </button>
      </BarreRetour>
      <div>
        <h1 className="m-0 text-[clamp(26px,3vw,34px)] font-bold leading-[1.1]">
          Gestion clés et badges{" "}
          <small className="text-[18px] font-medium text-[#667085]">· {logement}</small>
        </h1>
        <p className="mb-0 mt-1 text-[14px] text-[#667085]">Ajouter ou modifier une information</p>
      </div>
      <div className={PANEL + " max-w-[980px]"}>
        <div className="mb-3 flex gap-1 border-b border-[#e3e7f0]" role="tablist">
          {(
            [
              ["info", "Informations"],
              ["imm", "Immeuble"],
            ] as const
          ).map(([k, n]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={onglet === k}
              onClick={() => setOnglet(k)}
              className={
                "-mb-px cursor-pointer border-b-2 px-3 py-2 text-[14px] " +
                (onglet === k
                  ? "border-[#002fa7] font-bold text-[#002fa7]"
                  : "border-transparent font-medium text-[#667085]")
              }
            >
              {n}
            </button>
          ))}
        </div>
        <div className={ANC + " mb-2.5"}>
          <label className={LMINI}>
            Nom du lieu / logement
            <select
              aria-label="Nom du lieu / logement"
              value={logement}
              onChange={(e) => setLogement(e.target.value)}
              className={CTRL + " w-full sm:w-[320px]"}
            >
              {session.biens.length === 0 ? <option value="Général">Général</option> : null}
              {session.biens.map((b) => (
                <option key={b.id} value={b.nom}>
                  {b.nom}
                </option>
              ))}
            </select>
          </label>
        </div>
        {onglet === "imm" ? (
          <div className={ANC}>
            {immeuble ? (
              <>
                <h3 className="m-0 text-[15px] font-bold">{immeuble.nom}</h3>
                <p className="mb-0 mt-1 text-[14px]">{immeuble.adresse}</p>
              </>
            ) : (
              <p className="m-0 text-[14px] text-[#667085]">
                Ce logement n’est rattaché à aucun immeuble. Rattachez-le depuis la fiche logement,
                onglet Immeuble.
              </p>
            )}
          </div>
        ) : (
          <>
            {cles.map((c, i) => (
              <div key={c.id} className={ANC + " mb-2.5" + (c.perdu ? " border-[#f3b4b4]" : "")}>
                <div className="mb-2 flex items-center justify-between">
                  <b className="text-[14px]">
                    {c.type} {i + 1}
                    {c.perdu ? <span className="text-[#d9442f]"> · déclaré perdu</span> : null}
                  </b>
                  <button
                    type="button"
                    aria-label="Supprimer"
                    onClick={() => setCles((prev) => prev.filter((x) => x.id !== c.id))}
                    className="grid size-8 cursor-pointer place-items-center rounded-[8px] text-[18px] text-[#667085] hover:bg-[#f2f4fa]"
                  >
                    ×
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
                  <label className={LMINI}>
                    Type
                    <select
                      aria-label="Type"
                      value={c.type}
                      onChange={(e) => maj(c.id, { type: e.target.value as Cle["type"] })}
                      className={CTRL}
                    >
                      {KT.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <label className={LMINI + " md:col-span-2"}>
                    Numéro
                    <input
                      aria-label="Numéro"
                      value={c.num}
                      onChange={(e) => maj(c.id, { num: e.target.value })}
                      className={CTRL}
                    />
                  </label>
                  <label className={LMINI}>
                    Étage
                    <input
                      aria-label="Étage"
                      value={c.etage}
                      onChange={(e) => maj(c.id, { etage: e.target.value })}
                      className={CTRL}
                    />
                  </label>
                  <label className={LMINI}>
                    Numéro de porte
                    <input
                      aria-label="Numéro de porte"
                      value={c.porte}
                      onChange={(e) => maj(c.id, { porte: e.target.value })}
                      className={CTRL}
                    />
                  </label>
                  <label className={LMINI}>
                    N° de serrure / boîte
                    <input
                      aria-label="N° de serrure / boîte"
                      value={c.serr}
                      onChange={(e) => maj(c.id, { serr: e.target.value })}
                      className={CTRL}
                    />
                  </label>
                  <label className={LMINI}>
                    Code serrure
                    <input
                      aria-label="Code serrure"
                      value={c.code}
                      onChange={(e) => maj(c.id, { code: e.target.value })}
                      className={CTRL}
                    />
                  </label>
                  <label className={LMINI}>
                    Autre
                    <input
                      aria-label="Autre"
                      value={c.autre}
                      onChange={(e) => maj(c.id, { autre: e.target.value })}
                      className={CTRL}
                    />
                  </label>
                  <label className={LMINI + " col-span-2 md:col-span-4"}>
                    Localisation
                    <textarea
                      aria-label="Localisation"
                      rows={2}
                      placeholder="Ex : porte de gauche"
                      value={c.loc}
                      onChange={(e) => maj(c.id, { loc: e.target.value })}
                      className={CTRL + " py-2"}
                    />
                  </label>
                  <label className={LMINI}>
                    Prix indicatif de remplacement (€)
                    <input
                      aria-label="Prix indicatif de remplacement (€)"
                      type="number"
                      min={0}
                      value={c.prix}
                      onChange={(e) => maj(c.id, { prix: e.target.value })}
                      className={CTRL}
                    />
                  </label>
                  <label className={LMINI}>
                    Assigné à
                    <select
                      aria-label="Assigné à"
                      value={c.assign}
                      onChange={(e) => maj(c.id, { assign: e.target.value })}
                      className={CTRL}
                    >
                      {AS.map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </label>
                  <label className="inline-flex cursor-pointer items-end gap-1 pb-2 text-[13px] text-[#002fa7]">
                    <Camera className="size-4" aria-hidden /> {c.photos} photo(s) +
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={() => maj(c.id, { photos: c.photos + 1 })}
                    />
                  </label>
                  <div className="flex flex-wrap items-end gap-3 pb-2 text-[13px]">
                    <button
                      type="button"
                      onClick={() => maj(c.id, { perdu: !c.perdu })}
                      className="cursor-pointer font-semibold text-[#002fa7] hover:underline"
                    >
                      {c.perdu ? "Annuler la perte" : "Déclarer perdu"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCles((prev) => [...prev, { ...c, id: idNouveau("cle"), perdu: false }])
                      }
                      className="cursor-pointer font-semibold text-[#002fa7] hover:underline"
                    >
                      Dupliquer
                    </button>
                  </div>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setCles((prev) => [...prev, nouvelleCle()])}
              className={BTN_GHOST + " w-full"}
            >
              + Ajouter clé ou badge
            </button>
          </>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              telechargerTexteDocument(
                "Cles_et_badges_" + logement.replace(/[^\wÀ-ÿ]+/g, "_") + ".txt",
                "Clés et badges — " +
                  logement +
                  "\n" +
                  cles
                    .map(
                      (c, i) =>
                        c.type +
                        " " +
                        (i + 1) +
                        " · n° " +
                        (c.num || "—") +
                        " · " +
                        (c.loc || "—") +
                        " · assigné à " +
                        c.assign,
                    )
                    .join("\n"),
              )
            }
            className="cursor-pointer text-[13.5px] font-semibold text-[#002fa7] hover:underline"
          >
            Extraire le tableau récapitulatif du logement
          </button>
          <button type="button" onClick={enregistrerCles} className={BTN_PRIMARY}>
            Enregistrer
          </button>
        </div>
      </div>
    </div>
  );
}
