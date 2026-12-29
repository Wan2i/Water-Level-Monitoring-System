import { useState, type ReactNode } from "react";
import {
  ChevronDown, SlidersHorizontal,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, ReferenceLine, ResponsiveContainer,
} from "recharts";
import { Card, Dot } from "../components/ui";

/* ---------- Mock data: replace with your backend data later ---------- */
const stats = {
  average: 132.4, peak: 148.2, lowest: 119.6, uptime: 99.8, current: 136,
};

const levels = [133, 130, 126, 122, 119, 117, 116, 115, 115, 116, 118, 121,
  124, 127, 131, 134, 136, 138, 141, 143, 142, 140, 138, 136];
const series = levels.map((level, i) => {
  const mins = 6 * 60 + i * 45;
  const time = `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  return { time, level };
});

const readings = [
  ["23:15", "66.0 cm"], ["22:30", "64.0 cm"], ["21:45", "62.0 cm"],
  ["21:00", "60.0 cm"], ["20:15", "59.0 cm"], ["19:30", "58.0 cm"],
].map(([time, ultrasonic]) => ({ time, ultrasonic, sensor: "Detected", quality: "Excellent" }));

/* ---------- Small reusable pieces ---------- */
interface StatProps {
  label: string;
  value: ReactNode;
  unit: string;
  note: string;
  noteColor?: string;
}

function Stat({ label, value, unit, note, noteColor = "text-slate-500" }: StatProps) {
  return (
    <Card className="p-5">
      <div className="text-xs text-slate-300">{label}</div>
      <div className="mt-3 text-3xl font-semibold text-white">
        {value}
        <span className="ml-1 text-sm font-normal text-slate-500">{unit}</span>
      </div>
      <div className={`mt-4 text-[10px] ${noteColor}`}>{note}</div>
    </Card>
  );
}

export default function Analytics() {
  const [range, setRange] = useState("24H");

  return (
    <main className="flex-1 space-y-5 px-8 py-8">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-white">Water level analytics</h2>
          <p className="mt-2 text-xs text-slate-400">Historical trends and sensor performance for Reservoir A.</p>
        </div>
        <button className="flex items-center gap-3 rounded-lg border border-[#1d3a47] bg-[#0c1b25] px-4 py-2.5 text-xs text-slate-200 hover:bg-white/5">
          <SlidersHorizontal size={14} /> Last 24 hours <ChevronDown size={14} />
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-4">
        <Stat label="Average level" value={stats.average} unit="cm" note="Across selected period" />
        <Stat label="Peak level" value={stats.peak} unit="cm" note="Today at 09:42 AM" noteColor="text-emerald-400" />
        <Stat label="Lowest level" value={stats.lowest} unit="cm" note="Today at 03:18 AM" />
        <Stat label="Sensor uptime" value={stats.uptime} unit="%" note="Excellent reliability" noteColor="text-emerald-400" />
      </div>

      {/* Chart */}
      <Card>
        <div className="flex items-start justify-between border-b border-[#16303b] px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Water level over time</h3>
            <p className="mt-1 text-[11px] text-slate-500">Measured in centimeters</p>
          </div>
          <div className="flex rounded-md border border-[#1d3a47] p-0.5 text-[10px]">
            {["1H", "6H", "24H", "7D"].map((r) => (
              <button key={r} onClick={() => setRange(r)}
                className={`rounded px-3 py-1.5 ${range === r ? "bg-teal-500/20 text-teal-300" : "text-slate-500"}`}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="flex justify-between text-[10px] text-slate-400">
            <span className="flex items-center gap-2"><span className="h-0.5 w-3 bg-teal-400" /> Water level <b className="text-white">{stats.current} cm</b></span>
            <span className="text-emerald-400">↗ 2.4%</span>
          </div>
          <div className="mt-3 h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ left: -10, right: 5, top: 5 }}>
                <defs>
                  <linearGradient id="analyticsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#2dd4bf" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1d3a47" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="time" interval={0} tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 200]} ticks={[0, 50, 100, 150, 200]} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <ReferenceLine y={50} stroke="#fbbf24" strokeDasharray="4 4" />
                <Area type="monotone" dataKey="level" stroke="#2dd4bf" strokeWidth={2} fill="url(#analyticsFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4">
          <h3 className="text-sm font-semibold text-white">Sensor measurement history</h3>
          <p className="mt-1 text-[11px] text-slate-500">Latest readings from connected sensors</p>
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-y border-[#16303b] text-[10px] text-slate-400">
              <th className="px-5 py-3.5 font-semibold">Time</th>
              <th className="py-3.5 font-semibold">Ultrasonic</th>
              <th className="py-3.5 font-semibold">Water-level sensor</th>
              <th className="py-3.5 font-semibold">Signal quality</th>
            </tr>
          </thead>
          <tbody>
            {readings.map((r) => (
              <tr key={r.time} className="border-b border-[#16303b] last:border-0">
                <td className="px-5 py-5 text-slate-300">{r.time}</td>
                <td className="py-5 text-slate-300">{r.ultrasonic}</td>
                <td className="py-5">
                  <span className="flex items-center gap-2 text-[10px] font-semibold text-emerald-400">
                    <Dot /> {r.sensor}
                  </span>
                </td>
                <td className="py-5 text-slate-300">{r.quality}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </main>
  );
}
