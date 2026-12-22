import { supabaseAdmin } from './supabaseAdmin.js';
import { PERIOD_DAYS, PLAN_BUSINESS_TYPE } from './plans.js';
import { HttpError, type AuthedUser } from './auth.js';

const DAY_MS = 24 * 60 * 60 * 1000;
export const TRIAL_DAYS = 30;

export type SubscriptionRow = Record<string, any>;

/** Authoritative status evaluation using the server clock. */
export function evaluateStatus(row: SubscriptionRow, now = Date.now()): string {
  if (row.status === 'active') {
    return now > new Date(row.current_period_end).getTime() ? 'expired' : 'active';
  }
  if (row.status === 'trialing') {
    return now > new Date(row.trial_expiry_date).getTime() ? 'trial_expired' : 'trialing';
  }
  return row.status;
}

export function canAccess(status: string): boolean {
  return status === 'active' || status === 'trialing';
}

/**
 * Returns the user's subscription, creating the 30-day trial on first use.
 * Trial start follows the Clerk account creation date so existing accounts
 * cannot restart a trial. Persists any status transition (e.g. trial_expired).
 */
export async function ensureSubscription(user: AuthedUser): Promise<SubscriptionRow> {
  const db = supabaseAdmin();
  const { data: existing, error } = await db
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.userId)
    .maybeSingle();
  if (error) throw error;

  if (existing) {
    const status = evaluateStatus(existing);
    if (status !== existing.status) {
      const { data: updated, error: upErr } = await db
        .from('subscriptions')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('user_id', user.userId)
        .select('*')
        .single();
      if (upErr) throw upErr;
      return updated;
    }
    return existing;
  }

  const now = new Date();
  const start = user.createdAt;
  const expiry = new Date(start.getTime() + TRIAL_DAYS * DAY_MS);
  const status = now.getTime() > expiry.getTime() ? 'trial_expired' : 'trialing';

  const row = {
    id: `sub_${user.userId.replace(/[^a-zA-Z0-9]/g, '_')}`,
    user_id: user.userId,
    user_email: user.email,
    user_name: user.name,
    clinic_name: 'ClinicPulse Healthcare Center',
    org_type: 'hospital',
    status,
    plan_id: 'professional',
    billing_frequency: 'annual',
    trial_start_date: start.toISOString(),
    trial_expiry_date: expiry.toISOString(),
    trial_duration_days: TRIAL_DAYS,
    current_period_start: start.toISOString(),
    current_period_end: expiry.toISOString(),
    amount_paid: 0,
    currency: 'INR',
    payment_status: 'pending',
    history: [
      {
        id: `audit_${Date.now()}`,
        timestamp: now.toISOString(),
        event: 'trial_initialized',
        actor: 'system',
        details: { trialDurationDays: TRIAL_DAYS, initialStatus: status }
      }
    ]
  };

  // ignoreDuplicates guards against two simultaneous first loads.
  await db.from('subscriptions').upsert(row, { onConflict: 'user_id', ignoreDuplicates: true });
  const { data: created, error: readErr } = await db
    .from('subscriptions')
    .select('*')
    .eq('user_id', user.userId)
    .single();
  if (readErr) throw readErr;
  return created;
}

/**
 * Marks a server-created order as paid and activates the subscription.
 * Idempotent: the browser verify call and the Razorpay webhook may both
 * arrive, and whichever comes second is a no-op.
 */
export async function activateFromOrder(opts: {
  orderId: string;
  paymentId: string;
  signature?: string | null;
  amountPaise?: number;
  actor: string;
}): Promise<SubscriptionRow> {
  const db = supabaseAdmin();

  const { data: order, error } = await db
    .from('subscription_orders')
    .select('*')
    .eq('order_id', opts.orderId)
    .maybeSingle();
  if (error) throw error;
  if (!order) throw new HttpError(404, 'Unknown order.');

  if (opts.amountPaise !== undefined && opts.amountPaise !== order.amount_paise) {
    throw new HttpError(400, 'Paid amount does not match the order.');
  }

  const now = new Date();

  if (order.status === 'paid') {
    if (order.payment_id !== opts.paymentId) {
      throw new HttpError(409, 'Order was already settled by a different payment.');
    }
    const { data: sub } = await db.from('subscriptions').select('*').eq('user_id', order.user_id).single();
    return sub as SubscriptionRow;
  }

  // Atomic claim: only one caller can flip created -> paid.
  const { data: claimed, error: claimErr } = await db
    .from('subscription_orders')
    .update({ status: 'paid', payment_id: opts.paymentId, paid_at: now.toISOString() })
    .eq('order_id', opts.orderId)
    .eq('status', 'created')
    .select('order_id');
  if (claimErr) throw claimErr;
  if (!claimed || claimed.length === 0) {
    const { data: sub } = await db.from('subscriptions').select('*').eq('user_id', order.user_id).single();
    return sub as SubscriptionRow;
  }

  const days = PERIOD_DAYS[order.billing_frequency] || 30;
  const { data: current } = await db.from('subscriptions').select('*').eq('user_id', order.user_id).maybeSingle();

  // Renewals extend from the current paid period end if it is still in the future.
  const base =
    current?.status === 'active' && new Date(current.current_period_end).getTime() > now.getTime()
      ? new Date(current.current_period_end)
      : now;
  const periodEnd = new Date(base.getTime() + days * DAY_MS);

  const historyEntry = {
    id: `audit_${Date.now()}`,
    timestamp: now.toISOString(),
    event: 'subscription_activated',
    actor: opts.actor,
    details: {
      planId: order.plan_id,
      frequency: order.billing_frequency,
      amountPaise: order.amount_paise,
      paymentId: opts.paymentId,
      validUntil: periodEnd.toISOString()
    }
  };

  // Buying a plan registers the business type if it was not chosen yet.
  const planType = PLAN_BUSINESS_TYPE[order.plan_id];
  const registerType = planType && !current?.org_type_locked ? { org_type: planType, org_type_locked: true } : {};

  const patch = {
    ...registerType,
    status: 'active',
    plan_id: order.plan_id,
    billing_frequency: order.billing_frequency,
    current_period_start: base.toISOString(),
    current_period_end: periodEnd.toISOString(),
    amount_paid: order.amount_paise / 100,
    currency: 'INR',
    payment_status: 'paid',
    razorpay_payment_id: opts.paymentId,
    razorpay_order_id: opts.orderId,
    razorpay_signature: opts.signature || null,
    last_payment_date: now.toISOString(),
    next_renewal_date: periodEnd.toISOString(),
    clinic_name: order.clinic_name || current?.clinic_name || 'ClinicPulse Healthcare Center',
    history: [...(current?.history || []), historyEntry],
    updated_at: now.toISOString()
  };

  if (current) {
    const { data, error: upErr } = await db
      .from('subscriptions')
      .update(patch)
      .eq('user_id', order.user_id)
      .select('*')
      .single();
    if (upErr) throw upErr;
    return data;
  }

  const { data, error: insErr } = await db
    .from('subscriptions')
    .insert({
      id: `sub_${String(order.user_id).replace(/[^a-zA-Z0-9]/g, '_')}`,
      user_id: order.user_id,
      user_email: order.user_email || '',
      trial_start_date: now.toISOString(),
      trial_expiry_date: now.toISOString(),
      ...patch
    })
    .select('*')
    .single();
  if (insErr) throw insErr;
  return data;
}
