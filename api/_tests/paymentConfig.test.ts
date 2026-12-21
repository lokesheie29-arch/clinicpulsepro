import { describe, it, expect, beforeEach } from 'vitest';
import crypto from 'crypto';
import { encryptSecret, decryptSecret } from '../_lib/crypto.js';
import { sanitizeConfigPatch, mergeBankAccount, rowToClientConfig, isOrgType } from '../_lib/paymentConfig.js';

describe('secret encryption', () => {
  beforeEach(() => {
    process.env.CONFIG_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
  });

  it('round-trips and never stores plaintext', () => {
    const enc = encryptSecret('rzp_secret_123');
    expect(enc.startsWith('v1:')).toBe(true);
    expect(enc).not.toContain('rzp_secret_123');
    expect(decryptSecret(enc)).toBe('rzp_secret_123');
  });

  it('uses a fresh IV each time', () => {
    expect(encryptSecret('same')).not.toBe(encryptSecret('same'));
  });

  it('detects tampering', () => {
    const parts = encryptSecret('secret').split(':');
    const ct = Buffer.from(parts[3], 'base64');
    ct[0] ^= 1;
    parts[3] = ct.toString('base64');
    expect(() => decryptSecret(parts.join(':'))).toThrow();
  });

  it('fails closed without a valid key', () => {
    delete process.env.CONFIG_ENCRYPTION_KEY;
    expect(() => encryptSecret('x')).toThrow(/CONFIG_ENCRYPTION_KEY/);
    process.env.CONFIG_ENCRYPTION_KEY = Buffer.from('short').toString('base64');
    expect(() => encryptSecret('x')).toThrow(/32 bytes/);
  });
});

describe('sanitizeConfigPatch', () => {
  it('maps camelCase to snake_case and ignores unknown/secret fields', () => {
    const patch = sanitizeConfigPatch({
      keyId: 'rzp_test_1',
      merchantVpa: 'a@b',
      gatewayProvider: 'razorpay',
      keySecret: 'MUST_NOT_PASS',
      webhookSecret: 'MUST_NOT_PASS',
      owner_id: 'attacker',
      organizationType: 'pharmacy'
    });
    expect(patch).toEqual({ key_id: 'rzp_test_1', merchant_vpa: 'a@b', gateway_provider: 'razorpay' });
  });

  it('rejects invalid enum and out-of-range values', () => {
    expect(sanitizeConfigPatch({ gatewayProvider: 'paypal', status: 'hacked', gatewayFeePercent: 99 })).toEqual({});
  });

  it('keeps only whitelisted bank fields', () => {
    const patch = sanitizeConfigPatch({ bankAccount: { accountNumber: '123', isVerified: true, evil: 'x', accountType: 'savings' } });
    expect(patch.bank_account).toEqual({ accountNumber: '123', accountType: 'savings' });
  });
});

describe('mergeBankAccount (verification is server-controlled)', () => {
  const existing = { accountNumber: '111', isVerified: true, verifiedAt: '2026-01-01T00:00:00Z', bankName: 'HDFC' };
  it('keeps verification when the account number is unchanged', () => {
    const m = mergeBankAccount(existing, { bankName: 'HDFC Bank' });
    expect(m.isVerified).toBe(true);
    expect(m.verifiedAt).toBe('2026-01-01T00:00:00Z');
  });
  it('clears verification when the account number changes', () => {
    const m = mergeBankAccount(existing, { accountNumber: '222' });
    expect(m.isVerified).toBe(false);
    expect(m.verifiedAt).toBeUndefined();
  });
  it('a new account cannot start verified', () => {
    expect(mergeBankAccount(undefined, { accountNumber: '9' }).isVerified).toBe(false);
  });
});

describe('rowToClientConfig', () => {
  it('never exposes secrets, only presence flags', () => {
    const out = rowToClientConfig(
      { organization_type: 'hospital', key_id: 'k', key_secret_enc: 'ENC', gateway_fee_percent: '2.00', gst_on_fee_percent: '18.00' },
      { hasKeySecret: true, hasWebhookSecret: false }
    );
    expect(JSON.stringify(out)).not.toContain('ENC');
    expect(out.hasKeySecret).toBe(true);
    expect(out.gatewayFeePercent).toBe(2);
  });
  it('validates org types', () => {
    expect(isOrgType('hospital')).toBe(true);
    expect(isOrgType('bank')).toBe(false);
  });
});
