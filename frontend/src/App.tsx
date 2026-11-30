import { useEffect, useState, type KeyboardEvent } from "react";
import { InsightsPanel } from "./components/InsightsPanel";
import { Icon } from "./components/Icon";
import { SavingsSimulator } from "./components/SavingsSimulator";
import { SpendBreakdown } from "./components/SpendBreakdown";
import { SubscriptionCard } from "./components/SubscriptionCard";
import { getMonitorData } from "./data/subscriptionRepository";
import type { GoldSubscription, MonitorData } from "./types";
import { formatDate, formatSek, statusLabels } from "./utils/format";

const tabs = [
  { id: "subscriptions", label: "Subscriptions" },
  { id: "insights", label: "Insights" },
  { id: "savings", label: "What could I save?" },
] as const;

type TabId = (typeof tabs)[number]["id"];

const subscriptionStatuses = [
  { status: "likely_active", description: null },
  { status: "uncertain", description: "The available payment history does not establish a clear recurring pattern." },
  { status: "possibly_stopped", description: "An expected payment was not observed. The subscription may still be active." },
  { status: "historical", description: "No payments have been observed for an extended period. This does not confirm cancellation." },
] as const;

function SubscriptionList({ subscriptions }: { subscriptions: GoldSubscription[] }) {
  return (
    <div className="subscription-list">
      {subscriptions.map((subscription) => (
        <SubscriptionCard key={subscription.id} subscription={subscription} />
      ))}
    </div>
  );
}

function App() {
  const [data, setData] = useState<MonitorData | null>(null);
  const [error, setError] = useState(false);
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
  const statusGroups = subscriptionStatuses.map((group) => ({
    ...group,
    subscriptions: data.subscriptions.filter((item) => item.status === group.status),
  }));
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
        <div className="overview">
          <aside className="overview-summary" aria-labelledby="spending-title">
            <div className="summary-card">
              <h2 id="spending-title">Estimated spending</h2>
              <dl className="summary-amounts">
                <div><dt>Per month</dt><dd>{formatSek(monthlyTotal)}</dd></div>
                <div><dt>Per year</dt><dd>{formatSek(annualTotal)}</dd></div>
              </dl>
              <p>Includes likely active subscriptions with enough evidence to estimate spending.</p>
            </div>
            <details className="support-details">
              <summary>How we estimate spending <Icon name="chevron" size={18} /></summary>
              <div className="method-copy">
                <p>We estimate spending from recurring payments. For annual charges, we divide by 12 to estimate the monthly cost.</p>
                <p>Payment history helps identify patterns. A missing payment does not confirm cancellation.</p>
                {data.source.referenceDate && <p>Data through {formatDate(data.source.referenceDate)}.</p>}
              </div>
            </details>
            {currentSpend.length > 0 && <SpendBreakdown subscriptions={currentSpend} />}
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
          </aside>

          <div className="subscription-groups">
            {statusGroups.map(({ status, description, subscriptions }) => (
              <details className="support-details subscription-group" key={status}>
                <summary>{statusLabels[status]} <span className="group-count">({subscriptions.length})</span><Icon name="chevron" size={18} /></summary>
                {description && <p className="group-description">{description}</p>}
                {subscriptions.length > 0
                  ? <SubscriptionList subscriptions={subscriptions} />
                  : <p className="group-description">No subscriptions in this group.</p>}
              </details>
            ))}
          </div>
        </div>
      </div>

      <div role="tabpanel" id="panel-insights" aria-labelledby="tab-insights" hidden={activeTab !== "insights"} tabIndex={0}>
        <InsightsPanel insights={data.insights} />
      </div>

      <div role="tabpanel" id="panel-savings" aria-labelledby="tab-savings" hidden={activeTab !== "savings"} tabIndex={0}>
        <SavingsSimulator subscriptions={currentSpend} />
      </div>
    </main>
  );
}

export default App;
