/**
 * Mapping + validation for organization payment settings.
 * The browser sends camelCase; the database uses snake_case. Secrets are
 * handled separately (encrypted, write-only) and never appear here.
 */
export const ORG_TYPES = ['hospital', 'laboratory', 'pharmacy'] as const;
export type OrgType = (typeof ORG_TYPES)[number];

const PROVIDERS = ['razorpay', 'cashfree', 'custom_upi'];
const ENVIRONMENTS = ['sandbox', 'production'];
const CYCLES = ['T+1', 'T+2', 'daily', 'instant'];
const STATUSES = ['active', 'pending_verification', 'disabled'];
const ACCOUNT_TYPES = ['current', 'savings'];

export function isOrgType(v: unknown): v is OrgType {
  return typeof v === 'string' && (ORG_TYPES as readonly string[]).includes(v);
}

function str(v: unknown, max = 200): string | undefined {
  return typeof v === 'string' ? v.trim().slice(0, max) : undefined;
}

function num(v: unknown, min: number, max: number): number | undefined {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
}

function oneOf(v: unknown, allowed: string[]): string | undefined {
  return typeof v === 'string' && allowed.includes(v) ? v : undefined;
}

export type ConfigPatch = Record<string, any>;

/** Returns a snake_case patch containing only valid, whitelisted fields. */
export function sanitizeConfigPatch(input: any): ConfigPatch {
  const patch: ConfigPatch = {};
  if (!input || typeof input !== 'object') return patch;

  const set = (col: string, value: unknown) => {
    if (value !== undefined) patch[col] = value;
  };

  set('organization_name', str(input.organizationName));
  set('gateway_provider', oneOf(input.gatewayProvider, PROVIDERS));
  set('environment_mode', oneOf(input.environmentMode, ENVIRONMENTS));
  set('key_id', str(input.keyId, 100));
  set('merchant_vpa', str(input.merchantVpa, 100));
  set('merchant_name', str(input.merchantName));
  set('settlement_cycle', oneOf(input.settlementCycle, CYCLES));
  set('status', oneOf(input.status, STATUSES));
  set('gateway_fee_percent', num(input.gatewayFeePercent, 0, 10));
  set('gst_on_fee_percent', num(input.gstOnFeePercent, 0, 30));
  if (typeof input.autoWebhookEnabled === 'boolean') patch.auto_webhook_enabled = input.autoWebhookEnabled;

  if (typeof input.lastTestedAt === 'string' && !Number.isNaN(Date.parse(input.lastTestedAt))) {
    patch.last_tested_at = new Date(input.lastTestedAt).toISOString();
  }

  if (input.bankAccount && typeof input.bankAccount === 'object') {
    const b = input.bankAccount;
    const bank: Record<string, unknown> = {};
    for (const [k, max] of [['accountNumber', 40], ['accountHolderName', 120], ['bankName', 120], ['ifscCode', 20], ['branchName', 120]] as const) {
      const v = str(b[k], max);
      if (v !== undefined) bank[k] = v;
    }
    const type = oneOf(b.accountType, ACCOUNT_TYPES);
    if (type) bank.accountType = type;
    patch.bank_account = bank;
  }

  return patch;
}

/**
 * Bank "verified" is a server-side fact, never taken from the browser:
 * it is kept only while the account number is unchanged.
 */
export function mergeBankAccount(existing: any, incoming: any) {
  const prev = existing && typeof existing === 'object' ? existing : {};
  const next = { ...prev, ...(incoming || {}) };
  const numberChanged = incoming?.accountNumber !== undefined && incoming.accountNumber !== prev.accountNumber;
  next.isVerified = numberChanged ? false : !!prev.isVerified;
  if (!next.isVerified) delete next.verifiedAt;
  else if (prev.verifiedAt) next.verifiedAt = prev.verifiedAt;
  return next;
}

export const INSERT_DEFAULTS = {
  organization_name: '',
  gateway_provider: 'razorpay',
  environment_mode: 'sandbox',
  key_id: '',
  merchant_vpa: '',
  merchant_name: '',
  bank_account: {},
  settlement_cycle: 'T+1',
  auto_webhook_enabled: true,
  gateway_fee_percent: 2.0,
  gst_on_fee_percent: 18.0,
  status: 'pending_verification'
};

/** Database row -> browser shape. Secrets are reduced to presence flags. */
export function rowToClientConfig(row: any, flags: { hasKeySecret: boolean; hasWebhookSecret: boolean }) {
  return {
    organizationType: row.organization_type,
    organizationName: row.organization_name,
    gatewayProvider: row.gateway_provider,
    environmentMode: row.environment_mode,
    keyId: row.key_id,
    merchantVpa: row.merchant_vpa,
    merchantName: row.merchant_name,
    bankAccount: row.bank_account || {},
    settlementCycle: row.settlement_cycle,
    autoWebhookEnabled: row.auto_webhook_enabled,
    gatewayFeePercent: Number(row.gateway_fee_percent),
    gstOnFeePercent: Number(row.gst_on_fee_percent),
    status: row.status,
    lastTestedAt: row.last_tested_at || undefined,
    updatedAt: row.updated_at,
    hasKeySecret: flags.hasKeySecret,
    hasWebhookSecret: flags.hasWebhookSecret
  };
}
