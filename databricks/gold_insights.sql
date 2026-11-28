CREATE OR REPLACE TABLE team_sparbanken.natalia_schema.gold_insights
USING DELTA
AS
WITH events AS (
    SELECT recurring_series_id, 'price_increase' AS insight_type,
        'Recurring price increased' AS title, price_first_observed_date AS event_date
    FROM team_sparbanken.natalia_schema.gold_subscriptions
    WHERE subscription_status = 'likely_active'
      AND current_payment_amount_sek > previous_stable_amount_sek

    UNION ALL

    SELECT recurring_series_id, 'recently_detected', 'Recently detected subscription',
        first_observed_payment_date
    FROM team_sparbanken.natalia_schema.gold_subscriptions
    WHERE DATEDIFF(reference_date, first_observed_payment_date) BETWEEN 0 AND 90

    UNION ALL

    SELECT recurring_series_id, 'possibly_stopped', 'Expected payment not observed',
        expected_next_payment_date
    FROM team_sparbanken.natalia_schema.gold_subscriptions
    WHERE subscription_status IN ('possibly_stopped', 'historical')
)
SELECT
    SHA2(CONCAT_WS('|', events.recurring_series_id, events.insight_type, CAST(events.event_date AS STRING)), 256)
        AS insight_id,
    events.recurring_series_id, series.account_id, series.merchant_display_name, events.insight_type,
    events.title, events.event_date, series.reference_date, series.subscription_status,
    series.payment_frequency, series.currency, series.is_provisional, series.observed_payments,
    CASE WHEN events.insight_type = 'price_increase' THEN series.previous_stable_amount_sek END AS previous_price_sek,
    CASE WHEN events.insight_type = 'price_increase' THEN series.current_payment_amount_sek END AS current_price_sek,
    CASE WHEN events.insight_type = 'price_increase'
        THEN CAST(series.current_payment_amount_sek - series.previous_stable_amount_sek AS DECIMAL(12, 2))
    END AS price_increase_sek,
    CASE WHEN events.insight_type = 'price_increase'
        THEN CAST(100 * (series.current_payment_amount_sek - series.previous_stable_amount_sek)
                  / series.previous_stable_amount_sek AS DECIMAL(16, 2))
    END AS price_increase_percent,
    series.last_observed_payment_date, series.expected_next_payment_date,
    series.recurrence_confidence, series.ai_confidence
FROM events
JOIN team_sparbanken.natalia_schema.gold_subscriptions AS series USING (recurring_series_id);
