import { SubscriptionPlan, PlanPricing } from '../types/subscription';

let inflight: Promise<Record<string, PlanPricing>> | null = null;

/** Live base prices (before GST), including admin edits. Empty on failure so defaults stay. */
export const fetchPlanPrices = (): Promise<Record<string, PlanPricing>> => {
  if (!inflight) {
    inflight = fetch('/api/plans')
      .then(r => (r.ok ? r.json() : { prices: {} }))
      .then(d => (d.prices || {}) as Record<string, PlanPricing>)
      .catch(() => ({}))
      .finally(() => { setTimeout(() => { inflight = null; }, 30_000); });
  }
  return inflight;
};

export const withLivePrices = (plans: SubscriptionPlan[], prices: Record<string, PlanPricing>): SubscriptionPlan[] =>
  plans.map(p => (prices[p.id] ? { ...p, prices: prices[p.id] } : p));
