# Smart Transaction Monitor implementation plan

## Business problem and MVP

Recurring charges are hard to review when statement descriptions vary or a payment intermediary obscures the merchant. For Sparbanken Syd, the MVP should show likely subscriptions and other recurring payments, explain why they were detected, and surface possible price changes, newly observed charges, and service overlaps. Customer-facing results should make uncertainty visible. A statement alone cannot establish usage, trial conversion, cancellation, or unnecessary duplication.

## Current architecture and data flow

`backend/generate_synthetic_data.py` uses a fixed seed and the Python standard library to generate 2,000 transactions for one fictional account in SEK. The fixture spans December 1, 2024 through November 25, 2026 and includes ordinary spending, recurring bills and income, subscription scenarios, and ambiguous descriptions. Upload only `data/synthetic_transactions.csv` to Bronze. The separate `data/ground_truth.csv` is for offline evaluation.

The tables below live in `team_sparbanken.natalia_schema`. Run the current SQL stages in order from Silver through membership. The legacy classification branch was run separately. Its SQL performs inference when executed.

| Table | SQL file or source | Responsibility |
|---|---|---|
| `bronze_transactions` | Uploaded statement CSV | Raw input. There is no Bronze ingestion SQL in the repo. |
| `silver_transactions` | [silver_transactions.sql](../databricks/silver_transactions.sql) | Preserve raw fields, cast dates and amounts to `DATE` and `DECIMAL(12,2)`, derive direction, and clean descriptors. |
| `merchant_resolved_transactions` | [merchant_resolved_transactions.sql](../databricks/merchant_resolved_transactions.sql) | Keep every Silver row and attach the merchant key, ID, and resolution status. |
| `resolved_recurring_payment_candidates` | [recurring_payment_candidates.sql](../databricks/recurring_payment_candidates.sql) | Detect series and retain the series ID, evidence, source descriptors, and transaction IDs. |
| `recurring_series_transactions` | [recurring_series_transactions.sql](../databricks/recurring_series_transactions.sql) | Expose one row per series and member transaction for later joins. |
| `recurring_payment_candidates` | Existing legacy Delta table | Preserve the original exact-descriptor candidates. The current recurrence SQL writes to the resolved table above. |
| `classified_recurring_payments` | [classified_recurring_payments.sql](../databricks/classified_recurring_payments.sql) | Store the AI results for the legacy candidates. |
| `recurring_classification_cache` | [recurring_classification_cache.sql](../databricks/recurring_classification_cache.sql) | Store successful classifications keyed by resolved series, semantic input fingerprint, and prompt version. |
| `gold_subscriptions` | [gold_subscriptions.sql](../databricks/gold_subscriptions.sql) | Use current cached subscription labels and linked transactions to estimate prices, status, and spend. |
| `gold_insights` | [gold_insights.sql](../databricks/gold_insights.sql) | Surface sustained price increases, newly observed subscription series, and overdue payments. |

## Merchant identity, series identity, and detection

Silver normalizes case and whitespace and removes recognized statement prefixes and trailing reference formats. It leaves Apple and PayPal intermediary descriptors and generic Swish payments without a usable merchant key.

Resolution starts from exact cleaned descriptors. A transition is accepted only within the same account, payment type, direction, and currency. Each side needs at least three payments with consistent monthly timing. The descriptors can differ by one trailing word, their histories must be disjoint, and the handoff must match the monthly timing rule and have the same signed amount. Each descriptor must have exactly one qualifying partner. Competing links remain separate. The earlier descriptor anchors an accepted transition.

`merchant_id` hashes the account and merchant anchor. A merchant can have multiple recurring streams, so `recurring_series_id` also includes payment type, direction, currency, and the payment track. The detector normally evaluates pooled payments. It separates fixed-amount tracks only when at least two distinct amounts each have four or more consistently monthly payments and their observed spans overlap by at least 60 days. Successive price levels alone do not split a series.

The detector compares adjacent transaction dates. Monthly and quarterly candidates need at least 80% of gaps to match the corresponding calendar-month interval, with no same-month gap and at most five days of drift from the day-of-month or month-end position. Annual candidates require all gaps to be 12 calendar months apart with up to seven days of drift. Weekly detection requires at least six payments and tighter day-gap checks. Refunds and rows without a merchant ID are excluded. Two matching payments can produce a low-confidence candidate. Stronger evidence comes from more observations, consistent timing, and, where relevant, amount stability. The output records cadence, amount range, and matching gaps separately from any AI category.

## AI classification and last validated snapshot

