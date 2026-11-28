import type { MonitorData } from "../types";
import { goldInsights, goldSubscriptions } from "./goldSnapshot";

const snapshot: MonitorData = {
  subscriptions: goldSubscriptions,
  insights: goldInsights,
  source: {
    subscriptionTable: "team_sparbanken.natalia_schema.gold_subscriptions",
    insightTable: "team_sparbanken.natalia_schema.gold_insights",
    referenceDate: "2026-11-25",
    isSynthetic: true,
  },
};

// This repository boundary can later call a server-side endpoint without
// changing the UI components. It intentionally exposes no Databricks details.
export async function getMonitorData(): Promise<MonitorData> {
  return structuredClone(snapshot);
}
