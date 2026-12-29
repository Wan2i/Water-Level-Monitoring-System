import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, RefreshCw } from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer,
} from "recharts";
import { Card, Dot } from "../components/ui";
import { getDeviceReadings, getDevices } from "../services/api";
import type { Device, Reading } from "../services/api";

type Range = "1H" | "6H" | "24H" | "7D";
const TABLE_PAGE_SIZE = 10;

const RANGE_MILLISECONDS: Record<Range, number> = {
  "1H": 60 * 60 * 1000,
  "6H": 6 * 60 * 60 * 1000,
  "24H": 24 * 60 * 60 * 1000,
  "7D": 7 * 24 * 60 * 60 * 1000,
};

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

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function Analytics() {
  const [range, setRange] = useState<Range>("24H");
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<number | null>(null);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [readingsLoading, setReadingsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [tablePage, setTablePage] = useState(1);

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

    getDeviceReadings(selectedDeviceId, {
      from: start.toISOString(),
      to: end.toISOString(),
      limit: 1000,
    })
      .then((result) => {
        if (active) {
          setReadings(
            result.sort((a, b) => Date.parse(a.recorded_at) - Date.parse(b.recorded_at))
          );
          setTablePage(1);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load readings.");
        }
      })
      .finally(() => {
        if (active) setReadingsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDeviceId, range, refreshKey]);

  const selectDevice = (deviceId: number) => {
    if (deviceId === selectedDeviceId) return;

    setSelectedDeviceId(deviceId);
    setReadingsLoading(true);
    setTablePage(1);
    setError(null);
  };

  const selectRange = (nextRange: Range) => {
    if (nextRange === range) return;

    setRange(nextRange);
    setReadingsLoading(true);
    setTablePage(1);
    setError(null);
  };

  const refresh = () => {
    setDevicesLoading(true);
    setReadingsLoading(true);
    setTablePage(1);
    setError(null);
    setRefreshKey((key) => key + 1);
  };

  const device = devices.find((item) => item.id === selectedDeviceId);
  const levels = readings.map((reading) => reading.water_level);
  const average = levels.length
    ? levels.reduce((sum, level) => sum + level, 0) / levels.length
    : null;
  const peak = readings.length
    ? readings.reduce((highest, reading) => reading.water_level > highest.water_level ? reading : highest)
    : null;
  const lowest = readings.length
    ? readings.reduce((minimum, reading) => reading.water_level < minimum.water_level ? reading : minimum)
    : null;
  const current = device?.latest_reading ?? readings[readings.length - 1] ?? null;
  const readingLimitReached = readings.length === 1000;
  const chartSeries = readings.map((reading) => ({
    time: new Intl.DateTimeFormat(undefined, {
      ...(range === "7D" ? { month: "numeric", day: "numeric" } : {}),
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(reading.recorded_at)),
    level: reading.water_level,
  }));
  const newestFirst = readings.slice().reverse();
  const totalPages = Math.ceil(newestFirst.length / TABLE_PAGE_SIZE);
  const tableReadings = newestFirst.slice(
    (tablePage - 1) * TABLE_PAGE_SIZE,
    tablePage * TABLE_PAGE_SIZE,
  );
  const firstTableRecord = newestFirst.length === 0
    ? 0
    : (tablePage - 1) * TABLE_PAGE_SIZE + 1;
  const lastTableRecord = Math.min(tablePage * TABLE_PAGE_SIZE, newestFirst.length);

  return (
    <main className="flex-1 space-y-5 px-8 py-8">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-white">Water level analytics</h2>
          <p className="mt-2 text-xs text-slate-400">
            Historical readings{device ? ` for ${device.name}` : " for registered devices"}
            {device?.location_name ? ` · ${device.location_name}` : ""}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              aria-label="Select device"
              value={selectedDeviceId ?? ""}
              disabled={devices.length < 2}
              onChange={(event) => selectDevice(Number(event.target.value))}
              className="appearance-none rounded-lg border border-[#1d3a47] bg-[#0c1b25] py-2.5 pl-4 pr-9 text-xs text-slate-200 disabled:opacity-70"
            >
              {devices.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
          <button
            type="button"
            onClick={refresh}
            disabled={devicesLoading || readingsLoading}
            aria-label="Refresh analytics"
            className="rounded-lg border border-[#1d3a47] bg-[#0c1b25] p-2.5 text-slate-200 hover:bg-white/5 disabled:opacity-50"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-300">
          <p role="alert">{error}</p>
          <button type="button" className="text-xs underline" onClick={refresh}>Retry</button>
        </div>
      )}

      {(devicesLoading || (devices.length > 0 && readingsLoading)) && !error && (
        <p role="status" className="text-sm text-slate-400">Loading analytics…</p>
      )}

      {!devicesLoading && !error && devices.length === 0 && (
        <p role="status" className="rounded-lg border border-[#16303b] bg-[#0c1b25] p-5 text-sm text-slate-400">
          No devices have been registered yet.
        </p>
      )}

      {!devicesLoading && !readingsLoading && !error && device && (
        <>
      {/* Stat cards */}
      <div className="grid grid-cols-4 gap-4">
        <Stat label="Average level" value={average === null ? "—" : average.toFixed(1)} unit="cm"
          note={average === null ? "No readings in this period" : `Across selected ${range} period`} />
        <Stat label="Peak level" value={peak?.water_level.toFixed(1) ?? "—"} unit="cm"
          note={peak ? `At ${formatDateTime(peak.recorded_at)}` : "No readings in this period"}
          noteColor={peak ? "text-emerald-400" : "text-slate-500"} />
        <Stat label="Lowest level" value={lowest?.water_level.toFixed(1) ?? "—"} unit="cm"
          note={lowest ? `At ${formatDateTime(lowest.recorded_at)}` : "No readings in this period"} />
        <Stat
          label="Readings received"
          value={readings.length}
          unit="readings"
          note={readingLimitReached ? "Maximum returned for this request" : `Selected ${range} period`}
        />
      </div>

      {/* Chart */}
      <Card>
        <div className="flex items-start justify-between border-b border-[#16303b] px-5 py-4">
          <div>
            <h3 className="text-sm font-semibold text-white">Water level over time</h3>
            <p className="mt-1 text-[11px] text-slate-500">Measured in centimeters</p>
          </div>
          <div className="flex rounded-md border border-[#1d3a47] p-0.5 text-[10px]">
            {(["1H", "6H", "24H", "7D"] as const).map((r) => (
              <button type="button" key={r} onClick={() => selectRange(r)}
                className={`rounded px-3 py-1.5 ${range === r ? "bg-teal-500/20 text-teal-300" : "text-slate-500"}`}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="flex justify-between text-[10px] text-slate-400">
            <span className="flex items-center gap-2"><span className="h-0.5 w-3 bg-teal-400" /> Water level <b className="text-white">{current?.water_level ?? "—"} cm</b></span>
            <span className="text-slate-500">{readings.length} readings</span>
          </div>
          <div className="mt-3 h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries} margin={{ left: -10, right: 5, top: 5 }}>
                <defs>
                  <linearGradient id="analyticsFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2dd4bf" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#2dd4bf" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1d3a47" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="time" interval="preserveStartEnd" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis domain={["dataMin - 5", "dataMax + 5"]} tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Area type="natural" dataKey="level" stroke="#2dd4bf" strokeWidth={2} fill="url(#analyticsFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {chartSeries.length === 0 && (
            <p role="status" className="mt-2 text-center text-xs text-slate-500">
              No readings in this time range.
            </p>
          )}
          {readingLimitReached && (
            <p role="status" className="mt-2 text-center text-xs text-amber-300">
              The API returns at most 1,000 readings; this range may be incomplete.
            </p>
          )}
        </div>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4">
          <h3 className="text-sm font-semibold text-white">Sensor measurement history</h3>
          <p className="mt-1 text-[11px] text-slate-500">Latest readings in the selected period</p>
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-y border-[#16303b] text-[10px] text-slate-400">
              <th className="px-5 py-3.5 font-semibold">Time</th>
              <th className="py-3.5 font-semibold">Ultrasonic</th>
              <th className="py-3.5 font-semibold">Water-level sensor</th>
              <th className="py-3.5 font-semibold">Measurement status</th>
            </tr>
          </thead>
          <tbody>
            {tableReadings.map((reading, index) => {
              const status = reading.status ?? "Unknown";
              const statusColor = status === "Critical"
                ? "text-red-400"
                : status === "Warning"
                  ? "text-amber-400"
                  : status === "Normal"
                    ? "text-emerald-400"
                    : "text-slate-400";
              const statusDot = status === "Critical"
                ? "bg-red-400"
                : status === "Warning"
                  ? "bg-amber-400"
                  : status === "Normal"
                    ? "bg-emerald-400"
                    : "bg-slate-400";

              return (
              <tr key={reading.id ?? `${reading.recorded_at}-${index}`} className="border-b border-[#16303b] last:border-0">
                <td className="px-5 py-5 text-slate-300">{formatDateTime(reading.recorded_at)}</td>
                <td className="py-5 text-slate-300">{reading.distance == null ? "—" : `${reading.distance} cm`}</td>
                <td className="py-5">
                  <span className="text-slate-300">{reading.water_level.toFixed(1)} cm</span>
                </td>
                <td className="py-5">
                  <span className={`flex items-center gap-2 text-[10px] font-semibold ${statusColor}`}>
                    <Dot color={statusDot} /> {status}
                  </span>
                </td>
              </tr>
              );
            })}
            {newestFirst.length === 0 && (
              <tr>
                <td colSpan={4} className="py-8 text-center text-slate-500">
                  No readings in this time range.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#16303b] px-5 py-3">
            <span className="text-[10px] text-slate-500">
              Showing {firstTableRecord}–{lastTableRecord} of {newestFirst.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={tablePage === 1}
                onClick={() => setTablePage((page) => page - 1)}
                className="rounded border border-[#1d3a47] px-3 py-1.5 text-[10px] text-slate-300 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-[10px] text-slate-400">
                Page {tablePage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={tablePage === totalPages}
                onClick={() => setTablePage((page) => page + 1)}
                className="rounded border border-[#1d3a47] px-3 py-1.5 text-[10px] text-slate-300 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </Card>
        </>
      )}
    </main>
  );
}
