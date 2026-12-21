import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireAdmin, sendError } from '../_lib/auth.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';

/** Admin-only list of all subscriptions. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed. Use GET.' });
  try {
    await requireAdmin(req);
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
