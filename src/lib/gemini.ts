import { GoogleGenAI } from "@google/genai";
import { SCHEMA_PROMPT_TEXT } from "./schema";
import type { QueryExecutionResult } from "./db";
import { resolveDemoTemplate } from "./demo-templates";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

export interface ParentQueryContext {
  question: string;
  sql: string;
  summary?: string;
}

function getClient(overrideKey?: string): GoogleGenAI | null {
  const apiKey = (overrideKey || process.env.GOOGLE_API_KEY || "").trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

export async function generateSqlWithGemini(
  question: string,
  previousError?: { badSql: string; errorMsg: string },
  overrideKey?: string,
  parentContext?: ParentQueryContext
): Promise<string> {
  const ai = getClient(overrideKey);
  if (!ai) {
    throw new Error("NO_API_KEY");
  }

  const contextSection = parentContext
    ? `\nParent Investigation Context (the user is branching from this earlier query):\n- Parent Question: ${parentContext.question}\n- Parent SQL: ${parentContext.sql}\n${parentContext.summary ? `- Parent Result Summary: ${parentContext.summary}\n` : ""}`
    : "";

  const repairSection = previousError
    ? `\nThe previous SQL attempt failed:\nSQL: ${previousError.badSql}\nSQLite Error: ${previousError.errorMsg}\nFix the SQL so it runs cleanly in SQLite.\n`
    : "";

  const prompt = `You are an expert SQLite Business Intelligence SQL generator for the historical Olist Brazilian E-Commerce database (2016–2018).

${SCHEMA_PROMPT_TEXT}

Rules:
1. Return ONLY a single valid SQLite SELECT (or WITH ... SELECT) query.
2. Do NOT include markdown fences, backticks, comments, or explanations.
3. Use clear, readable column aliases (e.g., AS total_revenue, AS order_count) and ROUND(..., 2) for monetary totals/averages.
4. For revenue questions on the sales table, prefer SUM(total_sale) unless the user specifically asks for product price only (price) or shipping (freight_value).
5. For average order value on the sales table, compute ROUND(SUM(total_sale) * 1.0 / COUNT(DISTINCT order_id), 2) AS avg_order_value.
6. If returning grouped or list results, include an ORDER BY and LIMIT (<= 50) so results stay concise and chart-friendly.
${contextSection}${repairSection}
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
  const prompt = `You are a thoughtful Business Intelligence Analyst presenting grounded observations on the historical Olist Brazilian E-Commerce dataset (2016–2018, currency: Brazilian Real, R$).

User Question: ${question}
Executed SQL: ${sql}
Returned Rows (${result.rowCount}${result.truncated ? " shown, capped at 200" : " total"}, preview up to 20):
${JSON.stringify(previewRows, null, 2)}

Instructions:
- Write a crisp, direct observation in 2–3 sentences.
- Cite exact figures from the result (format Brazilian Real values with R$).
- Do NOT claim causation when the data only shows correlation or descriptive totals.
- Do not repeat the SQL query or invent external facts.
- If 0 rows were returned, explain cleanly why no matching data was found and suggest how to broaden the filter.`;

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: prompt,
    config: {
      temperature: 0.2,
    },
  });

  return (response.text ?? "").trim();
}

/**
 * Produces an accurate, deterministic summary directly from SQLite rows when
 * running in Demo Template mode, Direct SQL mode, or when Gemini insight fails.
 */
export function buildDeterministicInsight(
  question: string,
  result: QueryExecutionResult
): string {
  if (result.rowCount === 0) {
    return `No matching rows were returned for "${question}". Try broadening the filter or inspecting the schema.`;
  }

  const cols = result.columns;
  const first = result.rows[0];

  if (result.rowCount === 1) {
    const pairs = cols
      .slice(0, 4)
      .map((c) => `${c.replace(/_/g, " ")}: ${String(first[c] ?? "—")}`)
      .join(" · ");
    return `Single-row result returned (${pairs}).`;
  }

  const labelCol = cols.find((c) => typeof first[c] === "string") ?? cols[0];
  const metricCol =
    cols.find(
      (c) =>
        typeof first[c] === "number" &&
        /revenue|sale|spend|monetary|value|orders|count|actual/i.test(c)
    ) ?? cols.find((c) => typeof first[c] === "number");

  if (labelCol && metricCol) {
    const topLabel = String(first[labelCol] ?? "Top item");
    const topVal = Number(first[metricCol] ?? 0);
    const isMoney = /revenue|sale|price|freight|spend|monetary|value|aov|actual|predicted/i.test(
      metricCol
    );
    const formatted = isMoney
      ? `R$ ${topVal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : topVal.toLocaleString("en-US");
    return `Returned ${result.rowCount}${result.truncated ? "+" : ""} rows in ${result.executionMs} ms. Leading entry by ${metricCol.replace(/_/g, " ")} is ${topLabel} (${formatted}).`;
  }

  return `Returned ${result.rowCount}${result.truncated ? "+" : ""} rows across ${cols.length} columns in ${result.executionMs} ms.`;
}

export interface FallbackTemplate {
  match: (q: string) => boolean;
  sql: string;
  insight: (res: QueryExecutionResult) => string;
}

export const DEMO_FALLBACK_TEMPLATES: FallbackTemplate[] = [
  {
    match: (q) => resolveDemoTemplate(q) !== null,
    sql: "",
    insight: () => "",
  },
];
