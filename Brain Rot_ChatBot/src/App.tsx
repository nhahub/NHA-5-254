import React, { useState, useEffect, useCallback } from "react";
import {
  BarChart3,
  Database,
  Download,
  Loader2,
  Menu,
  MessageSquare,
  Moon,
  PieChart,
  Plus,
  Sun,
  X,
} from "lucide-react";
import { downloadProjectZip } from "./utils/downloadZip";
import type {
  ChartPayload,
  ChatMessage,
  ChatThread,
  DashboardResponse,
  DatasetMeta,
  LanguageOption,
  ThemeMode,
  WorkspaceTab,
} from "./types";
import { ChatView } from "./components/ChatView";
import { DashboardView } from "./components/DashboardView";
import { ChartStudioView } from "./components/ChartStudioView";
import { DatasetAboutView } from "./components/DatasetAboutView";

const GEMINI_MODELS = [
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite (Fastest)" },
  { id: "gemini-flash-lite-latest", label: "Gemini Flash Lite Latest" },
  { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen (Auto Fallback)" },
  { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
];

function createThread(lang: LanguageOption): ChatThread {
  return {
    id: crypto.randomUUID(),
    title: lang === "العربية المصرية" ? "محادثة جديدة" : "New analysis chat",
    messages: [],
  };
}

async function parseJsonSafe<T>(res: Response): Promise<T> {
  const raw = await res.text();
  try {
    return JSON.parse(raw) as T;
  } catch {
    if (raw.trim().toLowerCase().startsWith("<!doctype") || raw.trim().startsWith("<")) {
      throw new Error(
        `Server returned an HTML response (HTTP ${res.status || 504}). The request may have timed out—please try again.`
      );
    }
    throw new Error(raw || `Unexpected server response (HTTP ${res.status}).`);
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem("brainrot_theme");
    return saved === "Light" ? "Light" : "Dark";
  });
  const [language, setLanguage] = useState<LanguageOption>(() => {
    const saved = localStorage.getItem("brainrot_lang");
    return saved === "English" ? "English" : "العربية المصرية";
  });
  const [model, setModel] = useState<string>("gemini-3.5-flash-lite");
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("chat");
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);

  const [meta, setMeta] = useState<DatasetMeta | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [dashFilters, setDashFilters] = useState({
    region: "All",
    gender: "All",
    educationLevel: "All",
    primaryDevice: "All",
  });
  const [dashData, setDashData] = useState<DashboardResponse | null>(null);
  const [dashLoading, setDashLoading] = useState<boolean>(false);

  const [threads, setThreads] = useState<ChatThread[]>(() => [createThread("العربية المصرية")]);
  const [activeThreadId, setActiveThreadId] = useState<string>(() => "");
  const [chatLoading, setChatLoading] = useState<boolean>(false);
  const [zipLoading, setZipLoading] = useState<boolean>(false);

  // Sync activeThreadId on mount
  useEffect(() => {
    if (!activeThreadId && threads.length > 0) {
      setActiveThreadId(threads[0].id);
    }
  }, [activeThreadId, threads]);

  // Apply Tailwind dark class immediately & persist theme
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "Dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("brainrot_theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("brainrot_lang", language);
  }, [language]);

  // Load dataset metadata
  useEffect(() => {
    fetch("/api/meta")
      .then(async (res) => {
        const data = await parseJsonSafe<DatasetMeta & { error?: string }>(res);
        if (!res.ok) throw new Error(data.error || "Failed to load BrainRot dataset metadata");
        return data;
      })
      .then((d) => setMeta(d))
      .catch((err) => setMetaError(err instanceof Error ? err.message : "Metadata error"));
  }, []);

  // Load dashboard analytics whenever filters change
  const fetchDashboard = useCallback(async () => {
    setDashLoading(true);
    try {
      const qs = new URLSearchParams(dashFilters);
      const res = await fetch(`/api/dashboard?${qs.toString()}`);
      if (res.ok) {
        const json = await parseJsonSafe<DashboardResponse>(res);
        setDashData(json);
      }
    } catch {
      // Ignore transient dashboard refresh errors
    } finally {
      setDashLoading(false);
    }
  }, [dashFilters]);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0];

  const handleNewChat = () => {
    const t = createThread(language);
    setThreads((prev) => [t, ...prev]);
    setActiveThreadId(t.id);
    setActiveTab("chat");
    setSidebarOpen(false);
  };

  const handleClearChat = () => {
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: language === "العربية المصرية" ? "محادثة جديدة" : "New analysis chat",
              messages: [],
            }
          : t
      )
    );
  };

  const handleSendQuestion = async (question: string) => {
    const targetId = activeThread.id;
    const history = activeThread.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
    };

    setThreads((prev) =>
      prev.map((t) =>
        t.id === targetId
          ? {
              ...t,
              title:
                t.messages.length === 0 ? question.slice(0, 34) : t.title,
              messages: [...t.messages, userMsg],
            }
          : t
      )
    );
    setChatLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history, language, model }),
      });
      const json = await parseJsonSafe<{ answer?: string; table?: ChatMessage["table"]; error?: string }>(res);
      if (!res.ok) {
        throw new Error(json.error || "Gemini API error");
      }

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: json.answer || "Could not generate an answer from the BrainRot dataset.",
        table: json.table ?? null,
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetId ? { ...t, messages: [...t.messages, assistantMsg] } : t
        )
      );
    } catch (err) {
      const errMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: err instanceof Error ? err.message : "Failed to reach Gemini API.",
        error: true,
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetId ? { ...t, messages: [...t.messages, errMsg] } : t
        )
      );
    } finally {
      setChatLoading(false);
    }
  };

  const handleAddChartToChat = (chartPayload: ChartPayload) => {
    const targetId = activeThread.id;
    const chartMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content:
        language === "العربية المصرية"
          ? `تمت إضافة الرسم البياني: ${chartPayload.title}`
          : `Visualization added: ${chartPayload.title}`,
      chart: chartPayload,
    };
    setThreads((prev) =>
      prev.map((t) =>
        t.id === targetId ? { ...t, messages: [...t.messages, chartMsg] } : t
      )
    );
  };

  const navItems: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
    { id: "chat", label: "AI Chat", icon: <MessageSquare className="w-4 h-4" /> },
    { id: "dashboard", label: "Dashboard", icon: <BarChart3 className="w-4 h-4" /> },
    { id: "studio", label: "Chart Studio", icon: <PieChart className="w-4 h-4" /> },
    { id: "about", label: "Dataset & ZIP", icon: <Database className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-8 px-4 sm:px-6 h-16 border-b border-slate-200 dark:border-[#26334D] bg-white/95 dark:bg-[#131C31]/95 backdrop-blur-sm">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle navigation sidebar"
            className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-[#334155] text-slate-700 dark:text-slate-200"
          >
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            BrainRot AI
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-1.5 py-1 text-sm font-medium transition-colors border-b-2 cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? "border-indigo-600 dark:border-indigo-400 text-indigo-600 dark:text-indigo-400"
                    : "border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          disabled={zipLoading}
          onClick={() => {
            setZipLoading(true);
            void downloadProjectZip("/api/download-webapp-zip", "BrainRot_AI_WebApp.zip")
              .catch((err) => {
                setMetaError(err instanceof Error ? err.message : "Failed to download Web App ZIP.");
              })
              .finally(() => setZipLoading(false));
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {zipLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          <span>{zipLoading ? "Downloading..." : "Download Web App ZIP"}</span>
        </button>
      </header>

      <div className="flex-1 flex relative">
        {/* Sidebar */}
        <aside
          className={`${
            sidebarOpen ? "fixed inset-y-16 left-0 z-20 block" : "hidden"
          } lg:block w-68 shrink-0 border-r border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-4 space-y-5 overflow-y-auto`}
        >
          <button
            type="button"
            onClick={handleNewChat}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New chat</span>
          </button>

          {/* Mobile Tab Links */}
          <div className="md:hidden space-y-1 border-b border-slate-200 dark:border-[#26334D] pb-4">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium cursor-pointer ${
                  activeTab === item.id
                    ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300"
                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A2540]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          {/* Chat Threads */}
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
              Session chats
            </div>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {threads.map((t) => {
                const selected = t.id === activeThread.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveThreadId(t.id);
                      setActiveTab("chat");
                      setSidebarOpen(false);
                    }}
                    className={`w-full text-left truncate rounded-lg px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? "bg-slate-100 dark:bg-[#1E2949] text-slate-900 dark:text-white"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-[#1A2540]"
                    }`}
                  >
                    {t.title}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preferences */}
          <div className="space-y-3 border-t border-slate-200 dark:border-[#26334D] pt-4">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Preferences
            </div>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Chat Language
              </span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageOption)}
                className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0F172A] px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="العربية المصرية">العربية المصرية (RTL)</option>
                <option value="English">English (LTR)</option>
              </select>
            </label>

            <div>
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Appearance
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0F172A] border border-slate-200 dark:border-[#26334D]">
                <button
                  type="button"
                  onClick={() => setTheme("Dark")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    theme === "Dark"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTheme("Light")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    theme === "Light"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light</span>
                </button>
              </div>
            </div>

            <label className="block">
              <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Gemini Model
              </span>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#0F172A] px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {GEMINI_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Connected Dataset Info */}
          {meta && (
            <div className="border-t border-slate-200 dark:border-[#26334D] pt-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                Bundled Dataset
              </div>
              <div className="font-mono tabular-nums">
                {meta.rows.toLocaleString()} participants · {meta.columns.length} vars
              </div>
              <div>Fixed source · Uploads disabled</div>
            </div>
          )}
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 max-w-6xl mx-auto w-full">
          {metaError ? (
            <div className="rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-800 dark:text-red-200">
              {metaError}
            </div>
          ) : !meta ? (
            <div className="space-y-4">
              <div className="h-24 rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] animate-pulse" />
              <div className="h-96 rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === "chat" && (
                <ChatView
                  thread={activeThread}
                  language={language}
                  theme={theme}
                  loading={chatLoading}
                  onSendQuestion={(q) => void handleSendQuestion(q)}
                  onClearChat={handleClearChat}
                />
              )}
              {activeTab === "dashboard" && (
                <DashboardView
                  meta={meta}
                  data={dashData}
                  loading={dashLoading}
                  theme={theme}
                  filters={dashFilters}
                  onFilterChange={(k, v) =>
                    setDashFilters((prev) => ({ ...prev, [k]: v }))
                  }
                  onResetFilters={() =>
                    setDashFilters({
                      region: "All",
                      gender: "All",
                      educationLevel: "All",
                      primaryDevice: "All",
                    })
                  }
                />
              )}
              {activeTab === "studio" && (
                <ChartStudioView
                  meta={meta}
                  theme={theme}
                  onAddChartToChat={handleAddChartToChat}
                />
              )}
              {activeTab === "about" && <DatasetAboutView meta={meta} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
