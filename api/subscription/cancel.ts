import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireUser, sendError, HttpError } from '../_lib/auth.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }
  try {
    const user = await requireUser(req);
    const reason = String(req.body?.reason || 'User requested cancellation').slice(0, 500);
    const db = supabaseAdmin();
    const { data: sub, error } = await db.from('subscriptions').select('*').eq('user_id', user.userId).maybeSingle();
    if (error) throw error;
    if (!sub) throw new HttpError(404, 'No subscription found.');

    const now = new Date().toISOString();
    const { data, error: upErr } = await db
      .from('subscriptions')
      .update({
        cancel_at_period_end: true,
        cancelled_at: now,
        updated_at: now,
        history: [
          ...(sub.history || []),
          { id: `audit_${Date.now()}`, timestamp: now, event: 'subscription_cancelled', actor: user.email, details: { reason } }
        ]
      })
      .eq('user_id', user.userId)
      .select('*')
      .single();
    if (upErr) throw upErr;
    return res.status(200).json({ subscription: data });
  } catch (err) {
    return sendError(res, err);
  }
}
