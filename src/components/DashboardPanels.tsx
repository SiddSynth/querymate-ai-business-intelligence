"use client";

import {
  ForecastDualLineChart,
  HorizontalBarChart,
  TrendAreaChart,
  type ForecastPoint,
  type MonthlyPoint,
} from "./Charts";
import { DataTable } from "./DataTable";
import { formatBRL, formatNumber } from "./formatters";

export interface AnalyticsSnapshot {
  kpis: {
    totalRevenue: number;
    totalOrders: number;
    totalCustomers: number;
    totalItems: number;
    avgOrderValue: number;
    avgItemValue: number;
    categoriesCount: number;
    statesCount: number;
    dateRange: { start: string; end: string };
  };
  monthlyTrend: MonthlyPoint[];
  topCategories: {
    category: string;
    revenue: number;
    orders: number;
    items: number;
  }[];
  topStates: {
    state: string;
    revenue: number;
    orders: number;
    customers: number;
  }[];
  rfmSegments: {
    segment: string;
    customers: number;
    avgRecency: number;
    avgFrequency: number;
    avgMonetary: number;
    totalRevenue: number;
  }[];
  forecast: {
    metrics: {
      mae: number;
      r2: number;
      maeCompleteMonths: number;
      trainCount: number;
      testCount: number;
      model: string;
    };
    series: ForecastPoint[];
    featureImportance: { feature: string; importance: number }[];
  };
}

const SEGMENT_PLAYBOOK: Record<string, string> = {
  Champions:
    "Recent, frequent, high-spend buyers. Reward with early-access drops and referral incentives.",
  "Loyal Customers":
    "Consistent repeat buyers. Upsell complementary bundles to lift average order value.",
  "New Customers":
    "First-time recent buyers. Trigger 30-day onboarding offers to drive second purchase.",
  "At Risk":
    "Previously active buyers with high spend but long recency (~400 days). Prioritize win-back discounts.",
  Others:
    "Low-frequency, older one-time purchasers. Include in low-cost seasonal remarketing.",
};

