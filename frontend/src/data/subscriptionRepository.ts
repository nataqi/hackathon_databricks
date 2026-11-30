import type { MonitorData } from "../types";

export async function getMonitorData(): Promise<MonitorData> {
  if (import.meta.env.DEV && import.meta.env.MODE === "demo") {
    const { goldInsights, goldSubscriptions } = await import("./goldSnapshot");
    return {
      subscriptions: goldSubscriptions,
      insights: goldInsights,
      source: {
        subscriptionTable: "team_sparbanken.natalia_schema.gold_subscriptions",
        insightTable: "team_sparbanken.natalia_schema.gold_insights",
        referenceDate: "2026-11-25",
        isSynthetic: true,
        mode: "snapshot",
      },
    };
  }

  const response = await fetch("/api/monitor", { cache: "no-store" });
  if (!response.ok) throw new Error("Subscription data is unavailable");
  return response.json();
}
