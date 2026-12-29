// src/Pages/AlertHistory.tsx
// Page content only: the sidebar and top bar come from AppLayout
import { useEffect, useState, type FormEvent } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Check, ChevronDown, ChevronRight, RefreshCw, Search, Send, SlidersHorizontal, TriangleAlert, X,
} from "lucide-react";
import { getAlertPage, getDevices, getSentAlertIds, sendAlertNotification } from "../services/api";
import type { Alert, Device, PaginationMeta } from "../services/api";
import type { AppLayoutOutletContext } from "../layouts/AppLayout";

type Severity = "Critical" | "Warning" | "Unknown";
type SeverityFilter = "All" | Exclude<Severity, "Unknown">;
type AlertStatus = "Acknowledged" | "Resolved";

const PAGE_SIZE = 10;

const SEVERITY_STYLE: Record<Severity, string> = {
  Critical: "border-red-500/40 bg-red-500/10 text-red-400",
  Warning: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  Unknown: "border-slate-500/40 bg-slate-500/10 text-slate-300",
};

const STATUS_STYLE: Record<AlertStatus, { text: string; dot: string }> = {
  Acknowledged: { text: "text-amber-400", dot: "bg-amber-400" },
  Resolved: { text: "text-emerald-400", dot: "bg-emerald-400" },
};

const selectClass =
  "appearance-none rounded-lg border border-[#1d3a47] bg-[#0a1620] py-2.5 pl-3 pr-9 text-xs text-slate-200 outline-none focus:border-teal-500/50";

const EVAC_STYLE = {
  Warning: {
    badge: "Warning",
    badgeClass: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    heading: "Water Level Warning",
    accent: "text-amber-400",
    message:
      "WARNING: Elevated water levels have been detected. Please stay alert and follow instructions from local authorities.",
  },
  Critical: {
    badge: "Emergency",
    badgeClass: "border-red-500/40 bg-red-500/10 text-red-400",
    heading: "Critical Water Level",
    accent: "text-red-400",
    message:
      "WARNING: Critical water levels have been detected. Please prepare to evacuate and follow instructions from local authorities.",
  },
} as const;

function getSeverity(value: string | null): Severity {
  return value === "Critical" || value === "Warning" ? value : "Unknown";
}

