# Smart Transaction Monitor — 4-Minute Demo Script

## 0:00–0:40 — The problem

**[Show the application title or opening screen]**

Hello. We are working on the Sparbanken Syd use case: helping customers understand recurring spending.

Most banking apps show every payment, but they do not always make the pattern easy to see. A customer may have several subscriptions, miss a price increase, or keep paying for a service they no longer want. The information is already in the transaction history, but turning it into something useful takes time and effort.

Our question was simple: how can we help a customer see these patterns and decide what to review?

## 0:40–1:10 — Our solution

We built the Smart Transaction Monitor. It uses Databricks to process transaction data, find recurring payment patterns, classify subscriptions, and create practical insights for the customer.

For this prototype, we use 2,000 synthetic transactions from one fictional account. The pipeline found 15 recurring payment series and classified 11 of them as subscriptions. The results are then shown in this customer-facing application.

## 1:10–3:35 — Live walkthrough

**[Open the Subscriptions tab]**

We start with the subscription overview. At the top, the customer sees estimated spending on subscriptions that are likely active: 535 Swedish kronor per month, or 6,420 kronor per year.

Below that, we show all 11 detected subscription records. They are grouped into useful categories such as video and entertainment, music, health and fitness, cloud storage, and software.

**[Click one or two category filters, then return to All]**

The customer can filter the list to focus on one type of spending. Each item shows the latest observed price, payment frequency, and a careful status. For example, “possibly stopped” means that an expected payment was not found. It does not confirm that the subscription was cancelled.

**[Click Insights]**

The Insights page turns the detected patterns into points worth checking. This demo currently has seven insights across three groups: price increases, new subscription patterns, and missing expected payments.

**[Expand the Netflix price increase]**

For example, Netflix increased from 129 to 149 kronor per month. We also detected a Spotify increase from 119 to 129 kronor. This makes changes visible without asking the customer to compare many individual transactions.

**[Show New patterns, then Missing payments]**

We also highlight recently detected patterns, and services where an expected payment was not observed. These are prompts to review, not claims about whether a service is used or cancelled.

**[Click “What could I save?” and select Netflix and Max]**

Next, the savings simulator lets the customer explore a simple “what if” question. If I select Netflix and Max, the estimated saving is 278 kronor per month, or 3,336 kronor per year. The remaining estimated subscription spending would be 257 kronor per month.

This is only a simulation. It helps the customer understand the impact of a choice, but it does not cancel anything.

**[Click Ask AI, if it is operational]**

Finally, Ask AI lets the customer ask questions in plain language, such as, “Which subscriptions have increased in price?” The Genie Agent queries the synthetic Gold data and returns an answer that can be checked against the data and generated SQL.

## 3:35–4:00 — Conclusion

To conclude, Smart Transaction Monitor changes a long transaction list into a clear view of recurring spending. It helps customers see what they pay, notice changes, and estimate possible savings.

The next step could be to help customers move from insight to action—for example, by finding alternatives or official cancellation instructions. We are exploring that direction, but it is not part of the current prototype.

Thank you.

## Ask AI fallback

If Ask AI is unavailable, skip that tab and say:

> The Ask AI interface is connected to a Genie Agent, but we will skip the live query today. The core demo does not depend on it: the subscription overview, insights, and savings simulator use the prepared Databricks results you have just seen.
