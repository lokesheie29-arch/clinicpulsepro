import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireAdmin, sendError, HttpError } from '../_lib/auth.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';
import { BUSINESS_TYPES } from '../_lib/plans.js';

/** Admin-only: change a customer's registered business type (e.g. a wrong choice at sign-up). */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  try {
    const admin = await requireAdmin(req);
    const { userId, orgType } = (req.body || {}) as Record<string, string>;
    if (!userId) throw new HttpError(400, 'userId required.');
    if (!(BUSINESS_TYPES as string[]).includes(orgType)) throw new HttpError(400, 'Choose hospital, laboratory or pharmacy.');
    const db = supabaseAdmin();
    const { data: row } = await db.from('subscriptions').select('history').eq('user_id', userId).maybeSingle();
    if (!row) throw new HttpError(404, 'Customer not found.');
    const now = new Date().toISOString();
    const { data, error } = await db.from('subscriptions').update({
      org_type: orgType, org_type_locked: true, updated_at: now,
      history: [...(row.history || []), { id: `audit_${Date.now()}`, timestamp: now, event: 'business_type_changed_by_admin', actor: admin.email, details: { orgType } }]
    }).eq('user_id', userId).select('*').single();
    if (error) throw new HttpError(500, 'Could not update.');
    return res.status(200).json({ subscription: data });
  } catch (err) {
    return sendError(res, err);
  }
}
