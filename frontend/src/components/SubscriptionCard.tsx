import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import type { GoldSubscription } from "../types";
import { displayMerchantName, formatSek } from "../utils/format";

type Cancellation = { name: string; url: string; description: string; partner?: string };
type Lookup = { status: "loading" | "unverified" | "error" } | { status: "found"; result: Cancellation };

export function SubscriptionCard({ subscription }: { subscription: GoldSubscription }) {
  const name = displayMerchantName(subscription.merchant);
  const initials = name.split(" ").map((word) => word[0]).join("").slice(0, 2);
  const [lookup, setLookup] = useState<Lookup>();
  const menu = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => () => pending.current?.abort(), []);

  async function findCancellation() {
    if (pending.current) return;
    if (menu.current) menu.current.open = false;
    summary.current?.focus();
    const controller = new AbortController();
    pending.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(120_000)]);
    setLookup({ status: "loading" });
    try {
      let response = await fetch("/api/cancellation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ merchant: subscription.merchant }),
        signal,
      });
      let lookupId: string | undefined;
      while (response.ok) {
        const data = await response.json();
        if (response.status !== 202) {
          if (data.error || !Object.hasOwn(data, "cancellation")) break;
          setLookup(data.cancellation ? { status: "found", result: data.cancellation } : { status: "unverified" });
          return;
        }
        if (typeof data.chatId === "string") lookupId = data.chatId;
        if (!lookupId) break;
        await new Promise((resolve) => window.setTimeout(resolve, 2200));
        response = await fetch(`/api/cancellation?chat=${encodeURIComponent(lookupId)}`, { signal });
      }
      setLookup({ status: "error" });
    } catch {
      if (!controller.signal.aborted) setLookup({ status: "error" });
    } finally {
      pending.current = null;
    }
  }

  return (
    <li className="subscription-row">
      <span className="merchant-mark" aria-hidden="true">{initials}</span>
      <div className="subscription-service">
        <strong className="merchant-name">{name}</strong>
      </div>
      <div className="subscription-price">
        <strong>{formatSek(subscription.currentPaymentAmountSek)}</strong>
      </div>
      <details className="subscription-actions" ref={menu} onKeyDown={(event) => {
        if (event.key === "Escape" && menu.current?.open) {
          menu.current.open = false;
          summary.current?.focus();
        }
      }}>
        <summary aria-label={`Actions for ${name}`} ref={summary}>Actions <Icon name="chevron" size={16} /></summary>
        <div className="subscription-actions-menu">
          <button type="button" disabled={lookup?.status === "loading"} onClick={() => void findCancellation()}>How to cancel</button>
        </div>
      </details>
      {lookup && <div className="cancellation-panel" role="status" aria-label={`Cancellation instructions for ${name}`} aria-busy={lookup.status === "loading"}>
        {lookup.status === "loading" && <p>Looking for official instructions…</p>}
        {lookup.status === "unverified" && <p>We couldn't verify an official cancellation page for this subscription.</p>}
        {lookup.status === "error" && <p>We couldn’t look up cancellation instructions right now. Please try again.</p>}
        {lookup.status === "found" && <>
          <p>{lookup.result.description} {lookup.result.partner}</p>
          <div className="cancellation-links">
            <small>{new URL(lookup.result.url).hostname}</small>
            <a href={lookup.result.url} target="_blank" rel="noopener noreferrer">Open official cancellation instructions</a>
          </div>
        </>}
      </div>}
    </li>
  );
}
