import { useMemo, useState } from "react";
import type { GoldSubscription } from "../types";
import { displayMerchantName, formatSek } from "../utils/format";
import { Icon } from "./Icon";

export function SavingsSimulator({ subscriptions }: { subscriptions: GoldSubscription[] }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selected = useMemo(
    () => subscriptions.filter((item) => selectedIds.includes(item.id)),
    [selectedIds, subscriptions],
  );
  const monthlySavings = selected.reduce((sum, item) => sum + item.estimatedMonthlyCostSek, 0);
  const annualSavings = selected.reduce((sum, item) => sum + item.estimatedAnnualCostSek, 0);

  function toggleSubscription(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <div className="savings-layout">
      <fieldset className="savings-options">
        <legend>Välj troligen aktiva abonnemang</legend>
        {subscriptions.map((subscription) => (
          <label className={selectedIds.includes(subscription.id) ? "is-selected" : ""} key={subscription.id}>
            <input
              checked={selectedIds.includes(subscription.id)}
              onChange={() => toggleSubscription(subscription.id)}
              type="checkbox"
            />
            <span className="custom-checkbox"><Icon name="check" size={15} /></span>
            <span className="option-name">{displayMerchantName(subscription.merchant)}</span>
            <strong>{formatSek(subscription.estimatedMonthlyCostSek)} / mån</strong>
          </label>
        ))}
        {subscriptions.length === 0 && <p>Inga abonnemang kan väljas.</p>}
      </fieldset>

      <section className="summary-card savings-result" aria-labelledby="savings-title">
        <h2 id="savings-title">Möjlig besparing</h2>
        <dl className="summary-amounts" aria-live="polite" aria-atomic="true">
          <div><dt>Per månad</dt><dd>{formatSek(monthlySavings)}</dd></div>
          <div><dt>Per år</dt><dd>{formatSek(annualSavings)}</dd></div>
        </dl>
        <p>Om de valda abonnemangen avslutas. Simuleringen avslutar inga abonnemang.</p>
      </section>
    </div>
  );
}
