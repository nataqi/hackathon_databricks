import assert from "node:assert/strict";
import { test } from "node:test";
import { readMonitorData } from "./gold.mjs";

// Synthetic Gold-shaped records exercise the SQL-result boundary, including column order.
const subscription = {
  recurring_series_id: "series-1", merchant_display_name: "NETFLIX.COM", currency: "SEK",
  payment_frequency: "monthly", reference_date: "2026-11-25",
  first_observed_payment_date: "2024-12-14", last_observed_payment_date: "2026-11-14",
  observed_payments: "24", expected_next_payment_date: "2026-12-14",
  current_payment_amount_sek: "149.00", previous_stable_amount_sek: "129.00",
  estimated_monthly_cost_sek: "149.00", estimated_annual_cost_sek: "1788.00",
  subscription_status: "likely_active", is_provisional: "false", include_in_current_spend: "true",
  subscription_category: "Video & Entertainment", ai_confidence: "0.99", account_id: "SYN-ACCOUNT-001",
};
const insight = {
  insight_id: "insight-1", recurring_series_id: "series-1", merchant_display_name: "NETFLIX.COM",
  insight_type: "price_increase", title: "Recurring price increased", event_date: "2026-04-13",
  reference_date: "2026-11-25", subscription_status: "likely_active", payment_frequency: "monthly",
  is_provisional: "false", observed_payments: "24", previous_price_sek: "129.00",
  current_price_sek: "149.00", price_increase_sek: "20.00", price_increase_percent: "15.50",
  last_observed_payment_date: "2026-11-14", expected_next_payment_date: "2026-12-14",
};
function result(record, empty = false) {
  return {
    status: { state: "SUCCEEDED" },
    manifest: { total_row_count: empty ? 0 : 1, schema: { columns: Object.keys(record).map(name => ({ name })) } },
    result: { data_array: empty ? [] : [Object.values(record)] },
  };
}
function requestFor(record, empty = false) {
  return async (_path, options) => {
    const { statement, parameters } = JSON.parse(options.body);
    assert.match(statement, /^SELECT \* FROM team_sparbanken\.natalia_schema\.gold_/);
    assert.match(statement, /WHERE account_id = :account_id/);
    assert.deepEqual(parameters, [{ name: "account_id", value: "SYN-ACCOUNT-001", type: "STRING" }]);
    return result(statement.includes("gold_subscriptions") ? record : insight, empty);
  };
}

test("maps Gold categories and preserves financial fields and insights without exposing extra columns", async () => {
  const data = await readMonitorData(requestFor(subscription), "warehouse");
  const row = data.subscriptions[0];
  assert.equal(row.category, "Video & Entertainment");
  assert.equal(row.currentPaymentAmountSek, 149);
  assert.equal(row.estimatedAnnualCostSek, 1788);
  assert.equal(row.status, "likely_active");
  assert.equal(row.isProvisional, false);
  assert.equal(row.includeInCurrentSpend, true);
  assert.equal(row.ai_confidence, undefined);
  assert.equal(row.account_id, undefined);
  assert.equal(data.insights[0].priceIncreaseSek, 20);
  assert.equal(data.insights[0].type, "price_increase");
});

test("old schemas, null and empty category values use Other without merchant guessing", async () => {
  for (const value of [undefined, null, "", "  "]) {
    const record = { ...subscription, subscription_category: value };
    if (value === undefined) delete record.subscription_category;
    const data = await readMonitorData(requestFor(record), "warehouse");
    assert.equal(data.subscriptions[0].category, "Other");
  }
});

test("empty results remain empty", async () => {
  const data = await readMonitorData(requestFor(subscription, true), "warehouse");
  assert.deepEqual(data.subscriptions, []);
  assert.deepEqual(data.insights, []);
});

test("missing financial schema fields fail rather than producing partial data", async () => {
  const record = { ...subscription };
  delete record.estimated_monthly_cost_sek;
  await assert.rejects(readMonitorData(requestFor(record), "warehouse"), /Unexpected Gold result schema/);
});
