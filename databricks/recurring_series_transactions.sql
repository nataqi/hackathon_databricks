CREATE OR REPLACE TABLE team_sparbanken.natalia_schema.recurring_series_transactions
USING DELTA
AS
SELECT
    series.recurring_series_id,
    series.merchant_id,
    membership.transaction_id
FROM team_sparbanken.natalia_schema.resolved_recurring_payment_candidates AS series
LATERAL VIEW EXPLODE(series.member_transaction_ids) membership AS transaction_id;
