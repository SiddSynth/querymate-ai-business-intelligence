import type { QueryResponseData } from "./types";

export interface FollowupSuggestion {
  question: string;
  dimension: "time" | "geography" | "category" | "customer" | "economics" | "model";
  rationale: string;
}

function getColumnValues(
  data: QueryResponseData,
  candidates: string[]
): string[] {
  const col = data.columns.find((c) =>
    candidates.some((cand) => c.toLowerCase() === cand.toLowerCase())
  );
  if (!col) return [];
  return data.rows
    .map((r) => r[col])
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0);
}

/**
 * Generates deterministic, schema-grounded follow-up questions using actual
 * returned columns and values from a completed SQLite query.
 */
export function generateFollowups(
  data: QueryResponseData,
  existingQuestions: Set<string>
): FollowupSuggestion[] {
  const suggestions: FollowupSuggestion[] = [];
  const lowerQ = data.question.toLowerCase();

  const categories = getColumnValues(data, [
    "category",
    "product_category_name_english",
  ]);
  const states = getColumnValues(data, ["state", "customer_state"]);
  const segments = getColumnValues(data, ["segment", "Segment"]);
  const months = getColumnValues(data, ["month", "order_purchase_timestamp"]).map(
    (m) => m.slice(0, 7)
  );

  // Category-driven branching
  if (categories.length > 0) {
    const topCat = categories[0];
    suggestions.push(
      {
        question: `Monthly revenue trend for ${topCat}`,
        dimension: "time",
        rationale: `See how ${topCat} evolved across 2016–2018`,
      },
      {
        question: `Top states for ${topCat}`,
        dimension: "geography",
        rationale: `Find where ${topCat} demand concentrates`,
      },
      {
        question: `RFM customer segments for ${topCat}`,
        dimension: "customer",
        rationale: `Inspect which RFM segments buy ${topCat}`,
      },
      {
        question: `Average price and freight for ${topCat}`,
        dimension: "economics",
        rationale: `Check unit price vs shipping cost for ${topCat}`,
      }
    );
  }

  // State-driven branching
  if (states.length > 0) {
    const topState = states[0];
    suggestions.push(
      {
        question: `Top product categories in ${topState}`,
        dimension: "category",
        rationale: `Break down top-selling categories in ${topState}`,
      },
      {
        question: `Top cities in ${topState} by revenue`,
        dimension: "geography",
        rationale: `Drill down from ${topState} to city concentration`,
      },
      {
        question: `Monthly revenue trend in ${topState}`,
        dimension: "time",
        rationale: `Track historical growth inside ${topState}`,
      },
      {
        question: `RFM customer segments in ${topState}`,
        dimension: "customer",
        rationale: `Compare customer loyalty tiers in ${topState}`,
      }
    );
  }

  // Segment-driven branching
  if (segments.length > 0) {
    const targetSeg =
      segments.find((s) => s === "Champions") ??
      segments.find((s) => s === "At Risk") ??
      segments[0];
    suggestions.push(
      {
        question: `Top product categories purchased by ${targetSeg}`,
        dimension: "category",
        rationale: `Identify product preferences of ${targetSeg}`,
      },
      {
        question: `Top states for ${targetSeg} customers`,
        dimension: "geography",
        rationale: `Map where ${targetSeg} customers live`,
      },
      {
        question: `Top 10 spending customers in ${targetSeg}`,
        dimension: "customer",
        rationale: `Inspect highest-value accounts in ${targetSeg}`,
      }
    );
  }

  // Time-series-driven branching
  if (months.length > 0) {
    const validMonths = months.filter((m) => /^\d{4}-\d{2}$/.test(m));
    let targetMonth = validMonths[0];
    // Prefer peak revenue month if revenue column exists
    const revCol = data.columns.find((c) =>
      /revenue|actual_revenue|total_revenue/i.test(c)
    );
    if (revCol && data.rows.length > 1) {
      let bestVal = -Infinity;
      for (const row of data.rows) {
        const val = Number(row[revCol] ?? 0);
        const mRaw = String(row["month"] ?? row["order_purchase_timestamp"] ?? "").slice(0, 7);
        if (/^\d{4}-\d{2}$/.test(mRaw) && val > bestVal) {
          bestVal = val;
          targetMonth = mRaw;
        }
      }
    }
    if (targetMonth) {
      suggestions.push(
        {
          question: `Top product categories in ${targetMonth}`,
          dimension: "category",
          rationale: `Inspect what drove sales in ${targetMonth}`,
        },
        {
          question: `Top states in ${targetMonth}`,
          dimension: "geography",
          rationale: `See state breakdown during ${targetMonth}`,
        }
      );
    }
    if (lowerQ.includes("forecast") || data.columns.includes("predicted_revenue")) {
      suggestions.push({
        question: "Random Forest evaluation for 2018-09",
        dimension: "model",
        rationale: "Examine the incomplete Sep 2018 cutoff outlier",
      });
    }
  }

  // Headline / AOV / broad questions
  if (suggestions.length < 3) {
    suggestions.push(
      {
        question: "Monthly revenue trend from 2016 to 2018",
        dimension: "time",
        rationale: "Examine historical growth and seasonality",
      },
      {
        question: "Top 5 product categories by revenue",
        dimension: "category",
        rationale: "Compare leading merchandise categories",
      },
      {
        question: "Which states generated the highest revenue?",
        dimension: "geography",
        rationale: "Compare state-level revenue concentration",
      },
      {
        question: "Revenue breakdown by RFM customer segment",
        dimension: "customer",
        rationale: "Connect revenue to customer retention tiers",
      },
      {
        question: "Order status breakdown",
        dimension: "economics",
        rationale: "Inspect delivered vs canceled order distribution",
      }
    );
  }

  // Deduplicate against self & already-asked questions
  const seen = new Set<string>([data.question.toLowerCase()]);
  for (const eq of existingQuestions) seen.add(eq.toLowerCase());

  const unique: FollowupSuggestion[] = [];
  for (const s of suggestions) {
    const key = s.question.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(s);
    }
    if (unique.length >= 4) break;
  }

  return unique;
}

