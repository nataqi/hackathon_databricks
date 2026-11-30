CREATE OR REPLACE TABLE team_sparbanken.natalia_schema.gold_subscriptions
USING DELTA
AS
WITH settings AS (
    SELECT DATE '2026-11-25' AS reference_date, 'v1' AS prompt_version
), cadence AS (
    SELECT * FROM VALUES
        ('weekly',    7,  0,  4, 52),
        ('monthly',   0,  1, 10, 12),
        ('quarterly', 0,  3, 21,  4),
        ('annual',    0, 12, 45,  1)
    AS schedule(frequency, cycle_days, cycle_months, grace_days, payments_per_year)
), normalized AS (
    SELECT series.*, settings.reference_date, settings.prompt_version,
        COALESCE(NULLIF(TRIM(REGEXP_REPLACE(
            REGEXP_REPLACE(UPPER(TRIM(series.representative_description)), r'\s+', ' '),
            r' (?:P[0-9A-F]{8}|(?:REF|REFERENS)[: ]+[0-9]{6,})$', ''
        )), ''), '(missing)') AS statement_descriptor
    FROM team_sparbanken.natalia_schema.resolved_recurring_payment_candidates AS series
    CROSS JOIN settings
), cache_keys AS (
    -- Match the semantic fingerprint in recurring_classification_cache.sql.
    SELECT series.*,
        SHA2(CONCAT(
            'Raw statement description: ',
            series.statement_descriptor,
            '. Payment direction: ', series.direction,
            '. Currency: ', series.currency,
            '. Observed payment frequency: ', series.detected_frequency,
            CASE WHEN SIZE(series.source_descriptor_keys) > 1
                THEN CONCAT('. Resolved statement descriptors: ',
                            ARRAY_JOIN(SORT_ARRAY(series.source_descriptor_keys), ', '))
                ELSE ''
            END
        ), 256) AS input_fingerprint,
        -- Match the service input in subscription_category_cache.sql.
        SHA2(TO_JSON(NAMED_STRUCT(
            'resolved_name', series.merchant_group_key, 'statement_descriptor', series.statement_descriptor,
            'resolved_descriptors', SORT_ARRAY(series.source_descriptor_keys)
        )), 256) AS category_input_fingerprint
    FROM normalized AS series
), latest_cache AS (
    SELECT *
    FROM team_sparbanken.natalia_schema.recurring_classification_cache
    QUALIFY ROW_NUMBER() OVER (
        PARTITION BY recurring_series_id, input_fingerprint, prompt_version
        ORDER BY cached_at DESC
    ) = 1
), classified AS (
    SELECT series.*, cache.ai_confidence, cache.classified_amount_sek, cache.cached_at
    FROM cache_keys AS series
    JOIN latest_cache AS cache USING (recurring_series_id, input_fingerprint, prompt_version)
    WHERE cache.ai_category = 'subscription' AND series.direction = 'expense'
), payments AS (
    SELECT member.recurring_series_id, txn.transaction_id, txn.transaction_date,
        ABS(txn.amount_sek) AS amount_sek,
        ROW_NUMBER() OVER (
            PARTITION BY member.recurring_series_id
            ORDER BY txn.transaction_date DESC, txn.transaction_id DESC
        ) AS recent_rank,
        LAG(ABS(txn.amount_sek)) OVER (
            PARTITION BY member.recurring_series_id
            ORDER BY txn.transaction_date, txn.transaction_id
        ) AS previous_amount_sek
    FROM team_sparbanken.natalia_schema.recurring_series_transactions AS member
    JOIN classified AS series ON member.recurring_series_id = series.recurring_series_id
                             AND member.merchant_id = series.merchant_id
    JOIN team_sparbanken.natalia_schema.silver_transactions AS txn ON member.transaction_id = txn.transaction_id
    WHERE txn.transaction_date <= series.reference_date AND txn.amount_sek < 0
      AND txn.account_id = series.account_id AND txn.currency = series.currency
), payment_summary AS (
    SELECT recurring_series_id,
        MIN(transaction_date) AS first_observed_payment_date,
        MAX(transaction_date) AS last_observed_payment_date,
        COUNT(*) AS observed_payments,
        MAX(amount_sek) FILTER (WHERE recent_rank = 1) AS last_payment_amount_sek,
        CAST(MEDIAN(amount_sek) FILTER (WHERE recent_rank <= 3) AS DECIMAL(12, 2)) AS recent_amount_sek
    FROM payments
    GROUP BY recurring_series_id
), payment_runs AS (
    SELECT *,
        SUM(CASE WHEN previous_amount_sek = amount_sek THEN 0 ELSE 1 END) OVER (
            PARTITION BY recurring_series_id ORDER BY transaction_date, transaction_id
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ) AS amount_run
    FROM payments
), amount_runs AS (
    SELECT recurring_series_id, amount_run, amount_sek,
        COUNT(*) AS price_payment_count, MIN(transaction_date) AS price_first_observed_date
    FROM payment_runs
    GROUP BY recurring_series_id, amount_run, amount_sek
), price_evidence AS (
    SELECT *,
        ROW_NUMBER() OVER (PARTITION BY recurring_series_id ORDER BY amount_run DESC) AS recency,
        LAG(amount_sek) OVER (PARTITION BY recurring_series_id ORDER BY amount_run) AS prior_amount_sek,
        LAG(price_payment_count) OVER (PARTITION BY recurring_series_id ORDER BY amount_run) AS prior_payment_count
    FROM amount_runs
), latest_stable_price AS (
    -- Use the newest amount repeated on adjacent payments. Ignore a single latest outlier.
    SELECT *
    FROM price_evidence
    WHERE price_payment_count >= 2
    QUALIFY ROW_NUMBER() OVER (PARTITION BY recurring_series_id ORDER BY amount_run DESC) = 1
), subscriptions AS (
    SELECT
        series.recurring_series_id, series.merchant_id, series.account_id,
        series.merchant_group_key AS merchant_display_name, series.currency, series.category_input_fingerprint,
        series.detected_frequency AS payment_frequency, series.reference_date,
        summary.first_observed_payment_date, summary.last_observed_payment_date, summary.observed_payments,
        summary.last_payment_amount_sek,
        COALESCE(price.amount_sek, summary.last_payment_amount_sek) AS current_payment_amount_sek,
        COALESCE(price.price_payment_count, 1) AS price_payment_count,
        price.price_payment_count IS NOT NULL AS price_is_stable,
        price.price_first_observed_date,
        CASE WHEN price.recency = 1 AND price.prior_payment_count >= 2
            THEN price.prior_amount_sek END AS previous_stable_amount_sek,
        DATE_ADD(ADD_MONTHS(summary.last_observed_payment_date, cadence.cycle_months), cadence.cycle_days)
            AS expected_next_payment_date,
        cadence.grace_days, cadence.payments_per_year,
        DATE_ADD(ADD_MONTHS(summary.last_observed_payment_date, cadence.cycle_months * 6),
                 cadence.cycle_days * 6 + cadence.grace_days) AS historical_after,
        series.recurrence_confidence, series.ai_confidence, series.prompt_version,
        series.input_fingerprint, series.cached_at AS classification_cached_at
    FROM classified AS series
    JOIN payment_summary AS summary USING (recurring_series_id)
    LEFT JOIN latest_stable_price AS price USING (recurring_series_id)
    LEFT JOIN cadence ON series.detected_frequency = cadence.frequency
    -- Follow the current cache worklist rule for amount-only refreshes.
    WHERE NOT COALESCE(
        summary.observed_payments >= 3 AND series.classified_amount_sek > 0
        AND ABS(summary.recent_amount_sek - series.classified_amount_sek)
            >= GREATEST(50, series.classified_amount_sek * 0.50), FALSE
    )
), status AS (
    SELECT *,
        CASE
            WHEN payments_per_year IS NULL OR observed_payments < 3 OR recurrence_confidence = 'low'
                THEN 'uncertain'
            WHEN reference_date > historical_after THEN 'historical'
            WHEN reference_date > DATE_ADD(expected_next_payment_date, grace_days) THEN 'possibly_stopped'
            ELSE 'likely_active'
        END AS subscription_status,
        observed_payments < 3 OR recurrence_confidence = 'low' OR NOT price_is_stable AS is_provisional
    FROM subscriptions
), latest_category AS (
    SELECT merchant_id, input_fingerprint, subscription_category
    FROM team_sparbanken.natalia_schema.subscription_category_cache
    WHERE taxonomy_version = 'service-v1'
    QUALIFY ROW_NUMBER() OVER (
        PARTITION BY merchant_id, input_fingerprint ORDER BY classified_at DESC
    ) = 1
)
SELECT
    recurring_series_id, status.merchant_id, account_id, merchant_display_name, currency,
    COALESCE(category.subscription_category, 'Other') AS subscription_category,
    payment_frequency, reference_date, first_observed_payment_date, last_observed_payment_date,
    observed_payments, expected_next_payment_date, last_payment_amount_sek, current_payment_amount_sek,
    price_is_stable, price_payment_count, price_first_observed_date, previous_stable_amount_sek,
    CAST(current_payment_amount_sek * payments_per_year / 12 AS DECIMAL(16, 2)) AS estimated_monthly_cost_sek,
    CAST(current_payment_amount_sek * payments_per_year AS DECIMAL(16, 2)) AS estimated_annual_cost_sek,
    subscription_status, is_provisional,
    subscription_status = 'likely_active' AND NOT is_provisional AS include_in_current_spend,
    recurrence_confidence, ai_confidence, prompt_version, status.input_fingerprint, classification_cached_at
FROM status
LEFT JOIN latest_category AS category
  ON status.merchant_id = category.merchant_id
 AND status.category_input_fingerprint = category.input_fingerprint;
