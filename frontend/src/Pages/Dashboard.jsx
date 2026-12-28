// Dashboard.jsx
// Needs: Tailwind CSS, lucide-react, recharts
//   npm install lucide-react recharts
import { useState } from "react";
import {
  LayoutDashboard, Activity, TriangleAlert, Radio, MapPin, Brain, Droplets,
  ShieldCheck, Gauge, Wifi, Bell, Clock, ChevronDown, ChevronRight, RefreshCw,
  Waves, Zap, MoreHorizontal,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, ReferenceLine, ResponsiveContainer,
} from "recharts";

/* ---------- Mock data: replace with your backend data later ---------- */
const live = { level: 136, distance: 64, capacity: 2000, percent: 68 };

const history = [
  ["06:00", 133], ["07:30", 127], ["09:00", 120], ["10:30", 117], ["12:00", 119],
  ["13:30", 126], ["15:00", 133], ["16:30", 138], ["18:00", 141], ["19:30", 146],
  ["21:00", 142], ["23:15", 136],
].map(([time, level]) => ({ time, level }));

const alerts = [
  { title: "Water level below warning threshold", meta: "58 cm", when: "Today, 10:18 AM", status: "Acknowledged" },
  { title: "Sensor signal restored", meta: "121 cm", when: "Today, 09:42 AM", status: "Resolved" },
  { title: "Water level critically low", meta: "32 cm", when: "Today, 08:16 AM", status: "Resolved" },
  { title: "High water level warning", meta: "174 cm", when: "Yesterday, 11:54 PM", status: "Resolved" },
];

const nav = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Analytics", icon: Activity },
  { label: "Alert history", icon: TriangleAlert, badge: 2 },
  { label: "Devices", icon: Radio },
  { label: "Evacuation map", icon: MapPin },
  { label: "AI analysis", icon: Brain },
];

/* ---------- Small reusable pieces ---------- */
const Card = ({ className = "", children }) => (
  <div className={`rounded-xl border border-[#16303b] bg-[#0c1b25] ${className}`}>{children}</div>
);

const CardHeader = ({ title, subtitle, right }) => (
  <div className="flex items-start justify-between border-b border-[#16303b] px-5 py-4">
    <div>
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
    </div>
    {right}
  </div>
);

const Dot = ({ color = "bg-emerald-400" }) => (
  <span className={`inline-block h-1.5 w-1.5 rounded-full ${color}`} />
);

function StatCard({ label, value, unit, icon: Icon, tone = "teal", footer }) {
  const tones = {
    teal: "bg-teal-500/15 text-teal-300",
    green: "bg-emerald-500/15 text-emerald-300",
    blue: "bg-sky-500/15 text-sky-300",
  };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <span className="text-xs text-slate-300">{label}</span>
        <span className={`grid h-8 w-8 place-items-center rounded-lg ${tones[tone]}`}>
          <Icon size={16} />
        </span>
      </div>
      <div className="mt-3 text-3xl font-semibold text-white">
        {value}
        {unit && <span className="ml-1 text-sm font-normal text-slate-500">{unit}</span>}
      </div>
      <div className="mt-3 flex items-center gap-2 text-[10px] text-slate-500">{footer}</div>
    </Card>
  );
}

function SensorRow({ icon: Icon, tint, name, desc, value, status, statusColor }) {
  return (
    <div className="flex items-center justify-between border-b border-[#16303b] py-4 last:border-0">
      <div className="flex items-center gap-3">
        <span className={`grid h-10 w-10 place-items-center rounded-lg ${tint}`}>
          <Icon size={18} />
        </span>
        <div>
          <div className="text-xs font-semibold text-white">{name}</div>
          <div className="mt-0.5 text-[10px] text-slate-500">{desc}</div>
        </div>
      </div>
      <div className="text-right">
        <div className="text-xs font-semibold text-white">{value}</div>
        <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] text-slate-400">
          <Dot color={statusColor} /> {status}
        </div>
      </div>
    </div>
  );
}

