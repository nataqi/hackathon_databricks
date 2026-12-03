# Smart Transaction Monitor

Smart Transaction Monitor is a Sparbanken Syd hackathon prototype. It helps banking customers make sense of recurring charges when statement descriptions are inconsistent or hard to recognize.

The app lets customers filter subscriptions by service category, estimates monthly and annual spending, and highlights price increases, newly detected subscriptions, and missing expected payments. The app also provides links to verified cancellation guidance and an Ask AI tab powered by Genie One.

## How it works

Eight SQL tasks in a Databricks Lakeflow Job turn synthetic transactions into Gold subscription and insight tables. SQL cleans transactions and detects recurring payments. Databricks AI Functions classify payment types and categorize recognized subscription services, with results cached separately. A Node API serves the React app and reads the Gold tables. The demo was deployed on Databricks Apps, where Ask AI uses the app’s service principal.

The validated demo contains 2,000 transactions, 11 detected subscription series, and seven insights. Five likely active subscriptions contribute an estimated **535 SEK per month (6,420 SEK per year)**.

## Refresh the demo data

In the configured Databricks workspace, open the subscription monitor job in **Jobs & Pipelines** and select **Run now**. For a cache-only refresh, select **Run now with different parameters** and set both `max_ai_calls` and `max_category_ai_calls` to `0`. If either stage has pending work, the refresh stops before Gold. See the [implementation notes](docs/IMPLEMENTATION_PLAN.md) for the separate call limits.

## Run the frontend

For a portfolio preview, install Node.js 24 and pnpm, then run:

```bash
cd frontend
pnpm install
pnpm dev:demo
```

Open the URL Vite prints. The dashboard uses a bundled synthetic snapshot dated November 25, 2026. Ask AI and live cancellation lookups require the authenticated Databricks App.

To run the local API against an authorized Databricks workspace, authenticate a CLI profile, configure the Gold table names for that workspace, then run:

```bash
pnpm build
DATABRICKS_CONFIG_PROFILE="your-profile" DATABRICKS_WAREHOUSE_ID="your-warehouse-id" pnpm start
```

Replace the example values with your own before running the command, then open [http://127.0.0.1:8000](http://127.0.0.1:8000).

## Demo scope and limitations

- The demo uses one synthetic account. Bronze was uploaded manually. Live banking APIs, Open Banking, and automated ingestion are outside this prototype.
- A missing payment does not confirm cancellation. Customers complete cancellation on the provider’s site. The prototype does not detect service overlaps.

## Hackathon

- **Event:** Databricks & Diggibyte AI Business Value Hackathon
- **Organizer:** 2Hero
- **Business case provider:** Sparbanken Syd
- **Case owner:** Peter Appelros
- **Date:** December 1, 2026
