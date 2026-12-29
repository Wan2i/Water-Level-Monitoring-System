// src/Pages/AlertHistory.tsx
// Page content only: the sidebar and top bar come from AppLayout
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ChevronRight, Search, Send, SlidersHorizontal, TriangleAlert, X } from "lucide-react";

/* ---------- Types ---------- */
type Severity = "Critical" | "Warning" | "Normal";
type AlertStatus = "Acknowledged" | "Resolved" | "Active";

export interface AlertItem {
  id: string;
  title: string;
  location: string; // e.g. "Reservoir A · AM-2048"
  severity: Severity;
  waterLevel: number; // cm
  tankDepth: number; // cm, used to calculate the percentage
  triggered: string;
  status: AlertStatus;
}

/* ---------- Mock data: replace with your backend data later ---------- */
const MOCK_ALERTS: AlertItem[] = [
  { id: "ALT-0084", title: "Water level below warning threshold", location: "Reservoir A · AM-2048", tankDepth: 200, severity: "Warning", waterLevel: 58, triggered: "Today, 10:18 AM", status: "Acknowledged" },
  { id: "ALT-0083", title: "Sensor signal restored", location: "Reservoir B · AM-2049", tankDepth: 180, severity: "Normal", waterLevel: 121, triggered: "Today, 09:42 AM", status: "Resolved" },
  { id: "ALT-0082", title: "Water level critically low", location: "Reservoir A · AM-2048", tankDepth: 200, severity: "Critical", waterLevel: 32, triggered: "Today, 08:16 AM", status: "Acknowledged" },
  { id: "ALT-0081", title: "High water level warning", location: "Reservoir C · AM-2050", tankDepth: 250, severity: "Warning", waterLevel: 174, triggered: "Yesterday, 11:54 PM", status: "Resolved" },
  { id: "ALT-0080", title: "Water level returned to normal", location: "Reservoir A · AM-2048", tankDepth: 200, severity: "Normal", waterLevel: 104, triggered: "Yesterday, 08:32 PM", status: "Resolved" },
  { id: "ALT-0079", title: "Ultrasonic reading out of range", location: "Reservoir B · AM-2049", tankDepth: 180, severity: "Warning", waterLevel: 96, triggered: "Yesterday, 06:21 PM", status: "Resolved" },
];

const SEVERITY_STYLE: Record<Severity, string> = {
  Critical: "border-red-500/40 bg-red-500/10 text-red-400",
  Warning: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Normal: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
};

const STATUS_STYLE: Record<AlertStatus, { text: string; dot: string }> = {
  Acknowledged: { text: "text-amber-400", dot: "bg-amber-400" },
  Resolved: { text: "text-emerald-400", dot: "bg-emerald-400" },
  Active: { text: "text-red-400", dot: "bg-red-400" },
};

/* ---------- Small pieces ---------- */
const Dot = ({ color = "bg-emerald-400" }: { color?: string }) => (
  <span className={`inline-block h-1.5 w-1.5 rounded-full ${color}`} />
);

const selectClass =
  "appearance-none rounded-lg border border-[#1d3a47] bg-[#0a1620] py-2.5 pl-3 pr-9 text-xs text-slate-200 outline-none focus:border-teal-500/50";

const RESOLUTION: Record<AlertStatus, string> = {
  Active: "Requires attention",
  Acknowledged: "Requires attention",
  Resolved: "No action needed",
};

/* ---------- Evacuation notification modal ---------- */
const EVAC_STYLE = {
  Warning: {
    badge: "Warning",
    badgeClass: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    heading: "Water Level Warning",
    accent: "text-amber-400",
    message:
      "WARNING: Elevated water levels have been detected in your area. Please stay alert and follow instructions from the local authorities.",
  },
  Critical: {
    badge: "Emergency",
    badgeClass: "border-red-500/40 bg-red-500/10 text-red-400",
    heading: "Critical Water Level",
    accent: "text-red-400",
    message:
      "WARNING: Critical water levels have been detected in your area. Please prepare to evacuate and follow instructions from the local authorities.",
  },
} as const;

