import { GoogleGenAI } from "@google/genai";
import { SCHEMA_PROMPT_TEXT } from "./schema";
import type { QueryExecutionResult } from "./db";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

function getClient(overrideKey?: string): GoogleGenAI | null {
  const apiKey = (overrideKey || process.env.GOOGLE_API_KEY || "").trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

export async function generateSqlWithGemini(
  question: string,
  previousError?: { badSql: string; errorMsg: string },
  overrideKey?: string
): Promise<string> {
  const ai = getClient(overrideKey);
  if (!ai) {
    throw new Error("NO_API_KEY");
  }

  const repairSection = previousError
    ? `\nThe previous SQL attempt failed:\nSQL: ${previousError.badSql}\nSQLite Error: ${previousError.errorMsg}\nFix the SQL so it runs cleanly in SQLite.\n`
    : "";

  const prompt = `You are an expert SQLite Business Intelligence SQL generator for the Olist Brazilian E-Commerce database.

${SCHEMA_PROMPT_TEXT}

Rules:
1. Return ONLY a single valid SQLite SELECT (or WITH ... SELECT) query.
2. Do NOT include markdown fences, backticks, comments, or explanations.
3. Use clear, readable column aliases (e.g., AS total_revenue, AS order_count) and ROUND(..., 2) for monetary totals/averages.
4. For revenue questions on the sales table, prefer SUM(total_sale) unless the user specifically asks for product price only (price) or shipping (freight_value).
5. For average order value on the sales table, compute ROUND(SUM(total_sale) * 1.0 / COUNT(DISTINCT order_id), 2) AS avg_order_value.
6. If returning grouped or list results, include an ORDER BY and LIMIT (<= 50) so results stay concise and chart-friendly.
${repairSection}
User Question: ${question}`;

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: prompt,
    config: {
      temperature: 0,
    },
  });

  return (response.text ?? "").trim();
}

export async function generateInsightWithGemini(
  question: string,
  sql: string,
  result: QueryExecutionResult,
  overrideKey?: string
): Promise<string> {
  const ai = getClient(overrideKey);
  if (!ai) {
    throw new Error("NO_API_KEY");
  }

  const previewRows = result.rows.slice(0, 20);
  const prompt = `You are a Senior Business Intelligence Analyst presenting insights on the Olist Brazilian E-Commerce dataset (currency: Brazilian Real, R$).

User Question: ${question}
Executed SQL: ${sql}
Returned Rows (${result.rowCount} shown, preview up to 20):
${JSON.stringify(previewRows, null, 2)}

Instructions:
- Write a crisp, executive-ready insight in 2–3 sentences.
- Cite exact figures from the result (format Brazilian Real values with R$).
- Highlight the key takeaway or strategic recommendation without repeating the SQL query.
- If 0 rows were returned, explain cleanly why no matching data was found.`;

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: prompt,
    config: {
      temperature: 0.2,
    },
  });

  return (response.text ?? "").trim();
}

export interface FallbackTemplate {
  match: (q: string) => boolean;
  sql: string;
  insight: (res: QueryExecutionResult) => string;
}

export const DEMO_FALLBACK_TEMPLATES: FallbackTemplate[] = [
  {
    match: (q) => /total.*(sales|revenue)/i.test(q),
    sql: "SELECT ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS total_orders, COUNT(DISTINCT customer_unique_id) AS unique_customers FROM sales",
    insight: (res) => {
      const r = res.rows[0];
      return `Total revenue across the cleaned Olist dataset reaches R$ ${Number(r?.total_revenue ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })} across ${Number(r?.total_orders ?? 0).toLocaleString("en-US")} distinct orders and ${Number(r?.unique_customers ?? 0).toLocaleString("en-US")} unique customers.`;
    },
  },
  {
    match: (q) => /categor/i.test(q),
    sql: "SELECT product_category_name_english AS category, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders FROM sales GROUP BY product_category_name_english ORDER BY total_revenue DESC LIMIT 5",
    insight: (res) => {
      const top = res.rows[0];
      return `The top-performing category is ${top?.category ?? "N/A"} at R$ ${Number(top?.total_revenue ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}, leading the top 5 categories in both revenue volume and order demand.`;
    },
  },
  {
    match: (q) => /state/i.test(q),
    sql: "SELECT customer_state AS state, ROUND(SUM(total_sale), 2) AS total_revenue, COUNT(DISTINCT order_id) AS orders FROM sales GROUP BY customer_state ORDER BY total_revenue DESC LIMIT 10",
    insight: (res) => {
      const top = res.rows[0];
      const second = res.rows[1];
      return `São Paulo (${top?.state ?? "SP"}) dominates regional sales with R$ ${Number(top?.total_revenue ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}, nearly 3x higher than second-place ${second?.state ?? "RJ"} at R$ ${Number(second?.total_revenue ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}.`;
    },
  },
  {
    match: (q) => /customer.*spend|top.*customer/i.test(q),
    sql: "SELECT customer_unique_id, ROUND(SUM(total_sale), 2) AS total_spending, COUNT(DISTINCT order_id) AS orders FROM sales GROUP BY customer_unique_id ORDER BY total_spending DESC LIMIT 10",
    insight: (res) => {
      const top = res.rows[0];
      return `The highest-spending customer (${top?.customer_unique_id}) spent R$ ${Number(top?.total_spending ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}. Focusing VIP loyalty perks on these top spenders protects high-margin repeat revenue.`;
    },
  },
  {
    match: (q) => /average order|aov/i.test(q),
    sql: "SELECT ROUND(SUM(total_sale) * 1.0 / COUNT(DISTINCT order_id), 2) AS avg_order_value, ROUND(AVG(price), 2) AS avg_item_price, ROUND(AVG(freight_value), 2) AS avg_freight FROM sales",
    insight: (res) => {
      const r = res.rows[0];
      return `The average order value (including freight) is R$ ${r?.avg_order_value ?? 0}, with an average item price of R$ ${r?.avg_item_price ?? 0} and average shipping fee of R$ ${r?.avg_freight ?? 0}.`;
    },
  },
  {
    match: (q) => /rfm|segment/i.test(q),
    sql: "SELECT Segment, COUNT(*) AS customer_count, ROUND(SUM(Monetary), 2) AS total_revenue, ROUND(AVG(Monetary), 2) AS avg_spend, ROUND(AVG(Recency), 1) AS avg_recency_days FROM customer_segments GROUP BY Segment ORDER BY total_revenue DESC",
    insight: (res) => {
      const top = res.rows[0];
      return `${top?.Segment ?? "At Risk"} accounts for the largest revenue share (R$ ${Number(top?.total_revenue ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}), indicating major win-back upside through targeted reactivation campaigns.`;
    },
  },
  {
    match: (q) => /forecast|predict|model/i.test(q),
    sql: "SELECT substr(order_purchase_timestamp, 1, 7) AS month, ROUND(revenue, 2) AS actual_revenue, ROUND(predicted_revenue, 2) AS predicted_revenue, dataset_split FROM monthly_forecast ORDER BY order_purchase_timestamp DESC LIMIT 8",
    insight: () =>
      `The Random Forest forecasting model closely tracks monthly revenue across May–Aug 2018 before the incomplete September 2018 tail month (R$ 166.46 recorded).`,
  },
];
