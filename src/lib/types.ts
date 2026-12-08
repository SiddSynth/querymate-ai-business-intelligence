export type AppSection = "explore" | "overview" | "customers" | "forecast";

export interface QueryAnatomy {
  generator: "gemini" | "demo-template" | "direct-sql";
  model: string | null;
  validation: {
    passed: boolean;
    limitEnforced: boolean;
  };
  repair: {
    attempted: boolean;
    succeeded: boolean;
    reason?: string;
  };
  insightSource: "gemini" | "deterministic";
  insightFallbackReason?: string;
  usedParentContext: boolean;
}

export interface QueryResponseData {
  question: string;
  sql: string;
  columns: string[];
  rows: Record<string, string | number | null>[];
  rowCount: number;
  truncated?: boolean;
  executionMs: number;
  insight: string;
  mode: "live-gemini" | "demo-fallback" | "sql-direct";
  anatomy?: QueryAnatomy;
}

export interface InvestigationNode {
  id: string;
  parentId: string | null;
  question: string;
  title: string;
  createdAt: number;
  status: "running" | "done" | "error";
  data?: QueryResponseData;
  error?: string;
  needsApiKey?: boolean;
  supportedTopics?: string[];
  suggestedAlternatives?: string[];
  branchReason?: string;
}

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
  monthlyTrend: {
    month: string;
    revenue: number;
    orders: number;
    customers: number;
    items: number;
    aov: number;
  }[];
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
  allStates?: {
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
    series: {
      month: string;
      actual: number;
      predicted: number;
      orders: number;
      customers: number;
      avg_order_value: number;
      dataset_split: string;
    }[];
    featureImportance: { feature: string; importance: number }[];
  };
}
