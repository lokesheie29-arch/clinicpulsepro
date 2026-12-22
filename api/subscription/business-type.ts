import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireUser, sendError, HttpError } from '../_lib/auth.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';
import { ensureSubscription } from '../_lib/subscriptions.js';
import { BUSINESS_TYPES } from '../_lib/plans.js';

/**
 * One-time registration of the business type. After it is set, only an admin can change it,
 * so a pharmacy account cannot unlock the hospital or laboratory modules.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  try {
    const user = await requireUser(req);
    const orgType = String((req.body || {}).orgType || '');
    if (!(BUSINESS_TYPES as string[]).includes(orgType)) throw new HttpError(400, 'Choose hospital, laboratory or pharmacy.');

    const row = await ensureSubscription(user);
    if (row.org_type_locked) {
      throw new HttpError(409, `This account is registered as ${row.org_type}. Contact support to change it.`);
    }
    const now = new Date().toISOString();
    const { data, error } = await supabaseAdmin()
      .from('subscriptions')
      .update({
        org_type: orgType,
        org_type_locked: true,
        updated_at: now,
        history: [...(row.history || []), { id: `audit_${Date.now()}`, timestamp: now, event: 'business_type_registered', actor: user.email, details: { orgType } }]
      })
      .eq('user_id', user.userId)
      .eq('org_type_locked', false)
      .select('*')
      .single();
    if (error || !data) throw new HttpError(409, 'Business type was already registered.');
    return res.status(200).json({ subscription: data });
  } catch (err) {
    return sendError(res, err);
  }
}
