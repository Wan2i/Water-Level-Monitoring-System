
import { useEffect, useState, type ReactNode } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { createPredictions, getReadings } from "../services/api";
import type { Prediction, Reading } from "../services/api";

const MIN_READINGS = 10;
const TREND_WINDOW = 10;
const STABLE_BAND = 0.5;

type State =
  | { status: "loading" }
  | { status: "insufficient"; count: number }
  | { status: "error"; message: string }
  | { status: "ready"; readings: Reading[]; predictions: Prediction[] };

interface ChartPoint {
  label: string;
  observed?: number;
  predicted?: number;
}

const RISK_COLOR: Record<Prediction["predicted_risk"], string> = {
  Low: "text-teal-300",
  Medium: "text-amber-300",
  High: "text-red-400",
};

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

function slopePerMinute(readings: Reading[]): number {
  const start = Date.parse(readings[0].recorded_at);

  const xs = readings.map(
    (r) => (Date.parse(r.recorded_at) - start) / 60_000
  );

  const meanX = xs.reduce((sum, x) => sum + x, 0) / xs.length;
  const meanY =
    readings.reduce((sum, r) => sum + r.water_level, 0) /
    readings.length;

  let top = 0;
  let bottom = 0;

  readings.forEach((r, i) => {
    top += (xs[i] - meanX) * (r.water_level - meanY);
    bottom += (xs[i] - meanX) ** 2;
  });

  return bottom === 0 ? 0 : top / bottom;
}

async function fetchForecast(): Promise<State> {
  try {
    // Explicitly request 10 readings
    const readings = [...(await getReadings(MIN_READINGS))].sort(
      (a, b) =>
        Date.parse(a.recorded_at) - Date.parse(b.recorded_at)
    );

    console.log("Readings received:", readings.length);

    if (readings.length < MIN_READINGS) {
      return {
        status: "insufficient",
        count: readings.length,
      };
    }

    // Only generate predictions when enough readings exist
    const predictions = await createPredictions();

    console.log("Predictions received:", predictions);

    if (predictions.length === 0) {
      return {
        status: "insufficient",
        count: readings.length,
      };
    }

    return {
      status: "ready",
      readings,
      predictions,
    };
  } catch (e) {
    console.error("Forecast error:", e);

    return {
      status: "error",
      message:
        e instanceof Error ? e.message : "Something went wrong.",
    };
  }
}

// Prevent duplicate requests from simultaneous mounts
let inFlight: Promise<State> | null = null;

function loadForecast(): Promise<State> {
  inFlight ??= fetchForecast().finally(() => {
    inFlight = null;
  });

  return inFlight;
}

function Card({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#16303b] bg-[#0c1b25] p-5">
      <h3 className="text-xs text-slate-300">{title}</h3>
      {children}
    </div>
  );
}

function Level({ value }: { value: number }) {
  return (
    <div className="mt-2 text-3xl font-semibold text-white">
      {value.toFixed(2)}
      <span className="ml-1.5 text-sm font-normal text-slate-500">
        cm
      </span>
    </div>
  );
}

