import { 
  SubscriptionPlan, 
  UserSubscription, 
  AdminSubscriptionConfig, 
  SubscriptionStatus, 
  BillingFrequency 
} from '../types/subscription';
import { authedJson } from './api';

export const DEFAULT_PLANS: SubscriptionPlan[] = [
  {
    id: 'starter',
    name: 'Starter Clinic',
    tagline: 'Ideal for standalone general practice clinics & small dispensaries',
    prices: {
      monthly: 499,
      quarterly: 1347, // 10% off (449/mo)
      annual: 4788     // 20% off (399/mo - 2 months free)
    },
    currency: 'INR',
    features: [
      'Single Branch / Counter Operations',
      'Up to 2 Doctor & Staff Logins',
      'OPD Consultation & E-Prescriptions',
      'WhatsApp Bill & Payment Links',
      'Basic Pharmacy Stock Management',
      'Daily Financial Summary'
    ],
    isActive: true
  },
  {
    id: 'professional',
    name: 'Growth & Professional ERP',
    tagline: 'For multispecialty clinics, busy medical stores & diagnostic labs',
    prices: {
      monthly: 999,
      quarterly: 2697, // 10% off (899/mo)
      annual: 9588     // 20% off (799/mo - 2 months free)
    },
    currency: 'INR',
    isPopular: true,
    features: [
      'Multi-Specialty & Laboratory Support',
      'Up to 10 Doctor & Staff Logins',
      'FEFO Drug Inventory & Expiry Alerts (1y, 6m, 3m, 1m)',
      'Direct WhatsApp Official PDF Invoices',
      'Instant UPI QR & Direct Bank Settlement',
      'Advanced Diagnostic Test Reports',
      'Role-Based Staff Access Control',
      'Priority Email & WhatsApp Support'
    ],
    isActive: true
  },
  {
    id: 'enterprise',
    name: 'Polyclinic & Hospital ERP Suite',
    tagline: 'For hospitals, healthcare chains & high-volume pharmacy networks',
    prices: {
      monthly: 1999,
      quarterly: 5397, // 10% off (1799/mo)
      annual: 19188    // 20% off (1599/mo - 2 months free)
    },
    currency: 'INR',
    features: [
      'Unlimited Branches & Departments',
      'Unlimited Doctor & Admin Logins',
      'Complete Purchase & Procurement Suite (RFQ, PO, GRN, 3-Way Match)',
      'Automated Accounts Payable & Vendor Ledgers',
      'Custom GSTIN & Drug License Configuration',
      'Automated Daily Cloud Backups',
      'Dedicated Account Manager & 24/7 Phone SLA'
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
