"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Compass,
  GitBranch,
  LayoutGrid,
  ListTree,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import type { InvestigationNode, QueryResponseData } from "@/lib/types";
import { STARTER_QUESTIONS } from "@/lib/demo-templates";
import { generateFollowups } from "@/lib/followups";
import { InvestigationNodeCard } from "./InvestigationNodeCard";
import { ResultInspector } from "./ResultInspector";

const NODE_WIDTH = 328;
const H_GAP = 32;
const V_GAP = 48;

interface PositionedNode {
  node: InvestigationNode;
  x: number;
  y: number;
  depth: number;
}

function computeTreeLayout(
  nodes: InvestigationNode[],
  heights: Record<string, number>
): {
  positions: Record<string, PositionedNode>;
  edges: { from: PositionedNode; to: PositionedNode }[];
  canvasWidth: number;
  canvasHeight: number;
} {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const childrenMap = new Map<string | null, InvestigationNode[]>();
  for (const n of nodes) {
    const pid = n.parentId && byId.has(n.parentId) ? n.parentId : null;
    const arr = childrenMap.get(pid) ?? [];
    arr.push(n);
    childrenMap.set(pid, arr);
  }

  const subtreeWidth = new Map<string, number>();
  const measureWidth = (id: string): number => {
    const kids = childrenMap.get(id) ?? [];
    if (kids.length === 0) {
      subtreeWidth.set(id, NODE_WIDTH);
      return NODE_WIDTH;
    }
    const totalKidsW =
      kids.reduce((acc, k) => acc + measureWidth(k.id), 0) +
      H_GAP * (kids.length - 1);
    const w = Math.max(NODE_WIDTH, totalKidsW);
    subtreeWidth.set(id, w);
    return w;
  };

  const roots = childrenMap.get(null) ?? [];
  for (const r of roots) measureWidth(r.id);

  // Track max bottom y at each depth so rows never collide
  const depthMap = new Map<string, number>();
  const assignDepth = (id: string, d: number) => {
    depthMap.set(id, d);
    for (const k of childrenMap.get(id) ?? []) assignDepth(k.id, d + 1);
  };
  for (const r of roots) assignDepth(r.id, 0);

  const maxHeightAtDepth = new Map<number, number>();
  for (const n of nodes) {
    const d = depthMap.get(n.id) ?? 0;
    const h = heights[n.id] ?? 320;
    maxHeightAtDepth.set(d, Math.max(maxHeightAtDepth.get(d) ?? 0, h));
  }

  const yAtDepth = new Map<number, number>();
  let runningY = 24;
  const maxDepth = Math.max(0, ...Array.from(depthMap.values()));
  for (let d = 0; d <= maxDepth; d++) {
    yAtDepth.set(d, runningY);
    runningY += (maxHeightAtDepth.get(d) ?? 320) + V_GAP;
  }

  const positions: Record<string, PositionedNode> = {};
  const place = (node: InvestigationNode, leftX: number, d: number) => {
    const sw = subtreeWidth.get(node.id) ?? NODE_WIDTH;
    const x = leftX + (sw - NODE_WIDTH) / 2;
    const y = yAtDepth.get(d) ?? 24;
    positions[node.id] = { node, x, y, depth: d };

    const kids = childrenMap.get(node.id) ?? [];
    const totalKidsW =
      kids.reduce((acc, k) => acc + (subtreeWidth.get(k.id) ?? NODE_WIDTH), 0) +
      Math.max(0, kids.length - 1) * H_GAP;
    let cursorX = leftX + (sw - totalKidsW) / 2;
    for (const k of kids) {
      const kw = subtreeWidth.get(k.id) ?? NODE_WIDTH;
      place(k, cursorX, d + 1);
      cursorX += kw + H_GAP;
    }
  };

  let rootCursorX = 28;
  for (const r of roots) {
    place(r, rootCursorX, 0);
    rootCursorX += (subtreeWidth.get(r.id) ?? NODE_WIDTH) + H_GAP * 1.5;
  }

  const edges: { from: PositionedNode; to: PositionedNode }[] = [];
  for (const n of nodes) {
    if (n.parentId && positions[n.parentId] && positions[n.id]) {
      edges.push({ from: positions[n.parentId], to: positions[n.id] });
    }
  }

  const maxRight = Math.max(
    780,
    ...Object.values(positions).map((p) => p.x + NODE_WIDTH + 36)
  );
  const maxBottom = Math.max(
    460,
    ...Object.values(positions).map(
      (p) => p.y + (heights[p.node.id] ?? 320) + 40
    )
  );

  return {
    positions,
    edges,
    canvasWidth: maxRight,
    canvasHeight: maxBottom,
  };
}

