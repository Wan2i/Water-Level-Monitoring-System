import { useEffect, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  TriangleAlert, Radio, Droplets, ShieldCheck, Gauge, Wifi, ChevronDown, RefreshCw, Waves, Zap, MoreHorizontal,
  TrendingUp, TrendingDown,
} from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer,
} from "recharts";
import { Card, Dot } from "../components/ui";
import {
  getAlerts,
  getDeviceReadings,
  getDevices,
  getDeviceSummary,
} from "../services/api";
import type { Alert, Device, DeviceSummary, Reading } from "../services/api";

type Range = "1H" | "6H" | "24H" | "7D";

const RANGE_MILLISECONDS: Record<Range, number> = {
  "1H": 60 * 60 * 1000,
  "6H": 6 * 60 * 60 * 1000,
  "24H": 24 * 60 * 60 * 1000,
  "7D": 7 * 24 * 60 * 60 * 1000,
};

interface DashboardData {
  summary: DeviceSummary;
  readings: Reading[];
  alerts: Alert[];
}

/* ---------- Small reusable pieces ---------- */
const CardHeader = ({ title, subtitle, right }: { title: string; subtitle: string; right?: ReactNode }) => (
  <div className="flex items-start justify-between border-b border-[#16303b] px-5 py-4">
    <div>
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p>
    </div>
    {right}
  </div>
);

const tones = {
  teal: "bg-teal-500/15 text-teal-300",
  green: "bg-emerald-500/15 text-emerald-300",
  blue: "bg-sky-500/15 text-sky-300",
  amber: "bg-amber-500/15 text-amber-300",
  red: "bg-red-500/15 text-red-300",
};

interface StatCardProps {
  label: string;
  value: ReactNode;
  unit?: string;
  icon: LucideIcon;
  tone?: keyof typeof tones;
  footer: ReactNode;
}

