"""Generate a fictional Swedish bank statement and its offline evaluation labels."""

import argparse
import csv
import random
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path

START = date(2024, 12, 1)
END = date(2026, 11, 25)
DAY = timedelta(days=1)
SEED = 20261125
TARGET = 2_000
ACCOUNT = "SYN-ACCOUNT-001"
TRANSACTION_FIELDS = (
    "transaction_id", "transaction_date", "booking_date", "account_id",
    "transaction_type", "merchant_raw", "description_raw", "amount_sek", "currency",
)
TRUTH_FIELDS = (
    "transaction_id", "scenario_id", "canonical_merchant", "expected_class",
    "subscription_id", "expected_frequency", "event_type", "overlap_group",
    "expected_status_as_of_date",
)


@dataclass(frozen=True)
class Subscription:
    key: str
    merchant: str
    raw: str
    first: date
    price: int
    interval: int = 1
    last: date = END
    increase: tuple[date, int] | None = None
    overlap: str = ""
    channel: str = "card_purchase"


SUBSCRIPTIONS = (
    Subscription("spotify", "Spotify", "Spotify", date(2024, 12, 8), 119,
                 increase=(date(2025, 10, 1), 129)),
    Subscription("netflix", "Netflix", "NETFLIX.COM", date(2024, 12, 14), 129,
                 increase=(date(2026, 4, 1), 149), overlap="video_streaming"),
    Subscription("max", "Max", "MAX.COM", date(2025, 10, 19), 129,
                 overlap="video_streaming"),
    Subscription("google_one", "Google One", "GOOGLE *Google One", date(2024, 12, 21), 29),
    Subscription("dn", "Dagens Nyheter", "DAGENS NYHETER", date(2025, 1, 6), 149,
                 last=date(2026, 5, 31), channel="autogiro"),
    Subscription("fitness24seven", "Fitness24Seven", "FITNESS24SEVEN", date(2024, 12, 27), 299,
                 last=date(2026, 7, 31), channel="autogiro"),
    Subscription("disney", "Disney+", "DISNEYPLUS", date(2024, 12, 17), 109,
                 last=date(2025, 9, 30)),
    Subscription("strava", "Strava", "STRAVA", date(2026, 9, 8), 99),
    Subscription("notion", "Notion", "NOTION LABS", date(2026, 10, 6), 119),
    Subscription("bitwarden", "Bitwarden", "BITWARDEN.COM", date(2025, 2, 11), 119, interval=12),
    Subscription("microsoft", "Microsoft 365", "MICROSOFT*MICROSOFT 365", date(2025, 8, 9),
                 899, interval=12),
)

# Each category has a baseline weight and a range of typical prices in SEK.
PURCHASES = {
    "groceries": (31, 45, 850, (("ICA", "ICA SUPERMARKET YSTAD"), ("Coop", "COOP KONSUM YSTAD"),
                               ("Willys", "WILLYS YSTAD"), ("Lidl", "LIDL YSTAD"))),
    "cafe": (18, 34, 145, (("Espresso House", "ESPRESSO HOUSE YSTAD"), ("Pressbyrån", "PRESSBYRÅN YSTAD C"))),
    "dining": (13, 79, 380, (("MAX Burgers", "MAX YSTAD"), ("Sibylla", "SIBYLLA YSTAD"),
                             ("Pizzeria Hamnen", "PIZZERIA HAMNEN"), ("Foodora", "FOODORA SE"))),
    "transport": (15, 32, 150, (("Skånetrafiken", "SKÅNETRAFIKEN APP"), ("Parkster", "PARKSTER AB"))),
    "retail": (6, 89, 750, (("H&M", "H&M MALMÖ"), ("Lindex", "LINDEX YSTAD"), ("Åhléns", "ÅHLENS MALMÖ"))),
    "pharmacy": (4, 49, 310, (("Apoteket", "APOTEKET YSTAD"), ("Kronans Apotek", "KRONANS APOTEK"))),
    "household": (4, 69, 590, (("Clas Ohlson", "CLAS OHLSON MALMÖ"), ("IKEA", "IKEA MALMÖ"),
                               ("Jula", "JULA YSTAD"))),
    "entertainment": (3, 95, 390, (("Filmstaden", "FILMSTADEN MALMÖ"), ("Ystads Teater", "YSTADS TEATER"))),
    "swish": (6, 30, 370, (("", "SWISH BETALNING"),)),
}

