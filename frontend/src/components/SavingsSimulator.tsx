import { useState } from "react";
import type { GoldSubscription } from "../types";
import { displayMerchantName, formatSek } from "../utils/format";
import { Icon } from "./Icon";

export function SavingsSimulator({ subscriptions }: { subscriptions: GoldSubscription[] }) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selected = subscriptions.filter((item) => selectedIds.includes(item.id));
  const remaining = subscriptions.filter((item) => !selectedIds.includes(item.id));
  const monthlySavings = selected.reduce((sum, item) => sum + item.estimatedMonthlyCostSek, 0);
  const annualSavings = selected.reduce((sum, item) => sum + item.estimatedAnnualCostSek, 0);
  const monthlyRemaining = remaining.reduce((sum, item) => sum + item.estimatedMonthlyCostSek, 0);
  const annualRemaining = remaining.reduce((sum, item) => sum + item.estimatedAnnualCostSek, 0);

  function toggleSubscription(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  return (
    <div className="savings-layout">
      <fieldset className="savings-options">
        <legend>Select likely active subscriptions</legend>
        {subscriptions.map((subscription) => (
          <label className={selectedIds.includes(subscription.id) ? "is-selected" : ""} key={subscription.id}>
            <input
              checked={selectedIds.includes(subscription.id)}
              onChange={() => toggleSubscription(subscription.id)}
              type="checkbox"
            />
            <span className="custom-checkbox"><Icon name="check" size={15} /></span>
            <span className="option-name">{displayMerchantName(subscription.merchant)}</span>
            <span className="option-cost">
              <strong>{formatSek(subscription.estimatedMonthlyCostSek)} / month</strong>
              <span>{formatSek(subscription.estimatedAnnualCostSek)} / year</span>
            </span>
          </label>
        ))}
        {subscriptions.length === 0 && <p>No subscriptions available to select.</p>}
      </fieldset>

      <div className="savings-result">
        <section className={`summary-card savings-summary${selected.length === 0 ? " savings-summary--empty" : ""}`} aria-labelledby="savings-title">
          <h2 id="savings-title">Potential savings</h2>
          <div aria-live="polite" aria-atomic="true">
            {selected.length > 0 ? (
              <>
                <dl className="savings-amounts">
                  <div><dt>Per year</dt><dd>{formatSek(annualSavings)}</dd></div>
                  <div><dt>Per month</dt><dd>{formatSek(monthlySavings)}</dd></div>
                </dl>
                <div className="remaining-cost">
                  <h3>Remaining estimated spending</h3>
                  <p>{formatSek(monthlyRemaining)} per month · {formatSek(annualRemaining)} per year</p>
                </div>
              </>
            ) : (
              <p className="savings-empty">{subscriptions.length > 0
                ? "Select a subscription to see how much you could save."
                : "There are no likely active subscriptions to estimate savings for."}</p>
            )}
          </div>
        </section>
        <p className="panel-note">This estimate assumes you cancel the selected subscriptions. The simulator does not cancel them.</p>
      </div>
    </div>
  );
}
