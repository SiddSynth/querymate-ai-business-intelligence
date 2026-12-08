"use client";

import { useState } from "react";
import { AlertCircle, GitBranch, LineChart, Sliders } from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/types";
import { ForecastDualLineChart, HorizontalBarChart } from "./Charts";
import { formatBRL } from "./formatters";

const FEATURE_NOTES: Record<string, string> = {
  lag_2: "Revenue from 2 months earlier",
  customers: "Monthly unique purchasing customers",
  orders: "Distinct orders placed in the month",
  rolling_mean_3: "3-month trailing average revenue",
  lag_1: "Previous month's revenue",
  purchase_year: "Calendar year (2016–2018)",
  purchase_month: "Month of year (1–12)",
  avg_order_value: "Average item sale value",
  quarter: "Calendar quarter (1–4)",
};

export function TimeHorizon({
  data,
  onLaunchInvestigation,
}: {
  data: AnalyticsSnapshot;
  onLaunchInvestigation: (question: string, reason?: string) => void;
}) {
  const { metrics, series, featureImportance } = data.forecast;
  const [selectedMonth, setSelectedMonth] = useState<string>("2018-08");

  const trainMonths = series.filter((s) => s.dataset_split === "train");
  const testMonths = series.filter((s) => s.dataset_split === "test");
  const trainRange = `${trainMonths[0]?.month.slice(0, 7) ?? "2016-12"} to ${
    trainMonths[trainMonths.length - 1]?.month.slice(0, 7) ?? "2018-04"
  }`;
  const testRange = `${testMonths[0]?.month.slice(0, 7) ?? "2018-05"} to ${
    testMonths[testMonths.length - 1]?.month.slice(0, 7) ?? "2018-09"
  }`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F1F4FB] flex items-center gap-2">
            <LineChart className="h-4 w-4 text-[#537CFF]" aria-hidden="true" />
            <span>The Time Horizon — Historical Forecast Evaluation</span>
          </h2>
          <p className="text-xs text-[#A3ADC2] mt-0.5 max-w-[78ch]">
            Chronological 80/20 backtest of a 300-tree Random Forest Regressor.
            Trained on{" "}
            <strong className="text-[#F1F4FB]">
              {metrics.trainCount} months ({trainRange})
            </strong>{" "}
            and evaluated on{" "}
            <strong className="text-[#F1F4FB]">
              {metrics.testCount} held-out months ({testRange})
            </strong>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onLaunchInvestigation(
              "Compare Random Forest actual vs predicted revenue in test months",
              "From Time Horizon model evaluation"
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#537CFF]/50 bg-[#537CFF]/15 px-3 py-1.5 text-xs font-medium text-[#F1F4FB] hover:border-[#C8F65D] hover:text-[#C8F65D] cursor-pointer"
        >
          <GitBranch className="h-3.5 w-3.5 text-[#C8F65D]" aria-hidden="true" />
          <span>Inspect test residuals in Canvas</span>
        </button>
      </div>

      {/* Main Chart + Plain-Language Evaluation Metrics */}
      <div className="grid gap-5 lg:grid-cols-12 items-start">
        <section className="lg:col-span-8 rounded-2xl border border-[rgba(241,244,251,0.12)] bg-[#182137] p-5 space-y-4 qm-panel-region">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-2 text-[#F1F4FB]">
                <span className="h-0.5 w-5 bg-[#C8F65D]" aria-hidden="true" />
                Observed Revenue (Solid)
              </span>
              <span className="inline-flex items-center gap-2 text-[#9FB8FF]">
                <span
                  className="h-0.5 w-5 border-b-2 border-dashed border-[#537CFF]"
                  aria-hidden="true"
                />
                Random Forest Prediction (Dashed)
              </span>
            </div>
            <span className="text-[11px] text-[#A3ADC2]">
              Hover or click any point to inspect residuals
            </span>
          </div>

          <ForecastDualLineChart
            data={series}
            selectedMonth={selectedMonth}
            onSelectMonth={(m) => setSelectedMonth(m)}
          />

          {selectedMonth && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[rgba(241,244,251,0.1)] bg-[#10172A] px-3.5 py-2.5 text-xs">
              <span className="text-[#A3ADC2]">
                Selected month:{" "}
                <strong className="text-[#F1F4FB] tabular-nums">
                  {selectedMonth}
                </strong>
              </span>
              <button
                type="button"
                onClick={() =>
                  onLaunchInvestigation(
                    `Random Forest evaluation for ${selectedMonth}`,
                    `Time Horizon: ${selectedMonth}`
                  )
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8F65D] hover:underline underline-offset-4 cursor-pointer"
              >
                <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Inspect {selectedMonth} in Discovery Canvas</span>
              </button>
            </div>
          )}
        </section>

        {/* Model Evaluation Metrics + Cutoff Explanation */}
        <aside className="lg:col-span-4 space-y-4">
          <section className="rounded-2xl border border-[rgba(241,244,251,0.12)] bg-[#182137] p-5 space-y-4">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-[#A3ADC2]">
              Held-Out Evaluation Metrics
            </h3>

            <dl className="space-y-3.5">
              <div className="rounded-xl bg-[#10172A] p-3.5 border border-[#C8F65D]/30">
                <dt className="text-xs text-[#A3ADC2]">
                  Complete-Month Test MAE (May–Aug 2018)
                </dt>
                <dd className="mt-1 font-display text-2xl font-bold text-[#C8F65D] tabular-nums">
                  {formatBRL(metrics.maeCompleteMonths)}
                </dd>
                <dd className="mt-1 text-xs text-[#A3ADC2]">
                  Average monthly prediction error (~5.5%) across the four full
                  held-out months.
                </dd>
              </div>

              <div className="rounded-xl bg-[#10172A] p-3.5 border border-[rgba(241,244,251,0.08)]">
                <dt className="text-xs text-[#A3ADC2]">
                  All-Test MAE (5 Months Incl. Sep 2018)
                </dt>
                <dd className="mt-1 font-display text-xl font-bold text-[#F1F4FB] tabular-nums">
                  {formatBRL(metrics.mae)}
                </dd>
                <dd className="mt-1 text-xs text-[#A3ADC2]">
                  Mean absolute dollar error across all 5 held-out test months.
                </dd>
              </div>

              <div className="rounded-xl bg-[#10172A] p-3.5 border border-[rgba(241,244,251,0.08)]">
                <dt className="text-xs text-[#A3ADC2]">Holdout R² Score</dt>
                <dd className="mt-1 font-display text-xl font-bold text-[#537CFF] tabular-nums">
                  {metrics.r2.toFixed(3)}
                </dd>
                <dd className="mt-1 text-xs text-[#A3ADC2]">
                  Variance explained across the 5-month test window (1.0 =
                  perfect match).
                </dd>
              </div>
            </dl>
          </section>

          <div className="rounded-2xl border border-[#FF9275]/35 bg-[#FF9275]/10 p-4 flex items-start gap-2.5 text-xs">
            <AlertCircle
              className="h-4 w-4 text-[#FF9275] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold text-[#F1F4FB]">
                Why September 2018 diverges
              </p>
              <p className="text-[#A3ADC2] leading-relaxed">
                The Olist dataset stops on{" "}
                <strong className="text-[#F1F4FB]">2018-09-03</strong>, leaving
                only 1 order (R$ 166.46 observed vs R$ 462,886.92 predicted).
                That incomplete tail month explains the gap between overall test
                MAE and complete-month MAE.
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* Feature Importance Breakdown */}
      <section className="rounded-2xl border border-[rgba(241,244,251,0.12)] bg-[#182137] p-5 space-y-4 qm-panel-region">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[#F1F4FB] flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#C8F65D]" aria-hidden="true" />
              <span>Random Forest Feature Importance</span>
            </h3>
            <p className="text-xs text-[#A3ADC2] mt-0.5">
              Relative Gini importance across the 9 features used by{" "}
              <code className="font-mono-code text-[#F1F4FB]">
                {metrics.model}
              </code>
              .
            </p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-12 items-start">
          <div className="md:col-span-7">
            <HorizontalBarChart
              isCurrency={false}
              accentColor="#537CFF"
              items={featureImportance.map((f) => ({
                label: f.feature,
                value: Number((f.importance * 100).toFixed(1)),
                sublabel: "%",
              }))}
            />
          </div>
          <ul className="md:col-span-5 grid gap-2 text-xs">
            {featureImportance.slice(0, 6).map((f) => (
              <li
                key={f.feature}
                className="rounded-lg border border-[rgba(241,244,251,0.08)] bg-[#10172A] px-3 py-2 flex items-baseline justify-between gap-2"
              >
                <code className="font-mono-code text-[#C8F65D]">
                  {f.feature}
                </code>
                <span className="text-[#A3ADC2] text-right">
                  {FEATURE_NOTES[f.feature] ?? "Model predictor"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
