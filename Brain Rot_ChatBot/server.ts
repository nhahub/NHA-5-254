import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import type { Request, Response } from "express";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import type { Content, FunctionDeclaration, Part } from "@google/genai";

const PORT = 3000;
const ROOT_DIR = process.cwd();
const CSV_PATH = path.resolve(ROOT_DIR, "public/assets/aistudio/BrainRot_Cleaned_48f2921c.csv");
const ZIP_PATH = path.resolve(ROOT_DIR, "public/downloads/BrainRot_AI_Gemini.zip");

const ALLOWED_MODELS = new Set([
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
]);

type RowValue = string | number | null;
type DatasetRow = Record<string, RowValue>;

interface DatasetStore {
  rows: DatasetRow[];
  columns: string[];
  numericColumns: string[];
  categoricalColumns: string[];
  regions: string[];
  genders: string[];
  educationLevels: string[];
  primaryDevices: string[];
  overallMetrics: {
    participants: number;
    avgScreenTime: number;
    avgSleep: number;
    avgShortVideo: number;
    avgBrs14: number;
    avgGpa: number;
  };
}

const DURATION_RE = /^\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/;

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function parseCellValue(col: string, raw: string): RowValue {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "NA" || trimmed === "null") {
    return null;
  }
  const dur = DURATION_RE.exec(trimmed);
  if (dur) {
    const hours = Number(dur[1]) + Number(dur[2]) / 60 + Number(dur[3] || 0) / 3600;
    if (col === "Deep_Work_Minutes_Per_Day") {
      return Math.round(hours * 60 * 10) / 10;
    }
    return Math.round(hours * 100) / 100;
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  return trimmed;
}

function loadDataset(): DatasetStore {
  const raw = fs.readFileSync(CSV_PATH, "utf-8");
  const lines = raw.split(/\r?\n/).filter((l) => l.length > 0);
  if (lines.length < 2) {
    throw new Error("BrainRot dataset CSV is empty.");
  }
  const columns = parseCsvLine(lines[0]).map((c) => c.trim());
  const rows: DatasetRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const row: DatasetRow = {};
    for (let j = 0; j < columns.length; j++) {
      row[columns[j]] = parseCellValue(columns[j], cells[j] ?? "");
    }
    rows.push(row);
  }

  const numericColumns: string[] = [];
  const categoricalColumns: string[] = [];
  for (const col of columns) {
    let numCount = 0;
    let total = 0;
    for (let i = 0; i < Math.min(rows.length, 200); i++) {
      const val = rows[i][col];
      if (val !== null) {
        total++;
        if (typeof val === "number") numCount++;
      }
    }
    if (total > 0 && numCount / total > 0.8) {
      numericColumns.push(col);
    } else {
      categoricalColumns.push(col);
    }
  }

  const uniq = (col: string): string[] => {
    const set = new Set<string>();
    for (const r of rows) {
      const v = r[col];
      if (v !== null && v !== "") set.add(String(v));
    }
    return Array.from(set).sort();
  };

  const meanCol = (subset: DatasetRow[], col: string): number => {
    let sum = 0;
    let count = 0;
    for (const r of subset) {
      const v = r[col];
      if (typeof v === "number" && Number.isFinite(v)) {
        sum += v;
        count++;
      }
    }
    return count ? Math.round((sum / count) * 100) / 100 : 0;
  };

  return {
    rows,
    columns,
    numericColumns,
    categoricalColumns,
    regions: uniq("Region"),
    genders: uniq("Gender"),
    educationLevels: uniq("Education_Level"),
    primaryDevices: uniq("Primary_Device"),
    overallMetrics: {
      participants: rows.length,
      avgScreenTime: meanCol(rows, "Daily_Screen_Time_Hours"),
      avgSleep: meanCol(rows, "Average_Sleep_Hours"),
      avgShortVideo: meanCol(rows, "Short_Form_Video_Hours"),
      avgBrs14: meanCol(rows, "BRS14_Total_Score"),
      avgGpa: meanCol(rows, "GPA"),
    },
  };
}

const store = loadDataset();

