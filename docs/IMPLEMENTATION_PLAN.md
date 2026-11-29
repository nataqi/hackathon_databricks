# Smart Transaction Monitor implementation

## Data and execution

The prototype uses 2,000 synthetic SEK transactions for one fictional account, covering December 1, 2024 through November 25, 2026. The statement CSV was uploaded manually to `team_sparbanken.natalia_schema.bronze_transactions`. Bronze is the Job input. The Job has no ingestion task. The deterministic generator can recreate the fixture and the separate offline evaluation labels with `python3 backend/generate_synthetic_data.py` from the repository root. The pipeline uses the statement CSV only.

The seven SQL files are kept in the repository and deployed as Databricks Workspace files. The [Lakeflow Job](https://dbc-7762bf3e-da12.cloud.databricks.com/?o=7474658283989058#job/366541473874352) runs them in the order below on `team-sparbanken-warehouse` (`12bc9bdbf17b05d9`). Each task waits for the previous task to succeed. The Job is manually triggered and has no schedule. Repository changes to these files need to be uploaded before the Job uses them.

| Stage | SQL file | What it does |
|---|---|---|
| 1. Silver transaction cleaning | [silver_transactions.sql](../databricks/silver_transactions.sql) | Types dates and amounts, preserves raw fields, and cleans payment descriptions in `silver_transactions`. |
| 2. Merchant identity resolution | [merchant_resolved_transactions.sql](../databricks/merchant_resolved_transactions.sql) | Assigns merchant IDs using descriptor, cadence, and amount evidence. Ambiguous merchants stay unresolved. |
| 3. Recurring payment detection | [recurring_payment_candidates.sql](../databricks/recurring_payment_candidates.sql) | Detects cadence, records supporting evidence, and assigns series IDs in `resolved_recurring_payment_candidates`. A merchant can have more than one series. |
| 4. Recurring transaction linking | [recurring_series_transactions.sql](../databricks/recurring_series_transactions.sql) | Links each resolved series to the underlying transaction IDs. |
| 5. Incremental AI classification | [recurring_classification_cache.sql](../databricks/recurring_classification_cache.sql) | Reuses cached classifications and sends eligible pending series to `ai_classify` v2.1 within the run's limit. |
| 6. Gold subscriptions | [gold_subscriptions.sql](../databricks/gold_subscriptions.sql) | Uses matching cached labels and linked payments to estimate subscription prices, billing status, and spending. |
| 7. Gold insights | [gold_insights.sql](../databricks/gold_insights.sql) | Updates insights about sustained price increases, newly detected payment patterns, and missing expected payments. |

## Classification cache and manual runs

The cache keys successful results by series ID, a fingerprint of the payment context, and prompt version. The Job and Gold use `v1`. Matching results are reused. An amount change alone queues a series only when the median of its last three linked payments differs from the classified amount by at least **50 SEK and 50%**. Stage 5 can reuse results from the legacy snapshot. The legacy inference script is outside the Job.

The deployed Job's current `max_ai_calls` default is **5**. Stage 5 checks the pending worklist before inference. An empty worklist skips inference. If the worklist exceeds the chosen limit, the task fails before making any AI calls and the Gold tasks do not run. Within the limit it attempts the pending series, stores successful results, and fails before Gold if any remain pending.

Use **Run now** for the configured default, or **Run now with different parameters** and set `max_ai_calls=0` for a cache-only run. To inspect the worklist separately, run the cache SQL with `prompt_version=v1`, `allow_ai=false`, and `max_ai_calls=0`. This preview can seed compatible legacy results without inference.

## Local application

The React/Vite app calls the same-origin Node endpoint `GET /api/monitor`. In live mode, Node uses the local Databricks CLI profile to read `gold_subscriptions` and `gold_insights` for the synthetic account through the SQL Statement Execution API. Workspace credentials stay on the server. An unavailable Gold connection shows an error. The optional offline demo explicitly selects a bundled snapshot. See the [README](../README.md#run-the-frontend) for local commands.

The validated snapshot contains 15 recurring series with 220 linked transactions, 11 subscription records, and seven insights. The app sums only likely active, non-provisional subscriptions for current spend. The savings calculator uses a user-selected subset of those subscriptions to estimate hypothetical savings.

## Scope and limitations

- The application runs locally. There is no Databricks Apps deployment. `frontend/app.yaml` and `frontend/databricks.yml` contain configuration for a possible future deployment.
- Payment patterns provide evidence of recurrence. They cannot establish usage, a trial conversion, or cancellation. The prototype does not cancel subscriptions or detect service overlaps.
- The prototype has no live banking API, Open Banking connection, or automated ingestion. A future deployment could replace the manual Bronze upload with a secure, consent-based feed of banking transactions, with access controls and monitoring before any real account data is used.
