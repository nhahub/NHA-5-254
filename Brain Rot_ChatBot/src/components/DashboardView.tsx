import React from "react";
import { Download, FilterX } from "lucide-react";
import type { DashboardResponse, DatasetMeta, ThemeMode } from "../types";
import { InteractiveChart, exportRowsAsCsv } from "./Charts";

interface DashboardViewProps {
  meta: DatasetMeta;
  data: DashboardResponse | null;
  loading: boolean;
  theme: ThemeMode;
  filters: {
    region: string;
    gender: string;
    educationLevel: string;
    primaryDevice: string;
  };
  onFilterChange: (key: "region" | "gender" | "educationLevel" | "primaryDevice", value: string) => void;
  onResetFilters: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  meta,
  data,
  loading,
  theme,
  filters,
  onFilterChange,
  onResetFilters,
}) => {
  const kpis = data?.kpis ?? {
    participants: meta.overallMetrics.participants,
    sharePct: 100,
    avgScreenTime: meta.overallMetrics.avgScreenTime,
    avgSleep: meta.overallMetrics.avgSleep,
    avgShortVideo: meta.overallMetrics.avgShortVideo,
    avgBrs14: meta.overallMetrics.avgBrs14,
    avgGpa: meta.overallMetrics.avgGpa,
  };

  const hasActiveFilters =
    filters.region !== "All" ||
    filters.gender !== "All" ||
    filters.educationLevel !== "All" ||
    filters.primaryDevice !== "All";

  const platformChart = data
    ? {
        kind: "Bar" as const,
        title: "Participants by Most Used Platform",
        xLabel: "Platform",
        yLabel: "Participants",
        data: data.platformBreakdown.map((p) => ({
          label: p.platform,
          value: p.participants,
        })),
      }
    : null;

  const brsByEduChart = data
    ? {
        kind: "Bar" as const,
        title: "Average BRS-14 Score by Education Level",
        xLabel: "Education Level",
        yLabel: "Avg BRS-14 Score",
        data: data.educationBreakdown.map((e) => ({
          label: e.educationLevel,
          value: e.avgBrs14,
        })),
      }
    : null;

  const handleDownloadSummary = () => {
    if (!data) return;
    const cols = ["Indicator", "Count", "Mean", "Std", "Min", "25%", "Median", "75%", "Max"];
    const rows = data.summaryStats.map((s) => [
      s.indicator,
      s.count,
      s.mean,
      s.std,
      s.min,
      s.p25,
      s.median,
      s.p75,
      s.max,
    ]);
    exportRowsAsCsv("brainrot_statistical_summary.csv", cols, rows);
  };

  return (
    <div className="space-y-6">
      {/* Cohort Filter Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Analytics Dashboard
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live statistical cohort metrics calculated directly from the bundled BrainRot dataset.
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#1A2540] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#223052] cursor-pointer"
            >
              <FilterX className="w-3.5 h-3.5" />
              <span>Reset filters</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "Region", key: "region" as const, options: meta.filters.regions },
            { label: "Gender", key: "gender" as const, options: meta.filters.genders },
            { label: "Education Level", key: "educationLevel" as const, options: meta.filters.educationLevels },
            { label: "Primary Device", key: "primaryDevice" as const, options: meta.filters.primaryDevices },
          ].map((f) => (
            <label key={f.key} className="block">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {f.label}
              </span>
              <select
                value={filters[f.key]}
                onChange={(e) => onFilterChange(f.key, e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0F172A] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All ({f.options.length})</option>
                {f.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Participants</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {kpis.participants.toLocaleString()}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {kpis.sharePct}% of cohort
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg Daily Screen Time</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {kpis.avgScreenTime.toFixed(2)} hrs
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {(kpis.avgScreenTime - meta.overallMetrics.avgScreenTime) >= 0 ? "+" : ""}
            {(kpis.avgScreenTime - meta.overallMetrics.avgScreenTime).toFixed(2)} vs overall
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg Sleep Duration</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {kpis.avgSleep.toFixed(2)} hrs
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {(kpis.avgSleep - meta.overallMetrics.avgSleep) >= 0 ? "+" : ""}
            {(kpis.avgSleep - meta.overallMetrics.avgSleep).toFixed(2)} vs overall
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg BRS-14 Score</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {kpis.avgBrs14.toFixed(1)}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            Short video: {kpis.avgShortVideo.toFixed(2)} hrs/day
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg Academic GPA</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {kpis.avgGpa.toFixed(2)}
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            4.00 scale
          </div>
        </div>
      </div>

      {/* Charts Row */}
      {loading && !data ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-80 rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] animate-pulse" />
          <div className="h-80 rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] animate-pulse" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {platformChart && (
            <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-5">
              <InteractiveChart payload={platformChart} theme={theme} height={310} />
            </div>
          )}
          {brsByEduChart && (
            <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-5">
              <InteractiveChart payload={brsByEduChart} theme={theme} height={310} />
            </div>
          )}
        </div>
      )}

      {/* Statistical Summary Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-[#26334D]">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Statistical Summary of Key Indicators
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mean, standard deviation, quartiles, and range across the selected cohort.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadSummary}
            disabled={!data}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#334155] bg-slate-50 dark:bg-[#1A2540] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#223052] disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Summary CSV</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#26334D] bg-slate-50 dark:bg-[#0F172A] text-slate-500 dark:text-slate-400">
                <th className="px-4 py-2.5 text-left font-semibold">Indicator</th>
                <th className="px-4 py-2.5 text-right font-semibold">Count</th>
                <th className="px-4 py-2.5 text-right font-semibold">Mean</th>
                <th className="px-4 py-2.5 text-right font-semibold">Std</th>
                <th className="px-4 py-2.5 text-right font-semibold">Min</th>
                <th className="px-4 py-2.5 text-right font-semibold">25%</th>
                <th className="px-4 py-2.5 text-right font-semibold">Median</th>
                <th className="px-4 py-2.5 text-right font-semibold">75%</th>
                <th className="px-4 py-2.5 text-right font-semibold">Max</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#26334D]/70">
              {(data?.summaryStats ?? []).map((row) => (
                <tr key={row.indicator} className="hover:bg-slate-50 dark:hover:bg-[#1A2540]/60">
                  <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {row.indicator}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {row.count.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                    {row.mean.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {row.std.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {row.min.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {row.p25.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {row.median.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {row.p75.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {row.max.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