function computeStats(values: number[]) {
  const n = values.length;
  if (n === 0) {
    return { count: 0, mean: 0, std: 0, min: 0, p25: 0, median: 0, p75: 0, max: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  let sum = 0;
  for (const v of sorted) sum += v;
  const mean = sum / n;
  let sq = 0;
  for (const v of sorted) sq += (v - mean) * (v - mean);
  const std = n > 1 ? Math.sqrt(sq / (n - 1)) : 0;
  const q = (p: number) => {
    const idx = (n - 1) * p;
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  };
  const round2 = (x: number) => Math.round(x * 100) / 100;
  return {
    count: n,
    mean: round2(mean),
    std: round2(std),
    min: round2(sorted[0]),
    p25: round2(q(0.25)),
    median: round2(q(0.5)),
    p75: round2(q(0.75)),
    max: round2(sorted[n - 1]),
  };
}

function pearsonCorrelation(rows: DatasetRow[], colA: string, colB: string): { n: number; r: number } {
  let sumA = 0;
  let sumB = 0;
  let sumA2 = 0;
  let sumB2 = 0;
  let sumAB = 0;
  let n = 0;
  for (const row of rows) {
    const a = row[colA];
    const b = row[colB];
    if (typeof a === "number" && typeof b === "number" && Number.isFinite(a) && Number.isFinite(b)) {
      sumA += a;
      sumB += b;
      sumA2 += a * a;
      sumB2 += b * b;
      sumAB += a * b;
      n++;
    }
  }
  if (n < 2) return { n, r: 0 };
  const num = n * sumAB - sumA * sumB;
  const den = Math.sqrt((n * sumA2 - sumA * sumA) * (n * sumB2 - sumB * sumB));
  return { n, r: den === 0 ? 0 : Math.round((num / den) * 10000) / 10000 };
}

function filterRows(filters: Record<string, string | undefined>): DatasetRow[] {
  const { region, gender, educationLevel, primaryDevice } = filters;
  if (!region && !gender && !educationLevel && !primaryDevice) return store.rows;
  return store.rows.filter((r) => {
    if (region && region !== "All" && String(r.Region) !== region) return false;
    if (gender && gender !== "All" && String(r.Gender) !== gender) return false;
    if (educationLevel && educationLevel !== "All" && String(r.Education_Level) !== educationLevel) return false;
    if (primaryDevice && primaryDevice !== "All" && String(r.Primary_Device) !== primaryDevice) return false;
    return true;
  });
}

function getMedian(vals: number[]): number {
  if (vals.length === 0) return 0;
  const s = [...vals].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 0 ? (s[mid - 1] + s[mid]) / 2 : s[mid];
}

// Tool declarations for Gemini function calling
const queryBrainrotStatsDecl: FunctionDeclaration = {
  name: "query_brainrot_stats",
  description:
    "Run a deterministic aggregation or summary query over the fixed 50,000-row BrainRot dataset. Supports optional grouping, filtering, and numeric aggregations (count, mean, median, sum, min, max).",
  parameters: {
    type: Type.OBJECT,
    properties: {
      group_by: {
        type: Type.STRING,
        description: "Optional categorical column name to group by (e.g. Most_Used_Platform, Country, Education_Level, Gender, Region).",
      },
      metrics: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "Numeric column names to aggregate (e.g. ['Daily_Screen_Time_Hours', 'Average_Sleep_Hours', 'BRS14_Total_Score', 'GPA']).",
      },
      agg: {
        type: Type.STRING,
        description: "Aggregation function: 'mean', 'median', 'sum', 'min', 'max', or 'count'. Defaults to 'mean'.",
      },
      filter_col: {
        type: Type.STRING,
        description: "Optional column name to filter by exact value.",
      },
      filter_val: {
        type: Type.STRING,
        description: "Optional exact string/number value to match filter_col.",
      },
      sort_by: {
        type: Type.STRING,
        description: "Optional output column to sort descending by ('count' or one of the metric names).",
      },
      limit: {
        type: Type.INTEGER,
        description: "Maximum rows to return (1 to 30, default 15).",
      },
    },
    required: ["metrics"],
  },
};

const correlateColumnsDecl: FunctionDeclaration = {
  name: "correlate_brainrot_columns",
  description:
    "Compute the exact Pearson correlation coefficient (r) and sample size (n) between two numeric columns in the BrainRot dataset, optionally filtered by a categorical value.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      col_x: { type: Type.STRING, description: "First numeric column name." },
      col_y: { type: Type.STRING, description: "Second numeric column name." },
      filter_col: { type: Type.STRING, description: "Optional categorical column to filter." },
      filter_val: { type: Type.STRING, description: "Optional value to match filter_col." },
    },
    required: ["col_x", "col_y"],
  },
};