function StatCard({ label, value, unit, icon: Icon, tone = "teal", footer }: StatCardProps) {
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

interface SensorRowProps {
  icon: LucideIcon;
  tint: string;
  name: string;
  desc: string;
  value: string;
  status: string;
  statusColor: string;
}

function SensorRow({ icon: Icon, tint, name, desc, value, status, statusColor }: SensorRowProps) {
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

function Tank({ level, percent }: { level: number | null; percent: number | null }) {
  const fill = Math.min(100, Math.max(0, percent ?? 0));
  const ticks = [100, 75, 50, 25, 0];
  return (
    <div className="flex items-center justify-center gap-3 py-4">
      <div className="flex h-[180px] flex-col justify-between text-[9px] text-slate-500">
        {ticks.map((t) => <span key={t}>{t}%</span>)}
      </div>
      <div className="relative h-[180px] w-[200px] overflow-hidden rounded-md border border-[#2a4452] bg-[#0a1620]">
        <div
          className="absolute bottom-0 w-full bg-gradient-to-b from-teal-400/80 to-teal-700/90"
          style={{ height: `${fill}%` }}
        >
          <div className="h-[2px] w-full bg-teal-200/70" />
        </div>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-2xl font-semibold text-white">{level ?? "—"}<span className="text-xs"> cm</span></div>
            <div className="text-[9px] text-teal-100/80">Current water level</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatLastSeen(value: string | null): string {
  if (!value) return "Never";

  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return "Unknown";

  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes === 0) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(timestamp);
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function changePercent(readings: Reading[]): number | null {
  if (readings.length < 2) return null;

  const first = readings[0].water_level;
  const last = readings[readings.length - 1].water_level;

  return first === 0 ? null : ((last - first) / Math.abs(first)) * 100;
}

export default function Dashboard() {
  const [range, setRange] = useState<Range>("24H");
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<number | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  }).toUpperCase();

  useEffect(() => {
    let active = true;

    getDevices()
      .then((result) => {
        if (!active) return;

        setDevices(result);
        setSelectedDeviceId((current) =>
          current !== null && result.some((device) => device.id === current)
            ? current
            : result[0]?.id ?? null
        );
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load devices.");
        }
      })
      .finally(() => {
        if (active) setDevicesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    if (selectedDeviceId === null) return;

    let active = true;
    const end = new Date();
    const start = new Date(end.getTime() - RANGE_MILLISECONDS[range]);

    Promise.all([
      getDeviceSummary(selectedDeviceId),
      getDeviceReadings(selectedDeviceId, {
        from: start.toISOString(),
        to: end.toISOString(),
        limit: 1000,
      }),
      getAlerts(selectedDeviceId),
    ])
      .then(([summary, readings, alerts]) => {
        if (!active) return;

        setDashboard({
          summary,
          readings: readings.sort(
            (a, b) => Date.parse(a.recorded_at) - Date.parse(b.recorded_at)
          ),
          alerts,
        });
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load dashboard data.");
        }
      })
      .finally(() => {
        if (active) setDataLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDeviceId, range, refreshKey]);

  const refresh = () => {
    setDevicesLoading(true);
    setDataLoading(true);
    setError(null);
    setRefreshKey((key) => key + 1);
  };

  const selectDevice = (deviceId: number) => {
    if (deviceId === selectedDeviceId) return;

    setSelectedDeviceId(deviceId);
    setDataLoading(true);
    setError(null);
  };

  const selectRange = (nextRange: Range) => {
    if (nextRange === range) return;

    setRange(nextRange);
    setDataLoading(true);
    setError(null);
  };

  const currentDevice = dashboard?.summary.device;
  const currentReading = currentDevice?.latest_reading ?? null;
  const currentLevel = currentReading?.water_level ?? null;
  const currentPercent = currentReading?.water_level_percent ?? null;
  const currentDistance = currentReading?.distance ?? null;
  const measurementStatus = currentReading?.status ?? "No data";
  const statusTone = measurementStatus === "Critical"
    ? "red"
    : measurementStatus === "Warning"
      ? "amber"
      : measurementStatus === "Normal"
        ? "green"
        : "teal";
  const connectionStatus = !currentDevice?.is_active
    ? "Inactive"
    : currentDevice.is_online
      ? "Online"
      : "Offline";
  const connectionColor = connectionStatus === "Online" ? "bg-emerald-400" : "bg-slate-400";
  const levelChange = dashboard ? changePercent(dashboard.readings) : null;
  const chartHistory = (dashboard?.readings ?? []).map((reading) => ({
    time: new Intl.DateTimeFormat(undefined, {
      ...(range === "7D" ? { month: "numeric", day: "numeric" } : {}),
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(reading.recorded_at)),
    level: reading.water_level,
  }));
  const lastSeen = formatLastSeen(currentDevice?.last_seen ?? null);

  return (
    <main className="flex-1 space-y-5 px-8 py-6">
      {/* Greeting */}
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[10px] tracking-[0.15em] text-slate-500">{today} · LIVE MONITORING</div>
          <h2 className="mt-3 text-2xl font-semibold text-white">Water monitoring dashboard</h2>
          <p className="mt-2 text-xs text-slate-400">
            {currentDevice
              ? `${currentDevice.name}${currentDevice.location_name ? ` · ${currentDevice.location_name}` : ""}`
              : "Live readings and alerts from your registered devices."}
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={devicesLoading || dataLoading}
          className="mt-10 flex items-center gap-2 rounded-lg border border-[#1d3a47] bg-[#0c1b25] px-4 py-2 text-xs text-slate-200 hover:bg-white/5 disabled:opacity-50"
        >
          <RefreshCw size={14} className="text-teal-300" /> Refresh data
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-300">
          <p role="alert">{error}</p>
          <button type="button" className="text-xs underline" onClick={refresh}>Retry</button>
        </div>
      )}

      {(devicesLoading || (devices.length > 0 && dataLoading)) && !error && (
        <p role="status" className="text-sm text-slate-400">Loading dashboard data…</p>
      )}

      {!devicesLoading && !error && devices.length === 0 && (
        <p role="status" className="rounded-lg border border-[#16303b] bg-[#0c1b25] p-5 text-sm text-slate-400">
          No devices have been registered yet.
        </p>
      )}

      {!devicesLoading && !dataLoading && !error && currentDevice && (
        <>
      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="Current water level" value={currentLevel ?? "—"} unit="cm" icon={Droplets}
          footer={levelChange === null
            ? <span>Not enough history to calculate change</span>
            : <span className={`font-semibold ${levelChange >= 0 ? "text-emerald-400" : "text-amber-300"}`}>
              {levelChange >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />} {Math.abs(levelChange).toFixed(1)}%
              <span className="font-normal text-slate-500"> vs. start of selected period</span>
            </span>} />
        <StatCard label="Tank status" value={measurementStatus} icon={ShieldCheck} tone={statusTone}
          footer={<><Dot color={measurementStatus === "Critical" ? "bg-red-400" : measurementStatus === "Warning" ? "bg-amber-400" : measurementStatus === "Normal" ? "bg-emerald-400" : "bg-slate-400"} />
            <span className={measurementStatus === "Critical" ? "font-semibold text-red-300" : measurementStatus === "Warning" ? "font-semibold text-amber-300" : "font-semibold text-slate-300"}>
              {currentReading ? "Sensor classification" : "Waiting for a reading"}
            </span></>} />
        <StatCard label="Ultrasonic distance" value={currentDistance ?? "—"} unit="cm" icon={Gauge} tone="blue"
          footer={<><span className="font-semibold text-sky-300">{currentDevice.installation_type ?? "Sensor"}</span> Latest measurement</>} />
        <StatCard label="Device connection" value={connectionStatus} icon={Wifi} tone={connectionStatus === "Online" ? "green" : "teal"}
          footer={<><Dot color={connectionColor} /><span className="font-semibold text-slate-300">{connectionStatus}</span> Last seen {lastSeen}</>} />
      </div>

      {/* Tank + sensors */}
      <div className="grid grid-cols-5 gap-4">
        <Card className="col-span-3">
          <CardHeader
            title="Tank overview"
            subtitle={currentDevice.location_name ?? "Device location not set"}
            right={
              <div className="relative">
                <select
                  aria-label="Select device"
                  value={selectedDeviceId ?? ""}
                  disabled={devices.length < 2}
                  onChange={(event) => selectDevice(Number(event.target.value))}
                  className="appearance-none rounded-md border border-[#1d3a47] bg-[#0c1b25] py-1.5 pl-3 pr-8 text-[11px] text-slate-200 disabled:opacity-70"
                >
                  {devices.map((device) => (
                    <option key={device.id} value={device.id}>{device.name}</option>
                  ))}
                </select>
                <ChevronDown size={12} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            }
          />
          <div className="px-5 py-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-2xl font-semibold text-white">{currentPercent ?? "—"}<span className="text-xs text-teal-300">%</span></div>
                <div className="mt-1 text-[10px] text-slate-500">of sensor range</div>
              </div>
              <span className={`flex items-center gap-1.5 text-[10px] font-semibold ${statusTone === "red" ? "text-red-300" : statusTone === "amber" ? "text-amber-300" : statusTone === "green" ? "text-emerald-300" : "text-slate-400"}`}>
                <Dot color={measurementStatus === "Critical" ? "bg-red-400" : measurementStatus === "Warning" ? "bg-amber-400" : measurementStatus === "Normal" ? "bg-emerald-400" : "bg-slate-400"} />
                {measurementStatus}
              </span>
            </div>
            <Tank level={currentLevel} percent={currentPercent} />
            <div className="flex justify-between text-[9px] text-slate-500">
              <span className="flex items-center gap-1.5"><Dot color="bg-teal-400" /> Water level</span>
              <span>Updated <b className="text-white">{formatLastSeen(currentReading?.recorded_at ?? null)}</b></span>
            </div>
          </div>
        </Card>

        <Card className="col-span-2">
          <CardHeader title="Sensor status" subtitle="Live device telemetry"
            right={<MoreHorizontal size={16} className="text-slate-400" />} />
          <div className="px-5">
            <SensorRow icon={Waves} tint="bg-teal-500/10 text-teal-300" name="Ultrasonic sensor"
              desc="Distance measurement" value={currentDistance === null ? "No data" : `${currentDistance} cm`}
              status={currentReading ? "Reporting" : "No data"} statusColor={currentReading ? connectionColor : "bg-slate-400"} />
            <SensorRow icon={Droplets} tint="bg-sky-500/10 text-sky-300" name="Water-level sensor"
              desc="Water-level measurement" value={currentPercent === null ? "No data" : `${currentPercent}%`}
              status={measurementStatus} statusColor={measurementStatus === "Critical" ? "bg-red-400" : measurementStatus === "Warning" ? "bg-amber-400" : currentReading ? "bg-emerald-400" : "bg-slate-400"} />
            <SensorRow icon={Zap} tint="bg-amber-500/15 text-amber-400" name="Rain sensor"
              desc="Rain condition" value={currentReading?.rain_condition ?? (currentReading?.rain_sensor_value == null ? "No data" : `${currentReading.rain_sensor_value}`)}
              status={currentReading ? "Reporting" : "No data"} statusColor={currentReading ? connectionColor : "bg-slate-400"} />
            <div className="flex items-center justify-between py-4 text-[10px] text-slate-500">
              <span className="flex items-center gap-2"><Radio size={12} className="text-teal-300" /> {currentDevice.name} · #{currentDevice.id}</span>
              <span>Updated {lastSeen}</span>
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
                {(["1H", "6H", "24H", "7D"] as const).map((r) => (
                  <button type="button" key={r} onClick={() => selectRange(r)}
                    className={`rounded px-3 py-1.5 ${range === r ? "bg-teal-500/20 text-teal-300" : "text-slate-500"}`}>
                    {r}
                  </button>
                ))}
              </div>
            }
          />
          <div className="px-5 py-4">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span className="flex items-center gap-2"><span className="h-0.5 w-3 bg-teal-400" /> Water level <b className="text-white">{currentLevel ?? "—"} cm</b></span>
              <span className={levelChange === null ? "text-slate-500" : levelChange >= 0 ? "text-emerald-400" : "text-amber-300"}>
                {levelChange === null ? "—" : `${levelChange >= 0 ? "↗" : "↘"} ${Math.abs(levelChange).toFixed(1)}%`}
              </span>
            </div>
            <div className="mt-3 h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartHistory} margin={{ left: -15, right: 5, top: 5 }}>
                  <defs>
                    <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#2dd4bf" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#16303b" vertical={false} />
                  <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis domain={["dataMin - 5", "dataMax + 5"]} tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Area type="monotone" dataKey="level" stroke="#2dd4bf" strokeWidth={2} fill="url(#fill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            {chartHistory.length === 0 && (
              <p role="status" className="mt-2 text-center text-xs text-slate-500">
                No readings in this time range.
              </p>
            )}
          </div>
        </Card>

        <Card className="col-span-2">
          <CardHeader
            title="Recent alerts"
            subtitle="Latest activity across your devices"
            right={<span className="text-[10px] text-slate-500">{dashboard.alerts.length} recent</span>}
          />
          <ul className="px-5">
            {dashboard.alerts.map((alert) => {
              const isCritical = alert.severity?.toLowerCase() === "critical";
              const severityColor = isCritical ? "text-red-300" : "text-amber-300";
              const severityDot = isCritical ? "bg-red-400" : "bg-amber-400";

              return (
                <li key={alert.id} className="flex items-center justify-between border-b border-[#16303b] py-3.5 last:border-0">
                  <div className="flex items-center gap-3">
                    <TriangleAlert size={18} className={severityColor} />
                    <div>
                      <div className="text-[11px] font-semibold text-white">
                        {alert.severity ?? "Water-level"} alert
                      </div>
                      <div className="mt-0.5 text-[9px] text-slate-500">
                        {alert.water_level} cm · {formatDateTime(alert.triggered_at)}
                      </div>
                    </div>
                  </div>
                  <span className={`flex items-center gap-1.5 text-[10px] font-semibold ${severityColor}`}>
                    <Dot color={severityDot} /> {alert.severity ?? "Alert"}
                  </span>
                </li>
              );
            })}
            {dashboard.alerts.length === 0 && (
              <li className="py-6 text-center text-xs text-slate-500">No recent alerts for this device.</li>
            )}
          </ul>
        </Card>
      </div>
        </>
      )}
    </main>
  );
}
