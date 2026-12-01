# Smart Transaction Monitor — four-minute hackathon demo

Databricks & Diggibyte AI Business Value Hackathon · Sparbanken Syd use case

## 0:00–0:35 — Customer problem

Think about the last time you reviewed your subscriptions. A streaming service goes up by twenty kronor. Another payment keeps coming through, even though you meant to review it months ago. A bank statement lists each charge. The pattern is harder to see.

Sparbanken Syd can help customers understand those commitments in the banking app they already use to check their spending.

## 0:35–0:55 — Our solution

We built Smart Transaction Monitor. It brings recurring charges into one view, highlights payments that are worth a closer look, and helps customers find the next step. Let’s follow one example from the monthly total to a decision about a subscription.

## 0:55–2:40 — Live application demo

**[Open Subscriptions. Point to the monthly and annual totals at the top, then the list.]**

This demo uses synthetic transactions from one fictional account. We estimate five likely active subscriptions at 535 kronor a month, or 6,420 a year. The full list includes historical records too. A customer can filter it by category, for example to look at entertainment.

**[Open Insights and expand the Netflix price increase.]**

Here’s a change I might have missed in my transaction history. The monthly Netflix charge went from 129 to 149 kronor. The app puts the two amounts side by side. It also flags newly detected patterns and missing expected payments. A missed charge is a reason to check with the provider.

**[Return to Subscriptions. On Netflix, choose Actions → How to cancel. Point to the official link if it appears.]**

If I decide to review Netflix, I can look up cancellation instructions right here. The app checks for an official help page and shows a message if it can’t verify one. I would complete any cancellation myself with Netflix or my billing provider.

**[Open Ask AI and select “Find alternatives to Netflix in Sweden.” Speak while it loads. Point to one source link if available.]**

If I want to compare options first, I can ask what else is available in Sweden. Genie One can look up public sources for that question. It can also answer questions about subscription spending using the Databricks results.

## 2:40–3:30 — Databricks walkthrough

**[Switch to the latest successful Lakeflow Job run. Point to detection, classification, and Gold outputs.]**

This Lakeflow Job starts with two thousand synthetic transactions. SQL cleans the statement data and checks how often payments repeat. It found fifteen recurring payment patterns. Databricks AI Functions then classify the payment types and assign service categories to the subscriptions.

**[Show the Netflix row in the prepared Gold insights view.]**

The Gold tables hold eleven subscriptions and seven insights. SQL rules produce those insights, including the Netflix price change we just saw. The React and Node app runs on Databricks Apps and reads those results. Genie One connects through MCP for the questions customers ask in the app.

## 3:30–4:00 — Business value

Customers can spot changes sooner and find reliable guidance faster. For Sparbanken Syd, showing the payment evidence can help build trust and give customers a reason to return. The same transaction data could support other spending insights over time.

A bank statement shows what you paid. Smart Transaction Monitor helps you see what changed and decide what to do next.

## Presenter notes

- Open the [Databricks app](https://smart-transaction-monitor-7474658283989058.aws.databricksapps.com/) signed in. Start on **Subscriptions** and confirm the totals. Rehearse **Insights → Netflix**, **Subscriptions → Netflix → Actions → How to cancel**, and the suggested question in **Ask AI**.
- Keep a rehearsed Ask AI answer with a provider source link ready in a second tab. If the live answer is still loading after the spoken lines, say “I’ll show the answer from rehearsal so we can keep moving.” If that answer is unavailable, say “I’ll move on to how Databricks produced the subscription results.”
- Test cancellation guidance just before presenting. If it’s slow, continue to Ask AI after explaining the lookup. If the app shows that it couldn’t verify the page, point to that message.
- Prepare the [Lakeflow Job](https://dbc-7762bf3e-da12.cloud.databricks.com/?o=7474658283989058#job/366541473874352) on its latest successful run, plus a separate Databricks tab with the Netflix price-increase row in `team_sparbanken.natalia_schema.gold_insights`.
- If time is tight, skip clicking category filters, opening external pages, and showing the Ask AI answer, in that order. Switch to Databricks at about 2:40 and keep the closing.
