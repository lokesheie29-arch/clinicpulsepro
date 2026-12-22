import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireUser, sendError } from '../_lib/auth.js';
import { ensureSubscription, canAccess } from '../_lib/subscriptions.js';
import { registerBusinessType } from '../_lib/businessType.js';

/**
 * Authoritative subscription status. Reads (or creates the trial for) the
 * authenticated user's record using the server clock. The client cannot
 * supply expiry dates or statuses.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use GET or POST.' });
  }

  try {
    const user = await requireUser(req);
    // POST with an orgType registers the business type (kept here to stay within the 12-function limit).
    if (req.method === 'POST' && req.body && req.body.orgType) {
      return res.status(200).json({ subscription: await registerBusinessType(user, req.body.orgType) });
    }
    const row = await ensureSubscription(user);
    const now = Date.now();
    const expiry = new Date(row.status === 'active' ? row.current_period_end : row.trial_expiry_date).getTime();

    return res.status(200).json({
      serverTime: new Date(now).toISOString(),
      isAdmin: user.isAdmin,
      subscription: row,
      remainingDays: Math.max(0, Math.ceil((expiry - now) / (24 * 60 * 60 * 1000))),
      canAccessApp: user.isAdmin || canAccess(row.status)
    });
  } catch (err) {
    return sendError(res, err);
  }
}