PREFIX = {
    "card_purchase": "KONTOKÖP KORT",
    "autogiro": "AUTOGIRO",
    "bankgiro": "BANKGIRO",
    "swish": "SWISH BETALNING",
    "transfer": "ÖVERFÖRING",
    "salary": "LÖN",
    "card_refund": "KORTÅTERKÖP",
}


def monthly(first, last=END, interval=1):
    offset = first.year * 12 + first.month - 1
    while True:
        year, month = divmod(offset, 12)
        current = date(year, month + 1, first.day)
        if current > last:
            return
        yield current
        offset += interval


def business_day(day, direction=1):
    while day.weekday() >= 5:
        day += direction * DAY
    return day


def generate():
    rng = random.Random(SEED)
    records = []
    seen = set()

    def add(day, channel, raw, cents, scenario, merchant, classification,
            *, reference="", subscription_id="", frequency="", event="", overlap="", status=""):
        booked = day
        if channel in {"card_purchase", "card_refund"}:
            lag = rng.choices((0, 1, 2), (15, 68, 17))[0]
            if lag or day.weekday() >= 5:
                booked = business_day(day + lag * DAY)
        elif channel in {"autogiro", "bankgiro"}:
            booked = business_day(day)
        if not START <= day <= booked <= END:
            return
        if raw == PREFIX[channel] or (channel == "card_purchase" and raw.isupper()):
            description = raw
        else:
            description = f"{PREFIX[channel]} {raw}"
        if reference:
            description = f"{description} {reference}"
        fingerprint = (day, booked, channel, raw, description, cents)
        if fingerprint in seen:
            return
        seen.add(fingerprint)
        amount = f"{'-' if cents < 0 else ''}{abs(cents) // 100}.{abs(cents) % 100:02d}"
        records.append((
            (day, booked, ACCOUNT, channel, raw, description, amount, "SEK"),
            (scenario, merchant, classification, subscription_id, frequency, event, overlap, status),
        ))

    for sub in SUBSCRIPTIONS:
        price = sub.price
        for index, due in enumerate(monthly(sub.first, sub.last, sub.interval)):
            day = due + rng.choices((-1, 0, 1), (1, 10, 2))[0] * DAY
            event = "first_observed_payment" if index == 0 else ""
            if sub.increase and due >= sub.increase[0] and price < sub.increase[1]:
                price = sub.increase[1]
                event = "price_increase"
            raw = sub.raw
            reference = ""
            if sub.key == "spotify":
                if due >= date(2026, 6, 1):
                    raw = "SPOTIFY STOCKHOLM"
                else:
                    reference = f"P{rng.getrandbits(32):08X}"
            if sub.key == "netflix" and index == 15:
                raw = "Netflix.com"
            add(day, sub.channel, raw, -100 * price, sub.key, sub.merchant, "subscription",
                reference=reference, subscription_id=f"sub_{sub.key}",
                frequency="annual" if sub.interval == 12 else "monthly", event=event,
                overlap=sub.overlap, status="active" if sub.last == END else "stopped")

    for due in monthly(date(2024, 12, 25)):
        if due.month == 12:
            # This fictional employer pays before Christmas.
            due = due.replace(day=23)
        salary = 31_450 if due.year < 2026 else 32_350
        add(business_day(due, -1), "salary", "ÖSTERPORT TEKNIK AB", salary * 100,
            "salary", "Österport Teknik AB", "income", frequency="monthly")
    for due in monthly(date(2024, 12, 28)):
        rent = 8_750 if due.year < 2026 else 9_080
        day = business_day(due, 1 if due.month == 12 else -1)
        add(day, "bankgiro", "HYRA ÖSTERPORT FASTIGHETER", -rent * 100,
            "rent", "Österport Fastigheter", "recurring_bill", frequency="monthly")
    for due in monthly(date(2024, 12, 26)):
        if due.month == 12:
            due = due.replace(day=19)
        typical = 690 if due.month in (11, 12, 1, 2, 3) else 365
        add(due, "autogiro", "YSTAD ENERGI", -(typical + rng.randint(-90, 145)) * 100,
            "electricity", "Ystad Energi", "recurring_bill", frequency="monthly")
    for due in monthly(date(2025, 1, 27), interval=3):
        add(due, "autogiro", "LÄNSFÖRSÄKRINGAR SKÅNE", -64500,
            "insurance", "Länsförsäkringar Skåne", "recurring_bill", frequency="quarterly")
    for day, amount in (
        (date(2025, 1, 27), 1500), (date(2025, 4, 28), 2000), (date(2025, 6, 26), 1000),
        (date(2025, 10, 29), 2500), (date(2026, 2, 26), 1800), (date(2026, 5, 28), 2200),
        (date(2026, 9, 29), 1500),
    ):
        add(day, "transfer", "EGET SPARANDE", -amount * 100, "savings", "", "one_off")

    # Intermediaries can combine unrelated purchases and recurring-looking charges.
    for due in monthly(date(2026, 5, 11)):
        add(due, "card_purchase", "APPLE.COM/BILL", -3900, "apple_repeat", "", "unknown")
    for day, raw, cents, scenario in (
        (date(2025, 4, 17), "APPLE.COM/BILL", 7900, "apple_misc"),
        (date(2026, 8, 23), "APPLE.COM/BILL", 12900, "apple_misc"),
        (date(2026, 7, 5), "PAYPAL *DIGITALSERVICE", 8900, "paypal_repeat"),
        (date(2026, 8, 5), "PAYPAL *DIGITALSERVICE", 8900, "paypal_repeat"),
        (date(2026, 9, 5), "PAYPAL *DIGITALSERVICE", 8900, "paypal_repeat"),
        (date(2026, 10, 24), "PAYPAL *DIGITALSERVICE", 23400, "paypal_misc"),
    ):
        add(day, "card_purchase", raw, -cents, scenario, "", "unknown")

    trips_and_large_purchases = (
        (date(2025, 3, 13), "ELGIGANTEN YSTAD", "Elgiganten", 3799, "household"),
        (date(2025, 7, 11), "SJ AB", "SJ", 1148, "travel"),
        (date(2025, 7, 18), "SCANDIC GÖTEBORG", "Scandic", 3180, "travel"),
        (date(2025, 12, 5), "IKEA MALMÖ", "IKEA", 2395, "household"),
        (date(2026, 6, 17), "STENA LINE SE", "Stena Line", 1760, "travel"),
        (date(2026, 7, 22), "SJ AB", "SJ", 1364, "travel"),
    )
    for day, raw, merchant, price, scenario in trips_and_large_purchases:
        add(day, "card_purchase", raw, -price * 100, scenario, merchant, "one_off")
    for day, raw, merchant, price in (
        (date(2025, 2, 5), "H&M MALMÖ", "H&M", 349),
        (date(2025, 10, 9), "IKEA MALMÖ", "IKEA", 219),
        (date(2026, 9, 16), "LINDEX YSTAD", "Lindex", 299),
    ):
        add(day - 6 * DAY, "card_purchase", raw, -price * 100, "returned_item", merchant, "one_off")
        add(day, "card_refund", raw, price * 100, "retail_refund", merchant, "refund")

    # Anchor the observation boundaries with plausible posted transactions.
    add(START, "swish", "SWISH BETALNING", -8500, "swish", "", "one_off")
    add(END, "swish", "SWISH BETALNING", -12000, "swish", "", "one_off")
    dates = [START + i * DAY for i in range((END - START).days + 1)]
    day_weights = [1.18 if day.weekday() >= 4 else 1.0 for day in dates]
    categories = tuple(PURCHASES)
    while len(records) < TARGET:
        day = rng.choices(dates, day_weights)[0]
        weights = {category: values[0] for category, values in PURCHASES.items()}
        if day.weekday() >= 4:
            for category in ("groceries", "dining", "entertainment", "swish"):
                weights[category] *= 1.35
        else:
            weights["transport"] *= 1.4
        if day.month in (11, 12):
            weights["retail"] *= 1.8
        if day.month in (7, 8):
            weights["entertainment"] *= 1.5
        category = rng.choices(categories, [weights[key] for key in categories])[0]
        _, low, high, merchants = PURCHASES[category]
        merchant, raw = rng.choices(merchants, [1 / (i + 1) for i in range(len(merchants))])[0]
        if category == "transport":
            price = rng.choice((32, 34, 37, 58, 72, 96)) if merchant == "Skånetrafiken" else rng.randint(12, 74)
            cents = price * 100
        else:
            cents = round(rng.triangular(low, high, low + (high - low) * 0.2)) * 100
            if category == "groceries":
                cents += rng.randrange(100)
        frequent = category in {"groceries", "cafe", "transport"}
        add(day, "swish" if category == "swish" else "card_purchase", raw, -cents,
            category, merchant, "frequent_purchase" if frequent else "one_off")

    records.sort(key=lambda pair: (pair[0][1], pair[0][0]))
    transactions, ground_truth = [], []
    for index, (transaction, truth) in enumerate(records, start=1):
        transaction_id = f"TX-{index:06d}"
        transactions.append((transaction_id, *transaction))
        ground_truth.append((transaction_id, *truth))
    return transactions, ground_truth


