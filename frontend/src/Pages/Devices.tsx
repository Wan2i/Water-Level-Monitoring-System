// src/Pages/Devices.tsx
// Page content only: the sidebar and top bar come from AppLayout
import { useEffect, useState } from "react";
import { Plus, Radio } from "lucide-react";
import { getDevices } from "../services/api";
import type { Device } from "../services/api";

/* ---------- Types ---------- */
type DeviceStatus = "Online" | "Offline" | "Inactive";

/* ---------- Small pieces ---------- */
const STATUS_STYLE: Record<DeviceStatus, { text: string; dot: string }> = {
  Online: { text: "text-emerald-400", dot: "bg-emerald-400" },
  Offline: { text: "text-slate-400", dot: "bg-slate-500" },
  Inactive: { text: "text-amber-300", dot: "bg-amber-300" },
};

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

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2.5 text-[10px]">
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold text-white">{value}</span>
    </div>
  );
}

function DeviceCard({ device }: { device: Device }) {
  const status: DeviceStatus = !device.is_active
    ? "Inactive"
    : device.is_online
      ? "Online"
      : "Offline";
  const s = STATUS_STYLE[status];

  return (
    <div className="rounded-xl border border-[#16303b] bg-[#0c1b25] p-5">
      <div className="flex items-start justify-between">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-teal-500/10 text-teal-300">
          <Radio size={18} />
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h3 className="text-xs font-semibold text-white">{device.name}</h3>
        <span className={`flex items-center gap-1.5 text-[10px] font-semibold ${s.text}`}>
          <span className={`inline-block h-1.5 w-1.5 rounded-full ${s.dot}`} />
          {status}
        </span>
      </div>
      <div className="mt-1.5 font-mono text-[9px] text-slate-500">Device #{device.id}</div>

      <div className="mt-4 border-t border-[#16303b] pt-2">
        <Row label="Location" value={device.location_name ?? "Not set"} />
        <Row label="Installation type" value={device.installation_type ?? "Not set"} />
        <Row
          label="Latest water level"
          value={device.latest_reading ? `${device.latest_reading.water_level} cm` : "No readings"}
        />
        <Row label="Last communication" value={formatLastSeen(device.last_seen)} />
      </div>
    </div>
  );
}

/* ---------- Page ---------- */
export default function Devices() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;

    getDevices()
      .then((result) => {
        if (active) setDevices(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Could not load devices.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reload]);

  return (
    <div className="flex-1 px-8 py-8">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-white">Device management</h2>
          <p className="mt-2 text-xs text-slate-400">Monitor connected hardware across your facilities.</p>
        </div>
        {/*  TODO: Add device button (currently commented out) */}
        {/* <button
          type="button"
          className="flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-xs font-semibold text-[#06222a] hover:bg-cyan-300"
        >
          <Plus size={14} strokeWidth={3} /> Add device
        </button> */}
      </div>

      {loading && (
        <p role="status" className="mt-6 text-sm text-slate-400">
          Loading devices…
        </p>
      )}

      {error && (
        <div className="mt-6 flex items-center gap-3 text-sm text-red-400">
          <p role="alert">{error}</p>
          <button
            type="button"
            className="rounded border border-red-400/40 px-3 py-1 text-xs hover:bg-red-400/10"
            onClick={() => {
              setLoading(true);
              setError(null);
              setReload((value) => value + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && devices.length === 0 && (
        <p role="status" className="mt-6 text-sm text-slate-400">
          No devices have been registered yet.
        </p>
      )}

      {!loading && !error && devices.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {devices.map((device) => (
            <DeviceCard key={device.id} device={device} />
          ))}
        </div>
      )}
    </div>
  );
}
