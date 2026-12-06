import React, { useState, useRef, useEffect } from "react";
import { Send, Trash2, Download, Loader2, Bot, User, RotateCcw } from "lucide-react";
import type { ChatMessage, ChatThread, LanguageOption, ThemeMode } from "../types";
import { InteractiveChart, exportChartAsHtml, exportRowsAsCsv } from "./Charts";

interface ChatViewProps {
  thread: ChatThread;
  language: LanguageOption;
  theme: ThemeMode;
  loading: boolean;
  onSendQuestion: (question: string) => void;
  onClearChat: () => void;
}

const SUGGESTED_QUESTIONS = [
  {
    titleEn: "Top Platforms",
    titleAr: "أشهر المنصات",
    en: "What are the top 5 most-used platforms and how does BRS-14 score vary across them?",
    ar: "إيه أكتر 5 منصات استخداماً ودرجة BRS-14 متوزعة إزاي بينهم؟",
  },
  {
    titleEn: "Screen Time & Sleep",
    titleAr: "وقت الشاشة والنوم",
    en: "What is the correlation between Daily_Screen_Time_Hours and Average_Sleep_Hours?",
    ar: "إيه العلاقة (Correlation) بين ساعات الشاشة اليومية وساعات النوم؟",
  },
  {
    titleEn: "Education & GPA",
    titleAr: "المستوى التعليمي والـ GPA",
    en: "Compare average GPA, Short_Form_Video_Hours, and BRS14_Total_Score across education levels.",
    ar: "قارن بين متوسط الـ GPA وساعات الفيديوهات القصيرة ودرجة BRS-14 حسب المستوى التعليمي.",
  },
  {
    titleEn: "Top Countries",
    titleAr: "أكتر الدول مشاركة",
    en: "Show the top 10 countries by participant count with average screen time and BRS-14 score.",
    ar: "اعرضلي أكتر 10 دول مشاركة مع متوسط وقت الشاشة ودرجة BRS-14 لكل دولة.",
  },
];

function containsArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

function renderInlineNodes(text: string, isUser: boolean): React.ReactNode[] {
  // Tokenize **bold** and `code`, and strip any stray unmatched **
  const cleaned = text.replace(/\*\*\s*\*\*/g, "");
  const parts: React.ReactNode[] = [];
  const tokenRe = /(\*\*[^*\n]+?\*\*|`[^`\n]+?`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRe.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      const plain = cleaned.slice(lastIndex, match.index).replace(/\*\*/g, "");
      if (plain) parts.push(<React.Fragment key={keyIdx++}>{plain}</React.Fragment>);
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      const inner = token.slice(2, -2).trim();
      parts.push(
        <strong
          key={keyIdx++}
          className={
            isUser
              ? "font-bold text-white"
              : "font-bold text-slate-950 dark:text-white"
          }
        >
          {inner}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      const inner = token.slice(1, -1);
      parts.push(
        <code
          key={keyIdx++}
          dir="ltr"
          className={
            isUser
              ? "font-mono text-[0.9em] px-1.5 py-0.5 rounded bg-indigo-500/60 text-white"
              : "font-mono text-[0.9em] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-[#1E2949] text-indigo-700 dark:text-indigo-300"
          }
        >
          {inner}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < cleaned.length) {
    const tail = cleaned.slice(lastIndex).replace(/\*\*/g, "");
    if (tail) parts.push(<React.Fragment key={keyIdx++}>{tail}</React.Fragment>);
  }

  return parts;
}

const FormattedMessage: React.FC<{ content: string; isUser: boolean }> = ({
  content,
  isUser,
}) => {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let keyIdx = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      i++;
      continue;
    }

    // Headings (#, ##, ###, ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const headingText = headingMatch[2].replace(/\*\*/g, "").trim();
      blocks.push(
        <h4
          key={keyIdx++}
          className={`text-[18px] sm:text-[19px] font-bold mt-4 first:mt-0 mb-2 ${
            isUser ? "text-white" : "text-slate-950 dark:text-white"
          }`}
        >
          {headingText}
        </h4>
      );
      i++;
      continue;
    }

    // Numbered list block (1. ... / 2. ...)
    if (/^\d+[.)]\s+/.test(line)) {
      const items: Array<{ num: string; body: string }> = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = /^(\d+)[.)]\s+(.+)$/.exec(cur);
        if (!m) break;
        items.push({ num: m[1], body: m[2] });
        i++;
      }
      blocks.push(
        <ol key={keyIdx++} className="space-y-3 my-3">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-3">
              <span
                className={`inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-md text-xs font-mono font-bold shrink-0 mt-1 ${
                  isUser
                    ? "bg-indigo-500 text-white"
                    : "bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70"
                }`}
              >
                {item.num}
              </span>
              <span className="flex-1">{renderInlineNodes(item.body, isUser)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Bullet list block (- / * / •)
    if (/^[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = /^[-*•]\s+(.+)$/.exec(cur);
        if (!m) break;
        items.push(m[1]);
        i++;
      }
      blocks.push(
        <ul key={keyIdx++} className="space-y-2.5 my-3">
          {items.map((body, idx) => (
            <li key={idx} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full shrink-0 mt-2.5 ${
                  isUser ? "bg-indigo-200" : "bg-indigo-500 dark:bg-indigo-400"
                }`}
              />
              <span className="flex-1">{renderInlineNodes(body, isUser)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Regular paragraph (combine consecutive plain lines)
    const paraLines: string[] = [line];
    i++;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        !next ||
        /^(#{1,4})\s+/.test(next) ||
        /^\d+[.)]\s+/.test(next) ||
        /^[-*•]\s+/.test(next)
      ) {
        break;
      }
      paraLines.push(next);
      i++;
    }
    blocks.push(
      <p key={keyIdx++} className="my-2.5 first:mt-0 last:mb-0">
        {renderInlineNodes(paraLines.join(" "), isUser)}
      </p>
    );
  }

  return <div className="space-y-1">{blocks}</div>;
};

