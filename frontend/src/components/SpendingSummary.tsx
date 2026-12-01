import { formatSek } from "../utils/format";

export function SpendingSummary({
  monthlyTotal,
  annualTotal,
  subscriptionCount,
  insightCount,
  priceIncreaseCount,
}: {
  monthlyTotal: number;
  annualTotal: number;
  subscriptionCount: number;
  insightCount: number;
  priceIncreaseCount: number;
}) {
  return (
    <section className="overview-cards" aria-label="Subscription overview">
      <div className="overview-card overview-card--primary">
        <h2 className="overview-label">Estimated monthly spend</h2>
        <p className="overview-figure">
          {formatSek(monthlyTotal)} <span className="overview-unit">/ month</span>
        </p>
        <p className="overview-note">
          {formatSek(annualTotal)} per year · {subscriptionCount} {subscriptionCount === 1 ? "subscription" : "subscriptions"} included
        </p>
      </div>

      <div className="overview-card">
        <h2 className="overview-label">Subscription activity</h2>
        <p className="overview-figure">
          {insightCount} <span className="overview-unit">{insightCount === 1 ? "insight" : "insights"} detected</span>
        </p>
        <p className="overview-note">
          {priceIncreaseCount} price {priceIncreaseCount === 1 ? "increase" : "increases"}
        </p>
      </div>
    </section>
  );
}
