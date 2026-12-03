# Smart Transaction Monitor implementation

## Data and execution

The prototype uses 2,000 synthetic SEK transactions for one fictional account, covering December 1, 2024 through November 25, 2026. The statement CSV was uploaded manually to the workspace’s `bronze_transactions` table. Bronze is the Job input. The Job has no ingestion task. Run `python3 backend/generate_synthetic_data.py` from the repository root to recreate the fixture. The generator's evaluation labels stay offline.

The eight SQL files are kept in the repository and deployed as Databricks Workspace files. The Lakeflow Job runs them in the order below on a configured SQL warehouse. Each task waits for the previous task to succeed. The Job is manually triggered and has no schedule. Repository changes to these files need to be uploaded before the Job uses them.

| Stage | SQL file | What it does |
|---|---|---|
| 1. Silver transaction cleaning | [silver_transactions.sql](../databricks/silver_transactions.sql) | Types dates and amounts, preserves raw fields, and cleans payment descriptions in `silver_transactions`. |
| 2. Merchant identity resolution | [merchant_resolved_transactions.sql](../databricks/merchant_resolved_transactions.sql) | Assigns merchant IDs using descriptor, cadence, and amount evidence. Ambiguous merchants stay unresolved. |
| 3. Recurring payment detection | [recurring_payment_candidates.sql](../databricks/recurring_payment_candidates.sql) | Detects cadence, records supporting evidence, and assigns series IDs in `resolved_recurring_payment_candidates`. A merchant can have more than one series. |
| 4. Recurring transaction linking | [recurring_series_transactions.sql](../databricks/recurring_series_transactions.sql) | Links each resolved series to the underlying transaction IDs. |
| 5. Payment-type classification | [recurring_classification_cache.sql](../databricks/recurring_classification_cache.sql) | Uses `ai_classify` v2.1 to label recurring series as subscription, recurring bill, income, other, or unknown. |
| 6. Subscription categorisation | [subscription_category_cache.sql](../databricks/subscription_category_cache.sql) | Uses `ai_classify` v2.1 to assign a service category to each distinct eligible subscription input and caches successful results. |
| 7. Gold subscriptions | [gold_subscriptions.sql](../databricks/gold_subscriptions.sql) | Uses cached labels and linked payments to estimate subscription prices, billing status, and spending. Adds the cached service category. |
| 8. Gold insights | [gold_insights.sql](../databricks/gold_insights.sql) | Updates insights about sustained price increases, newly detected payment patterns, and missing expected payments. |

## Classification cache and manual runs

The `recurring_classification_cache` keys successful payment-type results by series ID, a fingerprint of the payment context, and prompt version. The Job and Gold use `v1`. An amount change alone queues a series only when the median of its last three linked payments differs from the classified amount by at least **50 SEK and 50%**. Stage 5 can reuse results from the legacy snapshot. The legacy inference script is outside the Job.

The deployed Job's current `max_ai_calls` default is **5**. Stage 5 checks the pending worklist before inference. An empty worklist skips inference. If the worklist exceeds the chosen limit, the task fails before making any AI calls and the Gold tasks do not run. Within the limit it attempts the pending series, stores successful results, and fails before Gold if any remain pending.

Use **Run now** for the configured defaults, or **Run now with different parameters** and set both limits to `0` for a cache-only run. To inspect the payment-type worklist separately, run the payment cache SQL with `prompt_version=v1`, `allow_ai=false`, and `max_ai_calls=0`. This preview can seed compatible legacy results without inference.

## Local application

The React/Vite app calls the same-origin Node endpoint `GET /api/monitor`. In live mode, Node uses the local Databricks CLI profile to read `gold_subscriptions` and `gold_insights` for the synthetic account through the SQL Statement Execution API. Workspace credentials stay on the server. An unavailable Gold connection shows an error. The [optional offline preview](../README.md#optional-offline-preview) uses a bundled snapshot.

To run the local API against an authorized Databricks workspace, authenticate a CLI profile with access to the warehouse and Gold tables. Configure the Gold table names for that workspace, then run from `frontend/` with your profile and warehouse ID:

```bash
pnpm build
DATABRICKS_CONFIG_PROFILE="your-profile" DATABRICKS_WAREHOUSE_ID="your-warehouse-id" pnpm start
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000).

The validated demo contains 15 recurring series with 220 linked transactions, 11 subscription records, and seven insights. The app sums only likely active, non-provisional subscriptions for current spend. Category filters change the subscription list without changing spending totals or insights.

## Subscription categories

The separate `subscription_category_cache` uses the resolved merchant ID, a fingerprint of available service descriptors, and taxonomy version `service-v1`. Amounts and cadence are excluded so identical service evidence can share a result. Distinct descriptors can keep separate results for products sold by one merchant. Billing data may leave some products indistinguishable.

The taxonomy is Music, Video & Entertainment, Health & Fitness, Software & Productivity, Cloud Storage, Security, News & Media, and Other. Only series with a matching subscription-type label are eligible, including historical subscriptions. `max_category_ai_calls` defaults to 15 and cannot exceed 15. An empty category worklist skips inference. A worklist above the limit stops the Job before inference. Invalid or failed individual responses remain pending, and Gold can still use the Other fallback. To inspect pending services without inference, bind `category_preview=true` and `max_category_ai_calls=0` when running the category SQL.

Gold stores `subscription_category`, which the Node API returns as `category`. The first successful category run cached 11 results. The unchanged rerun made zero category calls. Offline labels can differ from live results. The bundled snapshot labels `MAX.COM` as Video & Entertainment, while the validated live run classified it as Other.

## Cancellation guidance

Subscription actions show cancellation guidance inline. Genie One searches public provider help pages; the server returns only the exact allowlisted HTTPS origin and article path. Successful verified public guidance is cached in memory for ten minutes with a fixed expiry, then checked through Genie One again. Cache hits still require authentication and recheck the URL allowlist. Errors and unverified results are not cached. The cache holds no account data, is lost on restart, and does not change Ask AI or the SQL pipeline. Cold lookups still depend on Genie One search latency.

## Scope and limitations

- The prototype was deployed on Databricks Apps. The deployed Node server uses the app’s service principal for live Gold data and Genie One. Local preview can use the bundled snapshot without workspace access.
- Payment patterns provide evidence of recurrence. They cannot establish usage, a trial conversion, or cancellation. The prototype does not cancel subscriptions or detect service overlaps.
- The prototype has no live banking API, Open Banking connection, or automated ingestion. A future deployment could replace the manual Bronze upload with a secure, consent-based feed of banking transactions, with access controls and monitoring before any real account data is used.