/**
 * Constructs scoped follow-up investigations when a user clicks a specific
 * chart bar, point, or row value.
 */
export function buildScopedFollowupsForValue(
  column: string,
  rawValue: string
): FollowupSuggestion[] {
  const col = column.toLowerCase();
  const val = rawValue.trim();
  if (!val) return [];

  if (col.includes("category")) {
    return [
      {
        question: `Monthly revenue trend for ${val}`,
        dimension: "time",
        rationale: `Trajectory of ${val} across 2016–2018`,
      },
      {
        question: `Top states for ${val}`,
        dimension: "geography",
        rationale: `Regional demand for ${val}`,
      },
      {
        question: `Average price and freight for ${val}`,
        dimension: "economics",
        rationale: `Price vs shipping economics for ${val}`,
      },
    ];
  }

  if (col.includes("state") && /^[A-Z]{2}$/i.test(val)) {
    const uf = val.toUpperCase();
    return [
      {
        question: `Top product categories in ${uf}`,
        dimension: "category",
        rationale: `Best-selling categories in ${uf}`,
      },
      {
        question: `Top cities in ${uf} by revenue`,
        dimension: "geography",
        rationale: `City concentration inside ${uf}`,
      },
      {
        question: `Monthly revenue trend in ${uf}`,
        dimension: "time",
        rationale: `Historical revenue curve in ${uf}`,
      },
    ];
  }

  if (col === "segment") {
    return [
      {
        question: `Top product categories purchased by ${val}`,
        dimension: "category",
        rationale: `Categories favored by ${val}`,
      },
      {
        question: `Top states for ${val} customers`,
        dimension: "geography",
        rationale: `Geographic distribution of ${val}`,
      },
      {
        question: `Top 10 spending customers in ${val}`,
        dimension: "customer",
        rationale: `Highest spenders within ${val}`,
      },
    ];
  }

  if (col.includes("month") || /^\d{4}-\d{2}/.test(val)) {
    const m = val.slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(m)) {
      return [
        {
          question: `Top product categories in ${m}`,
          dimension: "category",
          rationale: `Category drivers in ${m}`,
        },
        {
          question: `Top states in ${m}`,
          dimension: "geography",
          rationale: `State revenue leaders in ${m}`,
        },
      ];
    }
  }

  return [];
}
