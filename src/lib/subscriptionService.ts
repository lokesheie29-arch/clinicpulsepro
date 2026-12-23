import { 
  SubscriptionPlan, 
  UserSubscription, 
  AdminSubscriptionConfig, 
  SubscriptionStatus, 
  BillingFrequency 
} from '../types/subscription';
import { authedJson } from './api';

const priceSet = (monthly: number) => ({
  monthly,
  quarterly: Math.round(monthly * 0.9) * 3, // 10% off
  half_yearly: Math.round(monthly * 0.85) * 6, // 15% off
  annual: Math.round(monthly * 0.8) * 12    // 20% off
});

/** Plans by business type. Prices here are the defaults; the live (admin-edited) prices come from /api/plans. */
export const DEFAULT_PLANS: SubscriptionPlan[] = [
  {
    id: 'pharmacy',
    name: 'Pharmacy / Medical Store',
    tagline: 'For medical stores and pharmacies',
    prices: priceSet(399),
    currency: 'INR',
    features: [
      'GST billing with PDF bill on WhatsApp',
      'Batch, expiry (FEFO) and low-stock alerts',
      'Schedule H / H1 register with CSV export',
      'Customer dues and sales returns',
      'Purchase orders and supplier returns'
    ],
    isActive: true
  },
  {
    id: 'laboratory',
    name: 'Diagnostic Laboratory',
    tagline: 'For pathology and diagnostic labs',
    prices: priceSet(399),
    currency: 'INR',
    features: [
      'Test ordering and lab reports',
      'GST billing with PDF bill on WhatsApp',
      'Report sharing on WhatsApp and email',
      'Daily revenue summary',
      'Purchase and consumables tracking'
    ],
    isActive: true
  },
  {
    id: 'hospital_single',
    name: 'Hospital / Clinic (Single Doctor)',
    tagline: 'For a clinic or hospital with one doctor',
    prices: priceSet(999),
    currency: 'INR',
    isPopular: true,
    features: [
      'OPD consultation and e-prescription',
      'Pharmacy with FEFO stock and lab diagnostics',
      'GST billing with PDF bill on WhatsApp',
      'Customer dues, registers and returns',
      'Daily financial summary'
    ],
    isActive: true
  },
  {
    id: 'hospital_multi',
    name: 'Hospital (Multiple Doctors)',
    tagline: 'For polyclinics and hospitals with several doctors',
    prices: priceSet(1999),
    currency: 'INR',
    features: [
      'Everything in the single-doctor plan',
      'Multiple doctors and departments',
      'Purchase and procurement suite',
      'Custom GSTIN and drug licence details',
      'Priority support'
    ],
    isActive: true
  }
];

export const DEFAULT_ADMIN_CONFIG: AdminSubscriptionConfig = {
  defaultTrialDays: 30,
  allowManualExtensions: true,
  maxExtensionDays: 60,
  gracePeriodDays: 3,
  plans: DEFAULT_PLANS,
  updatedAt: new Date().toISOString(),
  updatedBy: 'system'
};


/**
 * Calculates remaining days (display only: the server clock is authoritative).
 */
export const calculateRemainingDays = (expiryDateStr: string): number => {
  const now = new Date().getTime();
  const expiry = new Date(expiryDateStr).getTime();
  const diffMs = expiry - now;
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
};

/**
 * Computes warning alert tier for remaining trial days
 */
export const getTrialWarningLevel = (
  daysRemaining: number, 
  status: SubscriptionStatus
): '7days' | '3days' | '1day' | 'expired' | null => {
  if (status === 'trial_expired' || status === 'expired') return 'expired';
  if (status !== 'trialing') return null;
  if (daysRemaining <= 0) return 'expired';
  if (daysRemaining === 1) return '1day';
  if (daysRemaining <= 3) return '3days';
  if (daysRemaining <= 7) return '7days';
  return null;
};

/**
 * Display-side status evaluation. Access decisions come from the server
 * (`/api/subscription/status`); this only keeps the UI accurate between polls.
 */
export const evaluateSubscriptionStatus = (sub: UserSubscription): SubscriptionStatus => {
  if (sub.status === 'active') {
    return new Date().getTime() > new Date(sub.currentPeriodEnd).getTime() ? 'expired' : 'active';
  }
  if (sub.status === 'trialing') {
    return calculateRemainingDays(sub.trialExpiryDate) <= 0 ? 'trial_expired' : 'trialing';
  }
  return sub.status;
};