def validate(transactions, ground_truth):
    assert len(transactions) == len(ground_truth) == TARGET
    assert len({row[0] for row in transactions}) == TARGET
    assert len({row[1:] for row in transactions}) == TARGET
    assert {row[0] for row in transactions} == {row[0] for row in ground_truth}
    assert min(row[1] for row in transactions) == min(row[2] for row in transactions) == START
    assert max(row[1] for row in transactions) == max(row[2] for row in transactions) == END
    assert {row[3] for row in transactions} == {ACCOUNT}
    assert set(TRANSACTION_FIELDS) & set(TRUTH_FIELDS) == {"transaction_id"}
    assert all(START <= row[1] <= row[2] <= END and row[8] == "SEK" for row in transactions)
    assert all(float(row[7]) != 0 and (float(row[7]) > 0) == (row[4] in {"salary", "card_refund"})
               for row in transactions)

    classes = Counter()
    subscriptions = defaultdict(list)
    bills = Counter()
    overlaps = defaultdict(set)
    for transaction, truth in zip(transactions, ground_truth):
        key, scenario, merchant, classification, sub_id, frequency, _, overlap, status = truth
        assert transaction[0] == key
        classes[classification] += 1
        if sub_id:
            subscriptions[sub_id].append((transaction, truth))
        if classification == "recurring_bill":
            bills[scenario] += 1
        if overlap and status == "active":
            overlaps[overlap].add(sub_id)
        if classification == "unknown":
            assert not merchant and not sub_id

    annual = new = increases = active = stopped = 0
    for payments in subscriptions.values():
        first_transaction, first_truth = payments[0]
        last_transaction, last_truth = payments[-1]
        assert first_truth[6] == "first_observed_payment"
        assert sum(truth[6] == "first_observed_payment" for _, truth in payments) == 1
        if first_truth[5] == "annual":
            assert len(payments) >= 2 and 360 <= (last_transaction[1] - first_transaction[1]).days <= 370
            annual += 1
        new += first_transaction[2] >= END - 89 * DAY
        if last_truth[8] == "stopped":
            assert last_transaction[2] < END - 90 * DAY
            stopped += 1
        else:
            active += 1
        prices = [abs(float(transaction[7])) for transaction, _ in payments]
        for index, (_, truth) in enumerate(payments):
            if truth[6] == "price_increase":
                assert index >= 2 and len(prices) - index >= 2
                assert prices[index - 2] == prices[index - 1] < prices[index] == prices[index + 1]
                increases += 1

    assert 10 <= len(subscriptions) <= 12 and 5 <= active <= 8
    assert annual >= 2 and new >= 2 and increases >= 2 and stopped >= 1
    assert any(len(members) >= 2 for members in overlaps.values())
    assert all(bills[scenario] >= 6 for scenario in ("rent", "electricity", "insurance"))
    assert classes["frequent_purchase"] + classes["one_off"] > TARGET * 0.75
    assert classes["unknown"] >= 5


def write_csv(path, fields, rows):
    with path.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(fields)
        writer.writerows(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=Path(__file__).resolve().parents[1] / "data")
    args = parser.parse_args()
    transactions, ground_truth = generate()
    validate(transactions, ground_truth)
    args.output_dir.mkdir(parents=True, exist_ok=True)
    write_csv(args.output_dir / "synthetic_transactions.csv", TRANSACTION_FIELDS, transactions)
    # Only synthetic_transactions.csv is an ingestion input. Keep these labels offline.
    write_csv(args.output_dir / "ground_truth.csv", TRUTH_FIELDS, ground_truth)
    print(f"Validated and wrote {len(transactions):,} transactions and matching offline labels.")


if __name__ == "__main__":
    main()
