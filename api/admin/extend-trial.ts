import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireAdmin, sendError, HttpError } from '../_lib/auth.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_EXTENSION_DAYS = 60;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  try {
    const admin = await requireAdmin(req);
    const { userId, days, reason } = req.body || {};
    const extension = Number(days);
    if (!userId || !Number.isInteger(extension) || extension < 1 || extension > MAX_EXTENSION_DAYS) {
      throw new HttpError(400, `days must be a whole number between 1 and ${MAX_EXTENSION_DAYS}.`);
    }
    if (!reason || !String(reason).trim()) throw new HttpError(400, 'An audit reason is required.');

    const db = supabaseAdmin();
    const { data: sub, error } = await db.from('subscriptions').select('*').eq('user_id', String(userId)).maybeSingle();
    if (error) throw error;
    if (!sub) throw new HttpError(404, 'Subscription not found.');

    const now = new Date();
    const base = Math.max(now.getTime(), new Date(sub.trial_expiry_date).getTime());
    const newExpiry = new Date(base + extension * DAY_MS);

    const { data, error: upErr } = await db
      .from('subscriptions')
      .update({
        status: 'trialing',
        trial_expiry_date: newExpiry.toISOString(),
        trial_duration_days: (sub.trial_duration_days || 30) + extension,
        trial_extended_by_admin: true,
        trial_extension_days: (sub.trial_extension_days || 0) + extension,
        trial_extended_at: now.toISOString(),
        trial_extended_by: admin.email,
        trial_extension_reason: String(reason).slice(0, 500),
        current_period_end: newExpiry.toISOString(),
        updated_at: now.toISOString(),
        history: [
          ...(sub.history || []),
          {
            id: `audit_${Date.now()}`,
            timestamp: now.toISOString(),
            event: 'trial_extended_by_admin',
            actor: admin.email,
            details: { daysAdded: extension, newExpiryDate: newExpiry.toISOString(), reason: String(reason).slice(0, 500) }
          }
        ]
      })
      .eq('user_id', String(userId))
      .select('*')
      .single();
    if (upErr) throw upErr;
    return res.status(200).json({ subscription: data });
  } catch (err) {
    return sendError(res, err);
  }
}