function Tank({ level, max = 200 }) {
  const pct = (level / max) * 100;
  const ticks = [200, 150, 100, 50, 0];
  return (
    <div className="flex items-center justify-center gap-3 py-4">
      <div className="flex h-[180px] flex-col justify-between text-[9px] text-slate-500">
        {ticks.map((t) => <span key={t}>{t} cm</span>)}
      </div>
      <div className="relative h-[180px] w-[200px] overflow-hidden rounded-md border border-[#2a4452] bg-[#0a1620]">
        <div
          className="absolute bottom-0 w-full bg-gradient-to-b from-teal-400/80 to-teal-700/90"
          style={{ height: `${pct}%` }}
        >
          <div className="h-[2px] w-full bg-teal-200/70" />
        </div>
        <div className="absolute left-0 right-0 top-[14%] border-t border-dashed border-amber-400/60 text-right text-[8px] text-amber-300/80">High threshold</div>
        <div className="absolute left-0 right-0 bottom-[10%] border-t border-dashed border-amber-400/60 text-right text-[8px] text-amber-300/80">Low threshold</div>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-2xl font-semibold text-white">{level}<span className="text-xs"> cm</span></div>
            <div className="text-[9px] text-teal-100/80">Current water level</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Main page ---------- */
export default function Dashboard({ onNavigate = () => {} }) {
  const [range, setRange] = useState("24H");
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  }).toUpperCase();

  return (
    <div className="flex min-h-screen bg-[#08141c] text-slate-200">
      {/* Sidebar */}
      <aside className="sticky top-0 flex h-screen w-[248px] shrink-0 flex-col border-r border-[#16303b] bg-[#09171f] p-4">
        <div className="flex items-center gap-3 px-2 py-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-teal-500/40 bg-teal-500/10 text-teal-300">
            <Droplets size={20} />
          </span>
          <div className="leading-tight">
            <div className="font-semibold text-white">Aqua</div>
            <div className="font-semibold text-teal-300">Monitor</div>
            <div className="text-[8px] tracking-[0.2em] text-slate-500">WATER INTELLIGENCE</div>
          </div>
        </div>

        <div className="mb-3 mt-8 px-3 text-[10px] tracking-[0.2em] text-slate-500">WORKSPACE</div>
        <nav className="space-y-1">
          {nav.map(({ label, icon: Icon, badge }, i) => (
            <button
              key={label}
              onClick={() => onNavigate(label)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${
                i === 0
                  ? "border border-teal-500/20 bg-teal-500/10 font-medium text-teal-300"
                  : "text-slate-400 hover:bg-white/5"
              }`}
            >
              <Icon size={18} />
              <span className="flex-1">{label}</span>
              {badge && (
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-300">{badge}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="mt-auto">
          <div className="flex items-center gap-3 rounded-lg border border-[#16303b] bg-[#0c1b25] p-3">
            <Dot />
            <div className="flex-1">
              <div className="text-xs font-semibold text-white">North facility</div>
              <div className="text-[10px] text-slate-500">3 devices · 2 online</div>
            </div>
            <ChevronDown size={14} className="text-slate-500" />
          </div>
          <div className="mt-4 px-1 text-[9px] text-slate-600">
            <div>© 2025 AquaMonitor</div>
            <div className="mt-1">v1.4.2 • System operational</div>
          </div>
        </div>
      </aside>

      {/* Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b border-[#16303b] px-8 py-5">
          <div>
            <div className="text-[11px] text-slate-500">North facility &nbsp;/&nbsp; Dashboard</div>
            <h1 className="text-base font-semibold text-white">Dashboard</h1>
          </div>
          <div className="flex items-center gap-5 text-xs text-slate-400">
            <span className="flex items-center gap-2"><Dot /> All systems online</span>
            <span className="h-4 w-px bg-[#16303b]" />
            <span className="flex items-center gap-2"><Clock size={14} /> Synced just now</span>
            <Bell size={16} />
            <span className="grid h-8 w-8 place-items-center rounded-full bg-teal-700 text-[10px] font-semibold text-white">JD</span>
            <ChevronDown size={14} />
          </div>
        </header>

        <main className="flex-1 space-y-5 px-8 py-6">
          {/* Greeting */}
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[10px] tracking-[0.15em] text-slate-500">{today} · LIVE MONITORING</div>
              <h2 className="mt-3 text-2xl font-semibold text-white">Good morning, Kimon</h2>
              <p className="mt-2 text-xs text-slate-400">Here's what's happening with your water systems today.</p>
            </div>
            <button className="mt-10 flex items-center gap-2 rounded-lg border border-[#1d3a47] bg-[#0c1b25] px-4 py-2 text-xs text-slate-200 hover:bg-white/5">
              <RefreshCw size={14} className="text-teal-300" /> Refresh data
            </button>
          </div>

          {/* Stat cards */}
          <div className="grid grid-cols-4 gap-4">
            <StatCard label="Current water level" value={live.level} unit="cm" icon={Droplets}
              footer={<span className="font-semibold text-emerald-400">↗ 2.4% <span className="font-normal text-slate-500">vs. previous hour</span></span>} />
            <StatCard label="Tank status" value="Normal" icon={ShieldCheck} tone="green"
              footer={<><Dot /><span className="font-semibold text-emerald-400">Within range</span> All systems operational</>} />
            <StatCard label="Ultrasonic distance" value={live.distance} unit="cm" icon={Gauge} tone="blue"
              footer={<><span className="font-semibold text-sky-300">Stable</span> Sensor US-01</>} />
            <StatCard label="Device connection" value="Online" icon={Wifi} tone="green"
              footer={<><Dot /><span className="font-semibold text-emerald-400">Signal strong</span> Last seen 12 sec ago</>} />
          </div>

          {/* Tank + sensors */}
          <div className="grid grid-cols-5 gap-4">
            <Card className="col-span-3">
              <CardHeader
                title="Tank overview"
                subtitle="Reservoir A · North facility"
                right={
                  <button className="flex items-center gap-2 rounded-md border border-[#1d3a47] px-3 py-1.5 text-[11px]">
                    Reservoir A <ChevronDown size={12} />
                  </button>
                }
              />
              <div className="px-5 py-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-2xl font-semibold text-white">{live.percent}<span className="text-xs text-teal-300">%</span></div>
                    <div className="mt-1 text-[10px] text-slate-500">of total capacity</div>
                  </div>
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-400"><Dot /> Normal</span>
                </div>
                <Tank level={live.level} />
                <div className="flex justify-between text-[9px] text-slate-500">
                  <span className="flex items-center gap-1.5"><Dot color="bg-teal-400" /> Water level</span>
                  <span>Tank capacity <b className="text-white">{live.capacity.toLocaleString()} L</b></span>
                </div>
              </div>
            </Card>

            <Card className="col-span-2">
              <CardHeader title="Sensor status" subtitle="Live device telemetry"
                right={<MoreHorizontal size={16} className="text-slate-400" />} />
              <div className="px-5">
                <SensorRow icon={Waves} tint="bg-teal-500/10 text-teal-300" name="Ultrasonic sensor"
                  desc="Distance measurement" value={`${live.distance} cm`} status="Active" statusColor="bg-emerald-400" />
                <SensorRow icon={Droplets} tint="bg-sky-500/10 text-sky-300" name="Water-level sensor"
                  desc="Presence detection" value="Detected" status="Active" statusColor="bg-emerald-400" />
                <SensorRow icon={Zap} tint="bg-amber-500/15 text-amber-400" name="Buzzer alarm"
                  desc="Local alarm system" value="Standby" status="Ready" statusColor="bg-slate-400" />
                <div className="flex items-center justify-between py-4 text-[10px] text-slate-500">
                  <span className="flex items-center gap-2"><Radio size={12} className="text-teal-300" /> ESP32 · AM-2048</span>
                  <span>Updated just now</span>
                </div>
              </div>
            </Card>
          </div>

          {/* History + alerts */}
          <div className="grid grid-cols-5 gap-4">
            <Card className="col-span-3">
              <CardHeader
                title="Water level history"
                subtitle="Track water levels over time"
                right={
                  <div className="flex rounded-md border border-[#1d3a47] p-0.5 text-[10px]">
                    {["1H", "6H", "24H", "7D"].map((r) => (
                      <button key={r} onClick={() => setRange(r)}
                        className={`rounded px-3 py-1.5 ${range === r ? "bg-teal-500/20 text-teal-300" : "text-slate-500"}`}>
                        {r}
                      </button>
                    ))}
                  </div>
                }
              />
              <div className="px-5 py-4">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span className="flex items-center gap-2"><span className="h-0.5 w-3 bg-teal-400" /> Water level <b className="text-white">{live.level} cm</b></span>
                  <span className="text-emerald-400">↗ 2.4%</span>
                </div>
                <div className="mt-3 h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={history} margin={{ left: -15, right: 5, top: 5 }}>
                      <defs>
                        <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.3} />
                          <stop offset="100%" stopColor="#2dd4bf" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#16303b" vertical={false} />
                      <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 200]} ticks={[0, 50, 100, 150, 200]} tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
                      <ReferenceLine y={50} stroke="#fbbf24" strokeDasharray="4 4" />
                      <Area type="monotone" dataKey="level" stroke="#2dd4bf" strokeWidth={2} fill="url(#fill)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </Card>

            <Card className="col-span-2">
              <CardHeader
                title="Recent alerts"
                subtitle="Latest activity across your devices"
                right={<a href="#" className="flex items-center gap-1 text-[11px] text-teal-300">View all <ChevronRight size={12} /></a>}
              />
              <ul className="px-5">
                {alerts.map((a) => (
                  <li key={a.title} className="flex items-center justify-between border-b border-[#16303b] py-3.5 last:border-0">
                    <div className="flex items-center gap-3">
                      <TriangleAlert size={18} className="text-slate-300" />
                      <div>
                        <div className="text-[11px] font-semibold text-white">{a.title}</div>
                        <div className="mt-0.5 text-[9px] text-slate-500">{a.meta} · {a.when}</div>
                      </div>
                    </div>
                    <span className={`flex items-center gap-1.5 text-[10px] font-semibold ${a.status === "Resolved" ? "text-emerald-400" : "text-amber-400"}`}>
                      <Dot color={a.status === "Resolved" ? "bg-emerald-400" : "bg-amber-400"} /> {a.status}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </main>

        {/* Footer */}
        <footer className="flex items-center justify-between border-t border-[#16303b] px-8 py-4 text-[10px] text-slate-500">
          <span className="flex items-center gap-2"><Dot /> Live data stream active</span>
          <span>Last sync: 10:42:08 AM &nbsp;&nbsp; API status: <b className="text-emerald-400">Operational</b></span>
        </footer>
      </div>
    </div>
  );
}
