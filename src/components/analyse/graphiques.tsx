// SOURCE: Hublify V1.0 — Maq V1 Gestionnaire / Analyse

import {
  Area,
  Bar,
  BarChart,
  ComposedChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MoisAnalyse, PartCanal } from "@/lib/analyse-vue";
import { etiquetteMois, type LigneRepartition } from "@/lib/analyse-entete";
import {
  AMBRE,
  COULEURS_CANAL,
  ENCRE,
  ROUGE,
  SAUGE,
  VERT,
  euro,
} from "@/components/analyse/presentation";

function eurosTooltip(value: unknown) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "";
  return euro(Math.round(n * 100));
}

/** Couleurs de la maquette Analyse - Occupation. */
const BLEU_MAQUETTE = "#002fa7";
const VERT_MAQUETTE = "#1f5c4a";
const GRIS_MAQUETTE = "#b8bccb";
const AXE_MAQUETTE = { fontSize: 11, fill: "#646a8a" };

/** Barres du taux d'occupation mensuel, axe 0–100 et mois « janv 26 » (maquette). */
export function GraphiqueOccupationMaquette({ mois }: { mois: MoisAnalyse[] }) {
  const data = mois.map((m) => ({ mois: etiquetteMois(m.cle), taux: m.taux }));
  return (
    <div className="h-56 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barCategoryGap="28%">
          <XAxis
            dataKey="mois"
            tick={AXE_MAQUETTE}
            axisLine={false}
            tickLine={false}
            interval={data.length > 8 ? 1 : 0}
          />
          <YAxis
            tick={AXE_MAQUETTE}
            axisLine={false}
            tickLine={false}
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            width={32}
          />
          <Tooltip formatter={(v) => [`${v} %`, "Occupation"]} />
          <Bar dataKey="taux" fill={BLEU_MAQUETTE} radius={[5, 5, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Courbes avec points : période sélectionnée contre la même fenêtre un an plus tôt. */
export function GraphiqueProgressionOccupation({ mois }: { mois: MoisAnalyse[] }) {
  const data = mois.map((m) => ({
    mois: etiquetteMois(m.cle).split(" ")[0],
    "Période sélectionnée": m.taux,
    "Année précédente": m.tauxPrecedent,
  }));
  return (
    <div className="h-56 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data}>
          <CartesianGrid stroke="#eef0f5" vertical={false} />
          <XAxis
            dataKey="mois"
            tick={AXE_MAQUETTE}
            axisLine={false}
            tickLine={false}
            interval={data.length > 8 ? 1 : 0}
          />
          <YAxis tick={AXE_MAQUETTE} axisLine={false} tickLine={false} unit=" %" width={44} />
          <Tooltip formatter={(v) => `${v} %`} />
          <Legend iconType="plainline" wrapperStyle={{ fontSize: 11, color: "#646a8a" }} />
          <Line
            type="monotone"
            dataKey="Période sélectionnée"
            stroke={VERT_MAQUETTE}
            strokeWidth={2}
            dot={{ r: 3, fill: "#fff", strokeWidth: 2 }}
          />
          <Line
            type="monotone"
            dataKey="Année précédente"
            stroke={GRIS_MAQUETTE}
            strokeWidth={2}
            dot={{ r: 3, fill: "#fff", strokeWidth: 2 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Anneau de la répartition (réservé par canal + fermé). Anneau gris quand tout est à 0. */
export function GraphiqueRepartition({ lignes }: { lignes: LigneRepartition[] }) {
  const pleines = lignes.filter((l) => l.nuits > 0);
  const data =
    pleines.length > 0 ? pleines : [{ id: "vide", libelle: "", couleur: "#eef0f5", nuits: 1 }];
  return (
    <div className="mx-auto h-44 w-44 shrink-0" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="nuits"
            nameKey="libelle"
            innerRadius={52}
            outerRadius={74}
            paddingAngle={pleines.length > 1 ? 2 : 0}
            stroke="none"
            isAnimationActive={false}
          >
            {data.map((l) => (
              <Cell key={l.id} fill={l.couleur} />
            ))}
          </Pie>
          {pleines.length > 0 && <Tooltip formatter={(v, nom) => [`${v} nuits`, String(nom)]} />}
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GraphiqueEncaissements({ mois }: { mois: MoisAnalyse[] }) {
  const data = mois.map((m) => ({
    mois: m.labelCourt,
    Encaissés: m.encaise / 100,
    Restant: m.restant / 100,
  }));
  return (
    <div className="h-56 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={2}>
          <CartesianGrid vertical={false} stroke="#E5E7EB" />
          <XAxis
            dataKey="mois"
            tick={{ fontSize: 11, fill: "#99A1AF" }}
            interval={data.length > 8 ? 1 : 0}
          />
          <YAxis tick={{ fontSize: 11, fill: "#99A1AF" }} width={48} />
          <Tooltip formatter={(v) => eurosTooltip(v)} />
          <Legend />
          <Bar dataKey="Encaissés" fill={BLEU_MAQUETTE} radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey="Restant" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GraphiqueProgression({
  mois,
  serieA,
  serieB,
  nomA,
  nomB,
}: {
  mois: MoisAnalyse[];
  serieA: "taux" | "net" | "revenuNet";
  serieB: "tauxPrecedent" | "brut" | "revenuBrut";
  nomA: string;
  nomB: string;
}) {
  const data = mois.map((m) => ({
    mois: m.labelCourt,
    [nomA]: serieA === "taux" ? m.taux : (serieA === "revenuNet" ? m.revenuNet : m.net) / 100,
    [nomB]:
      serieB === "tauxPrecedent"
        ? m.tauxPrecedent
        : (serieB === "revenuBrut" ? m.revenuBrut : m.brut) / 100,
  }));
  return (
    <div className="h-52 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data}>
          <CartesianGrid stroke="#E5E7EB" vertical={false} />
          <XAxis
            dataKey="mois"
            tick={{ fontSize: 11, fill: "#99A1AF" }}
            interval={data.length > 8 ? 1 : 0}
          />
          <YAxis tick={{ fontSize: 11, fill: "#99A1AF" }} width={48} />
          <Tooltip formatter={(v) => (serieA === "taux" ? `${v} %` : eurosTooltip(v))} />
          <Legend />
          <Area
            type="monotone"
            dataKey={nomA}
            stroke={SAUGE}
            fill={VERT}
            fillOpacity={0.55}
            strokeWidth={2}
            dot={false}
          />
          <Line type="monotone" dataKey={nomB} stroke={ROUGE} strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GraphiqueCanaux({ canaux }: { canaux: PartCanal[] }) {
  const data = canaux.filter((c) => c.nuits > 0);
  return (
    <div className="mx-auto h-44 w-44">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="nuits"
            nameKey="canal"
            innerRadius={52}
            outerRadius={74}
            paddingAngle={2}
            stroke="none"
          >
            {data.map((c, i) => (
              <Cell key={c.canal} fill={COULEURS_CANAL[i % COULEURS_CANAL.length]} />
            ))}
          </Pie>
          <Tooltip formatter={(v, nom) => [`${v} nuits`, String(nom)]} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
