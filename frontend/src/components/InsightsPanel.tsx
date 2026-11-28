import { useState } from "react";
import type { GoldInsight, InsightType } from "../types";
import { displayMerchantName, formatDate, formatSek } from "../utils/format";
import { Icon, type IconName } from "./Icon";

type InsightFilter = "all" | InsightType;

const filters: { id: InsightFilter; label: string }[] = [
  { id: "all", label: "Alla" },
  { id: "price_increase", label: "Prishöjningar" },
  { id: "recently_detected", label: "Nya" },
  { id: "possibly_stopped", label: "Saknade" },
];

const insightIcons: Record<InsightType, IconName> = {
  price_increase: "trend",
  recently_detected: "spark",
  possibly_stopped: "clock",
};

function insightTitle(insight: GoldInsight) {
  if (insight.type === "price_increase") return "Priset har ökat";
  if (insight.type === "recently_detected") {
    return insight.isProvisional ? "Nytt mönster att följa" : "Nytt återkommande mönster";
  }
  return "Förväntad betalning har inte observerats";
}

function insightDescription(insight: GoldInsight) {
  if (
    insight.type === "price_increase" &&
    insight.previousPriceSek !== null &&
    insight.currentPriceSek !== null &&
    insight.priceIncreasePercent !== null
  ) {
    return `${formatSek(insight.previousPriceSek)} blev ${formatSek(insight.currentPriceSek)} (${insight.priceIncreasePercent.toLocaleString("sv-SE")} %).`;
  }
  if (insight.type === "recently_detected") {
    const observationText = `${insight.observedPayments} återkommande betalningar har observerats.`;
    return insight.isProvisional
      ? `${observationText} Underlaget är fortfarande preliminärt.`
      : `${observationText} Mönstret bedöms som troligen aktivt.`;
  }
  if (insight.type === "possibly_stopped") {
    return `Senast betald ${formatDate(insight.lastObservedDate)}. Kontrollera status hos leverantören.`;
  }
  return "En höjning har observerats i återkommande betalningar.";
}

export function InsightsPanel({ insights }: { insights: GoldInsight[] }) {
  const [filter, setFilter] = useState<InsightFilter>("all");
  const visibleInsights = filter === "all" ? insights : insights.filter((item) => item.type === filter);

  return (
    <div className="insights-panel">

      <div className="filter-tabs" role="group" aria-label="Filtrera insikter">
        {filters.map((item) => (
          <button
            aria-pressed={filter === item.id}
            key={item.id}
            onClick={() => setFilter(item.id)}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>

      {filter === "possibly_stopped" && <p className="panel-note">En utebliven betalning betyder inte att abonnemanget är avslutat.</p>}
      <div className="insight-list" aria-live="polite">
        {visibleInsights.length === 0 && <p>Inga insikter i den här kategorin.</p>}
        {visibleInsights.map((insight) => (
          <article className={`insight-card insight-card--${insight.type}`} key={insight.id}>
            <div className="insight-icon">
              <Icon name={insightIcons[insight.type]} size={21} />
            </div>
            <div className="insight-content">
              <div className="insight-topline">
                <span>{displayMerchantName(insight.merchant)}</span>
                <time dateTime={insight.eventDate}>{formatDate(insight.eventDate)}</time>
              </div>
              <h2>{insightTitle(insight)}</h2>
              <p>{insightDescription(insight)}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
