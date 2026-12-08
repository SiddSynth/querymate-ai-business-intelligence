"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  Compass,
  Database,
  KeyRound,
  LineChart,
  Users,
  X,
} from "lucide-react";
import { SCHEMA_TABLES } from "@/lib/schema";
import type {
  AnalyticsSnapshot,
  AppSection,
  InvestigationNode,
  QueryResponseData,
} from "@/lib/types";
import { QueryMateLogo } from "./QueryMateLogo";
import { DiscoveryCanvas } from "./DiscoveryCanvas";
import { MarketOverview } from "./MarketOverview";
import { SegmentGalaxy } from "./SegmentGalaxy";
import { TimeHorizon } from "./TimeHorizon";

const SESSION_STORAGE_KEY = "querymate_discovery_session_v2";

const SECTIONS: {
  id: AppSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "explore", label: "Explore", icon: Compass },
  { id: "overview", label: "Market Overview", icon: BarChart3 },
  { id: "customers", label: "Customers", icon: Users },
  { id: "forecast", label: "Forecast", icon: LineChart },
];

function makeNodeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `node-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function QueryMateApp({
  data,
  geminiConfigured,
}: {
  data: AnalyticsSnapshot;
  geminiConfigured: boolean;
}) {
  const [activeSection, setActiveSection] = useState<AppSection>("explore");
  const [nodes, setNodes] = useState<InvestigationNode[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [busyCount, setBusyCount] = useState(0);

  // Kept strictly in memory (never written to sessionStorage/localStorage)
  const [tempApiKey, setTempApiKey] = useState("");
  const [showKeyDrawer, setShowKeyDrawer] = useState(false);
  const [showSchemaDialog, setShowSchemaDialog] = useState(false);

  const schemaDialogRef = useRef<HTMLDialogElement | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hydratedRef = useRef(false);
  const nodesRef = useRef<InvestigationNode[]>([]);
  nodesRef.current = nodes;

  const isLiveMode = geminiConfigured || tempApiKey.trim().length > 0;

  // Toggle native <dialog> for Schema Explorer
  useEffect(() => {
    const dialog = schemaDialogRef.current;
    if (!dialog) return;
    if (showSchemaDialog && !dialog.open) {
      dialog.showModal();
    } else if (!showSchemaDialog && dialog.open) {
      dialog.close();
    }
  }, [showSchemaDialog]);

  const executeNodeQuery = useCallback(
    async (
      nodeId: string,
      question: string,
      parentId: string | null,
      customSql?: string
    ) => {
      setBusyCount((c) => c + 1);
      try {
        const parentNode = parentId
          ? nodesRef.current.find((n) => n.id === parentId)
          : undefined;
        const parentContext =
          parentNode?.status === "done" && parentNode.data
            ? {
                question: parentNode.question,
                sql: parentNode.data.sql,
                summary: parentNode.data.insight,
              }
            : undefined;

        const res = await fetch("/api/query", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question,
            customSql,
            apiKey: tempApiKey.trim() || undefined,
            parentContext,
          }),
        });

        const payload = await res.json();
        if (!res.ok) {
          setNodes((prev) =>
            prev.map((n) =>
              n.id === nodeId
                ? {
                    ...n,
                    status: "error",
                    error: payload.error || "Unable to complete query.",
                    needsApiKey: Boolean(payload.needsApiKey),
                    supportedTopics: payload.supportedTopics,
                    suggestedAlternatives: payload.suggestedAlternatives,
                  }
                : n
            )
          );
          if (payload.needsApiKey) {
            setShowKeyDrawer(true);
          }
          return;
        }

        const typed = payload as QueryResponseData;
        setNodes((prev) =>
          prev.map((n) =>
            n.id === nodeId
              ? {
                  ...n,
                  status: "done",
                  data: typed,
                  error: undefined,
                }
              : n
          )
        );
      } catch (err) {
        setNodes((prev) =>
          prev.map((n) =>
            n.id === nodeId
              ? {
                  ...n,
                  status: "error",
                  error:
                    err instanceof Error ? err.message : "Network error.",
                }
              : n
          )
        );
      } finally {
        setBusyCount((c) => Math.max(0, c - 1));
      }
    },
    [tempApiKey]
  );

  const runInvestigation = useCallback(
    (question: string, parentId: string | null, branchReason?: string) => {
      const id = makeNodeId();
      const newNode: InvestigationNode = {
        id,
        parentId,
        question,
        title: question,
        createdAt: Date.now(),
        status: "running",
        branchReason,
      };
      setNodes((prev) => [...prev, newNode]);
      setSelectedNodeId(id);
      void executeNodeQuery(id, question, parentId);
    },
    [executeNodeQuery]
  );

  const runCustomSql = useCallback(
    (nodeId: string, customSql: string, asBranch: boolean) => {
      const target = nodesRef.current.find((n) => n.id === nodeId);
      if (!target) return;

      if (asBranch) {
        const newId = makeNodeId();
        const label = `Custom SQL (${target.title})`;
        const branchNode: InvestigationNode = {
          id: newId,
          parentId: nodeId,
          question: target.question,
          title: label,
          createdAt: Date.now(),
          status: "running",
          branchReason: "Direct SQL branch",
        };
        setNodes((prev) => [...prev, branchNode]);
        setSelectedNodeId(newId);
        void executeNodeQuery(newId, target.question, nodeId, customSql);
      } else {
        setNodes((prev) =>
          prev.map((n) =>
            n.id === nodeId ? { ...n, status: "running", error: undefined } : n
          )
        );
        void executeNodeQuery(nodeId, target.question, target.parentId, customSql);
      }
    },
    [executeNodeQuery]
  );

  // Hydrate session nodes once on mount, or seed with initial live investigation
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          nodes?: InvestigationNode[];
          selectedNodeId?: string | null;
        };
        if (Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
          const clean = parsed.nodes.filter((n) => n.status !== "running");
          if (clean.length > 0) {
            setNodes(clean);
            setSelectedNodeId(parsed.selectedNodeId ?? clean[0].id);
            return;
          }
        }
      }
    } catch {
      // Ignore storage errors
    }

    // Seed initial root investigation so the workspace opens alive
    runInvestigation("Top 5 product categories by revenue", null);
  }, [runInvestigation]);

  // Persist completed nodes in sessionStorage (never API keys)
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      const persistable = nodes.filter((n) => n.status !== "running");
      sessionStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ nodes: persistable, selectedNodeId })
      );
    } catch {
      // Ignore storage quota issues
    }
  }, [nodes, selectedNodeId]);

  const handleRenameNode = (nodeId: string, newTitle: string) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, title: newTitle } : n))
    );
  };

  const handleRemoveNode = (nodeId: string) => {
    setNodes((prev) => {
      // Remove node and its descendants
      const toRemove = new Set<string>([nodeId]);
      let added = true;
      while (added) {
        added = false;
        for (const n of prev) {
          if (n.parentId && toRemove.has(n.parentId) && !toRemove.has(n.id)) {
            toRemove.add(n.id);
            added = true;
          }
        }
      }
      const next = prev.filter((n) => !toRemove.has(n.id));
      if (selectedNodeId && toRemove.has(selectedNodeId)) {
        setSelectedNodeId(next[next.length - 1]?.id ?? null);
      }
      return next;
    });
  };

  const handleResetSession = () => {
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    setNodes([]);
    setSelectedNodeId(null);
    runInvestigation("Top 5 product categories by revenue", null);
  };

  const handleLaunchFromOverview = (question: string, reason?: string) => {
    setActiveSection("explore");
    runInvestigation(question, null, reason);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % SECTIONS.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + SECTIONS.length) % SECTIONS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = SECTIONS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveSection(SECTIONS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#10172A] text-[#F1F4FB]">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Compact Creative-Software Top Tool Strip */}
      <header className="md:sticky md:top-0 z-30 border-b border-[rgba(241,244,251,0.1)] bg-[#10172A]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          {/* Brand Mark + Historical Dataset Identity */}
          <div className="flex items-center gap-3">
            <QueryMateLogo className="h-9 w-9 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-base font-bold tracking-tight text-[#F1F4FB] leading-none">
                  QueryMate
                </h1>
                <span className="hidden sm:inline-block rounded-md border border-[rgba(241,244,251,0.12)] bg-[#182137] px-1.5 py-0.5 text-[10px] font-medium text-[#A3ADC2]">
                  Olist Archive 2016–2018
                </span>
              </div>
              <p className="text-[11px] text-[#A3ADC2] mt-0.5">
                Historical Brazilian E-Commerce · 104,397 Sales Items
              </p>
            </div>
          </div>

          {/* Primary 4 Experiences */}
          <nav aria-label="Primary workspace navigation" className="w-full md:w-auto order-3 md:order-2">
            <div
              role="tablist"
              aria-label="QueryMate sections"
              className="qm-tablist"
            >
              {SECTIONS.map((sec, idx) => {
                const Icon = sec.icon;
                const selected = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`nav-tab-${sec.id}`}
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveSection(sec.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className="qm-tab"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Right Tools: Schema + Engine Mode */}
          <div className="flex items-center gap-2 text-xs order-2 md:order-3">
            <button
              type="button"
              onClick={() => setShowSchemaDialog(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(241,244,251,0.14)] bg-[#182137] px-2.5 py-1.5 font-medium text-[#F1F4FB] hover:border-[#537CFF] cursor-pointer"
            >
              <Database className="h-3.5 w-3.5 text-[#537CFF]" aria-hidden="true" />
              <span className="hidden md:inline">Schema</span>
            </button>

            <button
              type="button"
              onClick={() => setShowKeyDrawer((v) => !v)}
              aria-expanded={showKeyDrawer}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-medium cursor-pointer ${
                isLiveMode
                  ? "border-[#C8F65D]/45 bg-[#C8F65D]/10 text-[#C8F65D]"
                  : "border-[#537CFF]/45 bg-[#182137] text-[#F1F4FB]"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isLiveMode ? "bg-[#C8F65D]" : "bg-[#537CFF]"
                }`}
                aria-hidden="true"
              />
              <span>
                {isLiveMode ? "Live Gemini + SQLite" : "Demo Mode + SQLite"}
              </span>
              {!geminiConfigured && (
                <KeyRound className="h-3 w-3 opacity-80" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Optional Temporary Gemini API Key Drawer (never persisted in browser storage) */}
        {showKeyDrawer && (
          <div className="border-t border-[rgba(241,244,251,0.1)] bg-[#182137]">
            <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <p className="text-[#A3ADC2] max-w-[70ch]">
                {geminiConfigured ? (
                  "Server GOOGLE_API_KEY is active. Live Gemini NL-to-SQL is enabled."
                ) : (
                  <>
                    Server <code className="font-mono-code text-[#F1F4FB]">GOOGLE_API_KEY</code> is
                    not configured. Curated &amp; branched investigations still run
                    live against SQLite. Paste a temporary Gemini API key for
                    arbitrary free-form questions (held in memory only, never saved
                    to storage):
                  </>
                )}
              </p>
              {!geminiConfigured && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <input
                    type="password"
                    value={tempApiKey}
                    onChange={(e) => setTempApiKey(e.target.value)}
                    placeholder="AIza..."
                    aria-label="Temporary Gemini API Key (session memory only)"
                    className="flex-1 sm:w-64 rounded-lg border border-[rgba(241,244,251,0.18)] bg-[#10172A] px-3 py-1.5 text-xs text-[#F1F4FB]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKeyDrawer(false)}
                    className="rounded-lg bg-[#C8F65D] px-3 py-1.5 text-xs font-bold text-[#10172A] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Workspace */}
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 py-5"
      >
        <div
          role="tabpanel"
          aria-labelledby="nav-tab-explore"
          hidden={activeSection !== "explore"}
        >
          {activeSection === "explore" && (
            <DiscoveryCanvas
              nodes={nodes}
              selectedNodeId={selectedNodeId}
              onSelectNode={setSelectedNodeId}
              onRunInvestigation={runInvestigation}
              onRunCustomSql={runCustomSql}
              onRenameNode={handleRenameNode}
              onRemoveNode={handleRemoveNode}
              onResetSession={handleResetSession}
              geminiConfigured={isLiveMode}
              onOpenSettings={() => setShowKeyDrawer(true)}
              busy={busyCount > 0}
            />
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="nav-tab-overview"
          hidden={activeSection !== "overview"}
        >
          {activeSection === "overview" && (
            <MarketOverview
              data={data}
              onLaunchInvestigation={handleLaunchFromOverview}
            />
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="nav-tab-customers"
          hidden={activeSection !== "customers"}
        >
          {activeSection === "customers" && (
            <SegmentGalaxy
              data={data}
              onLaunchInvestigation={handleLaunchFromOverview}
            />
          )}
        </div>

        <div
          role="tabpanel"
          aria-labelledby="nav-tab-forecast"
          hidden={activeSection !== "forecast"}
        >
          {activeSection === "forecast" && (
            <TimeHorizon
              data={data}
              onLaunchInvestigation={handleLaunchFromOverview}
            />
          )}
        </div>
      </main>

      {/* Native <dialog> Schema Explorer */}
      <dialog
        ref={schemaDialogRef}
        onCancel={(e) => {
          e.preventDefault();
          setShowSchemaDialog(false);
        }}
        onClick={(e) => {
          if (e.target === schemaDialogRef.current) {
            setShowSchemaDialog(false);
          }
        }}
        aria-labelledby="schema-dialog-title"
        className="m-auto w-[min(920px,94vw)] max-h-[85vh] rounded-2xl border border-[rgba(241,244,251,0.18)] bg-[#182137] p-0 text-[#F1F4FB] backdrop:bg-[#0B1020]/75"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[rgba(241,244,251,0.1)] bg-[#202B45] px-5 py-3.5">
          <div>
            <h2
              id="schema-dialog-title"
              className="font-display text-base font-semibold text-[#F1F4FB]"
            >
              SQLite Schema Explorer (`db/querymate.db`)
            </h2>
            <p className="text-xs text-[#A3ADC2]">
              Read-only tables available to Discovery Canvas queries and custom SQL.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSchemaDialog(false)}
            aria-label="Close schema explorer"
            className="rounded-lg border border-[rgba(241,244,251,0.14)] bg-[#182137] p-1.5 text-[#A3ADC2] hover:text-[#F1F4FB] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-5 grid gap-4 md:grid-cols-3 overflow-y-auto max-h-[70vh]">
          {SCHEMA_TABLES.map((table) => (
            <section
              key={table.name}
              className="rounded-xl border border-[rgba(241,244,251,0.1)] bg-[#10172A] p-3.5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-mono-code text-xs font-bold text-[#C8F65D]">
                  {table.name}
                </h3>
                <span className="text-[11px] text-[#A3ADC2] tabular-nums">
                  {table.rowCount}
                </span>
              </div>
              <p className="text-xs text-[#A3ADC2] leading-relaxed">
                {table.description}
              </p>
              <ul className="max-h-60 overflow-y-auto space-y-1.5 border-t border-[rgba(241,244,251,0.08)] pt-2">
                {table.columns.map((c) => (
                  <li key={c.name} className="text-[11px] space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <code className="font-mono-code text-[#F1F4FB] truncate">
                        {c.name}
                      </code>
                      <span className="text-[#537CFF] shrink-0">{c.type}</span>
                    </div>
                    <p className="text-[10px] text-[#A3ADC2]/80 leading-snug">
                      {c.note}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </dialog>

      {/* Footer */}
      <footer className="border-t border-[rgba(241,244,251,0.08)] bg-[#10172A] py-3.5">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A3ADC2]">
          <span>Built out of curiosity by SiddSynth.</span>
          <span className="tabular-nums">
            Historical Olist Brazilian E-Commerce Dataset (Sep 2016 – Sep 2018) ·
            90,900 Orders · 87,929 Customers
          </span>
        </div>
      </footer>
    </div>
  );
}
