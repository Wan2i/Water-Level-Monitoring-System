// src/Pages/Devices.tsx
// Page content only: the sidebar and top bar come from AppLayout
import { MoreHorizontal, Plus, Radio } from "lucide-react";

/* ---------- Types ---------- */
type DeviceStatus = "Online" | "Offline";

export interface Device {
  id: string;
  name: string;
  status: DeviceStatus;
  sensorModel: string;
  tankDepth: number; // cm
  lastCommunication: string;
  installed: string;
}

/* ---------- Mock data: replace with your backend data later ---------- */
const DEVICES: Device[] = [
  { id: "AM-2048", name: "Reservoir A Monitor", status: "Online", sensorModel: "HC-SR04 + WL-02", tankDepth: 200, lastCommunication: "12 sec ago", installed: "Mar 12, 2025" },
  { id: "AM-2049", name: "Reservoir B Monitor", status: "Online", sensorModel: "HC-SR04 + WL-02", tankDepth: 180, lastCommunication: "12 sec ago", installed: "Feb 28, 2025" },
  { id: "AM-2050", name: "Reservoir C Monitor", status: "Online", sensorModel: "JSN-SR04T + WL-02", tankDepth: 250, lastCommunication: "12 sec ago", installed: "Jan 15, 2025" },
];

/* ---------- Small pieces ---------- */
const STATUS_STYLE: Record<DeviceStatus, { text: string; dot: string }> = {
  Online: { text: "text-emerald-400", dot: "bg-emerald-400" },
  Offline: { text: "text-slate-400", dot: "bg-slate-500" },
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-2.5 text-[10px]">
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold text-white">{value}</span>
    </div>
  );
}

function DeviceCard({ device }: { device: Device }) {
  const s = STATUS_STYLE[device.status];
  return (
    <div className="rounded-xl border border-[#16303b] bg-[#0c1b25] p-5">
      <div className="flex items-start justify-between">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-teal-500/10 text-teal-300">
          <Radio size={18} />
        </span>
        <button type="button" aria-label="Device options" className="text-slate-400 hover:text-white">
          <MoreHorizontal size={16} />
        </button>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h3 className="text-xs font-semibold text-white">{device.name}</h3>
        <span className={`flex items-center gap-1.5 text-[10px] font-semibold ${s.text}`}>
          <span className={`inline-block h-1.5 w-1.5 rounded-full ${s.dot}`} />
          {device.status}
        </span>
      </div>
      <div className="mt-1.5 font-mono text-[9px] text-slate-500">{device.id}</div>

      <div className="mt-4 border-t border-[#16303b] pt-2">
        <Row label="Sensor model" value={device.sensorModel} />
        <Row label="Tank depth" value={`${device.tankDepth} cm`} />
        <Row label="Last communication" value={device.lastCommunication} />
        <Row label="Installed" value={device.installed} />
      </div>
    </div>
  );
}

/* ---------- Page ---------- */
export default function Devices() {
  const devices = DEVICES; // swap for fetched data later

  return (
    <div className="flex-1 px-8 py-8">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-white">Device management</h2>
          <p className="mt-2 text-xs text-slate-400">Monitor connected hardware across your facilities.</p>
        </div>
        <button
          type="button"
          className="flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-xs font-semibold text-[#06222a] hover:bg-cyan-300"
        >
          <Plus size={14} strokeWidth={3} /> Add device
        </button>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-4">
        {devices.map((d) => (
          <DeviceCard key={d.id} device={d} />
        ))}
      </div>
    </div>
  );
}