/** Maps a `subscriptions` database row to the client model. */
export const mapSubscriptionRow = (data: any, fallbackEmail = ''): UserSubscription => ({
  id: data.id,
  userId: data.user_id,
  userEmail: data.user_email || fallbackEmail,
  userName: data.user_name || 'Practitioner',
  clinicName: data.clinic_name || 'ClinicPulse Center',
  orgType: data.org_type || 'hospital',
  orgTypeLocked: !!data.org_type_locked,
  status: data.status,
  planId: data.plan_id || 'professional',
  billingFrequency: data.billing_frequency || 'annual',
  trialStartDate: data.trial_start_date,
  trialExpiryDate: data.trial_expiry_date,
  trialDurationDays: data.trial_duration_days || 30,
  trialExtendedByAdmin: data.trial_extended_by_admin,
  trialExtensionDays: data.trial_extension_days,
  trialExtendedAt: data.trial_extended_at,
  trialExtendedBy: data.trial_extended_by,
  trialExtensionReason: data.trial_extension_reason,
  currentPeriodStart: data.current_period_start,
  currentPeriodEnd: data.current_period_end,
  razorpayCustomerId: data.razorpay_customer_id,
  razorpaySubscriptionId: data.razorpay_subscription_id,
  razorpayPaymentId: data.razorpay_payment_id,
  razorpayOrderId: data.razorpay_order_id,
  razorpaySignature: data.razorpay_signature,
  amountPaid: Number(data.amount_paid || 0),
  currency: data.currency || 'INR',
  cancelAtPeriodEnd: data.cancel_at_period_end,
  cancelledAt: data.cancelled_at,
  paymentStatus: data.payment_status || 'pending',
  lastPaymentDate: data.last_payment_date,
  nextRenewalDate: data.next_renewal_date,
  history: data.history || [],
  createdAt: data.created_at,
  updatedAt: data.updated_at
});

export interface SubscriptionStatusResult {
  subscription: UserSubscription;
  isAdmin: boolean;
  canAccessApp: boolean;
}

/**
 * Loads the signed-in user's subscription from the server. The server creates
 * the 30-day trial on first call and evaluates expiry with its own clock.
 */
export const fetchSubscriptionStatus = async (): Promise<SubscriptionStatusResult> => {
  const data = await authedJson('/api/subscription/status');
  return {
    subscription: mapSubscriptionRow(data.subscription),
    isAdmin: !!data.isAdmin,
    canAccessApp: !!data.canAccessApp
  };
};

/** How long the app keeps working on the last confirmed subscription when the server cannot be reached. */
export const OFFLINE_GRACE_MS = 3 * 24 * 60 * 60 * 1000;
const STATUS_CACHE_KEY = 'clinicpulse_sub_status_v1';

export const cacheSubscriptionStatus = (userId: string, r: SubscriptionStatusResult) => {
  try {
    // The admin flag is never kept: admin rights are only ever granted by the server.
    localStorage.setItem(STATUS_CACHE_KEY, JSON.stringify({ userId, at: Date.now(), subscription: r.subscription, canAccessApp: r.canAccessApp }));
  } catch { /* storage unavailable */ }
};

/** The last confirmed status for this user, if it is recent enough to rely on while offline. */
export const readCachedSubscriptionStatus = (userId: string, now = Date.now()): SubscriptionStatusResult | null => {
  try {
    const c = JSON.parse(localStorage.getItem(STATUS_CACHE_KEY) || 'null');
    if (!c || c.userId !== userId || now - c.at > OFFLINE_GRACE_MS || !c.subscription) return null;
    return { subscription: c.subscription, isAdmin: false, canAccessApp: !!c.canAccessApp };
  } catch { return null; }
};

/** Server-verified payment: activates the plan for an order created by the server. */
export const verifyPaymentOnServer = async (payload: {
  orderId: string;
  paymentId: string;
  signature?: string;
}): Promise<UserSubscription> => {
  const data = await authedJson('/api/subscription/verify-payment', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  return mapSubscriptionRow(data.subscription);
};

export const cancelSubscriptionOnServer = async (reason?: string): Promise<UserSubscription> => {
  const data = await authedJson('/api/subscription/cancel', {
    method: 'POST',
    body: JSON.stringify({ reason })
  });
  return mapSubscriptionRow(data.subscription);
};

/** One-time registration of the business type. The server rejects any later change. */
export const registerBusinessTypeOnServer = async (orgType: string): Promise<UserSubscription> => {
  const data = await authedJson('/api/subscription/status', {
    method: 'POST',
    body: JSON.stringify({ orgType })
  });
  return mapSubscriptionRow(data.subscription);
};

/** Admin only: correct a customer's business type. */
export const changeBusinessTypeAdmin = async (userId: string, orgType: string): Promise<UserSubscription> => {
  const data = await authedJson('/api/admin/subscriptions', {
    method: 'POST',
    body: JSON.stringify({ userId, orgType })
  });
  return mapSubscriptionRow(data.subscription);
};

/** Admin only (enforced on the server by ADMIN_EMAILS). */
export const fetchAllSubscriptionsAdmin = async (): Promise<UserSubscription[]> => {
  const data = await authedJson('/api/admin/subscriptions');
  return (data.subscriptions || []).map((row: any) => mapSubscriptionRow(row));
};

/** Admin only (enforced on the server by ADMIN_EMAILS). */
export const extendTrialOnServer = async (
  userId: string,
  days: number,
  reason: string
): Promise<UserSubscription> => {
  const data = await authedJson('/api/admin/extend-trial', {
    method: 'POST',
    body: JSON.stringify({ userId, days, reason })
  });
  return mapSubscriptionRow(data.subscription);
};