function EvacuationModal({ alert, onClose, onSent }: { alert: AlertItem; onClose: () => void; onSent: (id: string) => void }) {
  const style = EVAC_STYLE[alert.severity === "Critical" ? "Critical" : "Warning"];
  const percent = Math.round((alert.waterLevel / alert.tankDepth) * 100);
  const [area, setArea] = useState("Flood-prone area / Location A");
  const [message, setMessage] = useState<string>(style.message);
  //const [sent, setSent] = useState(false); commented for implementing telegram notification
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "duplicate" | "failed">("idle");

  //telegram notification
  async function handleSend() {
    if (!window.confirm(`Send this to the Telegram channel?\n\nAlert: ${alert.title}\nArea: ${area}\n\n${message}`)) return;

    setStatus("sending");

    try {
      const res = await fetch(`/api/alerts/${alert.id}/notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ area, message }),
      });
      setStatus(res.ok ? "sent" : res.status === 409 ? "duplicate" : "failed");
      if (res.ok) onSent(alert.id);
    } catch {
      setStatus("failed");
    }
  }
  const label = {
    idle: "Send Evacuation Notification",
    sending: "Sending...",
    sent: "Sent to Telegram",
    duplicate: "Already sent or sending",
    failed: "Failed, try again",
  }[status];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const fieldClass =
    "w-full rounded-lg border bg-[#0a1620] px-3.5 text-sm text-white outline-none placeholder:text-slate-500";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="evac-modal-title"
        className="max-h-[calc(100vh-2rem)] w-full max-w-[626px] overflow-y-auto rounded-xl border border-[#1d3a47] bg-[#0c1b25] p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="evac-modal-title" className="text-base font-semibold text-white">Evacuation Notification</h3>
          <div className="flex items-center gap-4">
            <span className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold ${style.badgeClass}`}>
              {style.badge}
            </span>
            <button type="button" onClick={onClose} aria-label="Close" className="text-slate-300 hover:text-white">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className={`mt-6 flex items-center gap-2 text-sm font-semibold ${style.accent}`}>
          <TriangleAlert size={18} /> {style.heading}
        </div>
        <div className={`mt-2 text-5xl font-bold ${style.accent}`}>{percent}%</div>
        <div className="mt-2 text-xs text-slate-400">
          {alert.id} · {alert.title} · {alert.waterLevel} cm
        </div>

        <h4 className="mt-8 text-sm font-semibold text-white">Prepare evacuation warning</h4>

        <label className="mt-4 block text-xs text-slate-300" htmlFor="evac-area">Affected area</label>
        <input
          id="evac-area"
          autoFocus
          value={area}
          onChange={(e) => setArea(e.target.value)}
          className={`${fieldClass} mt-2 border-teal-400/60 py-3 ring-1 ring-teal-400/30`}
        />

        <label className="mt-4 block text-xs text-slate-300" htmlFor="evac-message">Notification message</label>
        <textarea
          id="evac-message"
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className={`${fieldClass} mt-2 resize-y border-[#1d3a47] py-3 leading-relaxed`}
        />

        <div className="mt-4 text-xs text-slate-400">Recipient group</div>
        <div className="mt-2 text-sm font-semibold text-white">Residents in affected area</div>

        <button
          type="button"
          disabled={status === "sending" || status === "sent" || status === "duplicate" || !area.trim() || !message.trim()}
          onClick={handleSend}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-[#3a4d5a] bg-[#2b3b47] py-3.5 text-sm font-semibold text-white hover:bg-[#33475a] disabled:cursor-default disabled:opacity-60"
        >
          {status === "sent" ? <Check size={16} /> : <Send size={16} />}
          {label}
        </button>
      </div>
    </div>
  );
}

/* ---------- Detail modal ---------- */
function AlertModal({ alert, onClose }: { alert: AlertItem; onClose: () => void }) {
  // Close with the Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="alert-modal-title"
        className="relative w-full max-w-[465px] rounded-xl border border-[#1d3a47] bg-[#0c1b25] p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-5 top-5 text-slate-300 hover:text-white"
        >
          <X size={18} />
        </button>

        <TriangleAlert size={18} className="ml-2 mt-1 text-slate-200" />

        <div className="mt-6 font-mono text-[10px] font-semibold tracking-[0.12em] text-slate-300">
          {alert.id} · {alert.location}
        </div>
        <h3 id="alert-modal-title" className="mt-3 text-lg font-semibold text-white">
          {alert.title}
        </h3>
        <p className="mt-1 text-xs text-slate-300">
          This alert was triggered when the water level reached {alert.waterLevel} cm.
        </p>

        <dl className="mt-3 border-t border-[#16303b] text-xs">
          <div className="flex items-center justify-between border-b border-[#16303b] py-4">
            <dt className="text-slate-300">Severity</dt>
            <dd>
              <span className={`rounded-md border px-2.5 py-1.5 text-[10px] font-semibold ${SEVERITY_STYLE[alert.severity]}`}>
                {alert.severity}
              </span>
            </dd>
          </div>
          <div className="flex items-center justify-between border-b border-[#16303b] py-4">
            <dt className="text-slate-300">Triggered at</dt>
            <dd className="font-semibold text-white">{alert.triggered}</dd>
          </div>
          <div className="flex items-center justify-between py-4">
            <dt className="text-slate-300">Resolution</dt>
            <dd className="font-semibold text-white">{RESOLUTION[alert.status]}</dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full rounded-lg bg-cyan-400 py-3 text-xs font-semibold text-[#06222a] hover:bg-cyan-300"
        >
          Done
        </button>
      </div>
    </div>
  );
}

/* ---------- Page ---------- */
export default function AlertHistory() {
  const [alerts] = useState<AlertItem[]>(MOCK_ALERTS); // swap for fetched data later
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<"All" | Severity>("All");
  const [status, setStatus] = useState<"All" | AlertStatus>("All");
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState<AlertItem | null>(null);
  const [evacuating, setEvacuating] = useState<AlertItem | null>(null);
  const [sentIds, setSentIds] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return alerts.filter(
      (a) =>
        (severity === "All" || a.severity === severity) &&
        (status === "All" || a.status === status) &&
        (!q || `${a.id} ${a.title} ${a.location}`.toLowerCase().includes(q)),
    );
  }, [alerts, query, severity, status]);

  useEffect(() => {
    fetch("/api/alert-notifications", { headers: { Accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((ids: string[]) => setSentIds((prev) => [...prev, ...ids]))
      .catch(() => console.error("Could not load sent notifications"));
  }, []);

  return (
    <div className="flex-1 px-8 py-8">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-white">Alert history</h2>
          <p className="mt-2 text-xs text-slate-400">Review and manage events from all connected devices.</p>
        </div>
        <span className="mt-4 text-xs text-slate-400">{filtered.length} events</span>
      </div>

      <div className="mt-6 rounded-xl border border-[#16303b] bg-[#0c1b25]">
        <div className="border-b border-[#16303b] px-5 py-4">
          <h3 className="text-sm font-semibold text-white">All alerts</h3>
          <p className="mt-1 text-[11px] text-slate-500">A complete log of system events</p>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3 px-5 py-4">
          <div className="relative w-[316px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search alerts..."
              className="w-full rounded-lg border border-[#1d3a47] bg-[#0a1620] py-2.5 pl-9 pr-3 text-xs text-slate-200 outline-none placeholder:text-slate-500 focus:border-teal-500/50"
            />
          </div>
          <div className="relative">
            <select value={severity} onChange={(e) => setSeverity(e.target.value as "All" | Severity)} className={selectClass}>
              <option value="All">All severities</option>
              <option value="Critical">Critical</option>
              <option value="Warning">Warning</option>
              <option value="Normal">Normal</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
          </div>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs hover:bg-white/5 ${
              showFilters ? "border-teal-500/40 text-teal-300" : "border-[#1d3a47] text-slate-200"
            }`}
          >
            <SlidersHorizontal size={14} /> Filters
          </button>
          {showFilters && (
            <div className="relative">
              <select value={status} onChange={(e) => setStatus(e.target.value as "All" | AlertStatus)} className={selectClass}>
                <option value="All">All statuses</option>
                <option value="Active">Active</option>
                <option value="Acknowledged">Acknowledged</option>
                <option value="Resolved">Resolved</option>
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
            </div>
          )}
        </div>

        {/* Table */}
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-y border-[#16303b] bg-[#0a1823] text-[10px] text-slate-400">
              <th className="px-5 py-3.5 font-semibold">Alert ID</th>
              <th className="py-3.5 font-semibold">Alert type</th>
              <th className="py-3.5 font-semibold">Severity</th>
              <th className="py-3.5 font-semibold">Water level</th>
              <th className="py-3.5 font-semibold">Triggered</th>
              <th className="py-3.5 font-semibold">Status</th>
              <th className="py-3.5 pr-5 font-semibold">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((a) => (
              <tr
                    key={a.id}
                    tabIndex={0}
                    onClick={() => setSelected(a)}
                    onKeyDown={(e) => e.key === "Enter" && setSelected(a)}
                    className="cursor-pointer border-b border-[#16303b] last:border-0 hover:bg-white/[0.02] focus:bg-white/[0.03] focus:outline-none"
                  >
                <td className="px-5 py-4 font-mono text-[10px] text-slate-400">{a.id}</td>
                <td className="py-4">
                  <div className="font-semibold text-white">{a.title}</div>
                  <div className="mt-1 text-[10px] text-slate-500">{a.location}</div>
                </td>
                <td className="py-4">
                  <span className={`rounded-md border px-2.5 py-1.5 text-[10px] font-semibold ${SEVERITY_STYLE[a.severity]}`}>
                    {a.severity}
                  </span>
                </td>
                <td className="py-4 text-slate-300">{a.waterLevel} cm</td>
                <td className="py-4 text-slate-300">{a.triggered}</td>
                <td className="py-4">
                  <span className={`flex items-center gap-2 text-[10px] font-semibold ${STATUS_STYLE[a.status].text}`}>
                    <Dot color={STATUS_STYLE[a.status].dot} /> {a.status}
                  </span>
                </td>
                <td className="py-4 pr-5 text-slate-400">
                  {a.severity === "Normal" ? (
                    <ChevronRight size={14} />
                  ) : sentIds.includes(a.id) ? (
                    <span className="flex items-center gap-2 text-[10px] font-semibold text-emerald-400">
                      <Check size={13} /> Sent
                    </span>
                  ) : a.status === "Resolved" ? (
                    <span className="text-[10px] text-slate-500">No action needed</span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation(); // don't also open the detail modal
                        setEvacuating(a);
                      }}
                      className={`flex items-center gap-2 whitespace-nowrap rounded-md border px-3.5 py-2 text-[10px] font-semibold ${
                        a.severity === "Critical"
                          ? "border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                          : "border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                      }`}
                    >
                      <Send size={13} /> Send evacuation notification
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-slate-500">No alerts match your filters.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && <AlertModal alert={selected} onClose={() => setSelected(null)} />}
      {evacuating && <EvacuationModal alert={evacuating} onClose={() => setEvacuating(null)} onSent={(id) => setSentIds((prev) => [...prev, id])} />}
    </div>
  );
}
