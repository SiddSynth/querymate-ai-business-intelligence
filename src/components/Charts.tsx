"use client";

import { useState } from "react";
import { formatBRL, formatNumber } from "./formatters";

export interface HorizontalBarItem {
  label: string;
  value: number;
  sublabel?: string;
}

export function HorizontalBarChart({
  items,
  isCurrency = true,
  accentColor = "#537CFF",
  selectedLabel,
  onSelectBar,
  emptyMessage = "No chartable rows.",
  compact = false,
}: {
  items: HorizontalBarItem[];
  isCurrency?: boolean;
  accentColor?: string;
  selectedLabel?: string | null;
  onSelectBar?: (label: string) => void;
  emptyMessage?: string;
  compact?: boolean;
}) {
  if (!items.length) {
    return (
      <p className="py-6 text-center text-sm text-[#A3ADC2]">{emptyMessage}</p>
    );
  }

  const maxVal = Math.max(...items.map((d) => Math.abs(d.value)), 1);

  return (
    <ul
      className={compact ? "space-y-2" : "space-y-2.5"}
      aria-label="Bar chart breakdown"
    >
      {items.map((item) => {
        const pct = Math.max(2, (Math.abs(item.value) / maxVal) * 100);
        const isSelected = selectedLabel === item.label;
        const displayVal = isCurrency
          ? formatBRL(item.value, Math.abs(item.value) >= 10_000)
          : item.value.toLocaleString("en-US", { maximumFractionDigits: 3 });

        const content = (
          <div className="space-y-1 w-full">
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span
                className={`truncate font-medium ${
                  isSelected ? "text-[#C8F65D]" : "text-[#F1F4FB]"
                }`}
                title={item.label}
              >
                {item.label}
              </span>
              <span className="shrink-0 font-semibold text-[#F1F4FB] tabular-nums">
                {displayVal}
                {item.sublabel ? (
                  <span className="ml-1.5 font-normal text-[#A3ADC2]">
                    ({item.sublabel})
                  </span>
                ) : null}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#10172A]">
              <div
                className="h-full rounded-full transition-[width,background-color] duration-200"
                style={{
                  width: `${pct}%`,
                  backgroundColor: isSelected ? "#C8F65D" : accentColor,
                }}
              />
            </div>
          </div>
        );

        return (
          <li key={item.label}>
            {onSelectBar ? (
              <button
                type="button"
                onClick={() => onSelectBar(item.label)}
                aria-pressed={isSelected}
                className={`w-full text-left rounded-lg px-2 py-1.5 -mx-2 transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#202B45] ring-1 ring-[#C8F65D]/60"
                    : "hover:bg-[#202B45]/60"
                }`}
              >
                {content}
              </button>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ul>
  );
}

export interface MonthlyPoint {
  month: string;
  revenue: number;
  orders: number;
  aov: number;
}

export function TrendAreaChart({
  data,
  selectedMonth,
  onSelectMonth,
  compact = false,
}: {
  data: MonthlyPoint[];
  selectedMonth?: string | null;
  onSelectMonth?: (month: string) => void;
  compact?: boolean;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data.length) return null;

  const width = 760;
  const height = compact ? 185 : 275;
  const padL = 58;
  const padR = 18;
  const padT = 18;
  const padB = compact ? 28 : 40;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxRev = Math.max(...data.map((d) => d.revenue), 1) * 1.1;
  const xFor = (i: number) =>
    padL + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
  const yFor = (v: number) => padT + plotH - (v / maxRev) * plotH;

  const linePath = data
    .map(
      (d, i) =>
        `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(d.revenue).toFixed(1)}`
    )
    .join(" ");

  const areaPath = `${linePath} L ${xFor(data.length - 1).toFixed(1)} ${(
    padT + plotH
  ).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: maxRev * t,
    y: padT + plotH - t * plotH,
  }));

  const defaultIdx =
    selectedMonth != null
      ? Math.max(
          0,
          data.findIndex((d) => d.month === selectedMonth)
        )
      : Math.max(0, data.length - 2);
  const activeIdx = hoveredIdx !== null ? hoveredIdx : defaultIdx;
  const activePoint = data[activeIdx] ?? data[0];

  return (
    <div className="space-y-3">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#10172A]/80 px-3.5 py-2 text-xs border border-[rgba(241,244,251,0.1)]">
          <div className="flex items-center gap-2">
            <span className="font-display font-semibold text-[#F1F4FB] tabular-nums">
              {activePoint.month}
            </span>
            {activePoint.month === "2018-09" && (
              <span className="rounded bg-[#FF9275]/15 px-1.5 py-0.5 text-[11px] font-medium text-[#FF9275]">
                Partial month (cutoff Sep 3)
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[#A3ADC2] tabular-nums">
            <span>
              Revenue:{" "}
              <strong className="text-[#C8F65D]">
                {formatBRL(activePoint.revenue)}
              </strong>
            </span>
            {activePoint.orders > 0 && (
              <span>
                Orders:{" "}
                <strong className="text-[#F1F4FB]">
                  {formatNumber(activePoint.orders)}
                </strong>
              </span>
            )}
            {activePoint.aov > 0 && (
              <span>
                AOV:{" "}
                <strong className="text-[#F1F4FB]">
                  {formatBRL(activePoint.aov)}
                </strong>
              </span>
            )}
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible select-none"
        role="img"
        aria-label="Monthly revenue trend chart"
      >
        <title>Monthly Revenue Trend (BRL)</title>
        <defs>
          <linearGradient id="qmRevAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#537CFF" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#537CFF" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padL}
              x2={width - padR}
              y1={tick.y}
              y2={tick.y}
              stroke="rgba(241,244,251,0.08)"
              strokeDasharray={idx === 0 ? undefined : "3 3"}
            />
            <text
              x={padL - 8}
              y={tick.y + 4}
              textAnchor="end"
              fontSize="11"
              fill="#A3ADC2"
              className="tabular-nums"
            >
              {tick.val >= 1_000_000
                ? `${(tick.val / 1_000_000).toFixed(1)}M`
                : `${Math.round(tick.val / 1_000)}K`}
            </text>
          </g>
        ))}

        <path d={areaPath} fill="url(#qmRevAreaGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="#537CFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {data.map((d, i) => {
          const cx = xFor(i);
          const cy = yFor(d.revenue);
          const isActive = activeIdx === i;
          const isSelected = selectedMonth === d.month;
          const showLabel = i % 3 === 0 || i === data.length - 1;

          return (
            <g key={d.month}>
              {showLabel && (
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill="#A3ADC2"
                  className="tabular-nums"
                >
                  {d.month.slice(2)}
                </text>
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isActive || isSelected ? 5.5 : 3.2}
                fill={
                  isSelected
                    ? "#C8F65D"
                    : isActive
                    ? "#F1F4FB"
                    : "#182137"
                }
                stroke={isSelected ? "#C8F65D" : "#537CFF"}
                strokeWidth="2"
                className="cursor-pointer transition-all"
                onMouseEnter={() => setHoveredIdx(i)}
                onFocus={() => setHoveredIdx(i)}
                onClick={() => onSelectMonth?.(d.month)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectMonth?.(d.month);
                  }
                }}
                tabIndex={0}
                role={onSelectMonth ? "button" : undefined}
                aria-label={`${d.month}: ${formatBRL(d.revenue)}`}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export interface ForecastPoint {
  month: string;
  actual: number;
  predicted: number;
  orders?: number;
  customers?: number;
  avg_order_value?: number;
  dataset_split: string;
}

export function ForecastDualLineChart({
  data,
  selectedMonth,
  onSelectMonth,
}: {
  data: ForecastPoint[];
  selectedMonth?: string | null;
  onSelectMonth?: (month: string) => void;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data.length) return null;

  const width = 760;
  const height = 295;
  const padL = 62;
  const padR = 20;
  const padT = 28;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxVal =
    Math.max(...data.flatMap((d) => [d.actual, d.predicted]), 1) * 1.1;
  const xFor = (i: number) =>
    padL + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
  const yFor = (v: number) => padT + plotH - (v / maxVal) * plotH;

  const actualPath = data
    .map(
      (d, i) =>
        `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(d.actual).toFixed(1)}`
    )
    .join(" ");

  const predPath = data
    .map(
      (d, i) =>
        `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(d.predicted).toFixed(1)}`
    )
    .join(" ");

  const firstTestIdx = data.findIndex((d) => d.dataset_split === "test");
  const splitX =
    firstTestIdx > 0
      ? (xFor(firstTestIdx - 1) + xFor(firstTestIdx)) / 2
      : null;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: maxVal * t,
    y: padT + plotH - t * plotH,
  }));

  const defaultIdx =
    selectedMonth != null
      ? Math.max(
          0,
          data.findIndex((d) => d.month.slice(0, 7) === selectedMonth.slice(0, 7))
        )
      : Math.max(0, data.length - 2);
  const activeIdx = hoveredIdx !== null ? hoveredIdx : defaultIdx;
  const active = data[activeIdx] ?? data[0];
  const residual = active.predicted - active.actual;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#10172A]/85 px-3.5 py-2.5 text-xs border border-[rgba(241,244,251,0.1)]">
        <div className="flex items-center gap-2">
          <span className="font-display font-semibold text-[#F1F4FB] tabular-nums">
            {active.month.slice(0, 7)}
          </span>
          <span
            className={`rounded px-1.5 py-0.5 text-[11px] font-medium uppercase ${
              active.dataset_split === "test"
                ? "bg-[#537CFF]/20 text-[#9FB8FF]"
                : "bg-[#202B45] text-[#A3ADC2]"
            }`}
          >
            {active.dataset_split === "test" ? "held-out test" : "train"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-[#A3ADC2]">
            <span
              className="h-0.5 w-3.5 bg-[#C8F65D]"
              aria-hidden="true"
            />
            Observed:{" "}
            <strong className="text-[#F1F4FB]">{formatBRL(active.actual)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#A3ADC2]">
            <span
              className="h-0.5 w-3.5 border-b-2 border-dashed border-[#537CFF]"
              aria-hidden="true"
            />
            Predicted:{" "}
            <strong className="text-[#9FB8FF]">
              {formatBRL(active.predicted)}
            </strong>
          </span>
          <span className="text-[#A3ADC2]">
            Residual:{" "}
            <strong
              className={
                Math.abs(residual) > 100_000
                  ? "text-[#FF9275]"
                  : "text-[#F1F4FB]"
              }
            >
              {residual >= 0 ? "+" : ""}
              {formatBRL(residual)}
            </strong>
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible select-none"
        role="img"
        aria-label="Random Forest observed versus predicted monthly revenue"
      >
        <title>Observed vs Predicted Monthly Revenue</title>

        {splitX !== null && (
          <g>
            <rect
              x={splitX}
              y={padT}
              width={width - padR - splitX}
              height={plotH}
              fill="rgba(83, 124, 255, 0.1)"
            />
            <line
              x1={splitX}
              x2={splitX}
              y1={padT}
              y2={padT + plotH}
              stroke="#537CFF"
              strokeDasharray="4 4"
            />
            <text
              x={splitX + 8}
              y={padT + 14}
              fontSize="10.5"
              fontWeight="600"
              fill="#9FB8FF"
            >
              Held-out Test Window (20%)
            </text>
          </g>
        )}

        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padL}
              x2={width - padR}
              y1={tick.y}
              y2={tick.y}
              stroke="rgba(241,244,251,0.08)"
              strokeDasharray={idx === 0 ? undefined : "3 3"}
            />
            <text
              x={padL - 8}
              y={tick.y + 4}
              textAnchor="end"
              fontSize="11"
              fill="#A3ADC2"
              className="tabular-nums"
            >
              {tick.val >= 1_000_000
                ? `${(tick.val / 1_000_000).toFixed(1)}M`
                : `${Math.round(tick.val / 1_000)}K`}
            </text>
          </g>
        ))}

        {/* Solid line: Observed */}
        <path
          d={actualPath}
          fill="none"
          stroke="#C8F65D"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Dashed line: Model Prediction */}
        <path
          d={predPath}
          fill="none"
          stroke="#537CFF"
          strokeWidth="2.2"
          strokeDasharray="6 4"
          strokeLinejoin="round"
        />

        {data.map((d, i) => {
          const cx = xFor(i);
          const showLabel = i % 3 === 0 || i === data.length - 1;
          const isActive = activeIdx === i;
          const isIncompleteCutoff = d.month.startsWith("2018-09");
          return (
            <g key={d.month}>
              {showLabel && (
                <text
                  x={cx}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill={isIncompleteCutoff ? "#FF9275" : "#A3ADC2"}
                  className="tabular-nums"
                >
                  {d.month.slice(2, 7)}
                </text>
              )}
              <circle
                cx={cx}
                cy={yFor(d.actual)}
                r={isActive ? 5.5 : 3.2}
                fill={isIncompleteCutoff ? "#FF9275" : "#C8F65D"}
                onMouseEnter={() => setHoveredIdx(i)}
                onFocus={() => setHoveredIdx(i)}
                onClick={() => onSelectMonth?.(d.month.slice(0, 7))}
                tabIndex={0}
                className="cursor-pointer"
                aria-label={`${d.month.slice(0, 7)} observed: ${formatBRL(d.actual)}, predicted: ${formatBRL(d.predicted)}`}
              />
              <circle
                cx={cx}
                cy={yFor(d.predicted)}
                r={isActive ? 5 : 3}
                fill="#537CFF"
                onMouseEnter={() => setHoveredIdx(i)}
                onClick={() => onSelectMonth?.(d.month.slice(0, 7))}
                className="cursor-pointer"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
