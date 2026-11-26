# AI-powered Subscription Monitor

An early-stage hackathon project exploring how a bank could help customers identify and review subscriptions and other recurring charges in their transaction history.

## Business problem

Recurring payments can be difficult for customers to recognize and monitor across merchants. The proposed solution aims to surface relevant patterns and provide useful, customer-facing insights while being transparent about the limits of transaction data. Transactions alone cannot reliably prove that a subscription is unused or that a free trial converted to a paid plan.

## Proposed MVP

- Detect likely subscriptions from banking transactions.
- Normalize merchant names and explore LLM-assisted classification.
- Highlight possible subscription price increases.
- Surface newly detected recurring charges.
- Identify potential duplicate or overlapping subscriptions.
- Present customer-facing insights and recommendations.

These capabilities are proposals for the hackathon MVP and may change as the solution is validated.

## Preliminary technical approach

Databricks is expected to be the primary platform for data processing and AI-assisted analysis. A separate customer-facing frontend is planned, but its architecture and technology stack have not yet been selected. Specific Databricks services, models, and integration patterns remain to be verified during development.

## Synthetic data

Development and demonstrations will use synthetic banking transactions rather than real customer data. The synthetic data should represent recurring payments, merchant-name variations, price changes, new recurring charges, and possible overlaps without containing personal or confidential banking information.

## Hackathon

- **Event:** Databricks & Diggibyte AI Business Value Hackathon
- **Organizer:** 2Hero
- **Business case provider:** Sparbanken Syd
- **Case owner:** Peter Appelros
- **Date:** December 1, 2026

## Status

The project is in its initial setup and discovery phase. The MVP scope and technical architecture are preliminary; no application features, datasets, or frameworks have been implemented yet.
