"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, GitBranch, MapPin, Package, TrendingUp } from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/types";
import { HorizontalBarChart, TrendAreaChart } from "./Charts";
import { formatBRL, formatNumber } from "./formatters";

const BRAZIL_REGION_BY_UF: Record<string, string> = {
  SP: "Southeast",
  RJ: "Southeast",
  MG: "Southeast",
  ES: "Southeast",
  RS: "South",
  PR: "South",
  SC: "South",
  BA: "Northeast",
  PE: "Northeast",
  CE: "Northeast",
  MA: "Northeast",
  PB: "Northeast",
  RN: "Northeast",
  PI: "Northeast",
  AL: "Northeast",
  SE: "Northeast",
  DF: "Center-West",
  GO: "Center-West",
  MT: "Center-West",
  MS: "Center-West",
  PA: "North",
  AM: "North",
  TO: "North",
  RO: "North",
  AC: "North",
  AP: "North",
  RR: "North",
};

export function MarketOverview({
  data,
  onLaunchInvestigation,
}: {
  data: AnalyticsSnapshot;
  onLaunchInvestigation: (question: string, reason?: string) => void;
}) {
  const [selectedMonth, setSelectedMonth] = useState<string | null>("2017-11");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [showAllStates, setShowAllStates] = useState(false);

  const statesList = data.allStates?.length ? data.allStates : data.topStates;

  const regionalSummary = useMemo(() => {
    const totals = new Map<string, { revenue: number; orders: number }>();
    for (const s of statesList) {
      const region = BRAZIL_REGION_BY_UF[s.state] ?? "Other";
      const cur = totals.get(region) ?? { revenue: 0, orders: 0 };
      cur.revenue += s.revenue;
      cur.orders += s.orders;
      totals.set(region, cur);
    }
    return Array.from(totals.entries())
      .map(([region, v]) => ({
        region,
        revenue: v.revenue,
        orders: v.orders,
        sharePct: (v.revenue / data.kpis.totalRevenue) * 100,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [statesList, data.kpis.totalRevenue]);

  const peakMonth = useMemo(() => {
    return [...data.monthlyTrend].sort((a, b) => b.revenue - a.revenue)[0];
  }, [data.monthlyTrend]);

  const displayedStates = showAllStates ? statesList : statesList.slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Asymmetric Hero: Dominant Revenue Trajectory + Analytical Ledger */}
      <div className="grid gap-5 lg:grid-cols-12 items-stretch">
        <section className="lg:col-span-8 rounded-2xl border border-[rgba(241,244,251,0.12)] bg-[#182137] p-5 space-y-4 qm-panel-region">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F1F4FB] flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#537CFF]" aria-hidden="true" />
                <span>Historical Marketplace Revenue (2016–2018)</span>
              </h2>
              <p className="text-xs text-[#A3ADC2] mt-0.5">
                22-month Olist Brazil transaction history. Peak observed in{" "}
                <strong className="text-[#C8F65D]">{peakMonth.month}</strong> (
                {formatBRL(peakMonth.revenue)}); Sep 2018 ends on Sep 3.
              </p>
            </div>
            {selectedMonth && (
              <button
                type="button"
                onClick={() =>
                  onLaunchInvestigation(
                    `Top product categories in ${selectedMonth}`,
                    `From Market Overview (${selectedMonth})`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#537CFF]/50 bg-[#537CFF]/15 px-3 py-1.5 text-xs font-medium text-[#F1F4FB] hover:border-[#C8F65D] hover:text-[#C8F65D] cursor-pointer"
              >
                <GitBranch className="h-3.5 w-3.5 text-[#C8F65D]" aria-hidden="true" />
                <span>Investigate {selectedMonth}</span>
              </button>
            )}
          </div>

          <TrendAreaChart
            data={data.monthlyTrend}
            selectedMonth={selectedMonth}
            onSelectMonth={(m) => setSelectedMonth(m)}
          />
        </section>

        {/* Analytical Ledger (replaces 4 identical top cards) */}
        <aside className="lg:col-span-4 rounded-2xl border border-[rgba(241,244,251,0.12)] bg-[#182137] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="border-b border-[rgba(241,244,251,0.1)] pb-3.5">
              <p className="text-xs font-medium text-[#A3ADC2]">
                Cumulative Historical Revenue
              </p>
              <p className="mt-1 font-display text-3xl font-bold tracking-tight text-[#C8F65D] tabular-nums">
                {formatBRL(data.kpis.totalRevenue)}
              </p>
              <p className="mt-1 text-xs text-[#A3ADC2] tabular-nums">
                {data.kpis.dateRange.start} to {data.kpis.dateRange.end}
              </p>
            </div>

            <dl className="divide-y divide-[rgba(241,244,251,0.08)] text-sm">
              <div className="py-2.5 flex items-baseline justify-between gap-3">
                <dt className="text-xs text-[#A3ADC2]">Distinct Orders</dt>
                <dd className="font-display text-lg font-semibold text-[#F1F4FB] tabular-nums">
                  {formatNumber(data.kpis.totalOrders)}
                  <span className="ml-1.5 text-[11px] font-normal text-[#A3ADC2]">
                    ({formatNumber(data.kpis.totalItems)} items)
                  </span>
                </dd>
              </div>
              <div className="py-2.5 flex items-baseline justify-between gap-3">
                <dt className="text-xs text-[#A3ADC2]">Unique Customers</dt>
                <dd className="font-display text-lg font-semibold text-[#F1F4FB] tabular-nums">
                  {formatNumber(data.kpis.totalCustomers)}
                </dd>
              </div>
              <div className="py-2.5 flex items-baseline justify-between gap-3">
                <dt className="text-xs text-[#A3ADC2]">Average Order Value</dt>
                <dd className="font-display text-lg font-semibold text-[#537CFF] tabular-nums text-right">
                  {formatBRL(data.kpis.avgOrderValue)}
                  <span className="ml-1.5 text-[11px] font-normal text-[#A3ADC2] whitespace-nowrap">
                    ({formatBRL(data.kpis.avgItemValue)}/item)
                  </span>
                </dd>
              </div>
              <div className="py-2.5 flex items-baseline justify-between gap-3">
                <dt className="text-xs text-[#A3ADC2]">Coverage</dt>
                <dd className="text-xs font-medium text-[#F1F4FB] tabular-nums">
                  {data.kpis.categoriesCount} categories · {data.kpis.statesCount}{" "}
                  states
                </dd>
              </div>
            </dl>
          </div>

          <button
            type="button"
            onClick={() =>
              onLaunchInvestigation(
                "Order status breakdown",
                "From Market Overview ledger"
              )
            }
            className="w-full inline-flex items-center justify-between rounded-xl border border-[rgba(241,244,251,0.14)] bg-[#10172A] px-3.5 py-2.5 text-xs font-medium text-[#F1F4FB] hover:border-[#C8F65D] hover:text-[#C8F65D] cursor-pointer"
          >
            <span>Inspect order status &amp; cancellations in Canvas</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </aside>
      </div>

      {/* Category Composition & Ranked Brazilian State Comparison */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <section className="lg:col-span-6 rounded-2xl border border-[rgba(241,244,251,0.12)] bg-[#182137] p-5 space-y-4 qm-panel-region">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F1F4FB] flex items-center gap-2">
                <Package className="h-4 w-4 text-[#C8F65D]" aria-hidden="true" />
                <span>Top Product Categories</span>
              </h2>
              <p className="text-xs text-[#A3ADC2] mt-0.5">
                Top 12 of {data.kpis.categoriesCount} categories · Select a bar to
                explore it in the Canvas
              </p>
            </div>
          </div>

          <HorizontalBarChart
            accentColor="#537CFF"
            selectedLabel={selectedCategory}
            onSelectBar={(cat) => setSelectedCategory(cat)}
            items={data.topCategories.slice(0, 12).map((c) => ({
              label: c.category,
              value: c.revenue,
              sublabel: `${formatNumber(c.orders)} orders`,
            }))}
          />

          {selectedCategory && (
            <div className="rounded-xl border border-[#C8F65D]/40 bg-[#10172A] p-3 space-y-2">
              <p className="text-xs text-[#F1F4FB]">
                Branch on{" "}
                <strong className="text-[#C8F65D]">{selectedCategory}</strong>:
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onLaunchInvestigation(
                      `Monthly revenue trend for ${selectedCategory}`,
                      `Category drill-down: ${selectedCategory}`
                    )
                  }
                  className="rounded-lg border border-[rgba(241,244,251,0.16)] bg-[#182137] px-2.5 py-1 text-xs text-[#F1F4FB] hover:border-[#C8F65D] cursor-pointer"
                >
                  Monthly trend
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onLaunchInvestigation(
                      `Top states for ${selectedCategory}`,
                      `Category drill-down: ${selectedCategory}`
                    )
                  }
                  className="rounded-lg border border-[rgba(241,244,251,0.16)] bg-[#182137] px-2.5 py-1 text-xs text-[#F1F4FB] hover:border-[#C8F65D] cursor-pointer"
                >
                  Top states
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onLaunchInvestigation(
                      `Average price and freight for ${selectedCategory}`,
                      `Category drill-down: ${selectedCategory}`
                    )
                  }
                  className="rounded-lg border border-[rgba(241,244,251,0.16)] bg-[#182137] px-2.5 py-1 text-xs text-[#F1F4FB] hover:border-[#C8F65D] cursor-pointer"
                >
                  Price &amp; freight
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Ranked Geographic Comparison + Macro-Regions */}
        <section className="lg:col-span-6 rounded-2xl border border-[rgba(241,244,251,0.12)] bg-[#182137] p-5 space-y-4 qm-panel-region">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[#F1F4FB] flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#FF9275]" aria-hidden="true" />
                <span>Geographic Distribution by State</span>
              </h2>
              <p className="text-xs text-[#A3ADC2] mt-0.5">
                Ranked comparison across {statesList.length} Brazilian states ·
                Click any state to branch
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAllStates((v) => !v)}
              className="rounded-lg border border-[rgba(241,244,251,0.14)] bg-[#10172A] px-2.5 py-1 text-xs font-medium text-[#A3ADC2] hover:text-[#F1F4FB] cursor-pointer"
            >
              {showAllStates ? "Show top 10" : `Show all ${statesList.length}`}
            </button>
          </div>

          {/* Macro-region concentration bar */}
          <div className="rounded-xl border border-[rgba(241,244,251,0.08)] bg-[#10172A] p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#A3ADC2]">
              <span>Regional revenue share</span>
              <span className="tabular-nums">
                Southeast accounts for{" "}
                {regionalSummary[0]?.sharePct.toFixed(1)}%
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {regionalSummary.map((r) => (
                <div
                  key={r.region}
                  className="rounded-lg bg-[#182137] px-2.5 py-1.5 border border-[rgba(241,244,251,0.06)]"
                >
                  <p className="text-[10px] text-[#A3ADC2]">{r.region}</p>
                  <p className="font-display text-xs font-bold text-[#F1F4FB] tabular-nums">
                    {r.sharePct.toFixed(1)}%
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="max-h-[420px] overflow-y-auto pr-1">
            <HorizontalBarChart
              accentColor="#FF9275"
              selectedLabel={selectedState}
              onSelectBar={(uf) => setSelectedState(uf)}
              items={displayedStates.map((s) => ({
                label: s.state,
                value: s.revenue,
                sublabel: `${((s.revenue / data.kpis.totalRevenue) * 100).toFixed(
                  1
                )}% · ${formatNumber(s.customers)} cust`,
              }))}
            />
          </div>

          {selectedState && (
            <div className="rounded-xl border border-[#FF9275]/40 bg-[#10172A] p-3 space-y-2">
              <p className="text-xs text-[#F1F4FB]">
                Branch on state{" "}
                <strong className="text-[#C8F65D]">{selectedState}</strong>:
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onLaunchInvestigation(
                      `Top product categories in ${selectedState}`,
                      `State drill-down: ${selectedState}`
                    )
                  }
                  className="rounded-lg border border-[rgba(241,244,251,0.16)] bg-[#182137] px-2.5 py-1 text-xs text-[#F1F4FB] hover:border-[#C8F65D] cursor-pointer"
                >
                  Top categories in {selectedState}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onLaunchInvestigation(
                      `Top cities in ${selectedState} by revenue`,
                      `State drill-down: ${selectedState}`
                    )
                  }
                  className="rounded-lg border border-[rgba(241,244,251,0.16)] bg-[#182137] px-2.5 py-1 text-xs text-[#F1F4FB] hover:border-[#C8F65D] cursor-pointer"
                >
                  Top cities in {selectedState}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onLaunchInvestigation(
                      `Monthly revenue trend in ${selectedState}`,
                      `State drill-down: ${selectedState}`
                    )
                  }
                  className="rounded-lg border border-[rgba(241,244,251,0.16)] bg-[#182137] px-2.5 py-1 text-xs text-[#F1F4FB] hover:border-[#C8F65D] cursor-pointer"
                >
                  Monthly trend in {selectedState}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
