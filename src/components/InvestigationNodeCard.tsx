"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Code2,
  Download,
  GitBranch,
  Loader2,
  Plus,
  Trash2,
  Wrench,
} from "lucide-react";
import type { InvestigationNode } from "@/lib/types";
import type { FollowupSuggestion } from "@/lib/followups";
import { downloadCsv, formatBRL, inferChartFromResult } from "./formatters";

export function InvestigationNodeCard({
  node,
  selected,
  suggestions,
  onSelect,
  onBranch,
  onRemove,
  onAskSupported,
  busy,
}: {
  node: InvestigationNode;
  selected: boolean;
  suggestions: FollowupSuggestion[];
  onSelect: () => void;
  onBranch: (question: string, reason?: string) => void;
  onRemove: () => void;
  onAskSupported?: (question: string) => void;
  busy: boolean;
}) {
  const [showInlineSql, setShowInlineSql] = useState(false);

  const chart = useMemo(() => {
    if (!node.data) return null;
    return inferChartFromResult(node.data);
  }, [node.data]);

  const data = node.data;

  return (
    <div className="flex flex-col items-stretch w-full">
      <article
        className={`rounded-2xl border transition-colors shadow-lg ${
          selected
            ? "border-[#C8F65D] bg-[#202B45]"
            : node.status === "error"
            ? "border-[#FF9275]/60 bg-[#182137]"
            : "border-[rgba(241,244,251,0.14)] bg-[#182137] hover:border-[#537CFF]/70"
        }`}
      >
        {/* Top metadata strip */}
        <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2 border-b border-[rgba(241,244,251,0.08)]">
          <div className="flex items-center gap-1.5 min-w-0">
            {node.status === "running" ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#537CFF]">
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                Querying SQLite...
              </span>
            ) : node.status === "error" ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#FF9275]">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                Blocked / Unsupported
              </span>
            ) : (
              <>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    data?.mode === "live-gemini"
                      ? "bg-[#537CFF]/20 text-[#9FB8FF]"
                      : data?.mode === "sql-direct"
                      ? "bg-[#C8F65D]/15 text-[#C8F65D]"
                      : "bg-[#10172A] text-[#A3ADC2]"
                  }`}
                >
                  {data?.mode === "live-gemini"
                    ? "Gemini"
                    : data?.mode === "sql-direct"
                    ? "Direct SQL"
                    : "Template"}
                </span>
                {data?.anatomy?.repair.succeeded && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-[#C8F65D]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#C8F65D]"
                    title="SQL was automatically repaired before execution"
                  >
                    <Wrench className="h-2.5 w-2.5" aria-hidden="true" />
                    Repaired
                  </span>
                )}
                <span className="text-[11px] text-[#A3ADC2] tabular-nums truncate">
                  {data?.rowCount ?? 0}r · {data?.executionMs ?? 0}ms
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            aria-label={`Remove investigation ${node.title}`}
            className="rounded p-1 text-[#A3ADC2] hover:text-[#FF9275] hover:bg-[#10172A] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Question + body (clickable to select node) */}
        <div className="p-3.5 space-y-3">
          <button
            type="button"
            onClick={onSelect}
            className="w-full text-left group cursor-pointer"
          >
            <h3 className="font-display text-sm font-semibold text-[#F1F4FB] group-hover:text-[#C8F65D] leading-snug line-clamp-2">
              {node.title}
            </h3>
            {node.branchReason && (
              <p className="mt-0.5 text-[11px] text-[#9FB8FF]">
                {node.branchReason}
              </p>
            )}
          </button>

          {node.status === "running" && (
            <div className="space-y-2 animate-pulse" aria-busy="true">
              <div className="h-3 w-5/6 rounded bg-[#202B45]" />
              <div className="h-16 w-full rounded-lg bg-[#10172A]" />
            </div>
          )}

          {node.status === "error" && (
            <div className="space-y-2.5 text-xs">
              <p className="text-[#FF9275] leading-relaxed">{node.error}</p>
              {node.suggestedAlternatives && node.suggestedAlternatives.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {node.suggestedAlternatives.slice(0, 3).map((alt) => (
                    <button
                      key={alt}
                      type="button"
                      disabled={busy}
                      onClick={() => onAskSupported?.(alt)}
                      className="rounded-md border border-[rgba(241,244,251,0.16)] bg-[#10172A] px-2 py-1 text-[11px] text-[#F1F4FB] hover:border-[#C8F65D] cursor-pointer text-left"
                    >
                      {alt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {node.status === "done" && data && (
            <>
              <p className="text-xs text-[#A3ADC2] leading-relaxed line-clamp-2">
                {data.insight}
              </p>

              {/* Compact Inline Visualization Preview */}
              {chart?.kind === "single-kpi" && (
                <dl className="grid grid-cols-2 gap-2">
                  {chart.metrics.slice(0, 2).map((m) => (
                    <div
                      key={m.column}
                      className="rounded-lg bg-[#10172A] px-2.5 py-2 border border-[rgba(241,244,251,0.08)]"
                    >
                      <dt className="text-[10px] text-[#A3ADC2] truncate">
                        {m.label}
                      </dt>
                      <dd className="font-display text-sm font-bold text-[#C8F65D] tabular-nums truncate">
                        {m.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {chart?.kind === "bar" && (
                <ul className="space-y-1.5 rounded-lg bg-[#10172A] p-2.5 border border-[rgba(241,244,251,0.08)]">
                  {chart.items.slice(0, 4).map((item) => {
                    const max = Math.max(
                      ...chart.items.slice(0, 4).map((x) => Math.abs(x.value)),
                      1
                    );
                    const w = Math.max(4, (Math.abs(item.value) / max) * 100);
                    return (
                      <li key={item.label} className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onBranch(
                                chart.labelCol.includes("state")
                                  ? `Top product categories in ${item.label}`
                                  : chart.labelCol.toLowerCase() === "segment"
                                  ? `Top product categories purchased by ${item.label}`
                                  : `Monthly revenue trend for ${item.label}`,
                                `Selected ${item.label}`
                              )
                            }
                            title={`Click to branch from ${item.label}`}
                            className="truncate text-[#F1F4FB] hover:text-[#C8F65D] cursor-pointer text-left"
                          >
                            {item.label}
                          </button>
                          <span className="shrink-0 text-[#A3ADC2] tabular-nums">
                            {chart.isCurrency
                              ? formatBRL(item.value, true)
                              : item.value.toLocaleString("en-US")}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#182137] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#537CFF]"
                            style={{ width: `${w}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {(chart?.kind === "time-series" || chart?.kind === "dual-series") && (
                <div className="rounded-lg bg-[#10172A] p-2.5 border border-[rgba(241,244,251,0.08)]">
                  <MiniSparkline
                    values={
                      chart.kind === "time-series"
                        ? chart.points.map((p) => p.value)
                        : chart.points.map((p) => p.actual)
                    }
                    secondaryValues={
                      chart.kind === "dual-series"
                        ? chart.points.map((p) => p.predicted)
                        : undefined
                    }
                    startLabel={chart.points[0]?.label ?? ""}
                    endLabel={chart.points[chart.points.length - 1]?.label ?? ""}
                  />
                </div>
              )}

              {showInlineSql && (
                <pre className="font-mono-code overflow-x-auto rounded-lg bg-[#10172A] p-2.5 text-[11px] leading-relaxed text-[#C8F65D] border border-[rgba(241,244,251,0.1)]">
                  <code>{data.sql}</code>
                </pre>
              )}

              {/* Node Footer Controls */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[rgba(241,244,251,0.08)]">
                <button
                  type="button"
                  onClick={onSelect}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C8F65D] hover:underline underline-offset-4 cursor-pointer"
                >
                  <span>Inspect</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowInlineSql((v) => !v)}
                    aria-expanded={showInlineSql}
                    className="inline-flex items-center gap-1 rounded-md border border-[rgba(241,244,251,0.12)] bg-[#10172A] px-2 py-1 text-[11px] text-[#A3ADC2] hover:text-[#F1F4FB] cursor-pointer"
                  >
                    <Code2 className="h-3 w-3" aria-hidden="true" />
                    <span>SQL</span>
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
                    aria-label={`Export CSV for ${node.title}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[rgba(241,244,251,0.12)] bg-[#10172A] px-2 py-1 text-[11px] text-[#A3ADC2] hover:text-[#F1F4FB] cursor-pointer"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </article>

      {/* Suggested Next Investigations (Clearly distinct dashed pills) */}
      {node.status === "done" && suggestions.length > 0 && (
        <div
          className="mt-2.5 pl-2 space-y-1.5"
          aria-label={`Suggested follow-up investigations for ${node.title}`}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#A3ADC2] flex items-center gap-1">
            <GitBranch className="h-3 w-3 text-[#537CFF]" aria-hidden="true" />
            <span>Next questions</span>
          </p>
          <div className="flex flex-col gap-1.5">
            {suggestions.slice(0, 2).map((s) => (
              <button
                key={s.question}
                type="button"
                disabled={busy}
                onClick={() => onBranch(s.question, s.rationale)}
                title={s.rationale}
                className="group flex items-center justify-between gap-2 rounded-xl border border-dashed border-[rgba(83,124,255,0.45)] bg-[#10172A]/75 px-3 py-2 text-left text-xs text-[#F1F4FB] hover:border-[#C8F65D] hover:bg-[#182137] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <span className="line-clamp-1">{s.question}</span>
                <Plus
                  className="h-3.5 w-3.5 shrink-0 text-[#537CFF] group-hover:text-[#C8F65D]"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MiniSparkline({
  values,
  secondaryValues,
  startLabel,
  endLabel,
}: {
  values: number[];
  secondaryValues?: number[];
  startLabel: string;
  endLabel: string;
}) {
  if (!values.length) return null;
  const w = 260;
  const h = 58;
  const pad = 6;
  const all = secondaryValues ? [...values, ...secondaryValues] : values;
  const max = Math.max(...all, 1);

  const pathFor = (arr: number[]) =>
    arr
      .map((v, i) => {
        const x =
          pad + (arr.length === 1 ? (w - pad * 2) / 2 : (i / (arr.length - 1)) * (w - pad * 2));
        const y = h - pad - (v / max) * (h - pad * 2);
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");

  return (
    <div className="space-y-1">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-14 overflow-visible"
        aria-hidden="true"
      >
        <path
          d={pathFor(values)}
          fill="none"
          stroke={secondaryValues ? "#C8F65D" : "#537CFF"}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {secondaryValues && (
          <path
            d={pathFor(secondaryValues)}
            fill="none"
            stroke="#537CFF"
            strokeWidth="1.8"
            strokeDasharray="4 3"
            strokeLinejoin="round"
          />
        )}
      </svg>
      <div className="flex items-center justify-between text-[10px] text-[#A3ADC2] tabular-nums">
        <span>{startLabel}</span>
        <span>{endLabel}</span>
      </div>
    </div>
  );
}
