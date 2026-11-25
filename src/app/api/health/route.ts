import { NextResponse } from "next/server";
import { executeReadOnlyQuery } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  try {
    const dbCheck = await executeReadOnlyQuery(
      "SELECT COUNT(*) AS sales_rows FROM sales"
    );
    const hasGeminiKey = Boolean(process.env.GOOGLE_API_KEY?.trim());
    return NextResponse.json({
      status: "ok",
      database: "connected",
      salesRows: dbCheck.rows[0]?.sales_rows ?? 0,
      geminiConfigured: hasGeminiKey,
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        message: err instanceof Error ? err.message : "Database check failed",
      },
      { status: 500 }
    );
  }
}
