CREATE OR REPLACE TABLE team_sparbanken.natalia_schema.merchant_resolved_transactions
USING DELTA
AS
WITH timed AS (
    SELECT
        *,
        LAG(transaction_date) OVER (
            PARTITION BY account_id, merchant_group_key, transaction_type, direction, currency
            ORDER BY transaction_date, transaction_id
        ) AS previous_date
    FROM team_sparbanken.natalia_schema.silver_transactions
    WHERE merchant_group_key IS NOT NULL
      AND transaction_date IS NOT NULL
      AND direction IS NOT NULL
      AND transaction_type <> 'card_refund'
), descriptor_history AS (
    SELECT
        account_id,
        transaction_type,
        direction,
        currency,
        merchant_group_key,
        MIN(transaction_date) AS first_date,
        MAX(transaction_date) AS last_date,
        MIN_BY(amount_sek, STRUCT(transaction_date, transaction_id)) AS first_amount,
        MAX_BY(amount_sek, STRUCT(transaction_date, transaction_id)) AS last_amount
    FROM timed
    GROUP BY account_id, transaction_type, direction, currency, merchant_group_key
    -- Require independently established monthly cadence on both sides of a rename.
    HAVING COUNT(*) >= 3
       AND COUNT_IF(
           12 * (YEAR(transaction_date) - YEAR(previous_date))
               + MONTH(transaction_date) - MONTH(previous_date) = 1
           AND LEAST(
               ABS(DAYOFMONTH(transaction_date) - DAYOFMONTH(previous_date)),
               ABS(DATEDIFF(LAST_DAY(transaction_date), transaction_date)
                   - DATEDIFF(LAST_DAY(previous_date), previous_date))
           ) <= 5
       ) = COUNT(*) - 1
), transition_options AS (
    SELECT
        earlier.account_id,
        earlier.transaction_type,
        earlier.direction,
        earlier.currency,
        earlier.merchant_group_key AS earlier_key,
        later.merchant_group_key AS later_key
    FROM descriptor_history AS earlier
    JOIN descriptor_history AS later
      ON earlier.account_id = later.account_id
     AND earlier.transaction_type = later.transaction_type
     AND earlier.direction = later.direction
     AND earlier.currency = later.currency
     -- One complete trailing word may differ. Preserve every other token.
     AND LEAST(LENGTH(earlier.merchant_group_key), LENGTH(later.merchant_group_key)) >= 5
     AND (
         earlier.merchant_group_key = REGEXP_REPLACE(later.merchant_group_key, r' \p{L}{3,}$', '')
         OR later.merchant_group_key = REGEXP_REPLACE(earlier.merchant_group_key, r' \p{L}{3,}$', '')
     )
     AND earlier.last_date < later.first_date
     AND earlier.last_amount = later.first_amount
     AND 12 * (YEAR(later.first_date) - YEAR(earlier.last_date))
         + MONTH(later.first_date) - MONTH(earlier.last_date) = 1
     AND LEAST(
         ABS(DAYOFMONTH(later.first_date) - DAYOFMONTH(earlier.last_date)),
         ABS(DATEDIFF(LAST_DAY(later.first_date), later.first_date)
             - DATEDIFF(LAST_DAY(earlier.last_date), earlier.last_date))
     ) <= 5
), endpoints AS (
    SELECT
        account_id, transaction_type, direction, currency,
        endpoint.merchant_group_key,
        COUNT(*) AS possible_transitions,
        MIN(earlier_key) AS earlier_key,
        MIN(later_key) AS later_key
    FROM transition_options
    LATERAL VIEW EXPLODE(ARRAY(
        NAMED_STRUCT('merchant_group_key', earlier_key),
        NAMED_STRUCT('merchant_group_key', later_key)
    )) expanded AS endpoint
    GROUP BY account_id, transaction_type, direction, currency, endpoint.merchant_group_key
), assessed AS (
    SELECT
        txn.*,
        CASE
            WHEN own.possible_transitions = 1 AND partner.possible_transitions = 1 THEN own.earlier_key
            ELSE txn.merchant_group_key
        END AS merchant_identity_key,
        CASE
            WHEN txn.merchant_group_key IS NULL THEN txn.merchant_grouping_status
            WHEN own.possible_transitions = 1 AND partner.possible_transitions = 1 THEN 'descriptor_transition'
            WHEN own.possible_transitions IS NOT NULL THEN 'ambiguous_transition'
            ELSE 'exact_descriptor'
        END AS merchant_resolution_status
    FROM team_sparbanken.natalia_schema.silver_transactions AS txn
    LEFT JOIN endpoints AS own
      USING (account_id, transaction_type, direction, currency, merchant_group_key)
    LEFT JOIN endpoints AS partner
      ON own.account_id = partner.account_id
     AND own.transaction_type = partner.transaction_type
     AND own.direction = partner.direction
     AND own.currency = partner.currency
     AND partner.merchant_group_key = CASE
         WHEN own.merchant_group_key = own.earlier_key THEN own.later_key ELSE own.earlier_key
     END
)
SELECT
    assessed.*,
    CASE WHEN merchant_identity_key IS NOT NULL THEN
        SHA2(TO_JSON(NAMED_STRUCT('account', account_id, 'anchor', merchant_identity_key)), 256)
    END AS merchant_id
FROM assessed;