export function DiscoveryCanvas({
  nodes,
  selectedNodeId,
  onSelectNode,
  onRunInvestigation,
  onRunCustomSql,
  onRenameNode,
  onRemoveNode,
  onResetSession,
  geminiConfigured,
  onOpenSettings,
  busy,
}: {
  nodes: InvestigationNode[];
  selectedNodeId: string | null;
  onSelectNode: (id: string | null) => void;
  onRunInvestigation: (
    question: string,
    parentId: string | null,
    branchReason?: string
  ) => void;
  onRunCustomSql: (
    nodeId: string,
    customSql: string,
    asBranch: boolean
  ) => void;
  onRenameNode: (nodeId: string, newTitle: string) => void;
  onRemoveNode: (nodeId: string) => void;
  onResetSession: () => void;
  geminiConfigured: boolean;
  onOpenSettings: () => void;
  busy: boolean;
}) {
  const [questionInput, setQuestionInput] = useState("");
  const [viewMode, setViewMode] = useState<"canvas" | "list">("canvas");
  const [zoom, setZoom] = useState(1);
  const [showTour, setShowTour] = useState(false);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const panState = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({ active: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });

  const measureNodeRef = useCallback(
    (id: string) => (el: HTMLDivElement | null) => {
      if (!el) return;
      const h = el.offsetHeight;
      if (h > 0) {
        setHeights((prev) =>
          Math.abs((prev[id] ?? 0) - h) > 4 ? { ...prev, [id]: h } : prev
        );
      }
    },
    []
  );

  // Re-measure when nodes change
  useEffect(() => {
    const timer = setTimeout(() => {
      setHeights((prev) => ({ ...prev }));
    }, 60);
    return () => clearTimeout(timer);
  }, [nodes.length]);

  const existingQuestions = useMemo(
    () => new Set(nodes.map((n) => n.question)),
    [nodes]
  );

  const suggestionsByNode = useMemo(() => {
    const map: Record<string, ReturnType<typeof generateFollowups>> = {};
    for (const n of nodes) {
      if (n.status === "done" && n.data) {
        map[n.id] = generateFollowups(n.data, existingQuestions);
      }
    }
    return map;
  }, [nodes, existingQuestions]);

  const layout = useMemo(
    () => computeTreeLayout(nodes, heights),
    [nodes, heights]
  );

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  );

  const parentOfSelected = useMemo(() => {
    if (!selectedNode?.parentId) return null;
    return nodes.find((n) => n.id === selectedNode.parentId) ?? null;
  }, [nodes, selectedNode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = questionInput.trim();
    if (!q || busy) return;
    onRunInvestigation(q, null);
    setQuestionInput("");
  };

  // Drag-to-pan on empty canvas background
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (
      target.closest("article, button, input, textarea, a, [data-interactive]")
    ) {
      return;
    }
    const scroller = scrollContainerRef.current;
    if (!scroller) return;
    panState.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: scroller.scrollLeft,
      scrollTop: scroller.scrollTop,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!panState.current.active || !scrollContainerRef.current) return;
    const dx = e.clientX - panState.current.startX;
    const dy = e.clientY - panState.current.startY;
    scrollContainerRef.current.scrollLeft = panState.current.scrollLeft - dx;
    scrollContainerRef.current.scrollTop = panState.current.scrollTop - dy;
  };

  const handleMouseUp = () => {
    panState.current.active = false;
  };

  // Build hierarchical ordered list for List View & Mobile Vertical Sequence
  const orderedTreeItems = useMemo(() => {
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const childrenMap = new Map<string | null, InvestigationNode[]>();
    for (const n of nodes) {
      const pid = n.parentId && byId.has(n.parentId) ? n.parentId : null;
      const list = childrenMap.get(pid) ?? [];
      list.push(n);
      childrenMap.set(pid, list);
    }
    const flat: { node: InvestigationNode; depth: number }[] = [];
    const walk = (pid: string | null, depth: number) => {
      for (const child of childrenMap.get(pid) ?? []) {
        flat.push({ node: child, depth });
        walk(child.id, depth + 1);
      }
    };
    walk(null, 0);
    return flat;
  }, [nodes]);

  return (
    <div className="space-y-4">
      {/* Question Console */}
      <section
        aria-label="Investigation prompt bar"
        className="rounded-2xl border border-[rgba(241,244,251,0.12)] bg-[#182137] p-4 sm:p-5 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h2 className="font-display text-base font-semibold text-[#F1F4FB] flex items-center gap-2">
              <Sparkles
                className="h-4 w-4 text-[#C8F65D]"
                aria-hidden="true"
              />
              <span>The Discovery Canvas</span>
            </h2>
            <p className="text-xs text-[#A3ADC2]">
              Every answer is another question waiting to happen. Ask below or
              branch from any result node.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTour((v) => !v)}
              aria-expanded={showTour}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(241,244,251,0.14)] bg-[#10172A] px-2.5 py-1.5 text-xs font-medium text-[#A3ADC2] hover:text-[#F1F4FB] cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-[#537CFF]" aria-hidden="true" />
              <span>How it works</span>
            </button>

            {!geminiConfigured && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF9275]/40 bg-[#FF9275]/10 px-2.5 py-1.5 text-xs font-medium text-[#FF9275] hover:bg-[#FF9275]/20 cursor-pointer"
              >
                <span>Demo templates active · Add Gemini key</span>
              </button>
            )}
          </div>
        </div>

        {/* Optional 5-step guided tour */}
        {showTour && (
          <ol className="grid gap-2 sm:grid-cols-5 rounded-xl border border-[#537CFF]/35 bg-[#10172A] p-3 text-xs">
            {[
              ["1. Ask", "Submit a business question or pick a starter prompt."],
              ["2. Inspect", "Open any node to view charts, tables, and Query Anatomy."],
              ["3. Branch", "Click a chart bar or next-question pill to dig deeper."],
              ["4. Edit SQL", "Modify generated SQL and run it safely read-only."],
              ["5. Export", "Download any node's verified SQLite rows as CSV."],
            ].map(([title, desc]) => (
              <li
                key={title}
                className="rounded-lg bg-[#182137] p-2.5 border border-[rgba(241,244,251,0.08)]"
              >
                <p className="font-display font-semibold text-[#C8F65D]">
                  {title}
                </p>
                <p className="mt-0.5 text-[11px] text-[#A3ADC2] leading-snug">
                  {desc}
                </p>
              </li>
            ))}
          </ol>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="qm-discovery-input" className="visually-hidden">
            Ask a business question about the Olist dataset
          </label>
          <input
            id="qm-discovery-input"
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder="Ask a question (e.g., Top 5 product categories by revenue, or Monthly revenue trend in SP)..."
            className="flex-1 rounded-xl border border-[rgba(241,244,251,0.18)] bg-[#10172A] px-3.5 py-2.5 text-sm text-[#F1F4FB] placeholder:text-[#A3ADC2]/65 focus:border-[#537CFF]"
          />
          <button
            type="submit"
            disabled={busy || !questionInput.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8F65D] px-5 py-2.5 text-sm font-bold text-[#10172A] hover:bg-[#d8fa86] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Investigate</span>
          </button>
        </form>

        {/* Starter questions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[#A3ADC2] mr-1">
            Starters:
          </span>
          {STARTER_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={busy}
              onClick={() => onRunInvestigation(q, null)}
              className="rounded-full border border-[rgba(241,244,251,0.14)] bg-[#10172A] px-2.5 py-1 text-xs text-[#F1F4FB] hover:border-[#537CFF] hover:text-[#C8F65D] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      </section>

      {/* Canvas Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 text-xs text-[#A3ADC2]">
          <GitBranch className="h-4 w-4 text-[#537CFF]" aria-hidden="true" />
          <span className="tabular-nums">
            {nodes.length} investigation{nodes.length === 1 ? "" : "s"} in
            session
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Desktop view switcher */}
          <div
            role="group"
            aria-label="Investigation layout mode"
            className="hidden md:inline-flex rounded-lg border border-[rgba(241,244,251,0.14)] bg-[#182137] p-0.5"
          >
            <button
              type="button"
              aria-pressed={viewMode === "canvas"}
              onClick={() => setViewMode("canvas")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                viewMode === "canvas"
                  ? "bg-[#202B45] text-[#C8F65D]"
                  : "text-[#A3ADC2] hover:text-[#F1F4FB]"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Canvas</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                viewMode === "list"
                  ? "bg-[#202B45] text-[#C8F65D]"
                  : "text-[#A3ADC2] hover:text-[#F1F4FB]"
              }`}
            >
              <ListTree className="h-3.5 w-3.5" aria-hidden="true" />
              <span>List</span>
            </button>
          </div>

          {/* Zoom controls in Canvas mode */}
          {viewMode === "canvas" && (
            <div className="hidden md:inline-flex items-center gap-1 rounded-lg border border-[rgba(241,244,251,0.14)] bg-[#182137] px-1.5 py-0.5 text-xs">
              <button
                type="button"
                aria-label="Zoom out canvas"
                onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(2)))}
                className="p-1 text-[#A3ADC2] hover:text-[#F1F4FB] cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="w-10 text-center text-[11px] tabular-nums text-[#F1F4FB]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom in canvas"
                onClick={() => setZoom((z) => Math.min(1.15, +(z + 0.1).toFixed(2)))}
                className="p-1 text-[#A3ADC2] hover:text-[#F1F4FB] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Reset zoom to 100%"
                onClick={() => setZoom(1)}
                className="p-1 text-[#A3ADC2] hover:text-[#C8F65D] cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onResetSession}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(241,244,251,0.14)] bg-[#182137] px-2.5 py-1.5 text-xs font-medium text-[#A3ADC2] hover:text-[#FF9275] hover:border-[#FF9275]/50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset session</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Canvas/List + Result Inspector */}
      <div
        className={`grid gap-5 items-start ${
          selectedNode ? "xl:grid-cols-12" : "grid-cols-1"
        }`}
      >
        <div className={selectedNode ? "min-w-0 xl:col-span-7" : "min-w-0 col-span-1"}>
          {/* Spatial Canvas (Desktop when viewMode === 'canvas') */}
          {viewMode === "canvas" && (
            <div
              ref={scrollContainerRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              className="hidden md:block qm-canvas-grid relative overflow-auto rounded-2xl border border-[rgba(241,244,251,0.12)] min-h-[540px] max-h-[74vh] cursor-grab active:cursor-grabbing"
              aria-label="Interactive investigation branching canvas"
            >
              <div
                style={{
                  width: layout.canvasWidth * zoom,
                  height: layout.canvasHeight * zoom,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    width: layout.canvasWidth,
                    height: layout.canvasHeight,
                    transform: `scale(${zoom})`,
                    transformOrigin: "top left",
                    position: "relative",
                  }}
                >
                  {/* SVG Bezier Branch Connectors */}
                  <svg
                    width={layout.canvasWidth}
                    height={layout.canvasHeight}
                    className="pointer-events-none absolute inset-0"
                    aria-hidden="true"
                  >
                    {layout.edges.map(({ from, to }) => {
                      const x1 = from.x + NODE_WIDTH / 2;
                      const y1 = from.y + (heights[from.node.id] ?? 320);
                      const x2 = to.x + NODE_WIDTH / 2;
                      const y2 = to.y;
                      const midY = (y1 + y2) / 2;
                      const isHighlighted =
                        selectedNodeId === to.node.id ||
                        selectedNodeId === from.node.id;

                      return (
                        <g key={`${from.node.id}-${to.node.id}`}>
                          <path
                            d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                            fill="none"
                            stroke={isHighlighted ? "#C8F65D" : "#537CFF"}
                            strokeOpacity={isHighlighted ? 0.9 : 0.55}
                            strokeWidth={isHighlighted ? 2.4 : 1.8}
                          />
                          <circle
                            cx={x2}
                            cy={y2}
                            r="4"
                            fill={isHighlighted ? "#C8F65D" : "#537CFF"}
                          />
                        </g>
                      );
                    })}
                  </svg>

                  {/* Nodes */}
                  {Object.values(layout.positions).map(({ node, x, y }) => (
                    <div
                      key={node.id}
                      ref={measureNodeRef(node.id)}
                      style={{
                        position: "absolute",
                        left: x,
                        top: y,
                        width: NODE_WIDTH,
                      }}
                    >
                      <InvestigationNodeCard
                        node={node}
                        selected={selectedNodeId === node.id}
                        suggestions={suggestionsByNode[node.id] ?? []}
                        onSelect={() => onSelectNode(node.id)}
                        onBranch={(q, reason) =>
                          onRunInvestigation(q, node.id, reason)
                        }
                        onRemove={() => onRemoveNode(node.id)}
                        onAskSupported={(alt) =>
                          onRunInvestigation(alt, node.parentId)
                        }
                        busy={busy}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Accessible List View (Desktop when viewMode === 'list', and always on mobile) */}
          <div
            className={
              viewMode === "list" ? "block space-y-3" : "block md:hidden space-y-3"
            }
            aria-label="Investigation hierarchy list"
          >
            {orderedTreeItems.map(({ node, depth }) => (
              <div
                key={node.id}
                style={{
                  marginLeft: `${Math.min(depth, 4) * 18}px`,
                }}
                className={
                  depth > 0
                    ? "border-l-2 border-[#537CFF]/50 pl-3"
                    : undefined
                }
              >
                <InvestigationNodeCard
                  node={node}
                  selected={selectedNodeId === node.id}
                  suggestions={suggestionsByNode[node.id] ?? []}
                  onSelect={() => onSelectNode(node.id)}
                  onBranch={(q, reason) =>
                    onRunInvestigation(q, node.id, reason)
                  }
                  onRemove={() => onRemoveNode(node.id)}
                  onAskSupported={(alt) =>
                    onRunInvestigation(alt, node.parentId)
                  }
                  busy={busy}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Result Inspector Side Panel */}
        {selectedNode && (
          <div className="min-w-0 xl:col-span-5 xl:sticky xl:top-20">
            <ResultInspector
              node={selectedNode}
              parentNode={parentOfSelected}
              onClose={() => onSelectNode(null)}
              onBranchQuestion={(parentId, q, reason) =>
                onRunInvestigation(q, parentId, reason)
              }
              onRunSqlUpdate={(nodeId, sql) =>
                onRunCustomSql(nodeId, sql, false)
              }
              onRunSqlBranch={(parentId, sql) =>
                onRunCustomSql(parentId, sql, true)
              }
              onRenameNode={onRenameNode}
              busy={busy}
            />
          </div>
        )}
      </div>
    </div>
  );
}
