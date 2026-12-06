import React, { useState } from "react";
import { Download, Loader2, Lock, ShieldCheck, Terminal } from "lucide-react";
import type { DatasetMeta } from "../types";
import { downloadProjectZip } from "../utils/downloadZip";

interface DatasetAboutViewProps {
  meta: DatasetMeta;
}

export const DatasetAboutView: React.FC<DatasetAboutViewProps> = ({ meta }) => {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [dlError, setDlError] = useState<string | null>(null);

  const handleDownload = async (endpoint: string, filename: string) => {
    setDownloading(filename);
    setDlError(null);
    try {
      await downloadProjectZip(endpoint, filename);
    } catch (err) {
      setDlError(err instanceof Error ? err.message : `Failed to download ${filename}.`);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Primary Deliverable: This Modified Web Application (React + Express + Gemini) */}
      <div className="rounded-2xl border border-indigo-200 dark:border-indigo-500/40 bg-white dark:bg-[#131C31] p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              This Web Application Project (React + Express + Gemini)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              Download the complete source code of this web application (<code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0F172A]">server.ts</code>,{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0F172A]">src/</code>,{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0F172A]">package.json</code>,{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0F172A]">run_web_app.bat</code>,{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0F172A]">.env.example</code>, and the bundled dataset CSV).
            </p>
          </div>
          <button
            type="button"
            disabled={downloading !== null}
            onClick={() => void handleDownload("/api/download-webapp-zip", "BrainRot_AI_WebApp.zip")}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-5 py-3 text-sm font-semibold text-white transition-colors shrink-0 whitespace-nowrap cursor-pointer"
          >
            {downloading === "BrainRot_AI_WebApp.zip" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{downloading === "BrainRot_AI_WebApp.zip" ? "Downloading..." : "Download Web App ZIP"}</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>Direct link:</span>
          <a
            href="/api/download-webapp-zip"
            download="BrainRot_AI_WebApp.zip"
            className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
          >
            BrainRot_AI_WebApp.zip
          </a>
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 dark:border-[#26334D] bg-slate-50 dark:bg-[#0F172A] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            <Terminal className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Run this Web App locally (Node.js 20+ required)</span>
          </div>
          <pre className="text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto leading-relaxed">
{`# Easiest on Windows: Extract BrainRot_AI_WebApp.zip and double-click run_web_app.bat

# Or manually in terminal:
npm install
# Create .env with: GEMINI_API_KEY=YOUR_AIza_KEY
npm run dev
# Open http://localhost:3000`}
          </pre>
        </div>
      </div>

      {/* Redesigned Python Streamlit Edition */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Redesigned Streamlit Edition (Python + Gemini)
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              Also available: the upgraded Python Streamlit codebase (<code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0F172A]">app.py</code>,{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0F172A]">run_brainrot.bat</code>,{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0F172A]">.env.example</code>,{" "}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0F172A]">requirements.txt</code>, and dataset).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => void handleDownload("/api/download-zip", "BrainRot_AI_Gemini.zip")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-[#334155] bg-slate-50 dark:bg-[#0F172A] hover:bg-slate-100 dark:hover:bg-[#1A2540] disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              {downloading === "BrainRot_AI_Gemini.zip" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{downloading === "BrainRot_AI_Gemini.zip" ? "Downloading..." : "Streamlit Full ZIP (5.7 MB)"}</span>
            </button>
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => void handleDownload("/api/download-code-zip", "BrainRot_AI_CodeOnly.zip")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-[#334155] bg-slate-50 dark:bg-[#0F172A] hover:bg-slate-100 dark:hover:bg-[#1A2540] disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              {downloading === "BrainRot_AI_CodeOnly.zip" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>{downloading === "BrainRot_AI_CodeOnly.zip" ? "Downloading..." : "Code-Only ZIP (20 KB)"}</span>
            </button>
            <button
              type="button"
              disabled={downloading !== null}
              onClick={() => void handleDownload("/api/download-app-py", "app.py")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-[#334155] bg-slate-50 dark:bg-[#0F172A] hover:bg-slate-100 dark:hover:bg-[#1A2540] disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>app.py</span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>Direct links:</span>
          <a
            href="/api/download-zip"
            download="BrainRot_AI_Gemini.zip"
            className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
          >
            BrainRot_AI_Gemini.zip
          </a>
          <a
            href="/api/download-code-zip"
            download="BrainRot_AI_CodeOnly.zip"
            className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
          >
            BrainRot_AI_CodeOnly.zip
          </a>
          <a
            href="/api/download-app-py"
            download="app.py"
            className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
          >
            app.py
          </a>
        </div>

        {dlError && (
          <div className="mt-3 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-800 dark:text-red-200">
            {dlError}
          </div>
        )}

        <div className="mt-5 rounded-xl border border-slate-200 dark:border-[#26334D] bg-slate-50 dark:bg-[#0F172A] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            <Terminal className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Run Streamlit Edition on Windows (1-click run_brainrot.bat or PowerShell)</span>
          </div>
          <pre className="text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto leading-relaxed">
{`# Easiest: Double-click run_brainrot.bat after extracting the ZIP.
# First launch installs dependencies and opens .env so you save GEMINI_API_KEY once.

# Or manually in PowerShell:
py -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
streamlit run app.py`}
          </pre>
        </div>
      </div>

      {/* Dataset Profile & Security Rules */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Lock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Fixed Dataset Scope</span>
          </div>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li>Bundled source: <span className="font-mono text-xs">{meta.datasetName}</span></li>
            <li>Total participants: <span className="font-mono tabular-nums">{meta.rows.toLocaleString()}</span></li>
            <li>Variables: <span className="font-mono tabular-nums">{meta.columns.length}</span> ({meta.numericColumns.length} numeric, {meta.categoricalColumns.length} categorical)</li>
            <li>External dataset uploads: Disabled</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>Gemini &amp; SQL Safeguards</span>
          </div>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li>Official Google Gen AI SDK (<span className="font-mono text-xs">google-genai</span>) with <span className="font-mono text-xs">GEMINI_API_KEY</span> environment variable</li>
            <li>Read-only SQL restricted exclusively to the <span className="font-mono text-xs">brainrot</span> table</li>
            <li>Only question text and aggregated query results are shared with Gemini</li>
            <li>Observational findings only — correlation does not imply causation</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
