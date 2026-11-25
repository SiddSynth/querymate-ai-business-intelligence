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
  accentColor = "#0f766e",
  emptyMessage = "No chartable rows.",
}: {
  items: HorizontalBarItem[];
  isCurrency?: boolean;
  accentColor?: string;
  emptyMessage?: string;
}) {
  if (!items.length) {
    return (
      <p className="py-8 text-center text-sm text-slate-500">{emptyMessage}</p>
    );
  }

  const maxVal = Math.max(...items.map((d) => Math.abs(d.value)), 1);

  return (
    <ul className="space-y-2.5" aria-label="Bar chart breakdown">
      {items.map((item) => {
        const pct = Math.max(2, (Math.abs(item.value) / maxVal) * 100);
        const displayVal = isCurrency
          ? formatBRL(item.value, Math.abs(item.value) >= 10000)
          : item.value.toLocaleString("en-US", { maximumFractionDigits: 3 });

        return (
          <li key={item.label} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span
                className="truncate font-medium text-slate-800"
                title={item.label}
              >
                {item.label}
              </span>
              <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                {displayVal}
                {item.sublabel ? (
                  <span className="ml-1.5 font-normal text-slate-500">
                    ({item.sublabel})
                  </span>
                ) : null}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full transition-[width] duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: accentColor,
                }}
              />
            </div>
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

export function TrendAreaChart({ data }: { data: MonthlyPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data.length) return null;

  const width = 760;
  const height = 270;
  const padL = 62;
  const padR = 20;
  const padT = 20;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxRev = Math.max(...data.map((d) => d.revenue), 1) * 1.1;
  const xFor = (i: number) =>
    padL + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
  const yFor = (v: number) => padT + plotH - (v / maxRev) * plotH;

  const linePath = data
    .map((d, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(d.revenue).toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L ${xFor(data.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xFor(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: maxRev * t,
    y: padT + plotH - t * plotH,
  }));

  const activePoint =
    hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 2] ?? data[0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3.5 py-2 text-xs border border-slate-200">
        <span className="font-semibold text-slate-900 tabular-nums">
          {activePoint.month}
        </span>
        <div className="flex flex-wrap items-center gap-4 text-slate-700 tabular-nums">
          <span>
            Revenue:{" "}
            <strong className="text-teal-800">
              {formatBRL(activePoint.revenue)}
            </strong>
          </span>
          <span>
            Orders: <strong>{formatNumber(activePoint.orders)}</strong>
          </span>
          <span>
            AOV: <strong>{formatBRL(activePoint.aov)}</strong>
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible select-none"
        role="img"
        aria-label="Monthly revenue trend chart from 2016 to 2018"
      >
        <title>Monthly Revenue Trend (BRL)</title>
        <defs>
          <linearGradient id="revAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f766e" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padL}
              x2={width - padR}
              y1={tick.y}
              y2={tick.y}
              stroke="#e2e8f0"
              strokeDasharray={idx === 0 ? undefined : "3 3"}
            />
            <text
              x={padL - 8}
              y={tick.y + 4}
              textAnchor="end"
              fontSize="11"
              fill="#64748b"
              className="tabular-nums"
            >
              {tick.val >= 1_000_000
                ? `${(tick.val / 1_000_000).toFixed(1)}M`
                : `${Math.round(tick.val / 1_000)}K`}
            </text>
          </g>
        ))}

        <path d={areaPath} fill="url(#revAreaGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="#0f766e"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {data.map((d, i) => {
          const cx = xFor(i);
          const cy = yFor(d.revenue);
          const isActive = hoveredIdx === i;
          const showLabel = i % 3 === 0 || i === data.length - 1;

          return (
            <g key={d.month}>
              {showLabel && (
                <text
                  x={cx}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill="#64748b"
                  className="tabular-nums"
                >
                  {d.month.slice(2)}
                </text>
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isActive ? 5.5 : 3.2}
                fill={isActive ? "#0f766e" : "#ffffff"}
                stroke="#0f766e"
                strokeWidth="2"
                className="cursor-pointer transition-all"
                onMouseEnter={() => setHoveredIdx(i)}
                onFocus={() => setHoveredIdx(i)}
                tabIndex={0}
                aria-label={`${d.month}: ${formatBRL(d.revenue)}, ${d.orders} orders`}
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
  dataset_split: string;
}

export function ForecastDualLineChart({ data }: { data: ForecastPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data.length) return null;

  const width = 760;
  const height = 285;
  const padL = 62;
  const padR = 20;
  const padT = 26;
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
  const splitX = firstTestIdx > 0 ? (xFor(firstTestIdx - 1) + xFor(firstTestIdx)) / 2 : null;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: maxVal * t,
    y: padT + plotH - t * plotH,
  }));

  const active =
    hoveredIdx !== null ? data[hoveredIdx] : data[data.length - 2] ?? data[0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3.5 py-2 text-xs border border-slate-200">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-900 tabular-nums">
            {active.month.slice(0, 7)}
          </span>
          <span
            className={`rounded px-1.5 py-0.5 text-[11px] font-medium uppercase ${
              active.dataset_split === "test"
                ? "bg-blue-100 text-blue-800"
                : "bg-slate-200 text-slate-700"
            }`}
          >
            {active.dataset_split}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-4 tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-700" aria-hidden="true" />
            Actual: <strong className="text-slate-900">{formatBRL(active.actual)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" aria-hidden="true" />
            Predicted:{" "}
            <strong className="text-blue-700">{formatBRL(active.predicted)}</strong>
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible select-none"
        role="img"
        aria-label="Random Forest Actual versus Predicted Monthly Revenue"
      >
        <title>Actual vs Predicted Monthly Revenue</title>

        {splitX !== null && (
          <g>
            <rect
              x={splitX}
              y={padT}
              width={width - padR - splitX}
              height={plotH}
              fill="#eff6ff"
              opacity="0.6"
            />
            <line
              x1={splitX}
              x2={splitX}
              y1={padT}
              y2={padT + plotH}
              stroke="#2563eb"
              strokeDasharray="4 4"
            />
            <text
              x={splitX + 6}
              y={padT + 14}
              fontSize="10.5"
              fontWeight="600"
              fill="#1d4ed8"
            >
              Holdout Test Window (20%)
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
              stroke="#e2e8f0"
              strokeDasharray={idx === 0 ? undefined : "3 3"}
            />
            <text
              x={padL - 8}
              y={tick.y + 4}
              textAnchor="end"
              fontSize="11"
              fill="#64748b"
              className="tabular-nums"
            >
              {tick.val >= 1_000_000
                ? `${(tick.val / 1_000_000).toFixed(1)}M`
                : `${Math.round(tick.val / 1_000)}K`}
            </text>
          </g>
        ))}

        <path
          d={actualPath}
          fill="none"
          stroke="#0f766e"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d={predPath}
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.2"
          strokeDasharray="6 4"
          strokeLinejoin="round"
        />

        {data.map((d, i) => {
          const cx = xFor(i);
          const showLabel = i % 3 === 0 || i === data.length - 1;
          const isActive = hoveredIdx === i;
          return (
            <g key={d.month}>
              {showLabel && (
                <text
                  x={cx}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize="10.5"
                  fill="#64748b"
                  className="tabular-nums"
                >
                  {d.month.slice(2, 7)}
                </text>
              )}
              <circle
                cx={cx}
                cy={yFor(d.actual)}
                r={isActive ? 5 : 3}
                fill="#0f766e"
                onMouseEnter={() => setHoveredIdx(i)}
                className="cursor-pointer"
              />
              <circle
                cx={cx}
                cy={yFor(d.predicted)}
                r={isActive ? 5 : 3}
                fill="#2563eb"
                onMouseEnter={() => setHoveredIdx(i)}
                className="cursor-pointer"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
