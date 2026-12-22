import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireAdmin, sendError } from '../_lib/auth.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';
import { adminChangeBusinessType } from '../_lib/businessType.js';

/** Admin-only: GET lists all subscriptions; POST {userId, orgType} corrects a customer's business type. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed. Use GET or POST.' });
  try {
    const admin = await requireAdmin(req);
    if (req.method === 'POST') {
      const { userId, orgType } = (req.body || {}) as Record<string, string>;
      return res.status(200).json({ subscription: await adminChangeBusinessType(admin, userId, orgType) });
    }
    const { data, error } = await supabaseAdmin()
      .from('subscriptions')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return res.status(200).json({ subscriptions: data });
  } catch (err) {
    return sendError(res, err);
  }
}
