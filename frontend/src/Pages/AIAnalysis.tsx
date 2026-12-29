// src/Pages/AIAnalysis.tsx
// Page content only: the sidebar and top bar come from AppLayout
// Needs: recharts, lucide-react (already installed)
import { useMemo, useState } from "react";
import type { ComponentType } from "react";
import {
  CartesianGrid, Line, LineChart, ResponsiveContainer, XAxis, YAxis,
} from "recharts";
import { Activity, Brain, Clock, FlaskConical, TrendingDown, TriangleAlert } from "lucide-react";

/* ---------- Types ---------- */
type Horizon = 1 | 3 | 6; // hours to project

interface ChartPoint {
  label: string;
  observed?: number;
  projection?: number;
}

/* ---------- Mock data: replace with real readings later ---------- */
const SAMPLE_TIMES = ["18:00", "18:45", "19:30", "20:15", "21:00", "21:45", "22:30", "23:15"];
const SAMPLE_READINGS = [136, 137.5, 141.5, 141, 139.5, 137.5, 135.5, 134]; // cm
const STEP_HOURS = 0.75; // 45 minutes between samples
const HORIZONS: Horizon[] = [1, 3, 6];

/* ---------- Small pieces ---------- */
interface StatProps {
  icon: ComponentType<{ size?: number }>;
  label: string;
  value: string;
  unit: string;
  note: string;
}

function Stat({ icon: Icon, label, value, unit, note }: StatProps) {
  return (
    <div className="rounded-xl border border-[#16303b] bg-[#0c1b25] p-5">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-teal-500/10 text-teal-300">
        <Icon size={18} />
      </span>
      <div className="mt-5 text-xs text-slate-300">{label}</div>
      <div className="mt-2 text-3xl font-semibold text-white">
        {value}
        <span className="ml-1.5 text-sm font-normal text-slate-500">{unit}</span>
      </div>
      <div className="mt-3 text-[10px] text-slate-500">{note}</div>
    </div>
  );
}

/* ---------- Page ---------- */
export default function AIAnalysis() {
  const [horizon, setHorizon] = useState<Horizon>(3);

  // Simple linear illustration: average change across the sample readings
  const { latest, slopePerHour, data, atHorizon } = useMemo(() => {
    const last = SAMPLE_READINGS[SAMPLE_READINGS.length - 1];
    const slope = (last - SAMPLE_READINGS[0]) / ((SAMPLE_READINGS.length - 1) * STEP_HOURS);

    const points: ChartPoint[] = SAMPLE_TIMES.map((label, i) => ({
      label,
      observed: SAMPLE_READINGS[i],
      // projection starts from the last observed point so the lines connect
      projection: i === SAMPLE_TIMES.length - 1 ? last : undefined,
    }));
    for (let h = 1; h <= horizon; h++) {
      points.push({ label: `+${h}h`, projection: last + slope * h });
    }

    return { latest: last, slopePerHour: slope, data: points, atHorizon: last + slope * horizon };
  }, [horizon]);

  return (
    <div className="flex-1 px-8 py-8">
      {/* Heading */}
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[10px] font-semibold tracking-[0.15em] text-slate-400">EXPERIMENTAL · MOCK DATA</div>
          <h2 className="mt-2 text-2xl font-semibold text-white">AI analysis &amp; prediction</h2>
          <p className="mt-2 text-xs text-slate-400">Explore an illustrative trend based on sample water-level readings.</p>
        </div>
      </div>

      {/* Stat cards */}
      <div className="mt-4 grid grid-cols-3 gap-4">
        <Stat icon={Activity} label="Latest sample reading" value={String(latest)} unit="cm" note="Sample sensor data" />
        <Stat icon={TrendingDown} label="Example trend" value={slopePerHour.toFixed(1)} unit="cm / hour"
          note={`Based on the last ${SAMPLE_READINGS.length} samples`} />
        <Stat icon={Clock} label={`Illustrative level in ${horizon}h`} value={atHorizon.toFixed(1)} unit="cm"
          note="Extrapolation, not a forecast" />
      </div>

      {/* Chart */}
      <div className="mt-4 rounded-xl border border-[#16303b] bg-[#0c1b25]">
        <div className="flex items-start justify-between border-b border-[#16303b] px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Sample trend projection</h3>
            <p className="mt-1 text-[11px] text-slate-500">Observed sample readings and a linear illustration</p>
          </div>
          <div className="flex rounded-md border border-[#1d3a47] p-0.5 text-[10px]">
            {HORIZONS.map((h) => (
              <button key={h} type="button" onClick={() => setHorizon(h)}
                className={`rounded px-3 py-1.5 ${horizon === h ? "bg-teal-500/20 text-teal-300" : "text-slate-500"}`}>
                {h}H
              </button>
            ))}
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="flex items-center gap-5 text-[11px] text-slate-300">
            <span className="flex items-center gap-2"><span className="h-0.5 w-3.5 bg-teal-400" /> Sample reading</span>
            <span className="flex items-center gap-2">
              <span className="h-0 w-3.5 border-t-2 border-dashed border-amber-300" /> Illustration
            </span>
          </div>
          <div className="mt-3 h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ left: -10, right: 15, top: 10 }}>
                <CartesianGrid stroke="#1d3a47" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="label" interval={0} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 200]} ticks={[0, 50, 100, 150, 200]} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Line type="monotone" dataKey="observed" stroke="#2dd4bf" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="linear" dataKey="projection" stroke="#fcd34d" strokeWidth={2} strokeDasharray="4 4"
                  dot={{ r: 3, fill: "#fde68a", stroke: "#fcd34d" }} activeDot={{ r: 4 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
