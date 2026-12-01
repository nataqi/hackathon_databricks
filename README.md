# Smart Transaction Monitor

Smart Transaction Monitor is a Sparbanken Syd hackathon prototype. It helps banking customers make sense of recurring charges when statement descriptions are inconsistent or hard to recognize.

The app lets customers filter subscriptions by service category, estimates monthly and annual spending, and highlights price increases, newly detected subscriptions, and missing expected payments. A savings calculator shows how spending could change if the customer cancelled selected subscriptions.

## How it works

Eight SQL tasks in a Databricks Lakeflow Job turn synthetic transactions into Gold subscription and insight tables. SQL cleans transactions and detects recurring payments. Databricks AI Functions classify payment types and categorize recognized subscription services, with results cached separately. A local Node API reads Gold for the React app.

The validated demo contains 2,000 transactions, 11 detected subscription series, and seven insights. Five likely active subscriptions contribute an estimated **535 SEK per month**.

## Refresh the demo data

Open [team-sparbanken-subscription-monitor](https://dbc-7762bf3e-da12.cloud.databricks.com/?o=7474658283989058#job/366541473874352) in **Jobs & Pipelines** and select **Run now**. For a cache-only refresh, select **Run now with different parameters** and set both `max_ai_calls` and `max_category_ai_calls` to `0`. If either stage has pending work, the refresh stops before Gold. See the [implementation notes](docs/IMPLEMENTATION_PLAN.md) for the separate call limits.

## Run the frontend

Use Node.js 24, pnpm, and an authenticated Databricks CLI profile with access to the team warehouse and Gold tables. Skip the login command if the profile is already authenticated.

```bash
cd frontend
pnpm install
databricks auth login --host https://diggibyte.databricks.com --profile sparbanken-natalia
pnpm build
DATABRICKS_CONFIG_PROFILE=sparbanken-natalia DATABRICKS_WAREHOUSE_ID=12bc9bdbf17b05d9 pnpm start
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). For hot reload, keep the Node API running and start `pnpm dev` in another terminal from `frontend/`. For an offline preview, run `pnpm dev:demo` to use the labeled November 25, 2026 snapshot.

## Demo scope and limitations

- The demo uses one synthetic account. Bronze was uploaded manually. Live banking APIs, Open Banking, and automated ingestion are outside this prototype.
- The React app and Node API run locally. The prototype has no Databricks Apps deployment.
- A missing payment does not confirm cancellation. The savings calculator estimates a hypothetical change in spending and does not cancel services. The prototype does not detect service overlaps.

## Hackathon

- **Event:** Databricks & Diggibyte AI Business Value Hackathon
- **Organizer:** 2Hero
- **Business case provider:** Sparbanken Syd
- **Case owner:** Peter Appelros
- **Date:** December 1, 2026
