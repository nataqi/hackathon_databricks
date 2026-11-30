export type SubscriptionStatus =
  | "likely_active"
  | "uncertain"
  | "possibly_stopped"
  | "historical";

export type PaymentFrequency = "monthly" | "annual";

export interface GoldSubscription {
  id: string;
  merchant: string;
  currency: "SEK";
  category: string;
  frequency: PaymentFrequency;
  referenceDate: string;
  firstObservedDate: string;
  lastObservedDate: string;
  observedPayments: number;
  expectedNextPaymentDate: string;
  currentPaymentAmountSek: number;
  previousStableAmountSek: number | null;
  estimatedMonthlyCostSek: number;
  estimatedAnnualCostSek: number;
  status: SubscriptionStatus;
  isProvisional: boolean;
  includeInCurrentSpend: boolean;
}

export type InsightType =
  | "price_increase"
  | "recently_detected"
  | "possibly_stopped";

export interface GoldInsight {
  id: string;
  subscriptionId: string;
  merchant: string;
  type: InsightType;
  title: string;
  eventDate: string;
  referenceDate: string;
  status: SubscriptionStatus;
  frequency: PaymentFrequency;
  isProvisional: boolean;
  observedPayments: number;
  previousPriceSek: number | null;
  currentPriceSek: number | null;
  priceIncreaseSek: number | null;
  priceIncreasePercent: number | null;
  lastObservedDate: string;
  expectedNextPaymentDate: string;
}

export interface MonitorData {
  subscriptions: GoldSubscription[];
  insights: GoldInsight[];
  source: {
    subscriptionTable: string;
    insightTable: string;
    referenceDate: string | null;
    isSynthetic: boolean;
    mode: "live" | "snapshot";
  };
}
