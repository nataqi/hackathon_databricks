import type { GoldSubscription } from "../types";
import { displayMerchantName, formatSek } from "../utils/format";
import { Icon } from "./Icon";

export function SpendBreakdown({ subscriptions }: { subscriptions: GoldSubscription[] }) {
  const maximum = Math.max(1, ...subscriptions.map((item) => item.estimatedMonthlyCostSek));

  return (
    <details className="support-details">
      <summary>Monthly spending breakdown <Icon name="chevron" size={18} /></summary>
      <div className="breakdown-list">
        {subscriptions.map((subscription) => (
          <div className="breakdown-row" key={subscription.id}>
            <span>{displayMerchantName(subscription.merchant)}</span>
            <div className="bar-track" aria-hidden="true">
              <span
                className="bar-fill"
                style={{ width: `${(subscription.estimatedMonthlyCostSek / maximum) * 100}%` }}
              />
            </div>
            <strong>{formatSek(subscription.estimatedMonthlyCostSek)}</strong>
          </div>
        ))}
      </div>
    </details>
  );
}
