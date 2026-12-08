import { NextRequest, NextResponse } from "next/server";
import { executeReadOnlyQuery } from "@/lib/db";
import { sanitizeAndValidateSql } from "@/lib/sql-guard";
import {
  buildDeterministicInsight,
  generateInsightWithGemini,
  generateSqlWithGemini,
  type ParentQueryContext,
} from "@/lib/gemini";
import {
  resolveDemoTemplate,
  STARTER_QUESTIONS,
  SUPPORTED_DEMO_TOPICS,
} from "@/lib/demo-templates";

export const runtime = "nodejs";

interface QueryRequestBody {
  question?: string;
  customSql?: string;
  apiKey?: string;
  parentContext?: ParentQueryContext;
}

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

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as QueryRequestBody;
    const question = (body.question ?? "").trim();
    const customSql = (body.customSql ?? "").trim();
    const userApiKey = (body.apiKey ?? "").trim();
    const parentContext =
      body.parentContext &&
      typeof body.parentContext.question === "string" &&
      typeof body.parentContext.sql === "string"
        ? {
            question: body.parentContext.question.slice(0, 300),
            sql: body.parentContext.sql.slice(0, 1500),
            summary: body.parentContext.summary?.slice(0, 300),
          }
        : undefined;

    if (!question && !customSql) {
      return NextResponse.json(
        { error: "Please enter a business question or SQL query." },
        { status: 400 }
      );
    }

    if (question.length > 500) {
      return NextResponse.json(
        { error: "Question is too long (max 500 characters)." },
        { status: 400 }
      );
    }

    const effectiveKey = userApiKey || process.env.GOOGLE_API_KEY?.trim() || "";
    const configuredModel = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

    // 1. Direct read-only SQL execution mode (when user edits generated SQL)
    if (customSql) {
      const check = sanitizeAndValidateSql(customSql);
      if (!check.valid) {
        return NextResponse.json(
          { error: check.error || "Invalid SQL query.", sql: check.sql },
          { status: 400 }
        );
      }

      let result;
      try {
        result = await executeReadOnlyQuery(check.sql);
      } catch (sqlErr) {
        return NextResponse.json(
          {
            error:
              sqlErr instanceof Error
                ? `SQLite error: ${sqlErr.message}`
                : "SQLite execution error.",
            sql: check.sql,
          },
          { status: 400 }
        );
      }

      let insight = buildDeterministicInsight(
        question || "Custom SQL Query",
        result
      );
      let insightSource: "gemini" | "deterministic" = "deterministic";
      let insightFallbackReason: string | undefined;

      if (effectiveKey && question) {
        try {
          insight = await generateInsightWithGemini(
            question,
            check.sql,
            result,
            effectiveKey
          );
          insightSource = "gemini";
        } catch (err) {
          insightFallbackReason =
            err instanceof Error
              ? "AI insight unavailable; showing deterministic summary."
              : "AI insight unavailable.";
        }
      }

      const anatomy: QueryAnatomy = {
        generator: "direct-sql",
        model: insightSource === "gemini" ? configuredModel : null,
        validation: {
          passed: true,
          limitEnforced: Boolean(check.limitEnforced),
        },
        repair: { attempted: false, succeeded: false },
        insightSource,
        insightFallbackReason,
        usedParentContext: false,
      };

      return NextResponse.json({
        question: question || "Custom SQL Query",
        sql: check.sql,
        ...result,
        insight,
        mode: "sql-direct" as const,
        anatomy,
      });
    }

    // 2. Natural-language mode with live Gemini
    if (effectiveKey) {
      let repairAttempted = false;
      let repairSucceeded = false;
      let repairReason: string | undefined;

      let rawSql = await generateSqlWithGemini(
        question,
        undefined,
        effectiveKey,
        parentContext
      );
      let validation = sanitizeAndValidateSql(rawSql);

      if (!validation.valid) {
        repairAttempted = true;
        repairReason = validation.error || "Generated SQL failed safety guard";
        rawSql = await generateSqlWithGemini(
          question,
          {
            badSql: rawSql,
            errorMsg: repairReason,
          },
          effectiveKey,
          parentContext
        );
        validation = sanitizeAndValidateSql(rawSql);
        if (validation.valid) {
          repairSucceeded = true;
        }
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
        repairAttempted = true;
        repairReason = errMsg;

        const repairedRaw = await generateSqlWithGemini(
          question,
          { badSql: validation.sql, errorMsg: errMsg },
          effectiveKey,
          parentContext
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
        try {
          result = await executeReadOnlyQuery(validation.sql);
          repairSucceeded = true;
        } catch (retryErr) {
          return NextResponse.json(
            {
              error:
                retryErr instanceof Error
                  ? `SQL execution failed after repair: ${retryErr.message}`
                  : "SQL execution failed after repair.",
              sql: validation.sql,
            },
            { status: 422 }
          );
        }
      }

      // Independent AI insight generation: never discard valid SQL results if insight fails
      let insight: string;
      let insightSource: "gemini" | "deterministic" = "gemini";
      let insightFallbackReason: string | undefined;
      try {
        insight = await generateInsightWithGemini(
          question,
          validation.sql,
          result,
          effectiveKey
        );
      } catch {
        insight = buildDeterministicInsight(question, result);
        insightSource = "deterministic";
        insightFallbackReason =
          "AI insight call failed; showing deterministic summary from SQLite rows.";
      }

      const anatomy: QueryAnatomy = {
        generator: "gemini",
        model: configuredModel,
        validation: {
          passed: true,
          limitEnforced: Boolean(validation.limitEnforced),
        },
        repair: {
          attempted: repairAttempted,
          succeeded: repairSucceeded,
          ...(repairReason ? { reason: repairReason } : {}),
        },
        insightSource,
        ...(insightFallbackReason ? { insightFallbackReason } : {}),
        usedParentContext: Boolean(parentContext),
      };

      return NextResponse.json({
        question,
        sql: validation.sql,
        ...result,
        insight,
        mode: "live-gemini" as const,
        anatomy,
      });
    }

    // 3. Deterministic Demo Template Mode (only when GOOGLE_API_KEY is missing)
    const template = resolveDemoTemplate(question);
    if (template) {
      const check = sanitizeAndValidateSql(template.sql);
      if (!check.valid) {
        return NextResponse.json(
          { error: check.error || "Template SQL validation failed." },
          { status: 500 }
        );
      }
      const result = await executeReadOnlyQuery(check.sql);
      const anatomy: QueryAnatomy = {
        generator: "demo-template",
        model: null,
        validation: {
          passed: true,
          limitEnforced: Boolean(check.limitEnforced),
        },
        repair: { attempted: false, succeeded: false },
        insightSource: "deterministic",
        usedParentContext: false,
      };

      return NextResponse.json({
        question,
        sql: check.sql,
        ...result,
        insight: template.insight(result),
        mode: "demo-fallback" as const,
        anatomy,
      });
    }

    return NextResponse.json(
      {
        error:
          "Demo mode supports curated & scoped analytical patterns without an API key. Add a Gemini API key in Engine Settings to run arbitrary free-form questions, or pick a supported investigation below.",
        needsApiKey: true,
        supportedTopics: SUPPORTED_DEMO_TOPICS,
        suggestedAlternatives: STARTER_QUESTIONS,
      },
      { status: 400 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
