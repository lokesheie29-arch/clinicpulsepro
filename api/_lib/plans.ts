/** Server-side plan catalogue. Prices are never trusted from the client. */
export const PLAN_PRICES: Record<string, Record<string, number>> = {
  starter: { monthly: 499, quarterly: 1347, annual: 4788 },
  professional: { monthly: 999, quarterly: 2697, annual: 9588 },
  enterprise: { monthly: 1999, quarterly: 5397, annual: 19188 }
};

export const GST_RATE = 0.18;

export const PERIOD_DAYS: Record<string, number> = {
  monthly: 30,
  quarterly: 90,
  annual: 365
};

export function priceFor(planId: string, billingFrequency: string) {
  const base = PLAN_PRICES[planId]?.[billingFrequency];
  if (!base) return null;
  const gst = Math.round(base * GST_RATE);
  const total = base + gst;
  return { baseAmount: base, gstAmount: gst, totalAmount: total, amountInPaise: total * 100 };
}
