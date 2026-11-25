"use client";

import { useRef, useState } from "react";
import {
  BarChart3,
  Database,
  LineChart,
  MessageSquareText,
  Users,
} from "lucide-react";
import { SCHEMA_TABLES } from "@/lib/schema";
import { QueryMateWorkspace } from "@/components/QueryMateWorkspace";
import {
  ForecastingPanel,
  OverviewPanel,
  RfmPanel,
  type AnalyticsSnapshot,
} from "@/components/DashboardPanels";

type TabId = "querymate" | "overview" | "rfm" | "forecasting";

const TABS: {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "querymate", label: "Ask QueryMate AI", icon: MessageSquareText },
  { id: "overview", label: "Executive Overview (EDA)", icon: BarChart3 },
  { id: "rfm", label: "RFM Segments", icon: Users },
  { id: "forecasting", label: "Revenue Forecasting", icon: LineChart },
];

export function QueryMateApp({
  data,
  geminiConfigured,
}: {
  data: AnalyticsSnapshot;
  geminiConfigured: boolean;
}) {
  const [activeTab, setActiveTab] = useState<TabId>("querymate");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveTab(TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-4 pb-0">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-700 text-white">
                <Database className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900 leading-tight">
                  QueryMate AI
                </h1>
                <p className="text-xs text-slate-500">
                  Olist Brazilian E-Commerce · 104,397 Sales Items · SQLite +
                  Gemini AI
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
                <span
                  className="h-2 w-2 rounded-full bg-emerald-600"
                  aria-hidden="true"
                />
                {geminiConfigured
                  ? "Live Gemini + SQLite"
                  : "SQLite Ready (Demo Mode)"}
              </span>
            </div>
          </div>

          <nav aria-label="Analytics workspace sections">
            <div
              role="tablist"
              aria-label="QueryMate BI Views"
              className="qm-tablist"
            >
              {TABS.map((tab, idx) => {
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
                    id={`tab-${tab.id}`}
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className="qm-tab"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-6"
      >
        <div
          role="tabpanel"
          aria-labelledby="tab-querymate"
          hidden={activeTab !== "querymate"}
        >
          {activeTab === "querymate" && (
            <QueryMateWorkspace
              schema={SCHEMA_TABLES}
              geminiConfigured={geminiConfigured}
            />
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="tab-overview"
          hidden={activeTab !== "overview"}
        >
          {activeTab === "overview" && <OverviewPanel data={data} />}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="tab-rfm"
          hidden={activeTab !== "rfm"}
        >
          {activeTab === "rfm" && <RfmPanel data={data} />}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="tab-forecasting"
          hidden={activeTab !== "forecasting"}
        >
          {activeTab === "forecasting" && <ForecastingPanel data={data} />}
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-3.5">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Built by Siddharth Sharma · Olist E-Commerce Analytics &amp; Gemini
            NL-to-SQL
          </span>
          <span className="tabular-nums">
            90,900 Orders · 87,929 Customers · Random Forest + RFM + SQLite
          </span>
        </div>
      </footer>
    </div>
  );
}
