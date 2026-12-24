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

function EtiquetteMoisDeuxLignes(props: { x?: number; y?: number; payload?: { value?: string } }) {
  const { x = 0, y = 0, payload } = props;
  const texte = String(payload?.value ?? "");
  const [moisCourt = texte, anneeCourte = ""] = texte.split(" ");
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={10} textAnchor="middle" fill="#646a8a" fontSize={10}>
        {moisCourt}
      </text>
      {anneeCourte ? (
        <text x={0} y={21} textAnchor="middle" fill="#646a8a" fontSize={9} opacity={0.75}>
          {anneeCourte}
        </text>
      ) : null}
    </g>
  );
}

/** Barres du taux d'occupation mensuel, axe 0–100 et 12 mois « janv / 26 » (maquette). */
export function GraphiqueOccupationMaquette({ mois }: { mois: MoisAnalyse[] }) {
  const data = mois.map((m) => ({ mois: etiquetteMois(m.cle), taux: m.taux }));
  return (
    <div className="h-56 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          barCategoryGap="28%"
          margin={{ top: 8, right: 6, left: 0, bottom: 8 }}
        >
          <CartesianGrid vertical={false} stroke="#d4dcf6" />
          <XAxis
            dataKey="mois"
            tick={<EtiquetteMoisDeuxLignes />}
            axisLine={false}
            tickLine={false}
            interval={0}
            height={30}
          />
          <YAxis
            tick={AXE_MAQUETTE}
            axisLine={false}
            tickLine={false}
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            width={30}
          />
          <Tooltip formatter={(v) => [`${v} %`, "Occupation"]} />
          <Bar
            dataKey="taux"
            fill={BLEU_MAQUETTE}
            radius={[5, 5, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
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
  const toutAZero = data.every(
    (d) => d["Période sélectionnée"] === 0 && d["Année précédente"] === 0,
  );
  return (
    <div className="h-56 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid stroke="#d4dcf6" vertical={false} />
          <XAxis
            dataKey="mois"
            tick={AXE_MAQUETTE}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <YAxis
            tick={AXE_MAQUETTE}
            axisLine={false}
            tickLine={false}
            unit=" %"
            width={48}
            {...(toutAZero
              ? { domain: [0, 100] as [number, number], ticks: [0, 25, 50, 75, 100] }
              : {})}
          />
          <Tooltip formatter={(v) => `${v} %`} />
          <Legend iconType="plainline" wrapperStyle={{ fontSize: 11, color: "#646a8a" }} />
          <Line
            type="monotone"
            dataKey="Période sélectionnée"
            stroke={VERT_MAQUETTE}
            strokeWidth={2}
            dot={{ r: 3.5, fill: "#fff", stroke: VERT_MAQUETTE, strokeWidth: 2 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="Année précédente"
            stroke={GRIS_MAQUETTE}
            strokeWidth={2}
            dot={{ r: 3, fill: "#fff", stroke: GRIS_MAQUETTE, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Anneau de la répartition (réservé par canal + fermé). État vide épuré quand tout est à 0. */
export function GraphiqueRepartition({ lignes }: { lignes: LigneRepartition[] }) {
  const pleines = lignes.filter((l) => l.nuits > 0);
  if (pleines.length === 0) {
    return (
      <div className="mx-auto flex h-44 w-44 shrink-0 items-center justify-center" aria-hidden>
        <svg viewBox="0 0 180 180" className="h-44 w-44">
          <circle
            cx="90"
            cy="90"
            r="60"
            fill="none"
            stroke="#e3e6ef"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <text x="90" y="88" textAnchor="middle" fill="#151a33" fontSize="22" fontWeight="800">
            0 %
          </text>
          <text x="90" y="106" textAnchor="middle" fill="#646a8a" fontSize="11">
            0 nuit
          </text>
        </svg>
      </div>
    );
  }
  return (
    <div className="mx-auto h-44 w-44 shrink-0" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={pleines}
            dataKey="nuits"
            nameKey="libelle"
            innerRadius={52}
            outerRadius={74}
            paddingAngle={pleines.length > 1 ? 2 : 0}
            stroke="none"
            isAnimationActive={false}
          >
            {pleines.map((l) => (
              <Cell key={l.id} fill={l.couleur} />
            ))}
          </Pie>
          <Tooltip formatter={(v, nom) => [`${v} nuits`, String(nom)]} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barres Encaissés / Restant à encaisser, 12 mois « janv / 26 » (maquette Analyse). */
export function GraphiqueEncaissements({ mois }: { mois: MoisAnalyse[] }) {
  const data = mois.map((m) => ({
    mois: etiquetteMois(m.cle),
    Encaissés: Math.round(m.encaise / 100),
    Restant: Math.round(m.restant / 100),
  }));
  const toutAZero = data.every((d) => d.Encaissés === 0 && d.Restant === 0);
  return (
    <div className="h-56 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={2} margin={{ top: 8, right: 6, left: 0, bottom: 8 }}>
          <CartesianGrid vertical={false} stroke="#d4dcf6" strokeDasharray="3 3" />
          <XAxis
            dataKey="mois"
            tick={<EtiquetteMoisDeuxLignes />}
            axisLine={false}
            tickLine={false}
            interval={0}
            height={30}
          />
          <YAxis
            tick={AXE_MAQUETTE}
            axisLine={false}
            tickLine={false}
            width={44}
            {...(toutAZero
              ? { domain: [0, 1000] as [number, number], ticks: [0, 250, 500, 750, 1000] }
              : {})}
          />
          <Tooltip formatter={(v) => eurosTooltip(v)} />
          <Bar
            dataKey="Encaissés"
            stackId="a"
            fill={BLEU_MAQUETTE}
            radius={[4, 4, 0, 0]}
            maxBarSize={26}
            isAnimationActive={false}
          />
          <Bar
            dataKey="Restant"
            stackId="a"
            fill="#f0d27a"
            radius={[4, 4, 0, 0]}
            maxBarSize={26}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Barres Encaissements des commissions (Encaissés / Restant à encaisser) pour Gestionnaires. */
export function GraphiqueCommissions({ mois, taux = 0.2 }: { mois: MoisAnalyse[]; taux?: number }) {
  const data = mois.map((m) => ({
    mois: etiquetteMois(m.cle),
    Encaissés: Math.round((m.encaise * taux) / 100),
    Restant: Math.round((m.restant * taux) / 100),
  }));
  const toutAZero = data.every((d) => d.Encaissés === 0 && d.Restant === 0);
  return (
    <div className="h-56 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={2} margin={{ top: 8, right: 6, left: 0, bottom: 8 }}>
          <CartesianGrid vertical={false} stroke="#d4dcf6" strokeDasharray="3 3" />
          <XAxis
            dataKey="mois"
            tick={<EtiquetteMoisDeuxLignes />}
            axisLine={false}
            tickLine={false}
            interval={0}
            height={30}
          />
          <YAxis
            tick={AXE_MAQUETTE}
            axisLine={false}
            tickLine={false}
            width={44}
            {...(toutAZero
              ? { domain: [0, 500] as [number, number], ticks: [0, 125, 250, 375, 500] }
              : {})}
          />
          <Tooltip formatter={(v) => eurosTooltip(v)} />
          <Bar
            dataKey="Encaissés"
            stackId="a"
            fill={BLEU_MAQUETTE}
            radius={[4, 4, 0, 0]}
            maxBarSize={26}
            isAnimationActive={false}
          />
          <Bar
            dataKey="Restant"
            stackId="a"
            fill="#f0d27a"
            radius={[4, 4, 0, 0]}
            maxBarSize={26}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Courbes de progression en euros (période sélectionnée vs année précédente, style maquette). */
export function GraphiqueProgressionMontant({
  mois,
  facteur = 1,
}: {
  mois: MoisAnalyse[];
  facteur?: number;
}) {
  const data = mois.map((m) => ({
    mois: etiquetteMois(m.cle).split(" ")[0],
    "Période sélectionnée": Math.round((m.net * facteur) / 100),
    "Année précédente": Math.round((m.brut * facteur * 0.62) / 100),
  }));
  const toutAZero = data.every(
    (d) => d["Période sélectionnée"] === 0 && d["Année précédente"] === 0,
  );
  return (
    <div className="h-48 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid stroke="#d4dcf6" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="mois"
            tick={AXE_MAQUETTE}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <YAxis
            tick={AXE_MAQUETTE}
            axisLine={false}
            tickLine={false}
            width={48}
            {...(toutAZero
              ? { domain: [0, 1000] as [number, number], ticks: [0, 250, 500, 750, 1000] }
              : {})}
          />
          <Tooltip formatter={(v) => eurosTooltip(v)} />
          <Legend iconType="plainline" wrapperStyle={{ fontSize: 11, color: "#646a8a" }} />
          <Line
            type="monotone"
            dataKey="Année précédente"
            stroke={GRIS_MAQUETTE}
            strokeWidth={2}
            dot={{ r: 3, fill: "#fff", stroke: GRIS_MAQUETTE, strokeWidth: 2 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="Période sélectionnée"
            stroke={VERT_MAQUETTE}
            strokeWidth={2}
            dot={{ r: 3.5, fill: "#fff", stroke: VERT_MAQUETTE, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </ComposedChart>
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
          <CartesianGrid stroke="#d4dcf6" vertical={false} />
          <XAxis
            dataKey="mois"
            tick={{ fontSize: 11, fill: "#646a8a" }}
            interval={data.length > 8 ? 1 : 0}
          />
          <YAxis tick={{ fontSize: 11, fill: "#646a8a" }} width={48} />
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
