"""Check the Gold category fallback without external services."""
import re
import sqlite3
import unittest
from pathlib import Path

SQL = (Path(__file__).resolve().parents[1] / "databricks/gold_subscriptions.sql").read_text()
EXPRESSION = re.search(r"COALESCE\(category\.subscription_category, 'Other'\)", SQL).group()


class SubscriptionCategoryTests(unittest.TestCase):
    def category(self, cached_category):
        with sqlite3.connect(":memory:") as connection:
            return connection.execute(
                f"SELECT {EXPRESSION} FROM (SELECT ? AS subscription_category) AS category",
                (cached_category,),
            ).fetchone()[0]

    def test_keeps_the_cached_label(self):
        self.assertEqual(self.category("Video & Entertainment"), "Video & Entertainment")

    def test_missing_cache_entry_uses_other(self):
        self.assertEqual(self.category(None), "Other")
        self.assertIn("LEFT JOIN latest_category AS category", SQL)


if __name__ == "__main__":
    unittest.main()
