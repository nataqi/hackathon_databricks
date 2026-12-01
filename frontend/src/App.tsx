import { useEffect, useState, type KeyboardEvent } from "react";
import { InsightsPanel } from "./components/InsightsPanel";
import { AskAi } from "./components/AskAi";
import { Icon } from "./components/Icon";
import { SavingsSimulator } from "./components/SavingsSimulator";
import { SubscriptionCard } from "./components/SubscriptionCard";
import { getMonitorData } from "./data/subscriptionRepository";
import type { GoldSubscription, MonitorData } from "./types";
import { formatDate, formatSek } from "./utils/format";

const tabs = [
  { id: "subscriptions", label: "Subscriptions" },
  { id: "insights", label: "Insights" },
  { id: "savings", label: "What could I save?" },
  { id: "ask-ai", label: "Ask AI" },
] as const;

type TabId = (typeof tabs)[number]["id"];

function categoryLabel(value: unknown): string {
  if (typeof value !== "string") return "Other";
  const label = value.trim();
  return !label || /^(unknown|unclassified|other)$/i.test(label) ? "Other" : label;
}

const statusOrder = { likely_active: 0, uncertain: 1, possibly_stopped: 2, historical: 3 };

function SubscriptionList({ subscriptions }: { subscriptions: GoldSubscription[] }) {
  return (
    <ul className="subscription-list" aria-label="Detected subscriptions">
      {subscriptions.map((subscription) => (
        <SubscriptionCard key={subscription.id} subscription={subscription} />
      ))}
    </ul>
  );
}

function App() {
  const [data, setData] = useState<MonitorData | null>(null);
  const [error, setError] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("subscriptions");

  useEffect(() => {
    getMonitorData().then(setData).catch(() => setError(true));
  }, []);

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % tabs.length; break;
      case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
      case "Home": next = 0; break;
      case "End": next = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    const tab = tabs[next];
    setActiveTab(tab.id);
    document.getElementById(`tab-${tab.id}`)?.focus();
  }

  if (error) {
    return <main className="state-card" role="alert">We couldn’t load your subscriptions.</main>;
  }

  if (!data) {
    return <main className="state-card" aria-busy="true">Loading subscriptions…</main>;
  }

  const currentSpend = data.subscriptions.filter(
    (item) => item.status === "likely_active" && item.includeInCurrentSpend && !item.isProvisional,
  );
  const sortedSubscriptions = data.subscriptions.map((item) => ({
    ...item, category: categoryLabel(item.category),
  })).sort(
    (a, b) => statusOrder[a.status] - statusOrder[b.status],
  );
  const categories = [...new Set(sortedSubscriptions.map((item) => item.category))].sort(
    (a, b) => a === "Other" ? 1 : b === "Other" ? -1 : a.localeCompare(b, "en"),
  );
  const filteredSubscriptions = selectedCategory === null
    ? sortedSubscriptions
    : sortedSubscriptions.filter((item) => item.category === selectedCategory);
  const monthlyTotal = currentSpend.reduce((sum, item) => sum + item.estimatedMonthlyCostSek, 0);
  const annualTotal = currentSpend.reduce((sum, item) => sum + item.estimatedAnnualCostSek, 0);

  return (
    <main className="app-shell">
      <header className="page-header">
        <h1>My subscriptions</h1>
      </header>

      <div className="main-tabs" role="tablist" aria-label="My subscriptions">
        {tabs.map(({ id, label }, index) => (
          <button
            aria-controls={`panel-${id}`}
            aria-selected={activeTab === id}
            id={`tab-${id}`}
            key={id}
            onClick={() => setActiveTab(id)}
            onKeyDown={(event) => handleTabKey(event, index)}
            role="tab"
            tabIndex={activeTab === id ? 0 : -1}
            type="button"
          >
            {id === "subscriptions" ? `${label} (${data.subscriptions.length})` : label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="panel-subscriptions" aria-labelledby="tab-subscriptions" hidden={activeTab !== "subscriptions"} tabIndex={0}>
        <div className="subscriptions-overview">
          <section className="spending-overview" aria-labelledby="spending-title">
            <div className="summary-card">
              <h2 id="spending-title">Estimated spending</h2>
              <dl className="summary-amounts">
                <div><dt>Per month</dt><dd>{formatSek(monthlyTotal)}</dd></div>
                <div><dt>Per year</dt><dd>{formatSek(annualTotal)}</dd></div>
              </dl>
              <p>Across all categories, based on likely active subscriptions. Subscriptions needing review are excluded.</p>
            </div>
          </section>

          <section aria-label="Detected services">
            {categories.length > 0 && (
              <div className="filter-tabs category-filters" role="group" aria-label="Filter subscriptions by category">
                <button type="button" aria-pressed={selectedCategory === null}
                  onClick={() => setSelectedCategory(null)}>All</button>
                {categories.map((category) => (
                  <button type="button" key={category} aria-pressed={selectedCategory === category}
                    onClick={() => setSelectedCategory(category)}>{category}</button>
                ))}
              </div>
            )}
            {data.subscriptions.length > 0 && (
              <p className="subscription-scope" role="status" aria-atomic="true">
                {selectedCategory !== null && <strong>{filteredSubscriptions.length} of {data.subscriptions.length} subscriptions shown. </strong>}
                Latest observed payments, including past subscriptions. This list does not confirm which services are active.
              </p>
            )}
            {filteredSubscriptions.length > 0
              ? <SubscriptionList subscriptions={filteredSubscriptions} />
              : <p className="panel-note">{data.subscriptions.length === 0
                ? "No subscriptions detected yet." : "No subscriptions in this category."}</p>}
          </section>

          <div className="subscription-information">
            <details className="support-details">
              <summary>How we estimate spending <Icon name="chevron" size={18} /></summary>
              <div className="method-copy">
                <p>We estimate spending from recurring payments. For annual charges, we divide by 12 to estimate the monthly cost.</p>
                <p>Needs review means there is not enough evidence of an ongoing pattern. Possibly stopped means an expected payment was not observed. Historical means no payments have been observed for an extended period. Neither status confirms cancellation.</p>
                <p>Amounts in the list show the latest observed recurring price, including for historical subscriptions.</p>
                {data.source.referenceDate && <p>Data through {formatDate(data.source.referenceDate)}.</p>}
              </div>
            </details>
            {data.source.isSynthetic && (
              <details className="support-details">
                <summary>Data information <Icon name="chevron" size={18} /></summary>
                <div className="method-copy">
                  <p>{data.source.mode === "snapshot"
                    ? "This demo uses an offline snapshot of one synthetic account."
                    : "This demo reads current results for one synthetic account from Databricks."}</p>
                  <p>The payments and subscriptions shown are for demonstration only.</p>
                </div>
              </details>
            )}
          </div>
        </div>
      </div>

      <div role="tabpanel" id="panel-insights" aria-labelledby="tab-insights" hidden={activeTab !== "insights"} tabIndex={0}>
        <InsightsPanel insights={data.insights} />
      </div>

      <div role="tabpanel" id="panel-savings" aria-labelledby="tab-savings" hidden={activeTab !== "savings"} tabIndex={0}>
        <SavingsSimulator subscriptions={currentSpend} />
      </div>
      <div role="tabpanel" id="panel-ask-ai" aria-labelledby="tab-ask-ai" hidden={activeTab !== "ask-ai"} tabIndex={0}>
        <AskAi active={activeTab === "ask-ai"} />
      </div>
    </main>
  );
}

export default App;
