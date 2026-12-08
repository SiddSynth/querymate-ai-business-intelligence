"use client";

import { useMemo, useState } from "react";
import { CircleDot, GitBranch, Lightbulb, Table as TableIcon } from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/types";
import { DataTable } from "./DataTable";
import { formatBRL, formatNumber } from "./formatters";

const SEGMENT_COLORS: Record<string, string> = {
  Champions: "#C8F65D",
  "Loyal Customers": "#537CFF",
  "New Customers": "#67E8F9",
  "At Risk": "#FF9275",
  Others: "#94A3B8",
};

const SEGMENT_PLAYBOOK: Record<string, string> = {
  Champions:
    "Recent, highest-spend, highest-frequency buyers. Prioritize early-access product drops and referral perks.",
  "Loyal Customers":
    "Consistent repeat buyers across categories. Test complementary cross-category bundles to lift order value.",
  "New Customers":
    "First-time recent buyers (~96 days average recency). Trigger 30-day second-purchase onboarding incentives.",
  "At Risk":
    "Historically strong spenders who have not purchased in ~400 days. Candidate for targeted win-back reactivation.",
  Others:
    "Low-frequency, older one-time purchasers. Keep in low-cost seasonal remarketing cohorts.",
};

// Fixed geometric layout centers inside 640x360 viewBox; radii scaled by sqrt(customers) so area is proportional to customer count
const BUBBLE_CENTERS: Record<string, { cx: number; cy: number }> = {
  Champions: { cx: 165, cy: 118 },
  "Loyal Customers": { cx: 345, cy: 108 },
  "New Customers": { cx: 495, cy: 138 },
  "At Risk": { cx: 215, cy: 256 },
  Others: { cx: 425, cy: 254 },
};

