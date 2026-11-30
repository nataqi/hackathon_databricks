import type { GoldSubscription } from "../types";
import {
  displayMerchantName,
  formatDate,
  formatSek,
  frequencyLabel,
  statusLabels,
} from "../utils/format";
import { Icon } from "./Icon";

interface SubscriptionCardProps {
  subscription: GoldSubscription;
}

export function SubscriptionCard({ subscription }: SubscriptionCardProps) {
  const initials = displayMerchantName(subscription.merchant)
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2);

  return (
    <details className="subscription-card">
      <summary className="subscription-main">
        <span className={`merchant-mark merchant-mark--${subscription.status}`} aria-hidden="true">
          {initials}
        </span>
        <span className="subscription-copy">
          <span className="subscription-heading">
            <span>
              <strong className="merchant-name">{displayMerchantName(subscription.merchant)}</strong>
              <span className="frequency">{frequencyLabel(subscription.frequency)}</span>
            </span>
            <span className="price-block">
              <strong>{formatSek(subscription.currentPaymentAmountSek)}</strong>
              <span>{subscription.frequency === "monthly" ? "/ month" : "/ year"}</span>
            </span>
          </span>
          <span className="subscription-meta">
            {subscription.status !== "likely_active" && (
              <span className={`status status--${subscription.status}`}>
                {statusLabels[subscription.status]}
              </span>
            )}
            {subscription.frequency === "annual" && (
              <span>{formatSek(subscription.estimatedMonthlyCostSek)} / month on average</span>
            )}
            {subscription.includeInCurrentSpend && (
              <span>Expected payment {formatDate(subscription.expectedNextPaymentDate, false)}</span>
            )}
          </span>
        </span>
        <Icon name="chevron" size={18} />
      </summary>
      <div className="evidence-grid">
        <div>
          <span>Observed payments</span>
          <strong>{subscription.observedPayments}</strong>
        </div>
        <div>
          <span>First observed</span>
          <strong>{formatDate(subscription.firstObservedDate)}</strong>
        </div>
        <div>
          <span>Last observed</span>
          <strong>{formatDate(subscription.lastObservedDate)}</strong>
        </div>
      </div>
    </details>
  );
}
