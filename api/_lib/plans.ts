import { supabaseAdmin } from './supabaseAdmin.js';

export type PriceRow = { monthly: number; quarterly: number; half_yearly: number; annual: number };

/** Plans on sale today, by business type. Admin overrides live in table plan_prices. */
export const SELLABLE_PLAN_IDS = ['pharmacy', 'laboratory', 'hospital_single', 'hospital_multi'] as const;

/** Quarterly = 3 x (monthly - 10%), half-yearly = 6 x (monthly - 15%), annual = 12 x (monthly - 20%). */
export const derivePrices = (monthly: number): PriceRow => ({
  monthly,
  quarterly: Math.round(monthly * 0.9) * 3,
  half_yearly: Math.round(monthly * 0.85) * 6,
  annual: Math.round(monthly * 0.8) * 12
});

/** Default base prices (before GST). Legacy ids keep existing subscriptions resolvable. */
export const PLAN_PRICES: Record<string, PriceRow> = {
  pharmacy: derivePrices(399),
  laboratory: derivePrices(399),
  hospital_single: derivePrices(999),
  hospital_multi: derivePrices(1999),
  starter: { monthly: 499, quarterly: 1347, half_yearly: 2544, annual: 4788 },
  professional: { monthly: 999, quarterly: 2697, half_yearly: 5094, annual: 9588 },
  enterprise: { monthly: 1999, quarterly: 5397, half_yearly: 10194, annual: 19188 }
};

export const GST_RATE = 0.18;

export type BusinessType = 'hospital' | 'laboratory' | 'pharmacy';
export const BUSINESS_TYPES: BusinessType[] = ['hospital', 'laboratory', 'pharmacy'];

/** Which business type each sellable plan belongs to. Legacy ids are not tied to one. */
export const PLAN_BUSINESS_TYPE: Record<string, BusinessType> = {
  pharmacy: 'pharmacy',
  laboratory: 'laboratory',
  hospital_single: 'hospital',
  hospital_multi: 'hospital'
};

export const PERIOD_DAYS: Record<string, number> = {
  monthly: 30,
  quarterly: 90,
  half_yearly: 180,
  annual: 365
};

let cache: { at: number; table: Record<string, PriceRow> } | null = null;

export const invalidatePlanPriceCache = () => { cache = null; };

/** Defaults overlaid with admin edits from the database (cached for 20 s). */
export async function loadPlanPrices(): Promise<Record<string, PriceRow>> {
  if (cache && Date.now() - cache.at < 20_000) return cache.table;
  const table: Record<string, PriceRow> = { ...PLAN_PRICES };
  const { data, error } = await supabaseAdmin().from('plan_prices').select('plan_id, monthly, quarterly, half_yearly, annual');
  if (error) throw error;
  for (const r of data || []) table[r.plan_id] = { monthly: r.monthly, quarterly: r.quarterly, half_yearly: r.half_yearly ?? derivePrices(r.monthly).half_yearly, annual: r.annual };
  cache = { at: Date.now(), table };
  return table;
}

export function priceFor(planId: string, billingFrequency: string, table: Record<string, PriceRow> = PLAN_PRICES) {
  const base = (table[planId] as Record<string, number> | undefined)?.[billingFrequency];
  if (!base) return null;
  const gst = Math.round(base * GST_RATE);
  const total = base + gst;
  return { baseAmount: base, gstAmount: gst, totalAmount: total, amountInPaise: total * 100 };
}

export async function priceForLive(planId: string, billingFrequency: string) {
  return priceFor(planId, billingFrequency, await loadPlanPrices());
}