export function SegmentGalaxy({
  data,
  onLaunchInvestigation,
}: {
  data: AnalyticsSnapshot;
  onLaunchInvestigation: (question: string, reason?: string) => void;
}) {
  const [selectedSegment, setSelectedSegment] = useState<string>(
    data.rfmSegments[0]?.segment ?? "At Risk"
  );
  const [viewMode, setViewMode] = useState<"galaxy" | "table">("galaxy");

  const totalCustomers = useMemo(
    () => data.rfmSegments.reduce((sum, s) => sum + s.customers, 0),
    [data.rfmSegments]
  );
  const totalRevenue = useMemo(
    () => data.rfmSegments.reduce((sum, s) => sum + s.totalRevenue, 0),
    [data.rfmSegments]
  );

  const maxCustomers = useMemo(
    () => Math.max(...data.rfmSegments.map((s) => s.customers), 1),
    [data.rfmSegments]
  );

  const bubbles = useMemo(() => {
    const MAX_RADIUS = 72;
    return data.rfmSegments.map((seg, i) => {
      // Scale circle AREA proportionally to customer count: r = MAX_RADIUS * sqrt(count / maxCount)
      const r = MAX_RADIUS * Math.sqrt(seg.customers / maxCustomers);
      const pos = BUBBLE_CENTERS[seg.segment] ?? {
        cx: 120 + i * 110,
        cy: 180,
      };
      return {
        ...seg,
        r,
        cx: pos.cx,
        cy: pos.cy,
        color: SEGMENT_COLORS[seg.segment] ?? "#537CFF",
        customerShare: (seg.customers / totalCustomers) * 100,
        revenueShare: (seg.totalRevenue / totalRevenue) * 100,
      };
    });
  }, [data.rfmSegments, maxCustomers, totalCustomers, totalRevenue]);

  const active =
    bubbles.find((b) => b.segment === selectedSegment) ?? bubbles[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F1F4FB]">
            The Segment Galaxy — RFM Customer Cohorts
          </h2>
          <p className="text-xs text-[#A3ADC2] mt-0.5">
            {formatNumber(totalCustomers)} unique Olist customers segmented by
            Recency, Frequency, and Monetary quintiles.
          </p>
        </div>

        <div
          role="group"
          aria-label="Customer segment view mode"
          className="inline-flex rounded-lg border border-[rgba(241,244,251,0.14)] bg-[#182137] p-0.5"
        >
          <button
            type="button"
            aria-pressed={viewMode === "galaxy"}
            onClick={() => setViewMode("galaxy")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === "galaxy"
                ? "bg-[#202B45] text-[#C8F65D]"
                : "text-[#A3ADC2] hover:text-[#F1F4FB]"
            }`}
          >
            <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Aggregate Bubbles</span>
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "table"}
            onClick={() => setViewMode("table")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
              viewMode === "table"
                ? "bg-[#202B45] text-[#C8F65D]"
                : "text-[#A3ADC2] hover:text-[#F1F4FB]"
            }`}
          >
            <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Metrics Table</span>
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 items-start">
        {/* Left: Area-Proportional Aggregate Cluster OR Accessible Table */}
        <section className="lg:col-span-7 rounded-2xl border border-[rgba(241,244,251,0.12)] bg-[#182137] p-5 space-y-4 qm-panel-region">
          {viewMode === "galaxy" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A3ADC2]">
                <span>
                  Aggregate size comparison: circle{" "}
                  <strong className="text-[#F1F4FB]">area</strong> is
                  proportional to customer count.
                </span>
                <span>Select a segment to inspect</span>
              </div>

              <div className="qm-canvas-grid rounded-xl border border-[rgba(241,244,251,0.1)] p-2">
                <svg
                  viewBox="0 0 640 360"
                  className="w-full h-auto select-none"
                  role="img"
                  aria-label="Aggregate RFM customer segment bubble comparison sized by customer count"
                >
                  <title>Aggregate RFM Segment Size Comparison</title>
                  {bubbles.map((b) => {
                    const isSelected = b.segment === active?.segment;
                    return (
                      <g
                        key={b.segment}
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        aria-label={`${b.segment}: ${formatNumber(
                          b.customers
                        )} customers (${b.customerShare.toFixed(1)}%)`}
                        onClick={() => setSelectedSegment(b.segment)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedSegment(b.segment);
                          }
                        }}
                        className="cursor-pointer focus:outline-none"
                      >
                        {isSelected && (
                          <circle
                            cx={b.cx}
                            cy={b.cy}
                            r={b.r + 7}
                            fill="none"
                            stroke="#F1F4FB"
                            strokeWidth="2"
                            strokeDasharray="4 3"
                          />
                        )}
                        <circle
                          cx={b.cx}
                          cy={b.cy}
                          r={b.r}
                          fill={b.color}
                          fillOpacity={isSelected ? 0.28 : 0.16}
                          stroke={b.color}
                          strokeWidth={isSelected ? 2.5 : 1.6}
                        />
                        <text
                          x={b.cx}
                          y={b.cy - 6}
                          textAnchor="middle"
                          fontSize="12.5"
                          fontWeight="700"
                          fill="#F1F4FB"
                        >
                          {b.segment}
                        </text>
                        <text
                          x={b.cx}
                          y={b.cy + 12}
                          textAnchor="middle"
                          fontSize="11.5"
                          fontWeight="600"
                          fill={b.color}
                          className="tabular-nums"
                        >
                          {formatNumber(b.customers)}
                        </text>
                        <text
                          x={b.cx}
                          y={b.cy + 27}
                          textAnchor="middle"
                          fontSize="10.5"
                          fill="#A3ADC2"
                          className="tabular-nums"
                        >
                          {b.customerShare.toFixed(1)}%
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Consistent color legend */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                {bubbles.map((b) => (
                  <button
                    key={b.segment}
                    type="button"
                    onClick={() => setSelectedSegment(b.segment)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 cursor-pointer transition-colors ${
                      b.segment === active?.segment
                        ? "border-[#F1F4FB]/50 bg-[#202B45] text-[#F1F4FB]"
                        : "border-[rgba(241,244,251,0.1)] bg-[#10172A] text-[#A3ADC2] hover:text-[#F1F4FB]"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: b.color }}
                      aria-hidden="true"
                    />
                    <span>{b.segment}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <DataTable
              tableId="rfm-galaxy-table"
              caption="Observed RFM customer segment metrics and revenue contribution"
              columns={[
                "segment",
                "customers",
                "totalRevenue",
                "avgMonetary",
                "avgRecency",
                "avgFrequency",
              ]}
              rows={data.rfmSegments.map((s) => ({
                segment: s.segment,
                customers: s.customers,
                totalRevenue: s.totalRevenue,
                avgMonetary: s.avgMonetary,
                avgRecency: s.avgRecency,
                avgFrequency: s.avgFrequency,
              }))}
              onCellInspect={(_col, val) => setSelectedSegment(val)}
            />
          )}
        </section>

        {/* Right: Segment Inspector (Observed Data vs Suggested Actions) */}
        {active && (
          <aside className="lg:col-span-5 rounded-2xl border border-[rgba(241,244,251,0.12)] bg-[#182137] p-5 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[rgba(241,244,251,0.1)] pb-3.5">
              <div className="flex items-center gap-2.5">
                <span
                  className="h-3.5 w-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: active.color }}
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#F1F4FB]">
                    {active.segment}
                  </h3>
                  <p className="text-xs text-[#A3ADC2] tabular-nums">
                    {active.customerShare.toFixed(1)}% of customers ·{" "}
                    {active.revenueShare.toFixed(1)}% of revenue
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-[rgba(241,244,251,0.14)] bg-[#10172A] px-2.5 py-0.5 text-[11px] font-medium text-[#A3ADC2]">
                Observed Data
              </span>
            </div>

            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#10172A] p-3 border border-[rgba(241,244,251,0.08)]">
                <dt className="text-[11px] text-[#A3ADC2]">Customers</dt>
                <dd className="mt-1 font-display text-xl font-bold text-[#F1F4FB] tabular-nums">
                  {formatNumber(active.customers)}
                </dd>
              </div>
              <div className="rounded-xl bg-[#10172A] p-3 border border-[rgba(241,244,251,0.08)]">
                <dt className="text-[11px] text-[#A3ADC2]">
                  Revenue Contribution
                </dt>
                <dd
                  className="mt-1 font-display text-xl font-bold tabular-nums"
                  style={{ color: active.color }}
                >
                  {formatBRL(active.totalRevenue, true)}
                </dd>
              </div>
              <div className="rounded-xl bg-[#10172A] p-3 border border-[rgba(241,244,251,0.08)]">
                <dt className="text-[11px] text-[#A3ADC2]">
                  Avg Spend (Monetary)
                </dt>
                <dd className="mt-1 font-display text-base font-semibold text-[#F1F4FB] tabular-nums">
                  {formatBRL(active.avgMonetary)}
                </dd>
              </div>
              <div className="rounded-xl bg-[#10172A] p-3 border border-[rgba(241,244,251,0.08)]">
                <dt className="text-[11px] text-[#A3ADC2]">
                  Avg Recency / Freq
                </dt>
                <dd className="mt-1 font-display text-base font-semibold text-[#F1F4FB] tabular-nums">
                  {active.avgRecency.toFixed(0)}d · {active.avgFrequency.toFixed(2)}x
                </dd>
              </div>
            </dl>

            {/* Suggested Business Action (clearly distinguished from observed data) */}
            <div className="rounded-xl border border-[#537CFF]/35 bg-[#10172A] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9FB8FF]">
                  <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Suggested Retention Action</span>
                </span>
                <span className="text-[10px] uppercase tracking-wider text-[#A3ADC2]">
                  Recommendation
                </span>
              </div>
              <p className="text-xs text-[#A3ADC2] leading-relaxed">
                {SEGMENT_PLAYBOOK[active.segment] ??
                  "Monitor purchasing cadence and tailor seasonal offers."}
              </p>
            </div>

            {/* Supported Investigations */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A3ADC2] flex items-center gap-1.5">
                <GitBranch className="h-3.5 w-3.5 text-[#C8F65D]" aria-hidden="true" />
                <span>Investigate {active.segment} in Discovery Canvas</span>
              </p>
              <div className="flex flex-col gap-2">
                {[
                  `Top product categories purchased by ${active.segment}`,
                  `Top states for ${active.segment} customers`,
                  `Top 10 spending customers in ${active.segment}`,
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() =>
                      onLaunchInvestigation(
                        q,
                        `Segment Galaxy: ${active.segment}`
                      )
                    }
                    className="rounded-xl border border-dashed border-[rgba(83,124,255,0.5)] bg-[#10172A] px-3 py-2 text-left text-xs text-[#F1F4FB] hover:border-[#C8F65D] hover:text-[#C8F65D] transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
