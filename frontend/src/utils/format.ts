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
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "SEK",
    currencyDisplay: "code",
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
    notation: compact ? "compact" : "standard",
  }).format(value);
}

export function formatDate(date: string, withYear = true) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(`${date}T12:00:00`));
}

export function frequencyLabel(frequency: PaymentFrequency) {
  return frequency === "monthly" ? "Monthly" : "Yearly";
}

export const statusLabels: Record<SubscriptionStatus, string> = {
  likely_active: "Likely active",
  uncertain: "Needs review",
  possibly_stopped: "Possibly stopped",
  historical: "Historical",
};
