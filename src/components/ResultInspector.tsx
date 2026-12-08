"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart3,
  Check,
  Code2,
  Copy,
  Download,
  GitBranch,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
  Table as TableIcon,
  X,
} from "lucide-react";
import type { InvestigationNode } from "@/lib/types";
import {
  buildScopedFollowupsForValue,
  type FollowupSuggestion,
} from "@/lib/followups";
import {
  downloadCsv,
  humanizeColumn,
  inferChartFromResult,
} from "./formatters";
import {
  ForecastDualLineChart,
  HorizontalBarChart,
  TrendAreaChart,
} from "./Charts";
import { DataTable } from "./DataTable";
import { QueryAnatomy } from "./QueryAnatomy";

type InspectorTab = "visualization" | "data" | "sql" | "insight";

const INSPECTOR_TABS: {
  id: InspectorTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "visualization", label: "Visualization", icon: BarChart3 },
  { id: "data", label: "Data", icon: TableIcon },
  { id: "sql", label: "SQL", icon: Code2 },
  { id: "insight", label: "Insight", icon: Lightbulb },
];

export function ResultInspector({
  node,
  parentNode,
  onClose,
  onBranchQuestion,
  onRunSqlUpdate,
  onRunSqlBranch,
  onRenameNode,
  busy,
}: {
  node: InvestigationNode;
  parentNode: InvestigationNode | null;
  onClose: () => void;
  onBranchQuestion: (parentId: string, question: string, reason?: string) => void;
  onRunSqlUpdate: (nodeId: string, customSql: string) => void;
  onRunSqlBranch: (parentId: string, customSql: string) => void;
  onRenameNode: (nodeId: string, newTitle: string) => void;
  busy: boolean;
}) {
  const [activeTab, setActiveTab] = useState<InspectorTab>("visualization");
  const [showAnatomy, setShowAnatomy] = useState(false);
  const [editableSql, setEditableSql] = useState(node.data?.sql ?? "");
  const [copiedSql, setCopiedSql] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(node.title);
  const [selectedElement, setSelectedElement] = useState<{
    column: string;
    value: string;
  } | null>(null);

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    setEditableSql(node.data?.sql ?? "");
    setTitleDraft(node.title);
    setEditingTitle(false);
    setSelectedElement(null);
  }, [node.id, node.data?.sql, node.title]);

  const data = node.data;

  const chart = useMemo(() => {
    if (!data) return null;
    return inferChartFromResult(data);
  }, [data]);

  const scopedFollowups: FollowupSuggestion[] = useMemo(() => {
    if (!selectedElement) return [];
    return buildScopedFollowupsForValue(
      selectedElement.column,
      selectedElement.value
    );
  }, [selectedElement]);

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % INSPECTOR_TABS.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + INSPECTOR_TABS.length) % INSPECTOR_TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = INSPECTOR_TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveTab(INSPECTOR_TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleCopySql = async () => {
    if (!data?.sql) return;
    await navigator.clipboard.writeText(data.sql);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 1800);
  };

  const saveTitle = () => {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== node.title) {
      onRenameNode(node.id, trimmed);
    }
    setEditingTitle(false);
  };

  return (
    <aside
      aria-label="Investigation Result Inspector"
      className="rounded-2xl border border-[rgba(241,244,251,0.14)] bg-[#182137] shadow-2xl overflow-hidden flex flex-col"
    >
      {/* Inspector Header */}
      <div className="border-b border-[rgba(241,244,251,0.1)] bg-[#202B45] px-4 py-3.5 sm:px-5 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            {parentNode && (
              <p className="text-[11px] text-[#A3ADC2] flex items-center gap-1.5 truncate">
                <GitBranch className="h-3 w-3 text-[#537CFF] shrink-0" aria-hidden="true" />
                <span>Branched from: {parentNode.title}</span>
              </p>
            )}

            {editingTitle ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveTitle();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={saveTitle}
                  autoFocus
                  aria-label="Rename investigation node"
                  className="flex-1 rounded-md border border-[#537CFF] bg-[#10172A] px-2.5 py-1 text-sm font-semibold text-[#F1F4FB]"
                />
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-semibold text-[#F1F4FB] leading-snug">
                  {node.title}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingTitle(true)}
                  className="text-[11px] text-[#A3ADC2] hover:text-[#C8F65D] underline underline-offset-4 cursor-pointer shrink-0"
                >
                  Rename
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close result inspector"
            className="rounded-lg border border-[rgba(241,244,251,0.12)] bg-[#182137] p-1.5 text-[#A3ADC2] hover:text-[#F1F4FB] hover:border-[rgba(241,244,251,0.28)] cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Metadata & quick controls */}
        {data && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                  data.mode === "live-gemini"
                    ? "border-[#537CFF]/50 bg-[#537CFF]/15 text-[#9FB8FF]"
                    : data.mode === "sql-direct"
                    ? "border-[#C8F65D]/40 bg-[#C8F65D]/10 text-[#C8F65D]"
                    : "border-[rgba(241,244,251,0.16)] bg-[#182137] text-[#F1F4FB]"
                }`}
              >
                {data.mode === "live-gemini"
                  ? "Live Gemini + SQLite"
                  : data.mode === "sql-direct"
                  ? "Direct Read-Only SQL"
                  : "Demo Template + SQLite"}
              </span>
              <span className="text-[#A3ADC2]">
                {data.rowCount}
                {data.truncated ? "+" : ""} row{data.rowCount === 1 ? "" : "s"} ·{" "}
                {data.executionMs} ms
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAnatomy((v) => !v)}
                aria-expanded={showAnatomy}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  showAnatomy
                    ? "border-[#537CFF] bg-[#537CFF]/20 text-[#F1F4FB]"
                    : "border-[rgba(241,244,251,0.14)] bg-[#182137] text-[#A3ADC2] hover:text-[#F1F4FB]"
                }`}
              >
                <Activity className="h-3.5 w-3.5 text-[#537CFF]" aria-hidden="true" />
                <span>Query Anatomy</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    data.columns,
                    data.rows,
                    `querymate-${node.id.slice(0, 8)}.csv`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(241,244,251,0.14)] bg-[#182137] px-2.5 py-1 text-xs font-medium text-[#F1F4FB] hover:border-[#C8F65D]/60 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#C8F65D]" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Query Anatomy Drawer */}
      {showAnatomy && data && (
        <div className="border-b border-[rgba(241,244,251,0.1)] p-4 bg-[#141C30]">
          <QueryAnatomy data={data} />
        </div>
      )}

      {/* Inspector Tabs */}
      {data && (
        <>
          <div
            role="tablist"
            aria-label="Result inspector views"
            className="flex items-center gap-1 border-b border-[rgba(241,244,251,0.1)] px-4 bg-[#182137]"
          >
            {INSPECTOR_TABS.map((tab, idx) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`inspector-tab-${tab.id}`}
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className="qm-subtab"
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
            {/* TAB 1: VISUALIZATION */}
            <div
              role="tabpanel"
              aria-labelledby="inspector-tab-visualization"
              hidden={activeTab !== "visualization"}
              className="space-y-4"
            >
              {activeTab === "visualization" && chart && (
                <>
                  {chart.kind === "single-kpi" && (
                    <dl className="grid gap-3 sm:grid-cols-3">
                      {chart.metrics.map((m) => (
                        <div
                          key={m.column}
                          className="rounded-xl border border-[rgba(241,244,251,0.1)] bg-[#10172A] p-3.5"
                        >
                          <dt className="text-xs text-[#A3ADC2]">{m.label}</dt>
                          <dd className="mt-1 font-display text-xl font-bold text-[#C8F65D] tabular-nums">
                            {m.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  {chart.kind === "bar" && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-display text-sm font-semibold text-[#F1F4FB]">
                          {humanizeColumn(chart.numCol)} by{" "}
                          {humanizeColumn(chart.labelCol)}
                        </h3>
                        <span className="text-[11px] text-[#A3ADC2]">
                          Click any bar to branch an investigation on that value
                        </span>
                      </div>
                      <HorizontalBarChart
                        items={chart.items}
                        isCurrency={chart.isCurrency}
                        selectedLabel={selectedElement?.value}
                        onSelectBar={(label) =>
                          setSelectedElement({
                            column: chart.labelCol,
                            value: label,
                          })
                        }
                      />
                    </div>
                  )}

                  {chart.kind === "time-series" && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-display text-sm font-semibold text-[#F1F4FB]">
                          {humanizeColumn(chart.yCol)} over time
                        </h3>
                        <span className="text-[11px] text-[#A3ADC2]">
                          Click any point to inspect that month
                        </span>
                      </div>
                      <TrendAreaChart
                        data={chart.points.map((p) => ({
                          month: p.label,
                          revenue: p.value,
                          orders: 0,
                          aov: 0,
                        }))}
                        selectedMonth={selectedElement?.value}
                        onSelectMonth={(month) =>
                          setSelectedElement({
                            column: chart.xCol,
                            value: month,
                          })
                        }
                      />
                    </div>
                  )}

                  {chart.kind === "dual-series" && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-display text-sm font-semibold text-[#F1F4FB]">
                          Observed vs. Predicted Revenue
                        </h3>
                        <span className="text-[11px] text-[#A3ADC2]">
                          Solid: observed · Dashed: Random Forest prediction
                        </span>
                      </div>
                      <ForecastDualLineChart
                        data={chart.points.map((p) => ({
                          month: p.label,
                          actual: p.actual,
                          predicted: p.predicted,
                          dataset_split: p.split ?? "test",
                        }))}
                        selectedMonth={selectedElement?.value}
                        onSelectMonth={(month) =>
                          setSelectedElement({
                            column: chart.xCol,
                            value: month,
                          })
                        }
                      />
                    </div>
                  )}

                  {chart.kind === "table-only" && (
                    <div className="rounded-xl border border-[rgba(241,244,251,0.1)] bg-[#10172A] p-4 space-y-3">
                      <p className="text-xs text-[#A3ADC2]">{chart.reason}</p>
                      <DataTable
                        columns={data.columns}
                        rows={data.rows}
                        caption={`Results for ${node.title}`}
                        tableId={`viz-fallback-${node.id}`}
                        onCellInspect={(column, value) =>
                          setSelectedElement({ column, value })
                        }
                      />
                    </div>
                  )}

                  {/* Scoped follow-up prompt bar when user clicks a chart element */}
                  {selectedElement && scopedFollowups.length > 0 && (
                    <div className="rounded-xl border border-[#C8F65D]/40 bg-[#C8F65D]/10 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#F1F4FB]">
                          Interesting. Dig deeper into{" "}
                          <span className="text-[#C8F65D]">
                            {selectedElement.value}
                          </span>
                          ?
                        </p>
                        <button
                          type="button"
                          onClick={() => setSelectedElement(null)}
                          className="text-[11px] text-[#A3ADC2] hover:text-[#F1F4FB] cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {scopedFollowups.map((sf) => (
                          <button
                            key={sf.question}
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onBranchQuestion(
                                node.id,
                                sf.question,
                                `Scoped to ${selectedElement.value}`
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8F65D]/50 bg-[#10172A] px-2.5 py-1.5 text-xs font-medium text-[#F1F4FB] hover:border-[#C8F65D] hover:text-[#C8F65D] disabled:opacity-50 cursor-pointer"
                          >
                            <GitBranch
                              className="h-3.5 w-3.5 text-[#C8F65D]"
                              aria-hidden="true"
                            />
                            <span>{sf.question}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* TAB 2: DATA */}
            <div
              role="tabpanel"
              aria-labelledby="inspector-tab-data"
              hidden={activeTab !== "data"}
              className="space-y-3"
            >
              {activeTab === "data" && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#A3ADC2] tabular-nums">
                      {data.truncated ||
                      (data.anatomy?.validation.limitEnforced &&
                        data.rowCount >= 200)
                        ? `Showing first ${data.rowCount} rows (query output capped at 200 rows).`
                        : `Showing complete output (${data.rowCount} row${
                            data.rowCount === 1 ? "" : "s"
                          }).`}
                    </span>
                    <span className="text-[11px] text-[#A3ADC2]">
                      Click highlighted category, state, segment, or month cells to branch
                    </span>
                  </div>
                  <DataTable
                    columns={data.columns}
                    rows={data.rows}
                    caption={`SQL query results for ${node.title}`}
                    tableId={`inspector-table-${node.id}`}
                    onCellInspect={(column, value) => {
                      setSelectedElement({ column, value });
                      setActiveTab("visualization");
                    }}
                  />
                </>
              )}
            </div>

            {/* TAB 3: SQL */}
            <div
              role="tabpanel"
              aria-labelledby="inspector-tab-sql"
              hidden={activeTab !== "sql"}
              className="space-y-3"
            >
              {activeTab === "sql" && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor={`sql-editor-${node.id}`}
                      className="text-xs font-medium text-[#A3ADC2]"
                    >
                      Editable read-only SQLite query (`SELECT` / `WITH` only)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopySql}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(241,244,251,0.14)] bg-[#10172A] px-2.5 py-1 text-xs font-medium text-[#F1F4FB] hover:border-[#537CFF] cursor-pointer"
                      >
                        {copiedSql ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#C8F65D]" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditableSql(data.sql)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(241,244,251,0.14)] bg-[#10172A] px-2.5 py-1 text-xs font-medium text-[#A3ADC2] hover:text-[#F1F4FB] cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    id={`sql-editor-${node.id}`}
                    value={editableSql}
                    onChange={(e) => setEditableSql(e.target.value)}
                    rows={6}
                    spellCheck={false}
                    className="font-mono-code w-full rounded-xl border border-[rgba(241,244,251,0.16)] bg-[#10172A] p-3.5 text-xs leading-relaxed text-[#C8F65D] focus:border-[#537CFF]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-[#A3ADC2]">
                      Validated by server SQL guard · max 200 rows
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy || !editableSql.trim()}
                        onClick={() => onRunSqlBranch(node.id, editableSql)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#537CFF]/50 bg-[#537CFF]/15 px-3 py-1.5 text-xs font-semibold text-[#F1F4FB] hover:bg-[#537CFF]/25 disabled:opacity-50 cursor-pointer"
                      >
                        <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Run as New Branch</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy || !editableSql.trim()}
                        onClick={() => onRunSqlUpdate(node.id, editableSql)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#C8F65D] px-3.5 py-1.5 text-xs font-bold text-[#10172A] hover:bg-[#d7fa82] disabled:opacity-50 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Run &amp; Update</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* TAB 4: INSIGHT */}
            <div
              role="tabpanel"
              aria-labelledby="inspector-tab-insight"
              hidden={activeTab !== "insight"}
              className="space-y-3"
            >
              {activeTab === "insight" && (
                <div className="rounded-xl border border-[rgba(241,244,251,0.12)] bg-[#10172A] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F1F4FB]">
                      <Sparkles
                        className="h-4 w-4 text-[#C8F65D]"
                        aria-hidden="true"
                      />
                      <span>
                        {data.anatomy?.insightSource === "gemini"
                          ? "AI-Generated Observation (Gemini)"
                          : "Deterministic Observation"}
                      </span>
                    </span>
                    <span className="rounded-full border border-[rgba(241,244,251,0.12)] px-2 py-0.5 text-[11px] text-[#A3ADC2]">
                      Grounded in {data.rowCount} returned row
                      {data.rowCount === 1 ? "" : "s"}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#F1F4FB] max-w-[68ch]">
                    {data.insight}
                  </p>
                  <p className="text-[11px] text-[#A3ADC2] border-t border-[rgba(241,244,251,0.08)] pt-2.5">
                    Note: Observations summarize historical Olist SQLite records
                    and reflect observed correlations rather than causal proof.
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {node.status === "error" && (
        <div className="p-5 space-y-3">
          <div className="rounded-xl border border-[#FF9275]/40 bg-[#FF9275]/10 p-4 text-xs text-[#F1F4FB] space-y-2">
            <p className="font-semibold text-[#FF9275]">
              Investigation could not run
            </p>
            <p>{node.error}</p>
          </div>
          {node.suggestedAlternatives && node.suggestedAlternatives.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#A3ADC2]">
                Try one of these supported investigations instead:
              </p>
              <div className="flex flex-wrap gap-2">
                {node.suggestedAlternatives.map((alt) => (
                  <button
                    key={alt}
                    type="button"
                    onClick={() => onBranchQuestion(node.parentId ?? node.id, alt)}
                    className="rounded-lg border border-[rgba(241,244,251,0.15)] bg-[#10172A] px-2.5 py-1.5 text-xs text-[#F1F4FB] hover:border-[#C8F65D] cursor-pointer"
                  >
                    {alt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
