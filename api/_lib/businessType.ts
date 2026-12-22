import { HttpError } from './auth.js';
import { supabaseAdmin } from './supabaseAdmin.js';
import { ensureSubscription } from './subscriptions.js';
import { BUSINESS_TYPES } from './plans.js';

const assertType = (orgType: unknown): string => {
  const t = String(orgType || '');
  if (!(BUSINESS_TYPES as string[]).includes(t)) throw new HttpError(400, 'Choose hospital, laboratory or pharmacy.');
  return t;
};

/** One-time registration of the business type; after that only an admin can change it. */
export async function registerBusinessType(user: { userId: string; email: string; [k: string]: any }, orgType: unknown) {
  const type = assertType(orgType);
  const row = await ensureSubscription(user as any);
  if (row.org_type_locked) throw new HttpError(409, `This account is registered as ${row.org_type}. Contact support to change it.`);
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin()
    .from('subscriptions')
    .update({
      org_type: type,
      org_type_locked: true,
      updated_at: now,
      history: [...(row.history || []), { id: `audit_${Date.now()}`, timestamp: now, event: 'business_type_registered', actor: user.email, details: { orgType: type } }]
    })
    .eq('user_id', user.userId)
    .eq('org_type_locked', false)
    .select('*')
    .single();
  if (error || !data) throw new HttpError(409, 'Business type was already registered.');
  return data;
}

/** Admin-only: correct a customer's business type. */
export async function adminChangeBusinessType(admin: { email: string }, userId: unknown, orgType: unknown) {
  const type = assertType(orgType);
  if (!userId) throw new HttpError(400, 'userId required.');
  const db = supabaseAdmin();
  const { data: row } = await db.from('subscriptions').select('history').eq('user_id', String(userId)).maybeSingle();
  if (!row) throw new HttpError(404, 'Customer not found.');
  const now = new Date().toISOString();
  const { data, error } = await db.from('subscriptions').update({
    org_type: type, org_type_locked: true, updated_at: now,
    history: [...(row.history || []), { id: `audit_${Date.now()}`, timestamp: now, event: 'business_type_changed_by_admin', actor: admin.email, details: { orgType: type } }]
  }).eq('user_id', String(userId)).select('*').single();
  if (error) throw new HttpError(500, 'Could not update.');
  return data;
}