function formatAlertId(id: number): string {
  return `ALT-${String(id).padStart(4, "0")}`;
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

const Dot = ({ color = "bg-emerald-400" }: { color?: string }) => (
  <span className={`inline-block h-1.5 w-1.5 rounded-full ${color}`} />
);

function AlertModal({ alert, onClose }: { alert: Alert; onClose: () => void }) {
  const severity = getSeverity(alert.severity);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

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
        onClick={(event) => event.stopPropagation()}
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
          {formatAlertId(alert.id)} · {alert.device_name ?? `Device #${alert.device_id}`}
        </div>
        <h3 id="alert-modal-title" className="mt-3 text-lg font-semibold text-white">
          {severity} water-level alert
        </h3>
        <p className="mt-1 text-xs text-slate-300">
          Water level was {alert.water_level} cm when this alert was triggered.
        </p>

        <dl className="mt-3 border-t border-[#16303b] text-xs">
          <div className="flex items-center justify-between border-b border-[#16303b] py-4">
            <dt className="text-slate-300">Severity</dt>
            <dd>
              <span className={`rounded-md border px-2.5 py-1.5 text-[10px] font-semibold ${SEVERITY_STYLE[severity]}`}>
                {severity}
              </span>
            </dd>
          </div>
          <div className="flex items-center justify-between border-b border-[#16303b] py-4">
            <dt className="text-slate-300">Water level</dt>
            <dd className="font-semibold text-white">{alert.water_level} cm</dd>
          </div>
          <div className="flex items-center justify-between py-4">
            <dt className="text-slate-300">Triggered at</dt>
            <dd className="font-semibold text-white">{formatDateTime(alert.triggered_at)}</dd>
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

function EvacuationModal({
  alert,
  initialArea,
  onSent,
  onClose,
}: {
  alert: Alert;
  initialArea: string;
  onSent: (alertId: number) => void;
  onClose: () => void;
}) {
  const alertSeverity = getSeverity(alert.severity) === "Critical" ? "Critical" : "Warning";
  const style = EVAC_STYLE[alertSeverity];
  const [area, setArea] = useState(initialArea);
  const [message, setMessage] = useState<string>(style.message);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !sending) onClose();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, sending]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSending(true);
    setError(null);

    try {
      await sendAlertNotification(alert.id, {
        area: area.trim(),
        message: message.trim(),
      });
      setSent(true);
      onSent(alert.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send the notification.");
    } finally {
      setSending(false);
    }
  };

  const fieldClass =
    "w-full rounded-lg border bg-[#0a1620] px-3.5 text-sm text-white outline-none placeholder:text-slate-500";

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-[2px]"
      onClick={() => !sending && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="evac-modal-title"
        className="max-h-[calc(100vh-2rem)] w-full max-w-[626px] overflow-y-auto rounded-xl border border-[#1d3a47] bg-[#0c1b25] p-7 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="evac-modal-title" className="text-base font-semibold text-white">Evacuation Notification</h3>
          <div className="flex items-center gap-4">
            <span className={`rounded-full border px-3 py-1.5 text-[10px] font-semibold ${style.badgeClass}`}>
              {style.badge}
            </span>
            <button
              type="button"
              onClick={onClose}
              disabled={sending}
              aria-label="Close"
              className="text-slate-300 hover:text-white disabled:opacity-50"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className={`mt-6 flex items-center gap-2 text-sm font-semibold ${style.accent}`}>
          <TriangleAlert size={18} /> {style.heading}
        </div>
        <div className={`mt-2 text-4xl font-bold ${style.accent}`}>{alert.water_level} cm</div>
        <div className="mt-2 text-xs text-slate-400">
          {formatAlertId(alert.id)} · {alert.device_name ?? `Device #${alert.device_id}`} · {formatDateTime(alert.triggered_at)}
        </div>

        <form onSubmit={submit}>
          <h4 className="mt-8 text-sm font-semibold text-white">Prepare evacuation warning</h4>

          <label className="mt-4 block text-xs text-slate-300" htmlFor="evac-area">Affected area</label>
          <input
            id="evac-area"
            autoFocus
            required
            maxLength={200}
            value={area}
            onChange={(event) => setArea(event.target.value)}
            className={`${fieldClass} mt-2 border-teal-400/60 py-3 ring-1 ring-teal-400/30`}
          />

          <label className="mt-4 block text-xs text-slate-300" htmlFor="evac-message">Notification message</label>
          <textarea
            id="evac-message"
            rows={3}
            required
            maxLength={3500}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            className={`${fieldClass} mt-2 resize-y border-[#1d3a47] py-3 leading-relaxed`}
          />

          <div className="mt-4 text-xs text-slate-400">Recipient</div>
          <div className="mt-2 text-sm font-semibold text-white">Configured Telegram chat</div>

          {error && <p role="alert" className="mt-4 text-xs text-red-400">{error}</p>}
          {sent && (
            <p role="status" className="mt-4 text-xs text-emerald-400">
              Evacuation notification sent.
            </p>
          )}

          <button
            type="submit"
            disabled={sending || sent}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-[#3a4d5a] bg-[#2b3b47] py-3.5 text-sm font-semibold text-white hover:bg-[#33475a] disabled:cursor-default disabled:text-emerald-300"
          >
            {sent ? <Check size={16} /> : <Send size={16} />}
            {sending ? "Sending…" : sent ? "Notification sent" : "Send Evacuation Notification"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AlertHistory() {
  const { refreshAcknowledgedAlertCount } = useOutletContext<AppLayoutOutletContext>();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [sentAlertIds, setSentAlertIds] = useState<Set<number>>(() => new Set());
  const [query, setQuery] = useState("");
  const [severity, setSeverity] = useState<SeverityFilter>("All");
  const [deviceId, setDeviceId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [selected, setSelected] = useState<Alert | null>(null);
  const [evacuating, setEvacuating] = useState<Alert | null>(null);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [notificationStatusLoading, setNotificationStatusLoading] = useState(true);
  const [devicesError, setDevicesError] = useState<string | null>(null);
  const [alertsError, setAlertsError] = useState<string | null>(null);
  const [notificationStatusError, setNotificationStatusError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    getDevices()
      .then((result) => {
        if (!active) return;

        setDevices(result);
        setDeviceId((current) =>
          current !== null && result.some((device) => device.id === current)
            ? current
            : null
        );
        setDevicesError(null);
      })
      .catch((cause: unknown) => {
        if (active) {
          setDevicesError(cause instanceof Error ? cause.message : "Could not load devices.");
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
    let active = true;

    getSentAlertIds()
      .then((ids) => {
        if (!active) return;

        setSentAlertIds(new Set(ids));
        setNotificationStatusError(null);
      })
      .catch((cause: unknown) => {
        if (active) {
          setNotificationStatusError(
            cause instanceof Error ? cause.message : "Could not load notification statuses."
          );
        }
      })
      .finally(() => {
        if (active) setNotificationStatusLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    let active = true;
    const timeout = window.setTimeout(() => {
      getAlertPage({
        page,
        perPage: PAGE_SIZE,
        deviceId: deviceId ?? undefined,
        severity: severity === "All" ? undefined : severity,
        search: query,
      })
        .then((result) => {
          if (!active) return;

          setAlerts(result.data);
          setMeta(result.meta);
          setAlertsError(null);
        })
        .catch((cause: unknown) => {
          if (active) {
            setAlertsError(cause instanceof Error ? cause.message : "Could not load alerts.");
          }
        })
        .finally(() => {
          if (active) setAlertsLoading(false);
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [deviceId, page, query, refreshKey, severity]);

  const refresh = () => {
    setDevicesLoading(true);
    setAlertsLoading(true);
    setNotificationStatusLoading(true);
    setDevicesError(null);
    setAlertsError(null);
    setNotificationStatusError(null);
    setRefreshKey((key) => key + 1);
  };

  const markAlertResolved = (alertId: number) => {
    setSentAlertIds((current) => new Set(current).add(alertId));
    void refreshAcknowledgedAlertCount();
  };

  const updateQuery = (value: string) => {
    setQuery(value);
    setPage(1);
    setAlertsLoading(true);
    setAlertsError(null);
  };

  const updateSeverity = (value: SeverityFilter) => {
    if (value === severity) return;

    setSeverity(value);
    setPage(1);
    setAlertsLoading(true);
    setAlertsError(null);
  };

  const updateDevice = (value: string) => {
    const nextDeviceId = value === "all" ? null : Number(value);
    if (nextDeviceId === deviceId) return;

    setDeviceId(nextDeviceId);
    setPage(1);
    setAlertsLoading(true);
    setAlertsError(null);
  };

  const updatePage = (nextPage: number) => {
    setPage(nextPage);
    setAlertsLoading(true);
    setAlertsError(null);
  };

  return (
    <div className="flex-1 px-8 py-8">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-white">Alert history</h2>
          <p className="mt-2 text-xs text-slate-400">Review alert events recorded for your connected devices.</p>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <span className="text-xs text-slate-400">
            {meta ? `${meta.total} events` : "Loading"}
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={devicesLoading || alertsLoading || notificationStatusLoading}
            aria-label="Refresh alerts"
            className="rounded-lg border border-[#1d3a47] bg-[#0c1b25] p-2 text-slate-200 hover:bg-white/5 disabled:opacity-50"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {devicesError && (
        <p role="alert" className="mt-4 text-xs text-amber-300">
          Device filter unavailable: {devicesError}
        </p>
      )}
      {alertsError && (
        <div className="mt-4 flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-300">
          <p role="alert">{alertsError}</p>
          <button type="button" className="text-xs underline" onClick={refresh}>Retry</button>
        </div>
      )}
      {notificationStatusError && (
        <p role="alert" className="mt-4 text-xs text-amber-300">
          Could not verify notification status: {notificationStatusError} You can still try to send; the server will reject notifications that were already sent.
        </p>
      )}

      <div className="mt-6 rounded-xl border border-[#16303b] bg-[#0c1b25]">
        <div className="border-b border-[#16303b] px-5 py-4">
          <h3 className="text-sm font-semibold text-white">All alerts</h3>
          <p className="mt-1 text-[11px] text-slate-500">Alert records from the monitoring system</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 px-5 py-4">
          <div className="relative w-[316px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              placeholder="Search ID, device, severity..."
              className="w-full rounded-lg border border-[#1d3a47] bg-[#0a1620] py-2.5 pl-9 pr-3 text-xs text-slate-200 outline-none placeholder:text-slate-500 focus:border-teal-500/50"
            />
          </div>
          <div className="relative">
            <select
              value={severity}
              onChange={(event) => updateSeverity(event.target.value as SeverityFilter)}
              className={selectClass}
            >
              <option value="All">All severities</option>
              <option value="Critical">Critical</option>
              <option value="Warning">Warning</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((value) => !value)}
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs hover:bg-white/5 ${
              showFilters ? "border-teal-500/40 text-teal-300" : "border-[#1d3a47] text-slate-200"
            }`}
          >
            <SlidersHorizontal size={14} /> Filters
          </button>
          {showFilters && (
            <div className="relative">
              <select
                value={deviceId ?? "all"}
                disabled={devicesLoading || devices.length === 0}
                onChange={(event) => updateDevice(event.target.value)}
                className={selectClass}
                aria-label="Filter by device"
              >
                <option value="all">All devices</option>
                {devices.map((device) => (
                  <option key={device.id} value={device.id}>{device.name}</option>
                ))}
              </select>
              <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-300" />
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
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
              {!alertsLoading && alerts.map((alert) => {
                const severityValue = getSeverity(alert.severity);
                const canNotify = severityValue === "Critical" || severityValue === "Warning";
                const resolved = sentAlertIds.has(alert.id);
                const alertStatus: AlertStatus = resolved ? "Resolved" : "Acknowledged";

                return (
                  <tr
                    key={alert.id}
                    tabIndex={0}
                    onClick={() => setSelected(alert)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") setSelected(alert);
                    }}
                    className="cursor-pointer border-b border-[#16303b] last:border-0 hover:bg-white/[0.02] focus:bg-white/[0.03] focus:outline-none"
                  >
                    <td className="px-5 py-4 font-mono text-[10px] text-slate-400">
                      {formatAlertId(alert.id)}
                    </td>
                    <td className="py-4">
                      <div className="font-semibold text-white">
                        {severityValue} water-level alert
                      </div>
                      <div className="mt-1 text-[10px] text-slate-500">
                        {alert.device_name ?? `Device #${alert.device_id}`}
                      </div>
                    </td>
                    <td className="py-4">
                      <span className={`rounded-md border px-2.5 py-1.5 text-[10px] font-semibold ${SEVERITY_STYLE[severityValue]}`}>
                        {severityValue}
                      </span>
                    </td>
                    <td className="py-4 text-slate-300">{alert.water_level} cm</td>
                    <td className="py-4 text-slate-300">{formatDateTime(alert.triggered_at)}</td>
                    <td className="py-4">
                      <span className={`flex items-center gap-2 text-[10px] font-semibold ${STATUS_STYLE[alertStatus].text}`}>
                        {alertStatus === "Resolved"
                          ? <Check size={13} />
                          : <Dot color={STATUS_STYLE[alertStatus].dot} />}
                        {alertStatus}
                      </span>
                    </td>
                    <td className="py-4 pr-5 text-slate-400">
                      {resolved ? (
                        <Check
                          size={16}
                          aria-label="Notification sent"
                          className="text-emerald-400"
                        />
                      ) : canNotify ? (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelected(null);
                            setEvacuating(alert);
                          }}
                          className={`flex items-center gap-2 whitespace-nowrap rounded-md border px-3.5 py-2 text-[10px] font-semibold ${
                            severityValue === "Critical"
                              ? "border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20"
                              : "border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                          }`}
                        >
                          <Send size={13} /> Send evacuation notification
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={`View ${formatAlertId(alert.id)} details`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelected(alert);
                          }}
                          className="rounded p-1 hover:bg-white/10 hover:text-white"
                        >
                          <ChevronRight size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {alertsLoading && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                    Loading alerts…
                  </td>
                </tr>
              )}
              {!alertsLoading && alerts.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    No alerts match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between border-t border-[#16303b] px-5 py-3">
            <span className="text-[10px] text-slate-500">
              Showing {meta.from ?? 0}–{meta.to ?? 0} of {meta.total}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={meta.current_page <= 1 || alertsLoading}
                onClick={() => updatePage(meta.current_page - 1)}
                className="rounded border border-[#1d3a47] px-3 py-1.5 text-[10px] text-slate-300 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-[10px] text-slate-400">
                Page {meta.current_page} of {meta.last_page}
              </span>
              <button
                type="button"
                disabled={meta.current_page >= meta.last_page || alertsLoading}
                onClick={() => updatePage(meta.current_page + 1)}
                className="rounded border border-[#1d3a47] px-3 py-1.5 text-[10px] text-slate-300 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {selected && <AlertModal alert={selected} onClose={() => setSelected(null)} />}
      {evacuating && (
        <EvacuationModal
          alert={evacuating}
          initialArea={
            devices.find((device) => device.id === evacuating.device_id)?.location_name
            ?? evacuating.device_name
            ?? `Device #${evacuating.device_id}`
          }
          onSent={markAlertResolved}
          onClose={() => setEvacuating(null)}
        />
      )}
    </div>
  );
}
