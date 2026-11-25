import { NextRequest, NextResponse } from "next/server";
import { executeReadOnlyQuery } from "@/lib/db";
import { sanitizeAndValidateSql } from "@/lib/sql-guard";
import {
  DEMO_FALLBACK_TEMPLATES,
  generateInsightWithGemini,
  generateSqlWithGemini,
} from "@/lib/gemini";

export const runtime = "nodejs";

interface QueryRequestBody {
  question?: string;
  customSql?: string;
  apiKey?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as QueryRequestBody;
    const question = (body.question ?? "").trim();
    const customSql = (body.customSql ?? "").trim();
    const userApiKey = (body.apiKey ?? "").trim();

    if (!question && !customSql) {
      return NextResponse.json(
        { error: "Please enter a business question or SQL query." },
        { status: 400 }
      );
    }

    const effectiveKey = userApiKey || process.env.GOOGLE_API_KEY?.trim() || "";

    // Direct read-only SQL execution mode (when user edits generated SQL)
    if (customSql) {
      const check = sanitizeAndValidateSql(customSql);
      if (!check.valid) {
        return NextResponse.json(
          { error: check.error || "Invalid SQL query.", sql: check.sql },
          { status: 400 }
        );
      }

      const result = await executeReadOnlyQuery(check.sql);
      let insight = `Executed custom SQL query in ${result.executionMs} ms, returning ${result.rowCount} row${result.rowCount === 1 ? "" : "s"}.`;
      let mode: "live-gemini" | "sql-direct" = "sql-direct";

      if (effectiveKey && question) {
        try {
          insight = await generateInsightWithGemini(
            question,
            check.sql,
            result,
            effectiveKey
          );
          mode = "live-gemini";
        } catch {
          // Keep deterministic summary if insight generation fails
        }
      }

      return NextResponse.json({
        question: question || "Custom SQL Query",
        sql: check.sql,
        ...result,
        insight,
        mode,
      });
    }

    // Natural-language mode with live Gemini
    if (effectiveKey) {
      let rawSql = await generateSqlWithGemini(question, undefined, effectiveKey);
      let validation = sanitizeAndValidateSql(rawSql);

      if (!validation.valid) {
        rawSql = await generateSqlWithGemini(
          question,
          {
            badSql: rawSql,
            errorMsg: validation.error || "Invalid SQL syntax",
          },
          effectiveKey
        );
        validation = sanitizeAndValidateSql(rawSql);
      }

      if (!validation.valid) {
        return NextResponse.json(
          {
            error:
              validation.error ||
              "Could not generate a safe read-only SQL query for that question.",
            sql: validation.sql,
          },
          { status: 422 }
        );
      }

      let result;
      try {
        result = await executeReadOnlyQuery(validation.sql);
      } catch (sqlErr) {
        // Automatic 1-step SQL self-repair with Gemini
        const errMsg =
          sqlErr instanceof Error ? sqlErr.message : "SQLite execution error";
        const repairedRaw = await generateSqlWithGemini(
          question,
          { badSql: validation.sql, errorMsg: errMsg },
          effectiveKey
        );
        const repairedCheck = sanitizeAndValidateSql(repairedRaw);
        if (!repairedCheck.valid) {
          return NextResponse.json(
            {
              error: `SQL execution failed: ${errMsg}`,
              sql: validation.sql,
            },
            { status: 422 }
          );
        }
        validation = repairedCheck;
        result = await executeReadOnlyQuery(validation.sql);
      }

      const insight = await generateInsightWithGemini(
        question,
        validation.sql,
        result,
        effectiveKey
      );

      return NextResponse.json({
        question,
        sql: validation.sql,
        ...result,
        insight,
        mode: "live-gemini",
      });
    }

    // Fallback mode only if GOOGLE_API_KEY is missing in environment
    const template = DEMO_FALLBACK_TEMPLATES.find((t) => t.match(question));
    if (template) {
      const check = sanitizeAndValidateSql(template.sql);
      const result = await executeReadOnlyQuery(check.sql);
      return NextResponse.json({
        question,
        sql: check.sql,
        ...result,
        insight: template.insight(result),
        mode: "demo-fallback",
      });
    }

    return NextResponse.json(
      {
        error:
          "GOOGLE_API_KEY is not configured on the server. Add GOOGLE_API_KEY in Vercel Environment Variables (or paste a temporary Gemini API key in Settings) to ask custom free-form questions.",
        needsApiKey: true,
      },
      { status: 400 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
