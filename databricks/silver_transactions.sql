CREATE OR REPLACE TABLE team_sparbanken.natalia_schema.silver_transactions
USING DELTA
AS
WITH source AS (
    SELECT
        transaction_id,
        CAST(transaction_date AS DATE) AS transaction_date,
        CAST(booking_date AS DATE) AS booking_date,
        account_id,
        transaction_type,
        merchant_raw,
        description_raw,
        CAST(amount_sek AS DECIMAL(12, 2)) AS amount_sek,
        currency,
        COALESCE(NULLIF(TRIM(merchant_raw), ''), description_raw) AS descriptor
    FROM team_sparbanken.natalia_schema.bronze_transactions
), cleaned AS (
    SELECT
        *,
        NULLIF(TRIM(REGEXP_REPLACE(
            REGEXP_REPLACE(
                REGEXP_REPLACE(UPPER(TRIM(descriptor)), r'\s+', ' '),
                r'^(?:KONTOKÖP KORT|AUTOGIRO|BANKGIRO|KORTÅTERKÖP|LÖN|ÖVERFÖRING|SWISH BETALNING)(?: |$)',
                ''
            ),
            r' (?:P[0-9A-F]{8}|(?:REF|REFERENS)[: ]+[0-9]{6,})$',
            ''
        )), '') AS merchant_clean
    FROM source
), assessed AS (
    SELECT
        *,
        CASE
            -- These descriptors identify a billing intermediary, with no underlying merchant.
            WHEN merchant_clean RLIKE r'^(?:APPLE[.]COM/BILL|ITUNES[.]COM/BILL|PAYPAL)(?:[ *]|$)'
                THEN 'ambiguous_intermediary'
            WHEN merchant_clean IS NULL THEN 'unresolved'
            ELSE 'exact_descriptor'
        END AS merchant_grouping_status
    FROM cleaned
)
SELECT
    transaction_id,
    transaction_date,
    booking_date,
    account_id,
    transaction_type,
    merchant_raw,
    description_raw,
    amount_sek,
    currency,
    CASE WHEN amount_sek < 0 THEN 'expense' WHEN amount_sek > 0 THEN 'income' END AS direction,
    merchant_clean,
    CASE WHEN merchant_grouping_status = 'exact_descriptor' THEN merchant_clean END AS merchant_group_key,
    merchant_grouping_status
FROM assessed;
