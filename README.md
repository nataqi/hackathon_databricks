# Smart Transaction Monitor

Smart Transaction Monitor is a Sparbanken Syd hackathon MVP that helps retail banking customers understand subscriptions and other recurring payments. The goal is to surface likely price increases, newly observed charges, and possible overlaps with enough transaction evidence for customers to review them.

## Current status

The Databricks SQL pipeline cleans 2,000 synthetic SEK transactions, resolves 42 merchant identities, and detects 15 recurring payment series linked to 220 transactions. All 15 series have an incremental classification. Gold analytics produce 11 subscription records and 7 insights for the synthetic account.

Automated Databricks Jobs and the customer-facing frontend are planned. See the [implementation plan](docs/IMPLEMENTATION_PLAN.md) for table dependencies, validation, and next steps.

## Repository structure

- `backend/` contains the deterministic Python fixture generator. Run `python3 backend/generate_synthetic_data.py` to regenerate the local CSVs.
- `data/` holds the generated statement CSV and separate offline evaluation labels. Only the statement CSV is used for Databricks ingestion.
- `databricks/` contains SQL for Silver, merchant resolution, recurring series, transaction membership, classification, and Gold analytics.
- `docs/` contains the implementation plan. `frontend/` is reserved for the planned customer interface.

## Hackathon

- **Event:** Databricks & Diggibyte AI Business Value Hackathon
- **Organizer:** 2Hero
- **Business case provider:** Sparbanken Syd
- **Case owner:** Peter Appelros
- **Date:** December 1, 2026
