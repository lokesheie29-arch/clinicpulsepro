import type { VercelRequest, VercelResponse } from './_types.js';
import { sendError } from './_lib/auth.js';
import { loadPlanPrices, SELLABLE_PLAN_IDS } from './_lib/plans.js';

/** Public: current base prices (before GST) for the plans on sale. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed. Use GET.' });
  try {
    const all = await loadPlanPrices();
    const prices: Record<string, unknown> = {};
    for (const id of SELLABLE_PLAN_IDS) prices[id] = all[id];
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    return res.status(200).json({ prices });
  } catch (err) {
    return sendError(res, err);
  }
}