export function OverviewPanel({ data }: { data: AnalyticsSnapshot }) {
  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <dl className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-medium text-slate-500">Total Revenue</dt>
          <dd className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {formatBRL(data.kpis.totalRevenue)}
          </dd>
          <dd className="mt-1 text-xs text-slate-500 tabular-nums">
            {data.kpis.dateRange.start} to {data.kpis.dateRange.end}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-medium text-slate-500">
            Distinct Orders
          </dt>
          <dd className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {formatNumber(data.kpis.totalOrders)}
          </dd>
          <dd className="mt-1 text-xs text-slate-500 tabular-nums">
            {formatNumber(data.kpis.totalItems)} line items analyzed
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-medium text-slate-500">
            Unique Customers
          </dt>
          <dd className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {formatNumber(data.kpis.totalCustomers)}
          </dd>
          <dd className="mt-1 text-xs text-slate-500 tabular-nums">
            Across {data.kpis.statesCount} Brazilian states
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-medium text-slate-500">
            Average Order Value
          </dt>
          <dd className="mt-1 text-2xl font-bold text-teal-800 tabular-nums">
            {formatBRL(data.kpis.avgOrderValue)}
          </dd>
          <dd className="mt-1 text-xs text-slate-500 tabular-nums">
            {formatBRL(data.kpis.avgItemValue)} per line item
          </dd>
        </div>
      </dl>

      {/* Monthly Trend */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 qm-panel-region">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Monthly Revenue Trend
          </h2>
          <p className="text-xs text-slate-500">
            Hover any point to inspect monthly revenue, order volume, and AOV
          </p>
        </div>
        <TrendAreaChart data={data.monthlyTrend} />
      </section>

      {/* Top Categories & Top States */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 qm-panel-region">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Top 10 Product Categories
            </h2>
            <span className="text-xs text-slate-500">
              {data.kpis.categoriesCount} total categories
            </span>
          </div>
          <HorizontalBarChart
            items={data.topCategories.slice(0, 10).map((c) => ({
              label: c.category,
              value: c.revenue,
              sublabel: `${formatNumber(c.orders)} orders`,
            }))}
          />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 qm-panel-region">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Top 10 States by Revenue
            </h2>
            <span className="text-xs text-slate-500">
              SP accounts for ~39.5% of revenue
            </span>
          </div>
          <HorizontalBarChart
            accentColor="#2563eb"
            items={data.topStates.slice(0, 10).map((s) => ({
              label: s.state,
              value: s.revenue,
              sublabel: `${formatNumber(s.customers)} customers`,
            }))}
          />
        </section>
      </div>
    </div>
  );
}

export function RfmPanel({ data }: { data: AnalyticsSnapshot }) {
  const totalCust = data.rfmSegments.reduce((s, r) => s + r.customers, 0);
  const totalRev = data.rfmSegments.reduce((s, r) => s + r.totalRevenue, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 qm-panel-region">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Revenue by RFM Segment
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {formatNumber(totalCust)} customers segmented by Recency,
              Frequency, and Monetary quintiles
            </p>
          </div>
          <HorizontalBarChart
            items={data.rfmSegments.map((s) => ({
              label: s.segment,
              value: s.totalRevenue,
              sublabel: `${((s.totalRevenue / totalRev) * 100).toFixed(1)}%`,
            }))}
          />
        </section>

        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 qm-panel-region">
          <h2 className="text-base font-semibold text-slate-900">
            Segment Metrics Breakdown
          </h2>
          <DataTable
            tableId="rfm-summary-table"
            caption="RFM customer segmentation metrics and revenue contribution"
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
          />
        </section>
      </div>

      {/* Actionable Playbook */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 qm-panel-region">
        <h2 className="text-base font-semibold text-slate-900">
          Recommended Retention Actions by Segment
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {data.rfmSegments.map((s) => (
            <div
              key={s.segment}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900">
                  {s.segment}
                </h3>
                <span className="text-[11px] font-medium text-teal-800 tabular-nums">
                  {((s.customers / totalCust) * 100).toFixed(1)}%
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {SEGMENT_PLAYBOOK[s.segment] ||
                  "Monitor purchasing cadence and tailor promotional offers."}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ForecastingPanel({ data }: { data: AnalyticsSnapshot }) {
  const { metrics, series, featureImportance } = data.forecast;

  return (
    <div className="space-y-6">
      <dl className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-medium text-slate-500">Model</dt>
          <dd className="mt-1 text-sm font-bold text-slate-900">
            Random Forest Regressor
          </dd>
          <dd className="mt-1 text-xs text-slate-500">
            300 trees · {metrics.trainCount} train / {metrics.testCount} test
            months
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-medium text-slate-500">
            Test MAE (All 5 Test Months)
          </dt>
          <dd className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {formatBRL(metrics.mae)}
          </dd>
          <dd className="mt-1 text-xs text-slate-500">
            Includes partial Sep 2018 month
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-medium text-slate-500">
            Test MAE (Complete Months)
          </dt>
          <dd className="mt-1 text-2xl font-bold text-teal-800 tabular-nums">
            {formatBRL(metrics.maeCompleteMonths)}
          </dd>
          <dd className="mt-1 text-xs text-slate-500">
            May–Aug 2018 (~5.5% error)
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <dt className="text-xs font-medium text-slate-500">
            Holdout R² Score
          </dt>
          <dd className="mt-1 text-2xl font-bold text-blue-700 tabular-nums">
            {metrics.r2.toFixed(3)}
          </dd>
          <dd className="mt-1 text-xs text-slate-500">
            Affected by Sep 2018 cutoff (R$ 166.46)
          </dd>
        </div>
      </dl>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 qm-panel-region">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Actual vs. Predicted Monthly Revenue
            </h2>
            <p className="text-xs text-slate-500">
              Chronological 80/20 split using lag & rolling mean features
            </p>
          </div>
          <ForecastDualLineChart data={series} />
        </section>

        <section className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 qm-panel-region">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Feature Importance
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Relative Random Forest Gini importance
            </p>
          </div>
          <HorizontalBarChart
            isCurrency={false}
            accentColor="#2563eb"
            items={featureImportance.map((f) => ({
              label: f.feature,
              value: Number((f.importance * 100).toFixed(1)),
              sublabel: "%",
            }))}
          />
        </section>
      </div>
    </div>
  );
}
