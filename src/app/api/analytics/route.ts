import { NextResponse } from "next/server";
import analyticsSnapshot from "@/data/analytics-snapshot.json";
import { SCHEMA_TABLES } from "@/lib/schema";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    ...analyticsSnapshot,
    schema: SCHEMA_TABLES,
    geminiConfigured: Boolean(process.env.GOOGLE_API_KEY?.trim()),
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  });
}