The existing classification SQL calls Databricks `ai_classify` v2.1 once per legacy candidate when rebuilding its Delta table. Inputs are the representative raw description, direction, typical amount and currency, and detected frequency. Descriptive labels and instructions distinguish `subscription`, `recurring_bill`, `income`, `other`, and `unknown`. The result stores an AI category, score, rationale, and error field alongside the separate SQL recurrence confidence. Ground truth is excluded from inference.

- Bronze, Silver, and merchant-resolved transactions contain 2,000 unique transactions each. The merchant-resolved table preserves all original Silver fields and assigns 42 merchant IDs across 43 usable descriptor keys. The 128 unresolved transactions are 115 generic Swish, 9 Apple, and 4 PayPal rows.
- The resolved pipeline produced 15 series and 220 distinct transaction memberships. Counts, dates, and descriptors reconciled to those memberships. The two Spotify descriptors became one 24-payment monthly series, the only merge. A SQL fixture verified separate concurrent tracks, stable IDs after an ordinary append, and continuity through a price change.
- The legacy classification table contains 16 rows with valid labels, scores, and rationales and zero inference errors. Salary, rent, utilities, insurance, and subscriptions received plausible labels. `MAX.COM` had the lowest AI confidence (0.78). The two Spotify rows are still separate in this snapshot.

### Incremental classification

The cache seeds v1 from successful legacy results when an unchanged descriptor and payment context match a pooled resolved series. It preserved all 14 reused results and recovered their classified amounts from the legacy snapshot. The merged Spotify series was classified separately, leaving 15 cached results and zero pending candidates in the validated snapshot.

The fingerprint covers the normalized description, direction, currency, cadence, and merged descriptor list. Amounts, dates, and payment counts stay outside it. For amount-only review, compare the median of the last three linked payments, ordered by transaction date, with the amount recorded at the latest successful classification. Flag a change only when the absolute difference reaches both 50 SEK and 50% of that baseline. With fewer than three payments or an unusable baseline, reuse the matching cache entry. A successful refresh records the new baseline. A merge or split can require series ID reconciliation.

Run the cache SQL after resolved recurrence detection. Bind `prompt_version=v1`, `allow_ai=false`, and `max_ai_calls=0` to seed and preview the pending list. Enable inference and set a positive maximum only after reviewing and approving the worklist. Bump `prompt_version` when changing labels, instructions, or AI options. Existing results remain available under their original version. Run refreshes sequentially.

## Gold analytics

Run `gold_subscriptions.sql` and then `gold_insights.sql` after resolving and classifying the series. The reference date and prompt version are defined in `gold_subscriptions.sql`. Gold reads the latest matching cache result and linked Silver payments. It uses the latest charge repeated on consecutive payments as the price estimate and keeps a lone observed amount provisional.

Subscription status accounts for billing frequency and a grace period. Two-payment series stay provisional. Sum the decimal monthly and annual cost fields only when `include_in_current_spend` is true. At the November 25, 2026 reference date, five likely active subscriptions contribute 535 SEK per month and 6,420 SEK annualized. Three provisional and three overdue or historical series are shown separately. Gold reports seven insights. Service overlaps and savings estimates need reliable service metadata.

## Manual Lakeflow refresh

Open [team-sparbanken-subscription-monitor](https://dbc-7762bf3e-da12.cloud.databricks.com/?o=7474658283989058#job/366541473874352) in **Jobs & Pipelines** and select **Run now**. The job runs seven workspace SQL files in dependency order on the existing team warehouse, from Silver through Gold insights. Bronze is its input. The job runs as the deployment user and has no schedule. The workspace files are deployed copies of the repository SQL and must be reuploaded when the source changes.

The classification task checks the pending worklist immediately before inference. The job's default `max_ai_calls=0` lets a cache-only run proceed and fails the task if any series needs inference, leaving Gold at its previous result. Review the worklist before using **Run now with different parameters** to authorize a positive limit. The job uses prompt version `v1`, which also matches the Gold SQL.

## Planned work, in priority order

1. **Review future refresh needs.** Decide the Bronze refresh method, whether to schedule the job, and how to publish a consistent snapshot across tables if needed.
2. **Evaluate the customer-facing experience.** Keep the local React frontend and Node API reading the existing Gold tables.

The current rules were validated on one synthetic account. They can miss descriptor changes without a strong handoff, closely spaced streams with the same amount, and overlapping streams that change price. The fixture uses simplified posting rules, and a model score is a review signal rather than proof of payment type.