function Forecast({
  readings,
  predictions,
}: {
  readings: Reading[];
  predictions: Prediction[];
}) {
  const latest = readings[readings.length - 1];
  const final = predictions[predictions.length - 1];

  const slope = slopePerMinute(readings.slice(-TREND_WINDOW));

  const trend =
    Math.abs(slope) < STABLE_BAND
      ? "Stable"
      : slope > 0
        ? "Rising"
        : "Falling";

  const data: ChartPoint[] = [
    ...readings.map((r, i) => ({
      label: clock(r.recorded_at),
      observed: r.water_level,
      predicted:
        i === readings.length - 1
          ? r.water_level
          : undefined,
    })),

    ...predictions.map((p) => ({
      label: clock(p.predicted_time),
      predicted: p.predicted_water_level,
    })),
  ];

  return (
    <>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card title="Latest reading">
          <Level value={latest.water_level} />
          <div className="mt-3 text-xs text-slate-400">
            at {clock(latest.recorded_at)}
          </div>
        </Card>

        <Card title="Current trend">
          <div className="mt-2 text-3xl font-semibold text-white">
            {trend}
          </div>
          <div className="mt-3 text-xs text-slate-400">
            {slope > 0 ? "+" : ""}
            {slope.toFixed(2)} cm per minute
          </div>
        </Card>

        <Card title="Final prediction">
          <Level value={final.predicted_water_level} />
          <div className={`mt-3 text-xs ${RISK_COLOR[final.predicted_risk]}`}>
            {final.predicted_risk} risk at{" "}
            {clock(final.predicted_time)}
          </div>
        </Card>
      </div>

      <div className="mt-4 rounded-xl border border-[#16303b] bg-[#0c1b25] p-4">
        <h3 className="mb-2 text-sm font-semibold text-white">
          Water Level Trend &amp; Forecast
        </h3>
        <div className="h-[270px]">
          <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid
              stroke="#1d3a47"
              strokeDasharray="2 4"
              vertical={false}
            />

            <XAxis
              dataKey="label"
              label={{
                value: "Time",
                position: "insideBottom",
                offset: -3,
                fill: "#94a3b8",
                fontSize: 11,
              }}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              height={36}
            />

            <YAxis
              domain={[0, 13.1]}
              ticks={[0, 3.3, 6.6, 9.8, 13.1]}
              allowDataOverflow
              label={{
                value: "Tank level (cm)",
                angle: -90,
                position: "insideLeft",
                fill: "#94a3b8",
                fontSize: 11,
              }}
              tick={{ fill: "#94a3b8", fontSize: 11 }}
              tickFormatter={(v: number) => v.toFixed(1)}
            />

            <Legend
              verticalAlign="top"
              align="right"
              height={24}
              content={() => (
                <div className="flex justify-end gap-4 pr-3 text-[10px] text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <span className="w-4 border-t-2 border-blue-500" />
                    Record data
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-4 border-t-2 border-dotted border-yellow-300" />
                    Prediction
                  </span>
                </div>
              )}
            />

            <Tooltip
              contentStyle={{
                background: "#0c1b25",
                border: "1px solid #16303b",
              }}
            />

            <Line
              dataKey="observed"
              name="Record data (cm)"
              stroke="#3b82f6"
              strokeWidth={2}
              isAnimationActive={false}
            />

            <Line
              dataKey="predicted"
              name="Prediction (cm)"
              stroke="#fcd34d"
              strokeWidth={2}
              strokeDasharray="1 4"
              strokeLinecap="round"
              isAnimationActive={false}
            />
          </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  );
}

export default function AIAnalysis() {
  const [state, setState] = useState<State>({
    status: "loading",
  });

  useEffect(() => {
    let active = true;

    loadForecast().then((next) => {
      if (active) {
        setState(next);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex-1 px-8 py-8">
      <h2 className="text-2xl font-semibold text-white">
        AI analysis &amp; prediction
      </h2>

      <p className="mt-2 text-xs text-slate-400">
        Water level forecast for the next 90 seconds.
      </p>

      {state.status === "loading" && (
        <p role="status" className="mt-4 text-sm text-slate-400">
          Predicting…
        </p>
      )}

      {state.status === "insufficient" && (
        <p role="status" className="mt-4 text-sm text-amber-300">
          Not enough data. Received {state.count} readings.
          At least {MIN_READINGS} readings are required.
        </p>
      )}

      {state.status === "error" && (
        <p role="alert" className="mt-4 text-sm text-red-400">
          {state.message}
        </p>
      )}

      {state.status === "ready" && (
        <Forecast
          readings={state.readings}
          predictions={state.predictions}
        />
      )}
    </div>
  );
}