function executeStatsTool(args: Record<string, unknown>) {
  const groupBy = typeof args.group_by === "string" && args.group_by.trim() ? args.group_by.trim() : null;
  const rawMetrics = Array.isArray(args.metrics) ? args.metrics.map(String) : [];
  const metrics = rawMetrics.filter((m) => store.numericColumns.includes(m));
  const agg = typeof args.agg === "string" ? args.agg.toLowerCase() : "mean";
  const filterCol = typeof args.filter_col === "string" && args.filter_col.trim() ? args.filter_col.trim() : null;
  const filterVal = args.filter_val !== undefined && args.filter_val !== null ? String(args.filter_val) : null;
  const limit = Math.min(30, Math.max(1, Number(args.limit) || 15));

  if (groupBy && !store.columns.includes(groupBy)) {
    return { error: `Column '${groupBy}' does not exist in the BrainRot dataset.` };
  }
  if (filterCol && !store.columns.includes(filterCol)) {
    return { error: `Filter column '${filterCol}' does not exist in the BrainRot dataset.` };
  }
  if (rawMetrics.length > 0 && metrics.length === 0) {
    return { error: `None of the requested numeric columns (${rawMetrics.join(", ")}) exist in the dataset.` };
  }

  let subset = store.rows;
  if (filterCol && filterVal !== null) {
    subset = subset.filter((r) => String(r[filterCol] ?? "").toLowerCase() === filterVal.toLowerCase());
  }

  const groups = new Map<string, DatasetRow[]>();
  if (groupBy) {
    for (const r of subset) {
      const k = r[groupBy] === null || r[groupBy] === "" ? "Missing" : String(r[groupBy]);
      let bucket = groups.get(k);
      if (!bucket) {
        bucket = [];
        groups.set(k, bucket);
      }
      bucket.push(r);
    }
  } else {
    groups.set("Overall", subset);
  }

  const outCols = [...(groupBy ? [groupBy] : ["Segment"]), "Participant_Count", ...metrics];
  const outRows: Array<Array<string | number>> = [];

  for (const [key, bucket] of groups.entries()) {
    const rowVals: Array<string | number> = [key, bucket.length];
    for (const m of metrics) {
      const nums: number[] = [];
      for (const item of bucket) {
        const v = item[m];
        if (typeof v === "number" && Number.isFinite(v)) nums.push(v);
      }
      if (nums.length === 0) {
        rowVals.push(0);
      } else if (agg === "sum") {
        rowVals.push(Math.round(nums.reduce((a, b) => a + b, 0) * 100) / 100);
      } else if (agg === "median") {
        rowVals.push(Math.round(getMedian(nums) * 100) / 100);
      } else if (agg === "min") {
        rowVals.push(Math.round(Math.min(...nums) * 100) / 100);
      } else if (agg === "max") {
        rowVals.push(Math.round(Math.max(...nums) * 100) / 100);
      } else {
        rowVals.push(Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100);
      }
    }
    outRows.push(rowVals);
  }

  const sortCol = typeof args.sort_by === "string" ? args.sort_by : "Participant_Count";
  const sortIdx = outCols.indexOf(sortCol) >= 0 ? outCols.indexOf(sortCol) : 1;
  outRows.sort((a, b) => Number(b[sortIdx]) - Number(a[sortIdx]));

  const sliced = outRows.slice(0, limit);
  return {
    columns: outCols,
    rows: sliced,
    total_matched_participants: subset.length,
    aggregation: agg,
  };
}

function executeCorrelationTool(args: Record<string, unknown>) {
  const colX = String(args.col_x || "");
  const colY = String(args.col_y || "");
  const filterCol = typeof args.filter_col === "string" && args.filter_col.trim() ? args.filter_col.trim() : null;
  const filterVal = args.filter_val !== undefined && args.filter_val !== null ? String(args.filter_val) : null;

  if (!store.numericColumns.includes(colX) || !store.numericColumns.includes(colY)) {
    return { error: `Both columns must be valid numeric columns. Received: ${colX}, ${colY}` };
  }
  let subset = store.rows;
  if (filterCol && filterVal !== null && store.columns.includes(filterCol)) {
    subset = subset.filter((r) => String(r[filterCol] ?? "").toLowerCase() === filterVal.toLowerCase());
  }
  const { n, r } = pearsonCorrelation(subset, colX, colY);
  return { col_x: colX, col_y: colY, sample_size: n, pearson_r: r };
}

