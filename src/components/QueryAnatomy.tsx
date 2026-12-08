"use client";

import { ArrowRight, CheckCircle2, Cpu, Database, ShieldCheck, Wrench } from "lucide-react";
import type { QueryResponseData } from "@/lib/types";

export function QueryAnatomy({ data }: { data: QueryResponseData }) {
  const anatomy = data.anatomy;

  const generatorLabel =
    data.mode === "live-gemini"
      ? `Gemini (${anatomy?.model ?? "configured model"})`
      : data.mode === "sql-direct"
      ? "Direct User SQL"
      : "Deterministic Template";

  const insightLabel =
    anatomy?.insightSource === "gemini"
      ? "Gemini AI Observation"
      : "Deterministic Calculation";

  const steps = [
    {
      label: "Question",
      detail: data.question,
      accent: "#F1F4FB",
      icon: null,
    },
    {
      label: "Translation",
      detail: generatorLabel,
      accent: data.mode === "live-gemini" ? "#537CFF" : "#C8F65D",
      icon: Cpu,
    },
    {
      label: "SQL Guard",
      detail: anatomy?.validation.limitEnforced
        ? "Read-only SELECT · LIMIT 200 added"
        : "Read-only SELECT verified",
      accent: "#C8F65D",
      icon: ShieldCheck,
    },
    {
      label: "SQLite (sql.js)",
      detail: `${data.executionMs} ms · ${data.rowCount}${data.truncated ? "+" : ""} row${data.rowCount === 1 ? "" : "s"}`,
      accent: "#537CFF",
      icon: Database,
    },
    {
      label: "Insight Layer",
      detail: insightLabel,
      accent: anatomy?.insightSource === "gemini" ? "#537CFF" : "#A3ADC2",
      icon: CheckCircle2,
    },
  ];

  return (
    <section
      aria-label="Query Anatomy execution pipeline"
      className="rounded-xl border border-[rgba(241,244,251,0.12)] bg-[#10172A] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[#F1F4FB]">
            Query Anatomy
          </h3>
          <p className="text-xs text-[#A3ADC2]">
            {data.mode === "live-gemini"
              ? "Gemini translated your question into SQL; the embedded SQLite database supplied every number."
              : data.mode === "sql-direct"
              ? "Your edited SQL was validated read-only and executed directly against the embedded SQLite database."
              : "A deterministic query template translated your question; the embedded SQLite database supplied every number."}
          </p>
        </div>

        {anatomy?.usedParentContext && (
          <span className="rounded-full border border-[#537CFF]/40 bg-[#537CFF]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#9FB8FF]">
            Parent context passed
          </span>
        )}
      </div>

      <ol className="flex flex-wrap items-stretch gap-2">
        {steps.map((step, idx) => {
          const Icon = step.icon;
          return (
            <li key={step.label} className="flex items-center gap-2 min-w-0">
              <div className="rounded-lg border border-[rgba(241,244,251,0.1)] bg-[#182137] px-3 py-2 min-w-[130px] max-w-[210px]">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#A3ADC2]">
                  {Icon && (
                    <Icon
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: step.accent }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{step.label}</span>
                </div>
                <p
                  className="mt-1 text-xs text-[#F1F4FB] truncate tabular-nums"
                  title={step.detail}
                >
                  {step.detail}
                </p>
              </div>
              {idx < steps.length - 1 && (
                <ArrowRight
                  className="h-3.5 w-3.5 text-[#A3ADC2]/60 shrink-0 hidden sm:block"
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>

      {anatomy?.repair.attempted && (
        <div
          className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs ${
            anatomy.repair.succeeded
              ? "border-[#C8F65D]/35 bg-[#C8F65D]/10 text-[#F1F4FB]"
              : "border-[#FF9275]/40 bg-[#FF9275]/10 text-[#FF9275]"
          }`}
        >
          <Wrench className="h-4 w-4 shrink-0 mt-0.5 text-[#C8F65D]" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              {anatomy.repair.succeeded
                ? "Automatic SQL self-repair succeeded"
                : "Automatic SQL self-repair attempted"}
            </p>
            {anatomy.repair.reason && (
              <p className="mt-0.5 text-[#A3ADC2]">
                Initial check reported:{" "}
                <code className="font-mono-code text-[#F1F4FB]">
                  {anatomy.repair.reason}
                </code>
              </p>
            )}
          </div>
        </div>
      )}

      {anatomy?.insightFallbackReason && (
        <p className="text-xs text-[#FF9275]">
          {anatomy.insightFallbackReason}
        </p>
      )}
    </section>
  );
}
