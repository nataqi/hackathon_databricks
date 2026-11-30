import type { GoldSubscription } from "../types";
import { displayMerchantName, formatSek, frequencyLabel } from "../utils/format";

export function SubscriptionCard({ subscription }: { subscription: GoldSubscription }) {
  const name = displayMerchantName(subscription.merchant);
  const initials = name.split(" ").map((word) => word[0]).join("").slice(0, 2);

  return (
    <li className="subscription-row">
      <span className="merchant-mark" aria-hidden="true">{initials}</span>
      <div className="subscription-service">
        <strong className="merchant-name">{name}</strong>
      </div>
      <div className="subscription-price">
        <strong>{formatSek(subscription.currentPaymentAmountSek)}</strong>
        <span>{frequencyLabel(subscription.frequency)}</span>
      </div>
    </li>
  );
}
