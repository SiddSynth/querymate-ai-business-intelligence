"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Database,
  Download,
  History,
  KeyRound,
  Play,
  Send,
  Sparkles,
  Table as TableIcon,
  AlertCircle,
} from "lucide-react";
import { DataTable } from "./DataTable";
import { HorizontalBarChart, type HorizontalBarItem } from "./Charts";
import {
  downloadCsv,
  formatCellValue,
  humanizeColumn,
  isMonetaryColumn,
} from "./formatters";
import type { SchemaTable } from "@/lib/schema";

export interface QueryResponseData {
  question: string;
  sql: string;
  columns: string[];
  rows: Record<string, string | number | null>[];
  rowCount: number;
  executionMs: number;
  insight: string;
  mode: "live-gemini" | "demo-fallback" | "sql-direct";
}

const SAMPLE_QUESTIONS = [
  "What is the total sales revenue?",
  "Top 5 product categories by revenue",
  "Which states generated the highest revenue?",
  "Top 10 customers by spending",
  "What is the average order value?",
  "Revenue breakdown by RFM customer segment",
  "Compare Random Forest actual vs predicted revenue in test months",
];

function renderFormattedInsight(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-slate-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="font-mono-code rounded bg-teal-100/80 px-1 py-0.5 text-xs text-teal-950"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function QueryMateWorkspace({
  schema,
  geminiConfigured,
}: {
  schema: SchemaTable[];
  geminiConfigured: boolean;
}) {
  const [question, setQuestion] = useState(SAMPLE_QUESTIONS[1]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QueryResponseData | null>(null);
  const [history, setHistory] = useState<QueryResponseData[]>([]);

  const [showSqlEditor, setShowSqlEditor] = useState(false);
  const [editableSql, setEditableSql] = useState("");
  const [copiedSql, setCopiedSql] = useState(false);

  const [showSchema, setShowSchema] = useState(false);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [customApiKey, setCustomApiKey] = useState("");

  async function runQuery(targetQuestion: string, customSql?: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: targetQuestion,
          customSql,
          apiKey: customApiKey.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.needsApiKey) {
          setShowKeyInput(true);
        }
        throw new Error(data.error || "Failed to execute query.");
      }

      const typed = data as QueryResponseData;
      setResult(typed);
      setEditableSql(typed.sql);
      setHistory((prev) => {
        const filtered = prev.filter(
          (item) => item.question !== typed.question || item.sql !== typed.sql
        );
        return [typed, ...filtered].slice(0, 8);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Query failed.");
    } finally {
      setLoading(false);
    }
  }

  // Run an initial query automatically on mount so the demo opens alive
  useEffect(() => {
    void runQuery(SAMPLE_QUESTIONS[1]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const autoChart = useMemo(() => {
    if (!result || result.rows.length < 2 || result.columns.length < 2) {
      return null;
    }
    const labelCol = result.columns.find((c) =>
      result.rows.some((r) => typeof r[c] === "string")
    );
    const numCol = result.columns.find((c) =>
      result.rows.some((r) => typeof r[c] === "number")
    );
    if (!labelCol || !numCol) return null;

    const items: HorizontalBarItem[] = result.rows.slice(0, 10).map((row) => ({
      label: String(row[labelCol] ?? "Unknown"),
      value: Number(row[numCol] ?? 0),
    }));

    return {
      labelCol,
      numCol,
      isCurrency: isMonetaryColumn(numCol),
      items,
    };
  }, [result]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || loading) return;
    void runQuery(question.trim());
  };

  const handleCopySql = async () => {
    if (!result?.sql) return;
    await navigator.clipboard.writeText(result.sql);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Query Prompt Console */}
      <section
        aria-label="Natural language SQL prompt"
        className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="qm-question-input"
              className="text-sm font-semibold text-slate-900 flex items-center gap-2"
            >
              <Sparkles className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>Ask a business question in plain English</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSchema((v) => !v)}
                aria-expanded={showSchema}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <Database className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                <span>Schema (3 tables)</span>
                {showSchema ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {!geminiConfigured && (
                <button
                  type="button"
                  onClick={() => setShowKeyInput((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Gemini Key</span>
                </button>
              )}
            </div>
          </div>

          {showKeyInput && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950 space-y-2">
              <p>
                Server <code className="font-mono-code">GOOGLE_API_KEY</code> is
                not set in this deployment. Curated sample questions still work
                live via SQLite, or paste a temporary Gemini API key below for
                custom questions (never stored on server):
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={customApiKey}
                  onChange={(e) => setCustomApiKey(e.target.value)}
                  placeholder="AIza..."
                  aria-label="Temporary Gemini API Key"
                  className="flex-1 rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowKeyInput(false)}
                  className="rounded-md bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
                >
                  Apply
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="qm-question-input"
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., Top 5 product categories by revenue in São Paulo"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700"
            />
            <button
              type="submit"
              disabled={loading || !question.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{loading ? "Analyzing..." : "Ask QueryMate"}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-xs font-medium text-slate-500 mr-1">
              Try:
            </span>
            {SAMPLE_QUESTIONS.map((q) => {
              const isCurrent = result?.question === q && !loading;
              return (
                <button
                  key={q}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setQuestion(q);
                    void runQuery(q);
                  }}
                  className={`rounded-full border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                    isCurrent
                      ? "border-teal-700 bg-teal-50 text-teal-900 font-medium"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:border-slate-300"
                  }`}
                >
                  {q}
                </button>
              );
            })}
          </div>
        </form>

        {showSchema && (
          <div className="mt-4 border-t border-slate-200 pt-4 grid gap-4 md:grid-cols-3">
            {schema.map((table) => (
              <div
                key={table.name}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-mono-code text-xs font-bold text-slate-900">
                    {table.name}
                  </h3>
                  <span className="text-[11px] text-slate-600 tabular-nums">
                    {table.rowCount}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {table.description}
                </p>
                <ul className="max-h-40 overflow-y-auto space-y-1 border-t border-slate-200 pt-2">
                  {table.columns.map((c) => (
                    <li
                      key={c.name}
                      className="flex items-baseline justify-between gap-2 text-[11px]"
                    >
                      <code className="font-mono-code text-slate-800 truncate">
                        {c.name}
                      </code>
                      <span className="text-slate-500 shrink-0">{c.type}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <AlertCircle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">Unable to complete query</p>
            <p className="text-red-800 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div
          aria-busy="true"
          aria-label="Executing natural language query"
          className="space-y-4 animate-pulse"
        >
          <div className="h-24 rounded-xl border border-slate-200 bg-white p-5">
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="mt-3 h-3 w-full rounded bg-slate-100" />
            <div className="mt-2 h-3 w-3/4 rounded bg-slate-100" />
          </div>
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7 h-64 rounded-xl border border-slate-200 bg-white" />
            <div className="lg:col-span-5 h-64 rounded-xl border border-slate-200 bg-white" />
          </div>
        </div>
      )}

      {/* Result Stage */}
      {!loading && result && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-9 space-y-5">
            {/* AI Business Insight */}
            <section
              aria-label="AI Business Insight"
              className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h2 className="text-sm font-semibold text-teal-950 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-teal-700" aria-hidden="true" />
                  <span>Executive AI Insight</span>
                </h2>
                <div className="flex items-center gap-2 text-[11px] text-teal-900 tabular-nums">
                  <span className="rounded-full bg-white border border-teal-200 px-2 py-0.5 font-medium">
                    {result.mode === "live-gemini"
                      ? "Live Gemini AI + SQLite"
                      : result.mode === "sql-direct"
                      ? "Direct Read-Only SQL"
                      : "Demo Template + Live SQLite"}
                  </span>
                  <span className="text-slate-600">
                    {result.rowCount} row{result.rowCount === 1 ? "" : "s"} ·{" "}
                    {result.executionMs} ms
                  </span>
                </div>
              </div>
              <p className="text-sm leading-relaxed text-slate-800 max-w-[72ch]">
                {renderFormattedInsight(result.insight)}
              </p>

              {/* Single-row headline metric highlight */}
              {result.rows.length === 1 && (
                <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                  {result.columns.map((col) => (
                    <div
                      key={col}
                      className="rounded-lg border border-teal-200/80 bg-white px-3.5 py-2.5"
                    >
                      <dt className="text-xs font-medium text-slate-500">
                        {humanizeColumn(col)}
                      </dt>
                      <dd className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums">
                        {formatCellValue(col, result.rows[0][col])}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>

            {/* Auto-Chart + Data Table */}
            <div
              className={`grid gap-5 ${
                autoChart ? "xl:grid-cols-12" : "grid-cols-1"
              }`}
            >
              <section
                aria-label="Query result table"
                className={`${
                  autoChart ? "xl:col-span-7" : ""
                } rounded-xl border border-slate-200 bg-white p-4 space-y-3 qm-panel-region`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                    <TableIcon
                      className="h-4 w-4 text-slate-500"
                      aria-hidden="true"
                    />
                    <span>SQL Result ({result.rowCount})</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(result.columns, result.rows, "querymate-export.csv")
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Export CSV</span>
                  </button>
                </div>

                <DataTable
                  columns={result.columns}
                  rows={result.rows}
                  caption={`SQL query results for: ${result.question}`}
                  tableId="querymate-result-table"
                />
              </section>

              {autoChart && (
                <section
                  aria-label="Auto-generated chart"
                  className="xl:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 qm-panel-region"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">
                      {humanizeColumn(autoChart.numCol)} by{" "}
                      {humanizeColumn(autoChart.labelCol)}
                    </h2>
                    <span className="text-[11px] text-slate-500">
                      Top {autoChart.items.length}
                    </span>
                  </div>
                  <HorizontalBarChart
                    items={autoChart.items}
                    isCurrency={autoChart.isCurrency}
                  />
                </section>
              )}
            </div>

            {/* Generated SQL Inspector & Live Editor */}
            <section
              aria-label="Generated SQL query"
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <span>Generated SQLite SQL</span>
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopySql}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {copiedSql ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy SQL</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSqlEditor((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    <span>{showSqlEditor ? "Close Editor" : "Edit & Run SQL"}</span>
                  </button>
                </div>
              </div>

              {showSqlEditor ? (
                <div className="space-y-2.5">
                  <textarea
                    value={editableSql}
                    onChange={(e) => setEditableSql(e.target.value)}
                    rows={4}
                    aria-label="Edit read-only SQLite query"
                    className="font-mono-code w-full rounded-lg border border-slate-300 bg-slate-950 p-3 text-xs text-slate-100"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      Read-only SELECT / WITH queries only (max 200 rows).
                    </span>
                    <button
                      type="button"
                      disabled={loading || !editableSql.trim()}
                      onClick={() => void runQuery(question, editableSql)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Run Custom SQL</span>
                    </button>
                  </div>
                </div>
              ) : (
                <pre className="font-mono-code overflow-x-auto rounded-lg bg-slate-950 p-3.5 text-xs leading-relaxed text-emerald-300">
                  <code>{result.sql}</code>
                </pre>
              )}
            </section>
          </div>

          {/* Session History Sidebar */}
          <aside
            aria-label="Recent query history"
            className="lg:col-span-3 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
          >
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Session History</span>
            </h2>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">
                Your executed queries will appear here for quick replay.
              </p>
            ) : (
              <ul className="space-y-2">
                {history.map((item, idx) => (
                  <li key={`${item.question}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setQuestion(item.question);
                        setResult(item);
                        setEditableSql(item.sql);
                      }}
                      className={`w-full text-left rounded-lg border p-2.5 text-xs transition-colors cursor-pointer ${
                        result === item
                          ? "border-teal-600 bg-white shadow-2xs"
                          : "border-slate-200 bg-white/70 hover:bg-white"
                      }`}
                    >
                      <p className="font-medium text-slate-900 line-clamp-2">
                        {item.question}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                        {item.rowCount} rows · {item.executionMs} ms
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
