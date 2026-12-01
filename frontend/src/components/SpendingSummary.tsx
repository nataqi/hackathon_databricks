import { formatSek } from "../utils/format";

export function SpendingSummary({
  monthlyTotal,
  annualTotal,
  subscriptionCount,
  changesCount,
  onReviewChanges,
  planAnnualTotal,
  planSelectedCount,
  onOpenPlan,
}: {
  monthlyTotal: number;
  annualTotal: number;
  subscriptionCount: number;
  changesCount: number;
  onReviewChanges: () => void;
  planAnnualTotal: number;
  planSelectedCount: number;
  onOpenPlan: () => void;
}) {
  return (
    <div className="overview-cards">
      <div className="overview-card">
        <span className="overview-label">You pay every month</span>
        <strong className="overview-figure">{formatSek(monthlyTotal)}</strong>
        <span className="overview-note">
          {formatSek(annualTotal)} per year · {subscriptionCount} subscriptions
        </span>
      </div>

      <div className="overview-card">
        <span className="overview-label">Since last month</span>
        <strong className="overview-figure">
          {changesCount > 0 ? `${changesCount} changes` : "All caught up"}
        </strong>
        <button type="button" className="overview-link" onClick={onReviewChanges}>
          {changesCount > 0 ? "Review changes →" : "See your subscriptions →"}
        </button>
      </div>

      <div className="overview-card overview-card--highlight">
        <span className="overview-label">Your savings plan</span>
        <strong className="overview-figure">{formatSek(planAnnualTotal)}/yr</strong>
        <button type="button" className="overview-link" onClick={onOpenPlan}>
          {planSelectedCount > 0 ? `${planSelectedCount} selected · Open plan →` : "Nothing selected yet →"}
        </button>
      </div>
    </div>
  );
}
