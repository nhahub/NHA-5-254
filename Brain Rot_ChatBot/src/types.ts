export type LanguageOption = "العربية المصرية" | "English";
export type ThemeMode = "Dark" | "Light";
export type WorkspaceTab = "chat" | "dashboard" | "studio" | "about";
export type ChartKind = "Bar" | "Line" | "Scatter" | "Histogram" | "Box" | "Pie";
export type AggregationKind = "Mean" | "Median" | "Sum" | "Count";

export interface DatasetMeta {
  datasetName: string;
  rows: number;
  columns: string[];
  numericColumns: string[];
  categoricalColumns: string[];
  filters: {
    regions: string[];
    genders: string[];
    educationLevels: string[];
    primaryDevices: string[];
  };
  overallMetrics: {
    participants: number;
    avgScreenTime: number;
    avgSleep: number;
    avgShortVideo: number;
    avgBrs14: number;
    avgGpa: number;
  };
}

export interface DashboardResponse {
  kpis: {
    participants: number;
    sharePct: number;
    avgScreenTime: number;
    avgSleep: number;
    avgShortVideo: number;
    avgBrs14: number;
    avgGpa: number;
  };
  overallMetrics: DatasetMeta["overallMetrics"];
  platformBreakdown: Array<{
    platform: string;
    participants: number;
    avgBrs14: number;
    avgScreenTime: number;
  }>;
  educationBreakdown: Array<{
    educationLevel: string;
    participants: number;
    avgScreenTime: number;
    avgSleep: number;
    avgBrs14: number;
    avgGpa: number;
  }>;
  regionBreakdown: Array<{
    region: string;
    participants: number;
    avgScreenTime: number;
    avgSleep: number;
    avgBrs14: number;
  }>;
  summaryStats: Array<{
    indicator: string;
    count: number;
    mean: number;
    std: number;
    min: number;
    p25: number;
    median: number;
    p75: number;
    max: number;
  }>;
}

export interface ChartPayload {
  kind: ChartKind;
  title: string;
  xLabel: string;
  yLabel: string;
  pearsonR?: number;
  data: Array<Record<string, string | number>>;
}

export interface ResultTable {
  columns: string[];
  rows: Array<Array<string | number>>;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  table?: ResultTable | null;
  chart?: ChartPayload | null;
  error?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  messages: ChatMessage[];
}