function isTransientUnavailable(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("502") ||
    msg.includes("504")
  );
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const low = msg.toLowerCase();
  if (low.includes("api_key_invalid") || low.includes("api key") || low.includes("permission_denied") || low.includes("401") || low.includes("403")) {
    return { status: 401, message: "Gemini API key is invalid or unauthorized. Verify GEMINI_API_KEY in Settings > Secrets." };
  }
  if (low.includes("resource_exhausted") || low.includes("429") || low.includes("quota")) {
    return { status: 429, message: "Gemini API quota exceeded. Please wait briefly before retrying." };
  }
  if (isTransientUnavailable(err)) {
    return {
      status: 500,
      message: "Gemini models are temporarily experiencing high demand. Please retry in a few seconds or switch the model in the sidebar.",
    };
  }
  if (low.includes("not_found") || low.includes("404")) {
    return { status: 404, message: "Requested Gemini model is unavailable." };
  }
  return { status: 500, message: `Gemini request failed: ${msg}` };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // 1. Dataset metadata (fixed bundled dataset only)
  app.get("/api/meta", (_req: Request, res: Response) => {
    res.json({
      datasetName: "BrainRot_Cleaned.csv",
      rows: store.rows.length,
      columns: store.columns,
      numericColumns: store.numericColumns,
      categoricalColumns: store.categoricalColumns,
      filters: {
        regions: store.regions,
        genders: store.genders,
        educationLevels: store.educationLevels,
        primaryDevices: store.primaryDevices,
      },
      overallMetrics: store.overallMetrics,
    });
  });

  // 2. Analytics Dashboard endpoint
  app.get("/api/dashboard", (req: Request, res: Response) => {
    const subset = filterRows({
      region: typeof req.query.region === "string" ? req.query.region : undefined,
      gender: typeof req.query.gender === "string" ? req.query.gender : undefined,
      educationLevel: typeof req.query.educationLevel === "string" ? req.query.educationLevel : undefined,
      primaryDevice: typeof req.query.primaryDevice === "string" ? req.query.primaryDevice : undefined,
    });

    const getNums = (col: string): number[] => {
      const out: number[] = [];
      for (const r of subset) {
        const v = r[col];
        if (typeof v === "number" && Number.isFinite(v)) out.push(v);
      }
      return out;
    };

    const mean = (col: string) => {
      const nums = getNums(col);
      return nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100 : 0;
    };

    // Platform counts
    const platMap = new Map<string, { count: number; brsSum: number; screenSum: number }>();
    const eduMap = new Map<string, { count: number; screenSum: number; sleepSum: number; brsSum: number; gpaSum: number }>();
    const regionMap = new Map<string, { count: number; screenSum: number; sleepSum: number; brsSum: number }>();

    for (const r of subset) {
      const p = String(r.Most_Used_Platform || "Missing");
      const pEntry = platMap.get(p) || { count: 0, brsSum: 0, screenSum: 0 };
      pEntry.count++;
      pEntry.brsSum += Number(r.BRS14_Total_Score || 0);
      pEntry.screenSum += Number(r.Daily_Screen_Time_Hours || 0);
      platMap.set(p, pEntry);

      const e = String(r.Education_Level || "Missing");
      const eEntry = eduMap.get(e) || { count: 0, screenSum: 0, sleepSum: 0, brsSum: 0, gpaSum: 0 };
      eEntry.count++;
      eEntry.screenSum += Number(r.Daily_Screen_Time_Hours || 0);
      eEntry.sleepSum += Number(r.Average_Sleep_Hours || 0);
      eEntry.brsSum += Number(r.BRS14_Total_Score || 0);
      eEntry.gpaSum += Number(r.GPA || 0);
      eduMap.set(e, eEntry);

      const reg = String(r.Region || "Missing");
      const regEntry = regionMap.get(reg) || { count: 0, screenSum: 0, sleepSum: 0, brsSum: 0 };
      regEntry.count++;
      regEntry.screenSum += Number(r.Daily_Screen_Time_Hours || 0);
      regEntry.sleepSum += Number(r.Average_Sleep_Hours || 0);
      regEntry.brsSum += Number(r.BRS14_Total_Score || 0);
      regionMap.set(reg, regEntry);
    }

    const platformBreakdown = Array.from(platMap.entries())
      .map(([platform, v]) => ({
        platform,
        participants: v.count,
        avgBrs14: Math.round((v.brsSum / v.count) * 10) / 10,
        avgScreenTime: Math.round((v.screenSum / v.count) * 100) / 100,
      }))
      .sort((a, b) => b.participants - a.participants);

    const educationBreakdown = Array.from(eduMap.entries())
      .map(([educationLevel, v]) => ({
        educationLevel,
        participants: v.count,
        avgScreenTime: Math.round((v.screenSum / v.count) * 100) / 100,
        avgSleep: Math.round((v.sleepSum / v.count) * 100) / 100,
        avgBrs14: Math.round((v.brsSum / v.count) * 10) / 10,
        avgGpa: Math.round((v.gpaSum / v.count) * 100) / 100,
      }))
      .sort((a, b) => b.participants - a.participants);

    const regionBreakdown = Array.from(regionMap.entries())
      .map(([region, v]) => ({
        region,
        participants: v.count,
        avgScreenTime: Math.round((v.screenSum / v.count) * 100) / 100,
        avgSleep: Math.round((v.sleepSum / v.count) * 100) / 100,
        avgBrs14: Math.round((v.brsSum / v.count) * 10) / 10,
      }))
      .sort((a, b) => b.participants - a.participants);

    const keyIndicators = [
      "Age",
      "Daily_Screen_Time_Hours",
      "Social_Media_Hours",
      "Short_Form_Video_Hours",
      "Average_Sleep_Hours",
      "Daily_Videos_Viewed",
      "Daily_Notifications",
      "BRS14_Total_Score",
      "Attention_Control_Score",
      "Working_Memory_Score",
      "GPA",
      "Anxiety_Symptoms",
      "Stress_Level",
      "Sleep_Quality",
      "Deep_Work_Minutes_Per_Day",
    ].filter((c) => store.numericColumns.includes(c));

    const summaryStats = keyIndicators.map((indicator) => ({
      indicator,
      ...computeStats(getNums(indicator)),
    }));

    res.json({
      kpis: {
        participants: subset.length,
        sharePct: Math.round((subset.length / store.rows.length) * 1000) / 10,
        avgScreenTime: mean("Daily_Screen_Time_Hours"),
        avgSleep: mean("Average_Sleep_Hours"),
        avgShortVideo: mean("Short_Form_Video_Hours"),
        avgBrs14: mean("BRS14_Total_Score"),
        avgGpa: mean("GPA"),
      },
      overallMetrics: store.overallMetrics,
      platformBreakdown,
      educationBreakdown,
      regionBreakdown,
      summaryStats,
    });
  });

  // 3. Chart Studio data endpoint
  app.post("/api/chart", (req: Request, res: Response) => {
    const { kind, x, y, agg = "Mean", limit = 15, nbins = 24 } = req.body ?? {};
    if (!store.columns.includes(x)) {
      res.status(400).json({ error: `Invalid X column: ${x}` });
      return;
    }
    const maxCats = Math.min(30, Math.max(5, Number(limit) || 15));

    if (kind === "Histogram") {
      if (!store.numericColumns.includes(x)) {
        res.status(400).json({ error: "Histogram requires a numeric column." });
        return;
      }
      const nums: number[] = [];
      for (const r of store.rows) {
        const v = r[x];
        if (typeof v === "number" && Number.isFinite(v)) nums.push(v);
      }
      const min = Math.min(...nums);
      const max = Math.max(...nums);
      const bins = Math.min(50, Math.max(8, Number(nbins) || 24));
      const width = max === min ? 1 : (max - min) / bins;
      const counts = new Array<number>(bins).fill(0);
      for (const n of nums) {
        const idx = Math.min(bins - 1, Math.floor((n - min) / width));
        counts[idx]++;
      }
      const data = counts.map((count, idx) => ({
        label: `${(min + idx * width).toFixed(1)}–${(min + (idx + 1) * width).toFixed(1)}`,
        start: Math.round((min + idx * width) * 100) / 100,
        end: Math.round((min + (idx + 1) * width) * 100) / 100,
        value: count,
      }));
      res.json({ kind, title: `Distribution of ${x}`, xLabel: x, yLabel: "Participants", data });
      return;
    }

    if (kind === "Scatter") {
      if (!store.numericColumns.includes(x) || !store.numericColumns.includes(y)) {
        res.status(400).json({ error: "Scatter plot requires numeric X and Y columns." });
        return;
      }
      const step = Math.max(1, Math.floor(store.rows.length / 800));
      const points: Array<{ x: number; y: number; label: string }> = [];
      for (let i = 0; i < store.rows.length && points.length < 800; i += step) {
        const xv = store.rows[i][x];
        const yv = store.rows[i][y];
        if (typeof xv === "number" && typeof yv === "number") {
          points.push({ x: xv, y: yv, label: String(store.rows[i].Most_Used_Platform || "") });
        }
      }
      const corr = pearsonCorrelation(store.rows, x, y);
      res.json({
        kind,
        title: `${y} vs ${x} (r = ${corr.r})`,
        xLabel: x,
        yLabel: y,
        pearsonR: corr.r,
        data: points,
      });
      return;
    }

    if (kind === "Box") {
      const targetY = store.numericColumns.includes(y) ? y : store.numericColumns.includes(x) ? x : "BRS14_Total_Score";
      const groupCol = !store.numericColumns.includes(x) ? x : null;

      const computeBox = (label: string, vals: number[]) => {
        const s = [...vals].sort((a, b) => a - b);
        const q = (p: number) => s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))];
        return {
          label,
          min: Math.round(s[0] * 100) / 100,
          q1: Math.round(q(0.25) * 100) / 100,
          median: Math.round(q(0.5) * 100) / 100,
          q3: Math.round(q(0.75) * 100) / 100,
          max: Math.round(s[s.length - 1] * 100) / 100,
          count: s.length,
        };
      };

      if (!groupCol) {
        const vals: number[] = [];
        for (const r of store.rows) {
          const v = r[targetY];
          if (typeof v === "number") vals.push(v);
        }
        res.json({
          kind,
          title: `Distribution of ${targetY}`,
          xLabel: targetY,
          yLabel: targetY,
          data: [computeBox(targetY, vals)],
        });
        return;
      }

      const map = new Map<string, number[]>();
      for (const r of store.rows) {
        const k = String(r[groupCol] || "Missing");
        const v = r[targetY];
        if (typeof v === "number") {
          const arr = map.get(k) || [];
          arr.push(v);
          map.set(k, arr);
        }
      }
      const boxes = Array.from(map.entries())
        .sort((a, b) => b[1].length - a[1].length)
        .slice(0, maxCats)
        .map(([k, vals]) => computeBox(k, vals));
      res.json({
        kind,
        title: `${targetY} distribution by ${groupCol}`,
        xLabel: groupCol,
        yLabel: targetY,
        data: boxes,
      });
      return;
    }

    if (kind === "Pie") {
      const counts = new Map<string, number>();
      for (const r of store.rows) {
        const k = String(r[x] ?? "Missing");
        counts.set(k, (counts.get(k) || 0) + 1);
      }
      const data = Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, maxCats)
        .map(([label, value]) => ({ label, value }));
      res.json({ kind, title: `Share by ${x} (Top ${data.length})`, xLabel: x, yLabel: "Participants", data });
      return;
    }

    // Bar or Line
    if (agg !== "Count" && !store.numericColumns.includes(y)) {
      res.status(400).json({ error: `Numeric Y column required for ${agg} aggregation.` });
      return;
    }
    const groups = new Map<string, { sum: number; count: number; vals: number[] }>();
    for (const r of store.rows) {
      const k = String(r[x] ?? "Missing");
      const entry = groups.get(k) || { sum: 0, count: 0, vals: [] };
      if (agg === "Count") {
        entry.count++;
      } else {
        const v = r[y];
        if (typeof v === "number" && Number.isFinite(v)) {
          entry.sum += v;
          entry.count++;
          if (agg === "Median") entry.vals.push(v);
        }
      }
      groups.set(k, entry);
    }

    let data = Array.from(groups.entries()).map(([label, g]) => {
      let value = 0;
      if (agg === "Count") value = g.count;
      else if (agg === "Sum") value = g.sum;
      else if (agg === "Median") value = getMedian(g.vals);
      else value = g.count ? g.sum / g.count : 0;
      return {
        label,
        value: Math.round(value * 100) / 100,
        count: g.count,
      };
    });

    if (kind === "Line") {
      data = data.slice(0, maxCats).sort((a, b) => {
        const na = Number(a.label);
        const nb = Number(b.label);
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
        return a.label.localeCompare(b.label);
      });
    } else {
      data = data.sort((a, b) => b.value - a.value).slice(0, maxCats);
    }

    const yTitle = agg === "Count" ? "Count" : `${agg} of ${y}`;
    res.json({ kind, title: `${yTitle} by ${x}`, xLabel: x, yLabel: yTitle, data });
  });

  // 4. Gemini AI Chat endpoint
  app.post("/api/chat", async (req: Request, res: Response) => {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) {
      res.status(400).json({
        error: "GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable AI chat.",
      });
      return;
    }

    const { question, history = [], language = "العربية المصرية", model = "gemini-4-hydrogen" } = req.body ?? {};
    if (typeof question !== "string" || !question.trim()) {
      res.status(400).json({ error: "Question must be a non-empty string." });
      return;
    }
    const chosenModel = ALLOWED_MODELS.has(model) ? model : "gemini-4-hydrogen";

    const systemInstruction = `
You are BrainRot AI, a specialized data intelligence analyst dedicated EXCLUSIVELY to the bundled 50,000-participant BrainRot dataset.

Pre-verified overall dataset baseline (n = ${store.overallMetrics.participants}):
- Daily_Screen_Time_Hours mean = ${store.overallMetrics.avgScreenTime} hours
- Average_Sleep_Hours mean = ${store.overallMetrics.avgSleep} hours
- Short_Form_Video_Hours mean = ${store.overallMetrics.avgShortVideo} hours
- BRS14_Total_Score mean = ${store.overallMetrics.avgBrs14}
- GPA mean = ${store.overallMetrics.avgGpa} (0-4 scale)

Strict Rules:
1. Answer ONLY questions grounded in the BrainRot dataset. You have no file upload capability and cannot analyze external datasets.
2. For any breakdown, ranking, filtering, median/min/max, correlation, or metric outside the 5 baseline averages above, always invoke query_brainrot_stats or correlate_brainrot_columns before reporting numbers. Never fabricate numbers.
3. If a requested variable or topic is not in the dataset, clearly state that the BrainRot dataset does not contain it.
4. Mention sample sizes (n) and units (hours, minutes, GPA 0-4, BRS-14 score) where useful. Distinguish correlation from causation.
5. Reply ONLY in ${language}.
   - Format every answer cleanly and concisely with short section headings (###), numbered lists (1., 2., 3.) or bullet points (-), and clear line breaks between sections.
   - Do NOT wrap words in excessive ** asterisks or raw markdown clutter. Keep labels clean and readable.
   - If العربية المصرية: write natural, clear Egyptian Arabic, keeping technical terms in English in parentheses where helpful.
   - If English: write crisp, well-structured professional English.

Dataset columns (${store.columns.length} total):
Categorical: ${store.categoricalColumns.join(", ")}
Numeric: ${store.numericColumns.join(", ")}
Note: All *_Hours, Weekend_Screen_Time, and Weekday_Screen_Time columns are in decimal hours. Deep_Work_Minutes_Per_Day is in minutes.
`.trim();

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });

    const contents: Content[] = [];
    if (Array.isArray(history)) {
      for (const item of history.slice(-10)) {
        if (item && (item.role === "user" || item.role === "assistant") && typeof item.content === "string") {
          contents.push({
            role: item.role === "assistant" ? "model" : "user",
            parts: [{ text: item.content }],
          });
        }
      }
    }
    contents.push({ role: "user", parts: [{ text: question.trim() }] });

    let lastTable: { columns: string[]; rows: Array<Array<string | number>> } | null = null;

    let activeModel = chosenModel;
    const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
      Promise.race([
        promise,
        new Promise<T>((_, reject) =>
          setTimeout(() => reject(new Error("503 UNAVAILABLE: Upstream model timeout")), ms)
        ),
      ]);

    const getThinkingLevel = (modelId: string): ThinkingLevel =>
      modelId === "gemini-3.5-flash-lite" || modelId === "gemini-3.1-flash-lite"
        ? ThinkingLevel.MINIMAL
        : ThinkingLevel.LOW;

    const callWithRetry = async () => {
      const candidates =
        activeModel === "gemini-4-hydrogen"
          ? ["gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"]
          : activeModel === "gemini-3.5-flash-lite"
          ? ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.5-flash-lite"]
          : activeModel === "gemini-flash-lite-latest"
          ? ["gemini-flash-lite-latest", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"]
          : [activeModel, "gemini-3.5-flash-lite", "gemini-flash-lite-latest"];

      let lastErr: unknown;
      for (let i = 0; i < candidates.length; i++) {
        const candidateModel = candidates[i];
        try {
          const resp = await withTimeout(
            ai.models.generateContent({
              model: candidateModel,
              contents,
              config: {
                systemInstruction,
                thinkingConfig: { thinkingLevel: getThinkingLevel(candidateModel) },
                tools: [{ functionDeclarations: [queryBrainrotStatsDecl, correlateColumnsDecl] }],
              },
            }),
            10000
          );
          activeModel = candidateModel;
          return resp;
        } catch (err) {
          lastErr = err;
          if (!isTransientUnavailable(err)) {
            throw err;
          }
          if (i < candidates.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, 450));
          }
        }
      }
      throw lastErr;
    };

    try {
      for (let step = 0; step < 5; step++) {
        const response = await callWithRetry();

        const calls = response.functionCalls;
        if (!calls || calls.length === 0) {
          const text = (response.text || "").trim();
          res.json({
            answer: text || "Could not generate an answer from the BrainRot dataset.",
            table: lastTable,
            model: activeModel,
          });
          return;
        }

        const candidateContent = response.candidates?.[0]?.content;
        if (candidateContent) {
          contents.push(candidateContent);
        }

        const fnParts: Part[] = [];
        for (const call of calls) {
          const args = (call.args || {}) as Record<string, unknown>;
          const result =
            call.name === "correlate_brainrot_columns"
              ? executeCorrelationTool(args)
              : executeStatsTool(args);

          if ("columns" in result && "rows" in result && Array.isArray(result.rows) && result.rows.length > 0) {
            lastTable = {
              columns: result.columns as string[],
              rows: result.rows as Array<Array<string | number>>,
            };
          }

          fnParts.push({
            functionResponse: {
              ...(call.id ? { id: call.id } : {}),
              name: call.name || "query_brainrot_stats",
              response: result,
            },
          });
        }
        contents.push({ role: "user", parts: fnParts });
      }

      res.json({
        answer: "The query exceeded the maximum tool steps. Please try a more specific question.",
        table: lastTable,
        model: chosenModel,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 5. Download complete updated Streamlit project ZIP
  app.get("/api/download-zip", (_req: Request, res: Response) => {
    if (!fs.existsSync(ZIP_PATH)) {
      res.status(404).json({ error: "ZIP archive not found." });
      return;
    }
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="BrainRot_AI_Gemini.zip"');
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(ZIP_PATH);
  });

  // 6. Download lightweight code-only ZIP (~20 KB, excludes CSV for users who already have the dataset)
  app.get("/api/download-code-zip", (_req: Request, res: Response) => {
    const codeZipPath = path.resolve(ROOT_DIR, "public/downloads/BrainRot_AI_CodeOnly.zip");
    if (!fs.existsSync(codeZipPath)) {
      res.status(404).json({ error: "Code ZIP archive not found." });
      return;
    }
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="BrainRot_AI_CodeOnly.zip"');
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(codeZipPath);
  });

  // 7. Download standalone app.py directly
  app.get("/api/download-app-py", (_req: Request, res: Response) => {
    const appPyPath = path.resolve(ROOT_DIR, "streamlit_app/app.py");
    if (!fs.existsSync(appPyPath)) {
      res.status(404).json({ error: "app.py not found." });
      return;
    }
    res.setHeader("Content-Type", "text/x-python; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="app.py"');
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.sendFile(appPyPath);
  });

  // 8. Download this full modified Web Application (React + Express + Gemini + Dataset)
  app.get("/api/download-webapp-zip", (_req: Request, res: Response) => {
    const webZipPath = path.resolve(ROOT_DIR, "public/downloads/BrainRot_AI_WebApp.zip");
    if (!fs.existsSync(webZipPath)) {
      res.status(404).json({ error: "Web App ZIP archive not found." });
      return;
    }
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", 'attachment; filename="BrainRot_AI_WebApp.zip"');
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(webZipPath);
  });

  // Ensure unmatched /api/* routes always return JSON, never SPA HTML
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "API endpoint not found." });
  });

  // Mount Vite in dev, or serve dist in prod
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BrainRot AI server running on http://0.0.0.0:${PORT} (${store.rows.length} rows loaded)`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
