import { useEffect, useState, type KeyboardEvent } from "react";
import { InsightsPanel } from "./components/InsightsPanel";
import { Icon } from "./components/Icon";
import { SavingsSimulator } from "./components/SavingsSimulator";
import { SpendBreakdown } from "./components/SpendBreakdown";
import { SubscriptionCard } from "./components/SubscriptionCard";
import { getMonitorData } from "./data/subscriptionRepository";
import type { GoldSubscription, MonitorData } from "./types";
import { formatDate, formatSek } from "./utils/format";

const tabs = [
  { id: "subscriptions", label: "Subscriptions" },
  { id: "insights", label: "Insights" },
  { id: "savings", label: "What could I save?" },
] as const;

type TabId = (typeof tabs)[number]["id"];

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

  const active = data.subscriptions.filter((item) => item.includeInCurrentSpend && !item.isProvisional);
  const provisional = data.subscriptions.filter((item) => item.isProvisional);
  const inactive = data.subscriptions.filter((item) => !item.includeInCurrentSpend && !item.isProvisional);
  const monthlyTotal = active.reduce((sum, item) => sum + item.estimatedMonthlyCostSek, 0);
  const annualTotal = active.reduce((sum, item) => sum + item.estimatedAnnualCostSek, 0);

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
            {label}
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
              <p>For likely active subscriptions. Items that need review are excluded.</p>
            </div>
            <details className="support-details">
              <summary>How we estimate spending <Icon name="chevron" size={18} /></summary>
              <div className="method-copy">
                <p>We estimate spending from recurring payments. For annual charges, we divide by 12 to estimate the monthly cost.</p>
                <p>Payment history helps identify patterns. A missing payment does not confirm cancellation.</p>
                {data.source.referenceDate && <p>Data through {formatDate(data.source.referenceDate)}.</p>}
              </div>
            </details>
            {active.length > 0 && <SpendBreakdown subscriptions={active} />}
          </aside>

          <div className="subscription-groups">
            <section aria-labelledby="active-title">
              <h2 id="active-title" className="group-heading">Likely active <span>{active.length}</span></h2>
              {active.length > 0 ? <SubscriptionList subscriptions={active} /> : <p>No likely active subscriptions found.</p>}
            </section>
            {provisional.length > 0 && (
              <details className="support-details subscription-group">
                <summary>Needs review <span className="group-count">{provisional.length}</span><Icon name="chevron" size={18} /></summary>
                <SubscriptionList subscriptions={provisional} />
              </details>
            )}
            {inactive.length > 0 && (
              <details className="support-details subscription-group">
                <summary>Possibly ended and historical <span className="group-count">{inactive.length}</span><Icon name="chevron" size={18} /></summary>
                <SubscriptionList subscriptions={inactive} />
              </details>
            )}
          </div>
        </div>
      </div>

      <div role="tabpanel" id="panel-insights" aria-labelledby="tab-insights" hidden={activeTab !== "insights"} tabIndex={0}>
        <InsightsPanel insights={data.insights} />
      </div>

      <div role="tabpanel" id="panel-savings" aria-labelledby="tab-savings" hidden={activeTab !== "savings"} tabIndex={0}>
        <SavingsSimulator subscriptions={active} />
      </div>

      {data.source.isSynthetic && (
        <footer>{data.source.mode === "snapshot" ? "Demo snapshot · synthetic data" : "Prototype with live synthetic data"}</footer>
      )}
    </main>
  );
}

export default App;
