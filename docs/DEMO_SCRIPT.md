# Smart Transaction Monitor — four-minute hackathon demo

Databricks & Diggibyte AI Business Value Hackathon · Sparbanken Syd use case

## 0:00–0:35 — Customer problem

Imagine checking your account at the end of the month. You see a streaming charge and a gym payment. To work out which payments repeat, what they add up to, or whether the price changed, you may have to go through several months of transactions.

For Sparbanken Syd, there’s an opportunity to make these regular commitments easier to understand.

## 0:35–0:55 — Our solution

Smart Transaction Monitor brings recurring subscription payments into one view, highlights changes, and helps customers find the information they need to act. Let’s see what that looks like when a bill goes up.

## 0:55–2:40 — Live application demo

**[Show My subscriptions. Point to Estimated monthly spend, then open Subscriptions 11.]**

We’re looking at one fictional account with synthetic transactions. The estimate is 535 kronor a month, or 6,420 a year, across five likely active subscriptions. The full list has eleven detected subscriptions, including older records.

**[Point to seven insights under Subscription activity. Open Insights → Price increases, expand Netflix, and point to Spotify.]**

There are seven insights. Netflix went from 129 to 149 kronor a month, and Spotify went from 119 to 129. Seeing both prices together makes the change easy to spot. The other insights flag new patterns and missing expected payments that a customer may want to check.

**[Go to Subscriptions → Netflix → Actions → How to cancel. Follow Open official cancellation instructions to show the Netflix Help Center, then return to the app. If the lookup stalls, show the prepared Help Center tab.]**

Say that increase makes me reconsider Netflix. From the subscription, I can use “How to cancel” to find the official instructions. The link opens Netflix’s own help page. If I choose to cancel, I do that myself with Netflix or my billing provider.

**[Open Ask AI. In Your question, enter “Which subscriptions had a missing expected payment, and when was each payment due?” Click Send and speak while it loads. If ready, point to one subscription and its expected date. Switch to Databricks by 2:40.]**

I can also ask a specific question about my subscription history. Here I’m asking which expected payments were missing and when they were due. That gives me a date to check with the provider before assuming the service has ended.

## 2:40–3:30 — Databricks walkthrough

**[Switch to the latest successful run of team-sparbanken-subscription-monitor. Point to detection, classification, and Gold output tasks.]**

This Lakeflow Job processes two thousand synthetic transactions. SQL cleans the transactions and looks for payments that repeat on a regular schedule. Databricks AI Functions classify those patterns by payment type, such as a bill or a subscription, and assign service categories to the subscriptions.

**[Show the Netflix row in the prepared Gold insights view.]**

SQL rules also generate insights like the Netflix increase. The Gold tables store the subscriptions and insights that feed the app. Ask AI connects to Genie One through MCP. It can answer questions from those Gold tables and use web search when a question calls for public information.

## 3:30–4:00 — Business value

When customers review their budget, Sparbanken Syd can use the payment history it already shows to surface monthly commitments and changes worth checking. Customers can then go straight from a charge to the provider’s instructions in the same visit.

A bank statement shows what you paid. Smart Transaction Monitor helps you see what changed and decide what to do next.

## Presenter notes

- Sign in to the latest [Databricks app](https://smart-transaction-monitor-7474658283989058.aws.databricksapps.com/). Confirm the totals and rehearse the cancellation lookup and the missing-payment question. Keep the [official Netflix instructions](https://help.netflix.com/sv/node/407) open as a backup.
- Pre-open the latest successful [Lakeflow Job run](https://dbc-7762bf3e-da12.cloud.databricks.com/?o=7474658283989058#job/366541473874352) and the Netflix price-increase row in `team_sparbanken.natalia_schema.gold_insights`.

**If Genie One is slow or unavailable:** “Let me show you how Databricks produced the subscription results.”

**Rehearsal timing** · 410 scripted words, excluding cues and fallback. Allow about 3 minutes 20 seconds for speaking and 40 seconds for clicks, tab switches, and brief loading. Target 4 minutes total.
