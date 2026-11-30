import { useState } from "react";
import type { GoldInsight, InsightType } from "../types";
import { displayMerchantName, formatDate, formatSek, statusLabels } from "../utils/format";
import { Icon, type IconName } from "./Icon";

const categories: { id: InsightType; title: string; filter: string; icon: IconName }[] = [
  { id: "price_increase", title: "Price increases", filter: "Price increases", icon: "trend" },
  { id: "recently_detected", title: "New subscription patterns", filter: "New patterns", icon: "spark" },
  { id: "possibly_stopped", title: "Missing expected payments", filter: "Missing payments", icon: "clock" },
];

function InsightRow({ insight }: { insight: GoldInsight }) {
  let event;
  let impact;
  let detail;

  switch (insight.type) {
    case "price_increase":
      event = insight.previousPriceSek !== null && insight.currentPriceSek !== null
        ? `${formatSek(insight.previousPriceSek)} → ${formatSek(insight.currentPriceSek)}`
        : "Higher recurring price";
      if (insight.priceIncreaseSek !== null) {
        const period = insight.frequency === "monthly" ? "month" : "year";
        impact = `+${formatSek(insight.priceIncreaseSek)} / ${period}`;
      }
      detail = <>Higher price first seen on {formatDate(insight.eventDate)}.{insight.priceIncreasePercent !== null && (
        <> The price went up by {insight.priceIncreasePercent.toLocaleString("en-GB")}%.</>
      )}</>;
      break;
    case "recently_detected":
      event = `${insight.observedPayments} observed payments`;
      impact = insight.isProvisional ? statusLabels.uncertain : statusLabels[insight.status];
      detail = <>First payment observed on {formatDate(insight.eventDate)}. Last payment observed on {formatDate(insight.lastObservedDate)}.</>;
      break;
    case "possibly_stopped":
      event = `Expected on ${formatDate(insight.expectedNextPaymentDate)}`;
      detail = <>Last payment observed on {formatDate(insight.lastObservedDate)}. Check the subscription status with the provider.</>;
      break;
  }

  return (
    <details className="insight-row">
      <summary>
        <span className="insight-merchant">{displayMerchantName(insight.merchant)}</span>
        <span className="insight-event">{event}</span>
        {impact && <span className="insight-impact">{impact}</span>}
        <Icon name="chevron" size={18} />
      </summary>
      <p className="insight-detail">{detail}</p>
    </details>
  );
}

export function InsightsPanel({ insights }: { insights: GoldInsight[] }) {
  const [filter, setFilter] = useState<"all" | InsightType>("all");
  const groups = categories.map((category) => ({
    ...category,
    insights: insights.filter((insight) => insight.type === category.id),
  }));
  const visibleGroups = groups.filter((group) =>
    group.insights.length > 0 && (filter === "all" || filter === group.id),
  );

  return (
    <div className="insights-panel">
      {insights.length > 0 && (
        <div className="filter-tabs" role="group" aria-label="Filter insights">
          <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All</button>
          {groups.filter((group) => group.insights.length > 0).map(({ id, filter: label }) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
          ))}
        </div>
      )}

      <div className="insight-groups">
        {visibleGroups.length === 0 && <p className="panel-note">No insights to show.</p>}
        {visibleGroups.map((group) => (
          <section className={`insight-group insight-group--${group.id}`} key={group.id} aria-labelledby={`insight-${group.id}`}>
            <h2 id={`insight-${group.id}`}><Icon name={group.icon} size={18} />{group.title}</h2>
            <div className="insight-list">
              {group.insights.map((insight) => <InsightRow key={insight.id} insight={insight} />)}
            </div>
            {group.id === "possibly_stopped" && (
              <p className="panel-note">A missing expected payment does not confirm cancellation.</p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
