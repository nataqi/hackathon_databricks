# Smart Transaction Monitor

Smart Transaction Monitor is a Sparbanken Syd hackathon prototype. It helps banking customers make sense of recurring charges when statement descriptions are inconsistent or hard to recognize.

This repository documents the project as a portfolio case study. You can review the design and results without running the app. The demo uses synthetic transactions, and the prototype is for demonstration only.

The app lets customers filter subscriptions by service category, estimates monthly and annual spending, and highlights price increases, newly detected subscriptions, and missing expected payments. The app also provides links to verified cancellation guidance and an Ask AI tab powered by Genie One.

## How it works

Eight SQL tasks in a Databricks Lakeflow Job turn synthetic transactions into Gold subscription and insight tables. SQL cleans transactions and detects recurring payments. Databricks AI Functions classify payment types and categorize recognized subscription services, with results cached separately. A Node API serves the React app and reads the Gold tables. The demo was deployed on Databricks Apps, where Ask AI uses the app’s service principal.

The validated demo contains 2,000 transactions, 11 detected subscription series, and seven insights. Five likely active subscriptions contribute an estimated **535 SEK per month (6,420 SEK per year)**.

## Optional offline preview

If you’d like to explore the dashboard, install Node.js 24 and pnpm, then run:

```bash
cd frontend
pnpm install
pnpm dev:demo
```

Open the URL Vite prints. The dashboard uses a bundled synthetic snapshot dated November 25, 2026. Ask AI and live cancellation lookups require the authenticated Databricks App.

See the [implementation notes](docs/IMPLEMENTATION_PLAN.md) for the original Databricks setup and demo data refresh.

## Demo scope and limitations

- The demo uses one synthetic account. Bronze was uploaded manually. Live banking APIs, Open Banking, and automated ingestion are outside this prototype.
- A missing payment does not confirm cancellation. Customers complete cancellation on the provider’s site. The prototype does not detect service overlaps.

## Hackathon

- **Event:** Databricks & Diggibyte AI Business Value Hackathon
- **Organizer:** 2Hero
- **Business case provider:** Sparbanken Syd
- **Case owner:** Peter Appelros
- **Date:** December 1, 2026
