const schema = "team_sparbanken.natalia_schema";
const subscriptionTable = `${schema}.gold_subscriptions`;
const insightTable = `${schema}.gold_insights`;
const demoAccount = "SYN-ACCOUNT-001";

const commonFields = {
  merchant: "merchant_display_name",
  frequency: "payment_frequency",
  referenceDate: "reference_date",
  lastObservedDate: "last_observed_payment_date",
  observedPayments: "observed_payments",
  expectedNextPaymentDate: "expected_next_payment_date",
  status: "subscription_status",
  isProvisional: "is_provisional",
};

const subscriptionFields = {
  ...commonFields,
  id: "recurring_series_id",
  currency: "currency",
  category: "subscription_category",
  firstObservedDate: "first_observed_payment_date",
  currentPaymentAmountSek: "current_payment_amount_sek",
  previousStableAmountSek: "previous_stable_amount_sek",
  estimatedMonthlyCostSek: "estimated_monthly_cost_sek",
  estimatedAnnualCostSek: "estimated_annual_cost_sek",
  includeInCurrentSpend: "include_in_current_spend",
};

const insightFields = {
  ...commonFields,
  id: "insight_id",
  subscriptionId: "recurring_series_id",
  type: "insight_type",
  title: "title",
  eventDate: "event_date",
  previousPriceSek: "previous_price_sek",
  currentPriceSek: "current_price_sek",
  priceIncreaseSek: "price_increase_sek",
  priceIncreasePercent: "price_increase_percent",
};

const numericFields = new Set([
  "observedPayments", "currentPaymentAmountSek", "previousStableAmountSek",
  "estimatedMonthlyCostSek", "estimatedAnnualCostSek", "previousPriceSek",
  "currentPriceSek", "priceIncreaseSek", "priceIncreasePercent",
]);
const booleanFields = new Set(["isProvisional", "includeInCurrentSpend"]);

function mapValue(field, value) {
  if (field === "category") return typeof value === "string" && value.trim() ? value.trim() : "Other";
  if (value === null) return null;
  if (numericFields.has(field)) {
    const number = Number(value);
    if (typeof value !== "string" || value.trim() === "" || !Number.isFinite(number)) {
      throw new Error(`Invalid numeric field: ${field}`);
    }
    return number;
  }
  if (booleanFields.has(field)) {
    if (value !== "true" && value !== "false") throw new Error(`Invalid boolean field: ${field}`);
    return value === "true";
  }
  return value;
}

async function readTable(request, warehouseId, table, fields, orderBy) {
  // Read the schema from the result so the API also works before the category rollout.
  // Only the explicit field allowlist below is exposed to the browser.
  const statement = `SELECT * FROM ${table} WHERE account_id = :account_id ORDER BY ${orderBy}`;
  const path = "/api/2.0/sql/statements";
  const response = await request(path, {
    method: "POST",
    body: JSON.stringify({
      warehouse_id: warehouseId,
      statement,
      parameters: [{ name: "account_id", value: demoAccount, type: "STRING" }],
      disposition: "INLINE",
      format: "JSON_ARRAY",
      wait_timeout: "50s",
      on_wait_timeout: "CANCEL",
    }),
  });
  if (response.status?.state !== "SUCCEEDED" || !response.manifest || response.manifest.truncated) {
    throw new Error(`Gold query did not return complete results (${response.status?.state ?? "unknown"})`);
  }

  const columns = response.manifest.schema.columns.map(({ name }) => name);
  if (!Object.entries(fields).every(([field, column]) => field === "category" || columns.includes(column))) {
    throw new Error("Unexpected Gold result schema");
  }

  const rows = [];
  let chunk = response.result;
  while (chunk) {
    for (const row of chunk.data_array ?? []) {
      rows.push(Object.fromEntries(Object.entries(fields).map(([field, column]) => [
        field, mapValue(field, row[columns.indexOf(column)]),
      ])));
    }
    if (chunk.next_chunk_index == null) break;
    chunk = await request(`${path}/${encodeURIComponent(response.statement_id)}/result/chunks/${chunk.next_chunk_index}`);
  }
  if (rows.length !== response.manifest.total_row_count) throw new Error("Incomplete Gold result");
  return rows;
}

export async function readMonitorData(request, warehouseId) {
  const [subscriptions, insights] = await Promise.all([
    readTable(request, warehouseId, subscriptionTable, subscriptionFields,
      "estimated_monthly_cost_sek DESC, merchant_display_name"),
    readTable(request, warehouseId, insightTable, insightFields, "event_date DESC, insight_id"),
  ]);
  const dates = [...subscriptions, ...insights].map((row) => row.referenceDate).filter(Boolean).sort();
  return {
    subscriptions,
    insights,
    source: {
      subscriptionTable,
      insightTable,
      referenceDate: dates.at(-1) ?? null,
      isSynthetic: true,
      mode: "live",
    },
  };
}
