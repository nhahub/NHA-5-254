import React, { useState } from "react";
import type { ChartPayload, ThemeMode } from "../types";

const CHART_PALETTE = [
  "#6366F1",
  "#14B8A6",
  "#F59E0B",
  "#EC4899",
  "#3B82F6",
  "#8B5CF6",
  "#10B981",
  "#F97316",
];

export function exportRowsAsCsv(filename: string, columns: string[], rows: Array<Array<string | number | null>>) {
  const escape = (val: string | number | null | undefined) => {
    const str = val === null || val === undefined ? "" : String(val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [columns.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportChartAsHtml(payload: ChartPayload, theme: ThemeMode) {
  const isDark = theme === "Dark";
  const bg = isDark ? "#0B1120" : "#F8FAFC";
  const surface = isDark ? "#131C31" : "#FFFFFF";
  const fg = isDark ? "#F8FAFC" : "#0F172A";
  const muted = isDark ? "#94A3B8" : "#64748B";
  const border = isDark ? "#26334D" : "#E2E8F0";

  const rowsHtml = payload.data
    .slice(0, 200)
    .map((d) => {
      const cells = Object.values(d)
        .map((v) => `<td style="padding:8px 12px;border-bottom:1px solid ${border};">${String(v)}</td>`)
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");
  const headers = payload.data.length
    ? Object.keys(payload.data[0])
        .map((k) => `<th style="text-align:left;padding:8px 12px;border-bottom:2px solid ${border};color:${muted};">${k}</th>`)
        .join("")
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${payload.title} — BrainRot AI</title>
<style>
  body { margin: 0; padding: 32px; background: ${bg}; color: ${fg}; font-family: system-ui, -apple-system, sans-serif; }
  .card { max-width: 1000px; margin: 0 auto; background: ${surface}; border: 1px solid ${border}; border-radius: 16px; padding: 24px; }
  h1 { margin: 0 0 6px 0; font-size: 20px; }
  p { margin: 0 0 20px 0; color: ${muted}; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 20px; }
</style>
</head>
<body>
  <div class="card">
    <h1>${payload.title}</h1>
    <p>BrainRot AI Export · Chart Type: ${payload.kind} · X: ${payload.xLabel} · Y: ${payload.yLabel}</p>
    <div id="chart-mount"></div>
    <table><thead><tr>${headers}</tr></thead><tbody>${rowsHtml}</tbody></table>
  </div>
  <script>
    const payload = ${JSON.stringify(payload)};
    const svgEl = document.querySelector('#chart-mount');
    svgEl.innerHTML = '<p style="color:${muted}">Interactive data summary exported from BrainRot AI (${payload.data.length} series points).</p>';
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `brainrot_${payload.kind.toLowerCase()}_chart.html`;
  a.click();
  URL.revokeObjectURL(url);
}

interface InteractiveChartProps {
  payload: ChartPayload;
  theme: ThemeMode;
  height?: number;
}

export const InteractiveChart: React.FC<InteractiveChartProps> = ({ payload, theme, height = 360 }) => {
  const [hoverText, setHoverText] = useState<string | null>(null);
  const isDark = theme === "Dark";
  const axisColor = isDark ? "#94A3B8" : "#64748B";
  const gridColor = isDark ? "rgba(148,163,184,0.16)" : "rgba(100,116,139,0.16)";
  const textColor = isDark ? "#F8FAFC" : "#0F172A";

  const width = 760;
  const padL = 64;
  const padR = 24;
  const padT = 26;
  const padB = 64;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  if (!payload.data || payload.data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
        No chart points available for this selection.
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <div className="mb-2 flex items-center justify-between gap-4">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{payload.title}</h4>
        <span className="font-mono text-xs text-slate-500 dark:text-slate-400 min-h-4">
          {hoverText ?? `${payload.xLabel} · ${payload.yLabel}`}
        </span>
      </div>

      {payload.kind === "Pie" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 items-center gap-6 py-2">
          <svg viewBox="0 0 280 280" className="mx-auto w-60 h-60">
            {(() => {
              const total = payload.data.reduce((s, d) => s + Number(d.value || 0), 0) || 1;
              let acc = -Math.PI / 2;
              const cx = 140;
              const cy = 140;
              const r = 108;
              const innerR = 54;
              return payload.data.map((d, idx) => {
                const val = Number(d.value || 0);
                const angle = (val / total) * Math.PI * 2;
                const a1 = acc;
                const a2 = acc + angle;
                acc = a2;
                const large = angle > Math.PI ? 1 : 0;
                const x1 = cx + r * Math.cos(a1);
                const y1 = cy + r * Math.sin(a1);
                const x2 = cx + r * Math.cos(a2);
                const y2 = cy + r * Math.sin(a2);
                const ix1 = cx + innerR * Math.cos(a2);
                const iy1 = cy + innerR * Math.sin(a2);
                const ix2 = cx + innerR * Math.cos(a1);
                const iy2 = cy + innerR * Math.sin(a1);
                const path = `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${innerR} ${innerR} 0 ${large} 0 ${ix2} ${iy2} Z`;
                const pct = ((val / total) * 100).toFixed(1);
                return (
                  <path
                    key={String(d.label)}
                    d={path}
                    fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                    stroke={isDark ? "#131C31" : "#FFFFFF"}
                    strokeWidth={2}
                    className="cursor-pointer transition-opacity hover:opacity-85"
                    onMouseEnter={() => setHoverText(`${d.label}: ${val.toLocaleString()} (${pct}%)`)}
                    onMouseLeave={() => setHoverText(null)}
                  />
                );
              });
            })()}
          </svg>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
            {(() => {
              const total = payload.data.reduce((s, d) => s + Number(d.value || 0), 0) || 1;
              return payload.data.map((d, idx) => {
                const val = Number(d.value || 0);
                const pct = ((val / total) * 100).toFixed(1);
                return (
                  <div
                    key={String(d.label)}
                    className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800/80"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }}
                      />
                      <span className="truncate text-slate-700 dark:text-slate-200">{String(d.label)}</span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                      {val.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
          {(() => {
            if (payload.kind === "Scatter") {
              const xs = payload.data.map((d) => Number(d.x));
              const ys = payload.data.map((d) => Number(d.y));
              const minX = Math.min(...xs);
              const maxX = Math.max(...xs);
              const minY = Math.min(...ys);
              const maxY = Math.max(...ys);
              const sx = (v: number) => padL + ((v - minX) / (maxX - minX || 1)) * plotW;
              const sy = (v: number) => padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

              return (
                <>
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const yVal = minY + (maxY - minY) * t;
                    const py = sy(yVal);
                    return (
                      <g key={t}>
                        <line x1={padL} y1={py} x2={padL + plotW} y2={py} stroke={gridColor} />
                        <text x={padL - 8} y={py + 4} textAnchor="end" fontSize={11} fill={axisColor}>
                          {yVal.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const xVal = minX + (maxX - minX) * t;
                    const px = sx(xVal);
                    return (
                      <text key={t} x={px} y={padT + plotH + 20} textAnchor="middle" fontSize={11} fill={axisColor}>
                        {xVal.toFixed(1)}
                      </text>
                    );
                  })}
                  {payload.data.map((d, idx) => (
                    <circle
                      key={idx}
                      cx={sx(Number(d.x))}
                      cy={sy(Number(d.y))}
                      r={3.2}
                      fill={CHART_PALETTE[0]}
                      fillOpacity={0.55}
                      onMouseEnter={() => setHoverText(`${payload.xLabel}: ${d.x} · ${payload.yLabel}: ${d.y}`)}
                      onMouseLeave={() => setHoverText(null)}
                    />
                  ))}
                </>
              );
            }

            if (payload.kind === "Box") {
              const allVals = payload.data.flatMap((d) => [Number(d.min), Number(d.max)]);
              const minY = Math.min(...allVals);
              const maxY = Math.max(...allVals);
              const sy = (v: number) => padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;
              const colW = plotW / payload.data.length;

              return (
                <>
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const yVal = minY + (maxY - minY) * t;
                    const py = sy(yVal);
                    return (
                      <g key={t}>
                        <line x1={padL} y1={py} x2={padL + plotW} y2={py} stroke={gridColor} />
                        <text x={padL - 8} y={py + 4} textAnchor="end" fontSize={11} fill={axisColor}>
                          {yVal.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}
                  {payload.data.map((d, idx) => {
                    const cx = padL + colW * idx + colW / 2;
                    const bw = Math.min(44, colW * 0.52);
                    const yMin = sy(Number(d.min));
                    const yQ1 = sy(Number(d.q1));
                    const yMed = sy(Number(d.median));
                    const yQ3 = sy(Number(d.q3));
                    const yMax = sy(Number(d.max));
                    const color = CHART_PALETTE[idx % CHART_PALETTE.length];
                    return (
                      <g
                        key={String(d.label)}
                        className="cursor-pointer"
                        onMouseEnter={() =>
                          setHoverText(`${d.label}: Min ${d.min} · Q1 ${d.q1} · Med ${d.median} · Q3 ${d.q3} · Max ${d.max}`)
                        }
                        onMouseLeave={() => setHoverText(null)}
                      >
                        <line x1={cx} y1={yMax} x2={cx} y2={yMin} stroke={color} strokeWidth={1.5} />
                        <line x1={cx - bw / 3} y1={yMax} x2={cx + bw / 3} y2={yMax} stroke={color} strokeWidth={1.5} />
                        <line x1={cx - bw / 3} y1={yMin} x2={cx + bw / 3} y2={yMin} stroke={color} strokeWidth={1.5} />
                        <rect
                          x={cx - bw / 2}
                          y={yQ3}
                          width={bw}
                          height={Math.max(2, yQ1 - yQ3)}
                          fill={color}
                          fillOpacity={0.3}
                          stroke={color}
                          strokeWidth={1.8}
                          rx={4}
                        />
                        <line x1={cx - bw / 2} y1={yMed} x2={cx + bw / 2} y2={yMed} stroke={textColor} strokeWidth={2} />
                        <text
                          x={cx}
                          y={padT + plotH + 18}
                          textAnchor="middle"
                          fontSize={10.5}
                          fill={axisColor}
                        >
                          {String(d.label).slice(0, 12)}
                        </text>
                      </g>
                    );
                  })}
                </>
              );
            }

            // Bar, Histogram, or Line
            const vals = payload.data.map((d) => Number(d.value || 0));
            const maxY = Math.max(...vals, 1);
            const minY = payload.kind === "Line" ? Math.min(...vals, 0) : 0;
            const sy = (v: number) => padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;
            const n = payload.data.length;
            const stepW = plotW / n;

            return (
              <>
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const yVal = minY + (maxY - minY) * t;
                  const py = sy(yVal);
                  return (
                    <g key={t}>
                      <line x1={padL} y1={py} x2={padL + plotW} y2={py} stroke={gridColor} />
                      <text x={padL - 8} y={py + 4} textAnchor="end" fontSize={11} fill={axisColor}>
                        {yVal >= 1000 ? `${(yVal / 1000).toFixed(1)}k` : yVal.toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {payload.kind === "Line" ? (
                  <>
                    <path
                      d={payload.data
                        .map((d, i) => {
                          const x = padL + stepW * i + stepW / 2;
                          const y = sy(Number(d.value || 0));
                          return `${i === 0 ? "M" : "L"} ${x} ${y}`;
                        })
                        .join(" ")}
                      fill="none"
                      stroke={CHART_PALETTE[0]}
                      strokeWidth={2.5}
                    />
                    {payload.data.map((d, i) => {
                      const cx = padL + stepW * i + stepW / 2;
                      const cy = sy(Number(d.value || 0));
                      return (
                        <g key={String(d.label)}>
                          <circle
                            cx={cx}
                            cy={cy}
                            r={4.2}
                            fill={CHART_PALETTE[1]}
                            stroke={isDark ? "#0B1120" : "#FFFFFF"}
                            strokeWidth={1.5}
                            className="cursor-pointer"
                            onMouseEnter={() => setHoverText(`${d.label}: ${Number(d.value).toLocaleString()}`)}
                            onMouseLeave={() => setHoverText(null)}
                          />
                          {(n <= 12 || i % Math.ceil(n / 10) === 0) && (
                            <text
                              x={cx}
                              y={padT + plotH + 18}
                              textAnchor="middle"
                              fontSize={10.5}
                              fill={axisColor}
                            >
                              {String(d.label).slice(0, 12)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </>
                ) : (
                  payload.data.map((d, i) => {
                    const barW = Math.max(4, stepW * (payload.kind === "Histogram" ? 0.88 : 0.64));
                    const x = padL + stepW * i + (stepW - barW) / 2;
                    const y = sy(Number(d.value || 0));
                    const h = Math.max(2, padT + plotH - y);
                    const color =
                      payload.kind === "Histogram" ? CHART_PALETTE[0] : CHART_PALETTE[i % CHART_PALETTE.length];
                    return (
                      <g key={String(d.label)}>
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={h}
                          fill={color}
                          rx={payload.kind === "Histogram" ? 2 : 4}
                          className="cursor-pointer transition-opacity hover:opacity-80"
                          onMouseEnter={() => setHoverText(`${d.label}: ${Number(d.value).toLocaleString()}`)}
                          onMouseLeave={() => setHoverText(null)}
                        />
                        {(n <= 12 || i % Math.ceil(n / 8) === 0) && (
                          <text
                            x={x + barW / 2}
                            y={padT + plotH + 18}
                            textAnchor="middle"
                            fontSize={10.5}
                            fill={axisColor}
                          >
                            {String(d.label).slice(0, 11)}
                          </text>
                        )}
                      </g>
                    );
                  })
                )}
              </>
            );
          })()}
        </svg>
      )}
    </div>
  );
};
