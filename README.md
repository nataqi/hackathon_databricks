# Smart Transaction Monitor

Smart Transaction Monitor is a Sparbanken Syd hackathon MVP that helps retail banking customers understand subscriptions and other recurring payments. The goal is to surface likely price increases, newly observed charges, and possible overlaps with enough transaction evidence for customers to review them.

## Current status

The Databricks SQL pipeline cleans 2,000 synthetic SEK transactions, resolves 42 merchant identities, and detects 15 recurring payment series linked to 220 transactions. All 15 series have an incremental classification. Gold analytics produce 11 subscription records and 7 insights for the synthetic account. A local React prototype now presents those Gold results as a mobile-first subscription monitor.

Automated Databricks Jobs and the customer-facing frontend are planned. See the [implementation plan](docs/IMPLEMENTATION_PLAN.md) for table dependencies, validation, and next steps.

## Repository structure

- `backend/` contains the deterministic Python fixture generator. Run `python3 backend/generate_synthetic_data.py` to regenerate the local CSVs.
- `data/` holds the generated statement CSV and separate offline evaluation labels. Only the statement CSV is used for Databricks ingestion.
- `databricks/` contains SQL for Silver, merchant resolution, recurring series, transaction membership, classification, and Gold analytics.
- `docs/` contains the implementation plan.
- `frontend/` contains the React and Vite customer-interface prototype and its read-only Gold snapshot.

## Run the frontend

The frontend requires Node.js and pnpm. It contains no Databricks credentials and does not connect to the workspace from the browser.

```bash
cd frontend
pnpm install
pnpm dev
```

Open the local URL printed by Vite, normally [http://localhost:5173](http://localhost:5173). Run `pnpm build` for a production build.

The prototype supports insight filtering, expandable observed-payment evidence, responsive subscription sections, and a hypothetical savings simulation. Its snapshot was read from `team_sparbanken.natalia_schema.gold_subscriptions` and `team_sparbanken.natalia_schema.gold_insights` with reference date November 25, 2026. Provisional, stopped, and historical records are excluded from the 535 SEK current monthly-spend total.

## Databricks Apps feasibility

Read-only workspace checks confirmed that Databricks Apps is enabled, deployed React/Node apps are already running in the workspace, and `team-sparbanken-warehouse` is available. The simplest future deployment path for the current Vite codebase is one Node process that serves the built frontend and a small same-origin `/api/monitor` endpoint. The server should query the two Gold tables through the SQL warehouse using Databricks-managed app service-principal credentials and an injected warehouse resource ID; credentials must never enter the browser bundle.

Before deployment, create the app resource, bind the SQL warehouse with `CAN_USE`, and grant the app service principal `USE CATALOG`, `USE SCHEMA`, and read access to the two Gold tables. The server must listen on `0.0.0.0` and the injected `DATABRICKS_APP_PORT`. AppKit's Analytics plugin is an alternative if the frontend is later re-scaffolded around platform-managed SQL query files. No app or cloud resource has been created for this prototype.

## Hackathon

- **Event:** Databricks & Diggibyte AI Business Value Hackathon
- **Organizer:** 2Hero
- **Business case provider:** Sparbanken Syd
- **Case owner:** Peter Appelros
- **Date:** December 1, 2026
