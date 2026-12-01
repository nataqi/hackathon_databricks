# Smart Transaction Monitor — four-minute hackathon demo

Databricks & Diggibyte AI Business Value Hackathon · Sparbanken Syd use case

## 0:00–0:35 — Customer problem

Think about the last time you looked through your bank transactions. You might see a streaming charge and a gym payment. To see which ones repeat, what they add up to, or when a price went up, you have to look back through several months.

For Sparbanken Syd, there’s an opportunity to make these regular commitments easier to understand.

## 0:35–0:55 — Our solution

We built Smart Transaction Monitor to bring subscriptions into one view and show what has changed. I’ll walk through how a customer can go from checking their monthly spending to deciding what to do about a price increase.

## 0:55–2:40 — Live application demo

**[Show My subscriptions. Point to Estimated monthly spend, then open Subscriptions 11.]**

We’re looking at one fictional account with synthetic transactions. The estimate is 535 kronor a month, or 6,420 a year, across five likely active subscriptions. The full list has eleven detected subscriptions, including older records.

**[Point to seven insights under Subscription activity. Open Insights → Price increases, expand Netflix, and point to Spotify.]**

There are seven insights. Netflix went from 129 to 149 kronor a month, and Spotify went from 119 to 129. Seeing both prices together makes the change easy to spot. The other insights flag new patterns and missing expected payments that a customer may want to check.

**[Go to Subscriptions → Netflix → Actions → How to cancel. Follow Open official cancellation instructions to show the Netflix Help Center, then return to the app. If the lookup stalls, show the prepared Help Center tab.]**

Let’s say the Netflix increase makes me think about switching. I can use “How to cancel” to find Netflix’s official instructions. If I decide to cancel, I complete that step myself with Netflix or my billing provider.

**[Open Ask AI and click “Find alternatives to Netflix in Sweden.” Speak while it loads, then point to one option and its source link if ready. Switch to Databricks by 2:40.]**

Before I decide, I can ask what else is available in Sweden. Genie One searches the web for alternatives and can include links so I can check the details with the provider.

## 2:40–3:30 — Databricks walkthrough

**[Switch to the latest successful run of team-sparbanken-subscription-monitor. Point to detection, classification, and Gold output tasks.]**

This Lakeflow Job processes two thousand synthetic transactions. SQL cleans the transactions and looks for payments that repeat on a regular schedule. Databricks AI Functions classify those patterns by payment type, such as a bill or a subscription, and assign service categories to the subscriptions.

**[Show the Netflix row in the prepared Gold insights view.]**

SQL rules also generate insights like the Netflix increase. The Gold tables store the subscriptions and insights that feed the app. Separately, Ask AI connects to Genie One through MCP so customers can ask about their spending in plain English or look up information on the web.

## 3:30–4:00 — Business value

Customers get a clearer picture of their recurring spending. They can spot a price increase or a payment worth checking, then find the information they need to decide what to do. For Sparbanken Syd, that’s a practical way to offer more proactive help in digital banking.

A bank statement shows what you paid. Smart Transaction Monitor helps you see what changed and decide what to do next.

## Presenter notes

- Sign in to the latest [Databricks app](https://smart-transaction-monitor-7474658283989058.aws.databricksapps.com/). Confirm the totals and rehearse both lookups. Keep the [official Netflix instructions](https://help.netflix.com/sv/node/407) open as a backup.
- Pre-open the latest successful [Lakeflow Job run](https://dbc-7762bf3e-da12.cloud.databricks.com/?o=7474658283989058#job/366541473874352) and the Netflix price-increase row in `team_sparbanken.natalia_schema.gold_insights`.

**If Genie One is slow or unavailable:** “Let me show you how Databricks produced the subscription results.”

**Rehearsal timing** · 407 scripted words, excluding cues and fallback. Allow about 3 minutes 20 seconds for speaking and 40 seconds for clicks, tab switches, and brief loading. Target 4 minutes total.