export const ChatView: React.FC<ChatViewProps> = ({
  thread,
  language,
  theme,
  loading,
  onSendQuestion,
  onClearChat,
}) => {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);
  const isAr = language === "العربية المصرية";

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [thread.messages.length, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setInput("");
    onSendQuestion(trimmed);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-13rem)] min-h-[540px] rounded-2xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] overflow-hidden">
      {/* Chat Header */}
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-[#26334D] bg-slate-50/70 dark:bg-[#0F172A]">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {thread.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isAr
              ? "متصل حصرياً ببيانات BrainRot (50,000 مشارك) · اللغة: العربية المصرية"
              : "Connected exclusively to BrainRot dataset (50,000 participants) · Language: English"}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearChat}
          disabled={thread.messages.length === 0 && !loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#334155] bg-white dark:bg-[#1A2540] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#223052] disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>{isAr ? "مسح المحادثة" : "Clear chat"}</span>
        </button>
      </div>

      {/* Messages Viewport */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {thread.messages.length === 0 ? (
          <div className="max-w-3xl mx-auto py-6 space-y-6" dir={isAr ? "rtl" : "ltr"}>
            <div className="rounded-xl border border-slate-200 dark:border-[#26334D] bg-slate-50 dark:bg-[#0F172A] p-6">
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                {isAr
                  ? "أهلاً بيك في BrainRot AI! اسألني عن الداتا"
                  : "Welcome to BrainRot AI — explore the dataset with Gemini"}
              </h3>
              <p className="mt-2.5 text-[15px] sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {isAr
                  ? "المساعد بيحلل فقط بيانات BrainRot المدمجة (50,000 مشارك و 112 متغير) ومش بيألف أي أرقام. لو السؤال بره نطاق البيانات، هيوضح لك ده."
                  : "Ask questions about screen time, short-form video habits, sleep, BRS-14 scores, cognitive indicators, or GPA. Every metric is computed directly from the 50,000-row BrainRot dataset."}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {SUGGESTED_QUESTIONS.map((item, idx) => {
                const q = isAr ? item.ar : item.en;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSendQuestion(q)}
                    className="text-start rounded-xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#1A2540]/70 hover:border-indigo-500 dark:hover:border-indigo-400 hover:bg-indigo-50/40 dark:hover:bg-[#1E2949] p-4 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-1.5">
                      {isAr ? item.titleAr : item.titleEn}
                    </div>
                    <div className="text-[15px] text-slate-800 dark:text-slate-200 leading-relaxed">{q}</div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          thread.messages.map((msg: ChatMessage) => {
            const msgRtl = containsArabic(msg.content);
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
              >
                {!isUser && (
                  <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0 mt-1">
                    <Bot className="w-5 h-5" />
                  </div>
                )}

                <div
                  dir={msgRtl ? "rtl" : "ltr"}
                  className={`max-w-3xl rounded-2xl px-5 py-4 text-[16px] sm:text-[17px] ${
                    msgRtl ? "leading-[1.85]" : "leading-[1.7]"
                  } ${
                    isUser
                      ? "bg-indigo-600 text-white"
                      : msg.error
                      ? "border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200"
                      : "border border-slate-200 dark:border-[#26334D] bg-slate-50 dark:bg-[#0F172A] text-slate-900 dark:text-slate-100"
                  }`}
                >
                  <FormattedMessage content={msg.content} isUser={isUser} />

                  {msg.error && (() => {
                    const msgIndex = thread.messages.findIndex((m) => m.id === msg.id);
                    const prevUserMsg = [...thread.messages.slice(0, msgIndex)]
                      .reverse()
                      .find((m) => m.role === "user");
                    if (!prevUserMsg) return null;
                    return (
                      <div className="mt-3">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => onSendQuestion(prevUserMsg.content)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-700 bg-white dark:bg-red-950/60 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-900/50 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{isAr ? "إعادة المحاولة" : "Retry"}</span>
                        </button>
                      </div>
                    );
                  })()}

                  {msg.chart && (
                    <div
                      dir="ltr"
                      className="mt-4 rounded-xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] p-4"
                    >
                      <InteractiveChart payload={msg.chart} theme={theme} height={300} />
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => exportChartAsHtml(msg.chart!, theme)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#334155] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1A2540] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download HTML</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {msg.table && msg.table.rows.length > 0 && (
                    <div
                      dir="ltr"
                      className="mt-4 rounded-xl border border-slate-200 dark:border-[#26334D] bg-white dark:bg-[#131C31] overflow-hidden"
                    >
                      <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-[#26334D] bg-slate-50 dark:bg-[#1A2540]">
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          Query Result ({msg.table.rows.length} rows)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            exportRowsAsCsv("brainrot_query_results.csv", msg.table!.columns, msg.table!.rows)
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download CSV</span>
                        </button>
                      </div>
                      <div className="overflow-x-auto max-h-64">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-[#26334D] text-slate-500 dark:text-slate-400">
                              {msg.table.columns.map((c) => (
                                <th key={c} className="px-3 py-2 text-left font-medium whitespace-nowrap">
                                  {c}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-[#26334D]/60">
                            {msg.table.rows.slice(0, 20).map((r, rIdx) => (
                              <tr key={rIdx} className="hover:bg-slate-50 dark:hover:bg-[#1A2540]/60">
                                {r.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className="px-3 py-1.5 font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap"
                                  >
                                    {String(cell)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-[#26334D] text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })
        )}

        {loading && (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#26334D] bg-slate-50 dark:bg-[#0F172A] px-4 py-2.5 text-sm text-slate-600 dark:text-slate-300">
              {isAr ? "جاري تحليل بيانات BrainRot باستخدام Gemini..." : "Analyzing BrainRot dataset with Gemini..."}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Area */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-200 dark:border-[#26334D] bg-slate-50/70 dark:bg-[#0F172A] p-3.5"
      >
        <div className="flex items-center gap-2.5">
          <input
            type="text"
            dir={isAr ? "rtl" : "ltr"}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isAr
                ? "اكتب سؤالك عن بيانات BrainRot هنا..."
                : "Ask anything about the BrainRot dataset..."
            }
            className="flex-1 rounded-xl border border-slate-300 dark:border-[#334155] bg-white dark:bg-[#131C31] px-4 py-3 text-base text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 px-5 py-3 text-base font-semibold text-white transition-colors cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>{isAr ? "إرسال" : "Send"}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
