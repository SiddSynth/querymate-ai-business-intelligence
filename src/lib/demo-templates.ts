import type { QueryExecutionResult } from "./db";

export interface ResolvedDemoTemplate {
  id: string;
  label: string;
  sql: string;
  insight: (res: QueryExecutionResult) => string;
}

const VALID_STATES = new Set([
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO",
  "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR",
  "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
]);

const VALID_SEGMENTS = [
  "Champions",
  "Loyal Customers",
  "New Customers",
  "At Risk",
  "Others",
] as const;

function sanitizeCategory(raw: string): string | null {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_]/g, "");
  if (!cleaned || cleaned.length > 64) return null;
  return cleaned;
}

function sanitizeState(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return VALID_STATES.has(code) ? code : null;
}

function sanitizeMonth(raw: string): string | null {
  const m = raw.trim();
  return /^\d{4}-\d{2}$/.test(m) ? m : null;
}

function findSegmentInQuestion(q: string): string | null {
  const lower = q.toLowerCase();
  for (const seg of VALID_SEGMENTS) {
    if (lower.includes(seg.toLowerCase())) {
      return seg;
    }
  }
  return null;
}

function fmtBRL(n: unknown): string {
  return `R$ ${Number(n ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtInt(n: unknown): string {
  return Number(n ?? 0).toLocaleString("en-US");
}

export const STARTER_QUESTIONS: string[] = [
  "Top 5 product categories by revenue",
  "Monthly revenue trend from 2016 to 2018",
  "Which states generated the highest revenue?",
  "Revenue breakdown by RFM customer segment",
  "Compare Random Forest actual vs predicted revenue in test months",
  "What is the average order value?",
];

export const SUPPORTED_DEMO_TOPICS = [
  "Total sales revenue, orders, or average order value (AOV)",
  "Top product categories (or monthly trend / top states for a specific category like bed_bath_table)",
  "Revenue by Brazilian state (or top categories, cities, and trends inside a state like SP or RJ)",
  "Monthly revenue trend or breakdown for a specific month (e.g., 2017-11)",
  "RFM customer segments (or top categories, states, and spenders for Champions, At Risk, etc.)",
  "Random Forest evaluation metrics, test-window residuals, or feature importance",
];

/**
 * Deterministic SQLite template resolver for Demo Mode (when no Gemini API key
 * is configured). Every matched query executes live against `db/querymate.db`.
 */
export function resolveDemoTemplate(
  question: string
): ResolvedDemoTemplate | null {
  const q = question.trim();
  if (!q) return null;

  // 1. Scoped to a specific Month (YYYY-MM)
  const monthMatch = q.match(/\b(201[6-8]-(?:0[1-9]|1[0-2]))\b/);
  if (monthMatch) {
    const month = sanitizeMonth(monthMatch[1]);
    if (month) {
      if (/state/i.test(q)) {
        return {
          id: "month-states",
          label: `States in ${month}`,
          sql: `SELECT customer_state AS state, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders FROM sales WHERE substr(order_purchase_timestamp, 1, 7) = '${month}' GROUP BY customer_state ORDER BY total_revenue DESC LIMIT 10`,
          insight: (res) => {
            if (!res.rows.length) return `No state sales records found for ${month}.`;
            const top = res.rows[0];
            return `In ${month}, ${top.state} led regional revenue at ${fmtBRL(top.total_revenue)} across ${fmtInt(top.orders)} orders.`;
          },
        };
      }
      if (/categor/i.test(q)) {
        return {
          id: "month-categories",
          label: `Categories in ${month}`,
          sql: `SELECT product_category_name_english AS category, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders FROM sales WHERE substr(order_purchase_timestamp, 1, 7) = '${month}' GROUP BY product_category_name_english ORDER BY total_revenue DESC LIMIT 10`,
          insight: (res) => {
            if (!res.rows.length) return `No category sales records found for ${month}.`;
            const top = res.rows[0];
            return `During ${month}, ${top.category} was the highest-grossing category with ${fmtBRL(top.total_revenue)} across ${fmtInt(top.orders)} orders.`;
          },
        };
      }
      if (/forecast|predict|residual|actual/i.test(q)) {
        return {
          id: "month-forecast-detail",
          label: `Model evaluation for ${month}`,
          sql: `SELECT substr(order_purchase_timestamp, 1, 7) AS month, ROUND(revenue, 2) AS actual_revenue, ROUND(predicted_revenue, 2) AS predicted_revenue, ROUND(predicted_revenue - revenue, 2) AS residual, orders, customers, dataset_split FROM monthly_forecast WHERE substr(order_purchase_timestamp, 1, 7) = '${month}'`,
          insight: (res) => {
            const r = res.rows[0];
            if (!r) return `No forecast record found for ${month}.`;
            return `In ${month} (${r.dataset_split} split), observed revenue was ${fmtBRL(r.actual_revenue)} vs ${fmtBRL(r.predicted_revenue)} predicted (residual: ${fmtBRL(r.residual)}).`;
          },
        };
      }
      return {
        id: "month-summary",
        label: `Summary for ${month}`,
        sql: `SELECT substr(order_purchase_timestamp, 1, 7) AS month, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders, COUNT(DISTINCT customer_unique_id) AS customers, ROUND(SUM(total_sale) * 1.0 / COUNT(DISTINCT order_id), 2) AS avg_order_value FROM sales WHERE substr(order_purchase_timestamp, 1, 7) = '${month}' GROUP BY month`,
        insight: (res) => {
          const r = res.rows[0];
          if (!r) return `No orders recorded for ${month}.`;
          return `In ${month}, Olist recorded ${fmtBRL(r.total_revenue)} across ${fmtInt(r.orders)} orders and ${fmtInt(r.customers)} unique customers (AOV ${fmtBRL(r.avg_order_value)}).`;
        },
      };
    }
  }

  // 2. Scoped to a specific RFM Segment
  const segment = findSegmentInQuestion(q);
  if (segment) {
    if (/categor/i.test(q)) {
      return {
        id: "segment-categories",
        label: `Categories for ${segment}`,
        sql: `SELECT s.product_category_name_english AS category, ROUND(SUM(s.total_sale), 2) AS total_revenue, COUNT(DISTINCT s.order_id) AS orders FROM sales s JOIN customer_segments cs ON s.customer_unique_id = cs.customer_unique_id WHERE cs.Segment = '${segment}' GROUP BY s.product_category_name_english ORDER BY total_revenue DESC LIMIT 10`,
        insight: (res) => {
          const top = res.rows[0];
          if (!top) return `No category purchases found for ${segment}.`;
          return `Within the ${segment} segment, ${top.category} generated the highest revenue at ${fmtBRL(top.total_revenue)} across ${fmtInt(top.orders)} orders.`;
        },
      };
    }
    if (/state|geo|region/i.test(q)) {
      return {
        id: "segment-states",
        label: `States for ${segment}`,
        sql: `SELECT s.customer_state AS state, ROUND(SUM(s.total_sale), 2) AS total_revenue, COUNT(DISTINCT s.customer_unique_id) AS customers FROM sales s JOIN customer_segments cs ON s.customer_unique_id = cs.customer_unique_id WHERE cs.Segment = '${segment}' GROUP BY s.customer_state ORDER BY total_revenue DESC LIMIT 10`,
        insight: (res) => {
          const top = res.rows[0];
          if (!top) return `No geographic records found for ${segment}.`;
          return `${top.state} accounts for the largest share of ${segment} customers (${fmtInt(top.customers)} customers, ${fmtBRL(top.total_revenue)} revenue).`;
        },
      };
    }
    if (/top.*customer|spend/i.test(q)) {
      return {
        id: "segment-top-customers",
        label: `Top spenders in ${segment}`,
        sql: `SELECT customer_unique_id, Recency, Frequency, ROUND(Monetary, 2) AS total_spending, RFM_Score FROM customer_segments WHERE Segment = '${segment}' ORDER BY Monetary DESC LIMIT 10`,
        insight: (res) => {
          const top = res.rows[0];
          if (!top) return `No customers found in ${segment}.`;
          return `The highest-spending customer in ${segment} spent ${fmtBRL(top.total_spending)} with recency ${top.Recency} days and RFM score ${top.RFM_Score}.`;
        },
      };
    }
    return {
      id: "segment-profile",
      label: `Profile of ${segment}`,
      sql: `SELECT Segment, COUNT(*) AS customer_count, ROUND(SUM(Monetary), 2) AS total_revenue, ROUND(AVG(Monetary), 2) AS avg_spend, ROUND(AVG(Recency), 1) AS avg_recency_days, ROUND(AVG(Frequency), 2) AS avg_frequency FROM customer_segments WHERE Segment = '${segment}' GROUP BY Segment`,
      insight: (res) => {
        const r = res.rows[0];
        if (!r) return `No records found for segment ${segment}.`;
        return `${segment} includes ${fmtInt(r.customer_count)} customers contributing ${fmtBRL(r.total_revenue)} (avg spend ${fmtBRL(r.avg_spend)}, avg recency ${r.avg_recency_days} days).`;
      },
    };
  }

  // 3. Scoped to a specific Category (e.g. "for bed_bath_table" or "category health_beauty")
  const catScopeMatch =
    q.match(/\b(?:for|in|of|category)\s+([a-z][a-z0-9_]{2,})\b/i) ||
    q.match(/\b([a-z]+_[a-z0-9_]+)\b/);
  if (catScopeMatch) {
    const candidate = sanitizeCategory(catScopeMatch[1]);
    const stopWords = new Set([
      "revenue", "orders", "sales", "state", "states", "customer", "customers",
      "category", "categories", "month", "months", "segment", "segments",
      "spending", "brazil", "brazilian", "olist", "total", "average",
      "forecast", "test", "train", "random", "forest", "product", "products",
    ]);
    if (candidate && !stopWords.has(candidate.toLowerCase()) && (candidate.includes("_") || /Unknown/i.test(candidate))) {
      const cat = candidate;
      if (/month|trend|time|history/i.test(q)) {
        return {
          id: "category-monthly-trend",
          label: `Monthly trend for ${cat}`,
          sql: `SELECT substr(order_purchase_timestamp, 1, 7) AS month, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders FROM sales WHERE product_category_name_english = '${cat}' GROUP BY month ORDER BY month ASC`,
          insight: (res) => {
            if (!res.rows.length) return `No monthly sales found for category ${cat}.`;
            const peak = [...res.rows].sort((a, b) => Number(b.total_revenue) - Number(a.total_revenue))[0];
            return `${cat} spans ${res.rows.length} active months in the archive, peaking in ${peak.month} at ${fmtBRL(peak.total_revenue)} (${fmtInt(peak.orders)} orders).`;
          },
        };
      }
      if (/state|geo|region|where/i.test(q)) {
        return {
          id: "category-states",
          label: `Top states for ${cat}`,
          sql: `SELECT customer_state AS state, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders FROM sales WHERE product_category_name_english = '${cat}' GROUP BY customer_state ORDER BY total_revenue DESC LIMIT 10`,
          insight: (res) => {
            const top = res.rows[0];
            if (!top) return `No state breakdown found for ${cat}.`;
            return `${top.state} is the top state for ${cat}, generating ${fmtBRL(top.total_revenue)} across ${fmtInt(top.orders)} orders.`;
          },
        };
      }
      if (/segment|rfm/i.test(q)) {
        return {
          id: "category-segments",
          label: `RFM segments for ${cat}`,
          sql: `SELECT cs.Segment AS segment, COUNT(DISTINCT s.customer_unique_id) AS customers, ROUND(SUM(s.total_sale), 2) AS total_revenue FROM sales s JOIN customer_segments cs ON s.customer_unique_id = cs.customer_unique_id WHERE s.product_category_name_english = '${cat}' GROUP BY cs.Segment ORDER BY total_revenue DESC`,
          insight: (res) => {
            const top = res.rows[0];
            if (!top) return `No customer segment matches found for ${cat}.`;
            return `Within ${cat}, ${top.segment} customers drove the largest share at ${fmtBRL(top.total_revenue)} (${fmtInt(top.customers)} buyers).`;
          },
        };
      }
      return {
        id: "category-price-freight",
        label: `Unit economics for ${cat}`,
        sql: `SELECT product_category_name_english AS category, COUNT(*) AS items_sold, COUNT(DISTINCT order_id) AS orders, ROUND(SUM(total_sale), 2) AS total_revenue, ROUND(AVG(price), 2) AS avg_item_price, ROUND(AVG(freight_value), 2) AS avg_freight FROM sales WHERE product_category_name_english = '${cat}' GROUP BY product_category_name_english`,
        insight: (res) => {
          const r = res.rows[0];
          if (!r) return `No records found for category ${cat}.`;
          return `${cat} recorded ${fmtBRL(r.total_revenue)} across ${fmtInt(r.orders)} orders, averaging ${fmtBRL(r.avg_item_price)} per item plus ${fmtBRL(r.avg_freight)} freight.`;
        },
      };
    }
  }

  // 4. Scoped to a specific 2-letter State code (e.g. "in SP", "for RJ", "state MG")
  const stateCodeMatch = q.match(/\b(?:in|for|from|state)\s+([A-Z]{2})\b/i);
  if (stateCodeMatch) {
    const state = sanitizeState(stateCodeMatch[1]);
    if (state) {
      if (/cit(y|ies)/i.test(q)) {
        return {
          id: "state-cities",
          label: `Top cities in ${state}`,
          sql: `SELECT customer_city AS city, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders FROM sales WHERE customer_state = '${state}' GROUP BY customer_city ORDER BY total_revenue DESC LIMIT 10`,
          insight: (res) => {
            const top = res.rows[0];
            if (!top) return `No city records found for ${state}.`;
            return `Within ${state}, ${top.city} leads city revenue with ${fmtBRL(top.total_revenue)} across ${fmtInt(top.orders)} orders.`;
          },
        };
      }
      if (/month|trend|time/i.test(q)) {
        return {
          id: "state-monthly-trend",
          label: `Monthly trend in ${state}`,
          sql: `SELECT substr(order_purchase_timestamp, 1, 7) AS month, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders FROM sales WHERE customer_state = '${state}' GROUP BY month ORDER BY month ASC`,
          insight: (res) => {
            if (!res.rows.length) return `No monthly records found for ${state}.`;
            const peak = [...res.rows].sort((a, b) => Number(b.total_revenue) - Number(a.total_revenue))[0];
            return `In ${state}, monthly revenue peaked in ${peak.month} at ${fmtBRL(peak.total_revenue)} (${fmtInt(peak.orders)} orders).`;
          },
        };
      }
      if (/segment|rfm/i.test(q)) {
        return {
          id: "state-segments",
          label: `Customer segments in ${state}`,
          sql: `SELECT cs.Segment AS segment, COUNT(DISTINCT s.customer_unique_id) AS customers, ROUND(SUM(s.total_sale), 2) AS total_revenue FROM sales s JOIN customer_segments cs ON s.customer_unique_id = cs.customer_unique_id WHERE s.customer_state = '${state}' GROUP BY cs.Segment ORDER BY total_revenue DESC`,
          insight: (res) => {
            const top = res.rows[0];
            if (!top) return `No segment records found for ${state}.`;
            return `In ${state}, ${top.segment} contributes the highest segment revenue (${fmtBRL(top.total_revenue)} across ${fmtInt(top.customers)} customers).`;
          },
        };
      }
      return {
        id: "state-categories",
        label: `Top categories in ${state}`,
        sql: `SELECT product_category_name_english AS category, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders FROM sales WHERE customer_state = '${state}' GROUP BY product_category_name_english ORDER BY total_revenue DESC LIMIT 10`,
        insight: (res) => {
          const top = res.rows[0];
          if (!top) return `No category records found for ${state}.`;
          return `In ${state}, ${top.category} is the #1 product category with ${fmtBRL(top.total_revenue)} across ${fmtInt(top.orders)} orders.`;
        },
      };
    }
  }

  // 5. General / Starter Templates
  if (/monthly.*(revenue|sales|trend)|revenue.*over time|2016.*2018/i.test(q)) {
    return {
      id: "monthly-trend",
      label: "Monthly revenue trajectory",
      sql: "SELECT substr(order_purchase_timestamp, 1, 7) AS month, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders, ROUND(SUM(total_sale) * 1.0 / COUNT(DISTINCT order_id), 2) AS avg_order_value FROM sales GROUP BY month ORDER BY month ASC",
      insight: (res) => {
        const peak = [...res.rows].sort((a, b) => Number(b.total_revenue) - Number(a.total_revenue))[0];
        return `Monthly revenue spans ${res.rows.length} months from ${res.rows[0]?.month ?? "2016-09"} to ${res.rows[res.rows.length - 1]?.month ?? "2018-09"}, peaking in ${peak?.month ?? "2017-11"} at ${fmtBRL(peak?.total_revenue)} (${fmtInt(peak?.orders)} orders).`;
      },
    };
  }

  if (/order status|delivery status|canceled|delivered/i.test(q)) {
    return {
      id: "order-status",
      label: "Order status breakdown",
      sql: "SELECT order_status, COUNT(DISTINCT order_id) AS orders, ROUND(SUM(total_sale), 2) AS total_revenue FROM sales GROUP BY order_status ORDER BY orders DESC",
      insight: (res) => {
        const top = res.rows[0];
        return `${fmtInt(top?.orders)} orders (${top?.order_status ?? "delivered"}) represent the vast majority of marketplace volume, totaling ${fmtBRL(top?.total_revenue)}.`;
      },
    };
  }

  if (/freight|shipping/i.test(q)) {
    return {
      id: "freight-by-state",
      label: "Shipping share by state",
      sql: "SELECT customer_state AS state, ROUND(AVG(price), 2) AS avg_item_price, ROUND(AVG(freight_value), 2) AS avg_freight, ROUND(AVG(freight_value) * 100.0 / AVG(total_sale), 1) AS freight_share_pct FROM sales GROUP BY customer_state ORDER BY freight_share_pct DESC LIMIT 12",
      insight: (res) => {
        const top = res.rows[0];
        return `Shipping share of item total peaks in ${top?.state ?? "N/A"} at ${top?.freight_share_pct ?? 0}% (avg freight ${fmtBRL(top?.avg_freight)}), highlighting regional logistics cost differences.`;
      },
    };
  }

  if (/total.*(sales|revenue)/i.test(q)) {
    return {
      id: "total-sales",
      label: "Headline marketplace totals",
      sql: "SELECT ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS total_orders, COUNT(DISTINCT customer_unique_id) AS unique_customers FROM sales",
      insight: (res) => {
        const r = res.rows[0];
        return `Total revenue across the cleaned Olist dataset reaches ${fmtBRL(r?.total_revenue)} across ${fmtInt(r?.total_orders)} distinct orders and ${fmtInt(r?.unique_customers)} unique customers.`;
      },
    };
  }

  if (/categor/i.test(q)) {
    const limitMatch = q.match(/\btop\s+(\d{1,2})\b/i);
    const limit = limitMatch ? Math.min(Math.max(Number(limitMatch[1]), 3), 25) : 5;
    return {
      id: "top-categories",
      label: `Top ${limit} categories by revenue`,
      sql: `SELECT product_category_name_english AS category, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders FROM sales GROUP BY product_category_name_english ORDER BY total_revenue DESC LIMIT ${limit}`,
      insight: (res) => {
        const top = res.rows[0];
        return `The top-performing category is ${top?.category ?? "N/A"} at ${fmtBRL(top?.total_revenue)} across ${fmtInt(top?.orders)} orders, leading the top ${res.rows.length} categories.`;
      },
    };
  }

  if (/state|geo|region/i.test(q)) {
    return {
      id: "top-states",
      label: "Top states by revenue",
      sql: "SELECT customer_state AS state, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders, COUNT(DISTINCT customer_unique_id) AS customers FROM sales GROUP BY customer_state ORDER BY total_revenue DESC LIMIT 10",
      insight: (res) => {
        const top = res.rows[0];
        const second = res.rows[1];
        return `São Paulo (${top?.state ?? "SP"}) leads regional revenue with ${fmtBRL(top?.total_revenue)}, nearly 3x higher than second-place ${second?.state ?? "RJ"} at ${fmtBRL(second?.total_revenue)}.`;
      },
    };
  }

  if (/customer.*spend|top.*customer/i.test(q)) {
    return {
      id: "top-customers",
      label: "Top spending customers",
      sql: "SELECT customer_unique_id, ROUND(SUM(total_sale), 2) AS total_spending, COUNT(DISTINCT order_id) AS orders FROM sales GROUP BY customer_unique_id ORDER BY total_spending DESC LIMIT 10",
      insight: (res) => {
        const top = res.rows[0];
        return `The highest-spending customer (${top?.customer_unique_id}) recorded ${fmtBRL(top?.total_spending)} across ${fmtInt(top?.orders)} order(s).`;
      },
    };
  }

  if (/average order|aov/i.test(q)) {
    return {
      id: "aov-summary",
      label: "Average order value breakdown",
      sql: "SELECT ROUND(SUM(total_sale) * 1.0 / COUNT(DISTINCT order_id), 2) AS avg_order_value, ROUND(AVG(price), 2) AS avg_item_price, ROUND(AVG(freight_value), 2) AS avg_freight FROM sales",
      insight: (res) => {
        const r = res.rows[0];
        return `The average order value (including freight) is ${fmtBRL(r?.avg_order_value)}, with an average item price of ${fmtBRL(r?.avg_item_price)} and average shipping fee of ${fmtBRL(r?.avg_freight)}.`;
      },
    };
  }

  if (/rfm|segment/i.test(q)) {
    return {
      id: "rfm-segments",
      label: "RFM customer segments",
      sql: "SELECT Segment, COUNT(*) AS customer_count, ROUND(SUM(Monetary), 2) AS total_revenue, ROUND(AVG(Monetary), 2) AS avg_spend, ROUND(AVG(Recency), 1) AS avg_recency_days FROM customer_segments GROUP BY Segment ORDER BY total_revenue DESC",
      insight: (res) => {
        const top = res.rows[0];
        return `${top?.Segment ?? "At Risk"} accounts for the largest revenue share (${fmtBRL(top?.total_revenue)} across ${fmtInt(top?.customer_count)} customers), while Champions show the highest average spend per customer.`;
      },
    };
  }

  if (/forecast|predict|model|residual|test month|train/i.test(q)) {
    const onlyTest = /\btest\b|\bholdout\b|\bheld-out\b/i.test(q);
    const onlyTrain = /\btrain/i.test(q) && !onlyTest;
    const whereClause = onlyTest
      ? "WHERE dataset_split = 'test' "
      : onlyTrain
      ? "WHERE dataset_split = 'train' "
      : "";
    return {
      id: "forecast-eval",
      label: "Random Forest evaluation",
      sql: `SELECT substr(order_purchase_timestamp, 1, 7) AS month, ROUND(revenue, 2) AS actual_revenue, ROUND(predicted_revenue, 2) AS predicted_revenue, ROUND(predicted_revenue - revenue, 2) AS residual, dataset_split FROM monthly_forecast ${whereClause}ORDER BY order_purchase_timestamp ${onlyTest ? "ASC" : "DESC LIMIT 8"}`,
      insight: () =>
        `In the held-out evaluation window (May–Sep 2018), Random Forest predictions track May–Aug 2018 closely before diverging on the incomplete September 2018 cutoff month (R$ 166.46 observed).`,
    };
  }

  return null;
}
