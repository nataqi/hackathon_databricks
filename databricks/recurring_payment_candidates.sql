-- Keep the legacy candidate table available to the existing classification snapshot.
CREATE OR REPLACE TABLE team_sparbanken.natalia_schema.resolved_recurring_payment_candidates
USING DELTA
AS
WITH eligible AS (
    SELECT
        account_id,
        merchant_id,
        merchant_identity_key,
        merchant_group_key,
        transaction_type,
        direction,
        currency,
        transaction_id,
        description_raw,
        transaction_date,
        ABS(amount_sek) AS amount
    FROM team_sparbanken.natalia_schema.merchant_resolved_transactions
    WHERE merchant_id IS NOT NULL
      AND transaction_date IS NOT NULL
      AND direction IS NOT NULL
      AND transaction_type <> 'card_refund'
), sequenced AS (
    SELECT
        eligible.*,
        track.track_amount,
        LAG(transaction_date) OVER (
            PARTITION BY account_id, merchant_id, transaction_type, direction, currency, track.track_amount
            ORDER BY transaction_date, transaction_id
        ) AS previous_date
    FROM eligible
    LATERAL VIEW EXPLODE(ARRAY(CAST(NULL AS DECIMAL(12, 2)), amount)) track AS track_amount
), intervals AS (
    SELECT
        *,
        DATEDIFF(transaction_date, previous_date) AS day_gap,
        12 * (YEAR(transaction_date) - YEAR(previous_date))
            + MONTH(transaction_date) - MONTH(previous_date) AS month_gap,
        LEAST(
            ABS(DAYOFMONTH(transaction_date) - DAYOFMONTH(previous_date)),
            ABS(DATEDIFF(LAST_DAY(transaction_date), transaction_date)
                - DATEDIFF(LAST_DAY(previous_date), previous_date))
        ) AS billing_day_drift
    FROM sequenced
), series AS (
    SELECT
        account_id,
        merchant_id,
        merchant_identity_key,
        transaction_type,
        direction,
        currency,
        track_amount,
        SORT_ARRAY(COLLECT_SET(merchant_group_key)) AS source_descriptor_keys,
        SORT_ARRAY(COLLECT_LIST(transaction_id)) AS member_transaction_ids,
        MIN_BY(description_raw, STRUCT(transaction_date, transaction_id)) AS representative_description,
        COUNT(*) AS observed_payments,
        COUNT(previous_date) AS observed_intervals,
        MIN(transaction_date) AS first_observed_date,
        MAX(transaction_date) AS last_observed_date,
        CAST(MEDIAN(amount) AS DECIMAL(12, 2)) AS typical_amount_sek,
        MIN(amount) AS minimum_amount_sek,
        MAX(amount) AS maximum_amount_sek,
        COUNT_IF(day_gap < 5) AS tightly_spaced_intervals,
        COUNT_IF(month_gap = 0) AS same_month_intervals,
        COUNT_IF(day_gap BETWEEN 5 AND 9) AS weekly_intervals,
        COUNT_IF(month_gap = 1 AND billing_day_drift <= 5) AS monthly_intervals,
        COUNT_IF(month_gap = 3 AND billing_day_drift <= 5) AS quarterly_intervals,
        COUNT_IF(month_gap = 12 AND billing_day_drift <= 7) AS annual_intervals
    FROM intervals
    GROUP BY account_id, merchant_id, merchant_identity_key, transaction_type, direction, currency, track_amount
    HAVING COUNT(*) >= 2
), independent_tracks AS (
    -- A split requires two different amounts sustaining their own regular monthly
    -- schedules concurrently. Successive price levels alone cannot trigger a split.
    SELECT *
    FROM series
    WHERE track_amount IS NOT NULL
      AND observed_payments >= 4
      AND monthly_intervals = observed_intervals
), split_tracks AS (
    SELECT DISTINCT
        a.account_id, a.merchant_id, a.transaction_type, a.direction, a.currency, a.track_amount
    FROM independent_tracks AS a
    JOIN independent_tracks AS b
      ON a.account_id = b.account_id
     AND a.merchant_id = b.merchant_id
     AND a.transaction_type = b.transaction_type
     AND a.direction = b.direction
     AND a.currency = b.currency
     AND a.track_amount <> b.track_amount
     AND DATEDIFF(LEAST(a.last_observed_date, b.last_observed_date),
                  GREATEST(a.first_observed_date, b.first_observed_date)) >= 60
), split_contexts AS (
    SELECT DISTINCT account_id, merchant_id, transaction_type, direction, currency
    FROM split_tracks
), selected_series AS (
    SELECT s.*
    FROM series AS s
    WHERE s.track_amount IS NULL
      AND NOT EXISTS (
          SELECT 1
          FROM split_contexts AS context
          WHERE context.account_id = s.account_id
            AND context.merchant_id = s.merchant_id
            AND context.transaction_type = s.transaction_type
            AND context.direction = s.direction
            AND context.currency = s.currency
      )
    UNION ALL
    SELECT s.*
    FROM series AS s
    WHERE EXISTS (
        SELECT 1
        FROM split_tracks AS track
        WHERE track.account_id = s.account_id
          AND track.merchant_id = s.merchant_id
          AND track.transaction_type = s.transaction_type
          AND track.direction = s.direction
          AND track.currency = s.currency
          AND track.track_amount = s.track_amount
    )
), patterns AS (
    SELECT
        *,
        CASE
            -- Reject dense or mixed streams without evidence of an independent track.
            WHEN observed_payments >= 6 AND tightly_spaced_intervals = 0
                AND weekly_intervals >= 0.85 * observed_intervals THEN 'weekly'
            WHEN same_month_intervals = 0
                AND monthly_intervals >= 0.8 * observed_intervals THEN 'monthly'
            WHEN same_month_intervals = 0
                AND quarterly_intervals >= 0.8 * observed_intervals THEN 'quarterly'
            WHEN same_month_intervals = 0
                AND annual_intervals = observed_intervals THEN 'annual'
        END AS detected_frequency,
        (maximum_amount_sek - minimum_amount_sek) / typical_amount_sek AS relative_amount_range
    FROM selected_series
), scored AS (
    SELECT
        *,
        CASE detected_frequency
            WHEN 'weekly' THEN weekly_intervals
            WHEN 'monthly' THEN monthly_intervals
            WHEN 'quarterly' THEN quarterly_intervals
            WHEN 'annual' THEN annual_intervals
        END AS matching_intervals
    FROM patterns
    WHERE detected_frequency IS NOT NULL
), explained AS (
    SELECT
        *,
        CASE
            WHEN observed_payments = 2 THEN 'low'
            WHEN detected_frequency <> 'annual'
                AND observed_payments >= 6
                AND matching_intervals >= 0.9 * observed_intervals
                AND (relative_amount_range <= 0.2
                    OR (detected_frequency IN ('monthly', 'quarterly') AND observed_payments >= 8))
                THEN 'high'
            ELSE 'medium'
        END AS recurrence_confidence
    FROM scored
)
SELECT
    account_id,
    merchant_id,
    -- Counts, dates and inferred cadence can change without changing a series ID.
    SHA2(TO_JSON(NAMED_STRUCT(
        'merchant', merchant_id, 'payment_type', transaction_type,
        'direction', direction, 'currency', currency,
        'track', COALESCE(CAST(track_amount AS STRING), 'pooled')
    )), 256) AS recurring_series_id,
    merchant_identity_key AS merchant_group_key,
    source_descriptor_keys,
    member_transaction_ids,
    track_amount AS track_amount_sek,
    transaction_type,
    direction,
    currency,
    representative_description,
    detected_frequency,
    observed_payments,
    first_observed_date,
    last_observed_date,
    typical_amount_sek,
    minimum_amount_sek,
    maximum_amount_sek,
    ROUND(relative_amount_range, 3) AS relative_amount_range,
    matching_intervals,
    observed_intervals,
    recurrence_confidence,
    CONCAT(
        matching_intervals, ' of ', observed_intervals, ' gaps fit ', detected_frequency,
        CASE WHEN observed_payments = 2 THEN '. Only two payments observed' ELSE '' END,
        CASE WHEN relative_amount_range > 0.2 THEN '. Amount varies' ELSE '' END
    ) AS evidence
FROM explained;
