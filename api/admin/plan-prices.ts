import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireAdmin, sendError, HttpError } from '../_lib/auth.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';
import { loadPlanPrices, invalidatePlanPriceCache, SELLABLE_PLAN_IDS } from '../_lib/plans.js';

const isPrice = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= max;

/** Admin-only: read and edit plan prices (base, before GST). */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const admin = await requireAdmin(req);
    if (req.method === 'GET') {
      invalidatePlanPriceCache();
      const all = await loadPlanPrices();
      const prices: Record<string, unknown> = {};
      for (const id of SELLABLE_PLAN_IDS) prices[id] = all[id];
      return res.status(200).json({ prices });
    }
    if (req.method === 'PUT') {
      const b = (req.body || {}) as Record<string, any>;
      const planId = String(b.planId || '');
      if (!(SELLABLE_PLAN_IDS as readonly string[]).includes(planId)) throw new HttpError(400, 'Unknown plan.');
      if (!isPrice(b.monthly, 1_000_000) || !isPrice(b.quarterly, 3_000_000) || !isPrice(b.half_yearly, 6_000_000) || !isPrice(b.annual, 12_000_000)) {
        throw new HttpError(400, 'Prices must be whole rupees greater than 0.');
      }
      const { error } = await supabaseAdmin().from('plan_prices').upsert({
        plan_id: planId, monthly: b.monthly, quarterly: b.quarterly, half_yearly: b.half_yearly, annual: b.annual,
        updated_at: new Date().toISOString(), updated_by: admin.email
      });
      if (error) throw new HttpError(500, 'Could not save prices.');
      invalidatePlanPriceCache();
      return res.status(200).json({ saved: true });
    }
    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    return sendError(res, err);
  }
}
