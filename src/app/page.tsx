import analyticsSnapshot from "@/data/analytics-snapshot.json";
import { QueryMateApp } from "@/components/QueryMateApp";
import type { AnalyticsSnapshot } from "@/components/DashboardPanels";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const geminiConfigured = Boolean(process.env.GOOGLE_API_KEY?.trim());
  return (
    <QueryMateApp
      data={analyticsSnapshot as AnalyticsSnapshot}
      geminiConfigured={geminiConfigured}
    />
  );
}
