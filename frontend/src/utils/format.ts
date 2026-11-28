import type { PaymentFrequency, SubscriptionStatus } from "../types";

const merchantNames: Record<string, string> = {
  "NETFLIX.COM": "Netflix",
  "MAX.COM": "Max",
  SPOTIFY: "Spotify",
  STRAVA: "Strava",
  "GOOGLE *GOOGLE ONE": "Google One",
  "NOTION LABS": "Notion",
  "MICROSOFT*MICROSOFT 365": "Microsoft 365",
  "BITWARDEN.COM": "Bitwarden",
  FITNESS24SEVEN: "Fitness24Seven",
  "DAGENS NYHETER": "Dagens Nyheter",
  DISNEYPLUS: "Disney+",
};

export function displayMerchantName(name: string) {
  return merchantNames[name] ?? name;
}

export function formatSek(value: number, compact = false) {
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: "SEK",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
    notation: compact ? "compact" : "standard",
  }).format(value);
}

export function formatDate(date: string, withYear = true) {
  return new Intl.DateTimeFormat("sv-SE", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(`${date}T12:00:00`));
}

export function frequencyLabel(frequency: PaymentFrequency) {
  return frequency === "monthly" ? "Varje månad" : "En gång per år";
}

export const statusLabels: Record<SubscriptionStatus, string> = {
  likely_active: "Troligen aktivt",
  uncertain: "Preliminärt",
  possibly_stopped: "Möjligen avslutat",
  historical: "Historiskt",
};
