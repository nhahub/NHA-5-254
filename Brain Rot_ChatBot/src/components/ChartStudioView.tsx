import React, { useState, useEffect } from "react";
import { BarChart3, Download, MessageSquarePlus, Loader2 } from "lucide-react";
import type { AggregationKind, ChartKind, ChartPayload, DatasetMeta, ThemeMode } from "../types";
import { InteractiveChart, exportChartAsHtml, exportRowsAsCsv } from "./Charts";

interface ChartStudioViewProps {
  meta: DatasetMeta;
  theme: ThemeMode;
  onAddChartToChat: (payload: ChartPayload) => void;
}

const CHART_TYPES: ChartKind[] = ["Bar", "Line", "Scatter", "Histogram", "Box", "Pie"];
const AGG_TYPES: AggregationKind[] = ["Mean", "Median", "Sum", "Count"];

export const ChartStudioView: React.FC<ChartStudioViewProps> = ({
  meta,
  theme,
  onAddChartToChat,
}) => {
  const [kind, setKind] = useState<ChartKind>("Bar");
  const [x, setX] = useState<string>(
    meta.columns.includes("Most_Used_Platform") ? "Most_Used_Platform" : meta.columns[0]
  );
  const [y, setY] = useState<string>(
    meta.numericColumns.includes("BRS14_Total_Score")
      ? "BRS14_Total_Score"
      : meta.numericColumns[0]
  );
  const [agg, setAgg] = useState<AggregationKind>("Mean");
  const [limit, setLimit] = useState<number>(12);
  const [nbins, setNbins] = useState<number>(24);
  const [payload, setPayload] = useState<ChartPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState<boolean>(false);

  // Ensure valid X axis when switching to Scatter or Histogram
  useEffect(() => {
    if ((kind === "Scatter" || kind === "Histogram") && !meta.numericColumns.includes(x)) {
      setX(
        meta.numericColumns.includes("Daily_Screen_Time_Hours")
          ? "Daily_Screen_Time_Hours"
          : meta.numericColumns[0]
      );
    }
  }, [kind, x, meta.numericColumns]);

  const generateChart = async () => {
    setLoading(true);
    setError(null);
    setAddedFeedback(false);
    try {
      const res = await fetch("/api/chart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, x, y, agg, limit, nbins }),
      });
      const raw = await res.text();
      let json: ChartPayload & { error?: string };
      try {
        json = JSON.parse(raw) as ChartPayload & { error?: string };
      } catch {
        throw new Error(`Unexpected response from server (HTTP ${res.status}).`);
      }
      if (!res.ok) {
        throw new Error(json.error || "Failed to generate chart");
      }
      setPayload(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate chart");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void generateChart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownloadCsv = () => {
    if (!payload || payload.data.length === 0) return;
    const cols = Object.keys(payload.data[0]);
    const rows = payload.data.map((d) => cols.map((c) => d[c] ?? ""));
    exportRowsAsCsv(`brainrot_${payload.kind.toLowerCase()}_data.csv`, cols, rows);
  };

  const xOptions = kind === "Scatter" || kind === "Histogram" ? meta.numericColumns : meta.columns;

  return (
    <div className="space-y-5">
      {/* Studio Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Chart Studio</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate Bar, Line, Scatter, Histogram, Box, and Pie visualizations directly from the 50,000-row BrainRot dataset.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <label className="block">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Chart Type
            </span>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as ChartKind)}
              className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0F172A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {CHART_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Category / X-Axis
            </span>
            <select
              value={x}
              onChange={(e) => setX(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0F172A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {xOptions.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Numeric Value / Y-Axis
            </span>
            <select
              value={y}
              onChange={(e) => setY(e.target.value)}
              disabled={kind === "Histogram" || kind === "Pie"}
              className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0F172A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-45 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {meta.numericColumns.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Aggregation
            </span>
            <select
              value={agg}
              onChange={(e) => setAgg(e.target.value as AggregationKind)}
              disabled={kind === "Scatter" || kind === "Histogram" || kind === "Box" || kind === "Pie"}
              className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0F172A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 disabled:opacity-45 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {AGG_TYPES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>

          {kind === "Histogram" ? (
            <label className="block">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Histogram Bins ({nbins})
              </span>
              <input
                type="range"
                min={8}
                max={40}
                value={nbins}
                onChange={(e) => setNbins(Number(e.target.value))}
                className="w-full mt-2 accent-indigo-600"
              />
            </label>
          ) : (
            <label className="block">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Max Categories ({limit})
              </span>
              <input
                type="range"
                min={5}
                max={30}
                value={limit}
                disabled={kind === "Scatter"}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="w-full mt-2 accent-indigo-600 disabled:opacity-45"
              />
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => void generateChart()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BarChart3 className="w-4 h-4" />}
            <span>Generate Chart</span>
          </button>

          {payload && (
            <>
              <button
                type="button"
                onClick={() => exportChartAsHtml(payload, theme)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#1A2540] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#223052] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download HTML</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#1A2540] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#223052] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onAddChartToChat(payload);
                  setAddedFeedback(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 dark:border-indigo-500/40 bg-indigo-50 dark:bg-indigo-950/40 px-4 py-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>{addedFeedback ? "Added to current chat" : "Add to current chat"}</span>
              </button>
            </>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-sm text-red-800 dark:text-red-200">
            {error}
          </div>
        )}
      </div>

      {/* Chart Display */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-6">
        {payload ? (
          <InteractiveChart payload={payload} theme={theme} height={410} />
        ) : (
          <div className="h-80 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
            Configure parameters above and click Generate Chart.
          </div>
        )}
      </div>
    </div>
  );
};
