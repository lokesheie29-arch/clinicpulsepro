import { describe, it, expect } from 'vitest';
import crypto from 'crypto';
import { verifyPaymentSignature, verifyWebhookSignature, feeBreakdown } from '../_lib/razorpay.js';
import { priceFor, PLAN_PRICES } from '../_lib/plans.js';
import { evaluateStatus, canAccess } from '../_lib/subscriptions.js';

const hmac = (secret: string, data: string) => crypto.createHmac('sha256', secret).update(data).digest('hex');

describe('verifyPaymentSignature', () => {
  const secret = 'test_secret';
  it('accepts a correct signature', () => {
    expect(verifyPaymentSignature('order_1', 'pay_1', hmac(secret, 'order_1|pay_1'), secret)).toBe(true);
  });
  it('rejects a tampered payment id', () => {
    expect(verifyPaymentSignature('order_1', 'pay_2', hmac(secret, 'order_1|pay_1'), secret)).toBe(false);
  });
  it('rejects wrong-length and empty signatures without throwing', () => {
    expect(verifyPaymentSignature('order_1', 'pay_1', 'abc', secret)).toBe(false);
    expect(verifyPaymentSignature('order_1', 'pay_1', '', secret)).toBe(false);
  });
  it('rejects when no secret is configured', () => {
    expect(verifyPaymentSignature('order_1', 'pay_1', hmac('', 'order_1|pay_1'), '')).toBe(false);
  });
});

describe('verifyWebhookSignature', () => {
  const secret = 'whsec_real';
  const body = JSON.stringify({ event: 'payment.captured' });
  it('accepts a correct signature over the raw body', () => {
    expect(verifyWebhookSignature(body, hmac(secret, body), secret)).toBe(true);
  });
  it('rejects the old hardcoded default secret', () => {
    expect(verifyWebhookSignature(body, hmac('whsec_clinicpulse_default', body), secret)).toBe(false);
  });
  it('rejects a missing signature (no unsigned path)', () => {
    expect(verifyWebhookSignature(body, '', secret)).toBe(false);
  });
  it('rejects a modified body', () => {
    expect(verifyWebhookSignature(body + ' ', hmac(secret, body), secret)).toBe(false);
  });
});

describe('feeBreakdown', () => {
  it('uses the gateway-reported fee and tax (paise -> rupees)', () => {
    // 1000.00 payment, fee 23.60 incl. 3.60 GST
    expect(feeBreakdown({ amount: 100000, fee: 2360, tax: 360 })).toEqual({
      amount: 1000,
      gatewayFee: 20,
      gatewayFeeGst: 3.6,
      netSettlement: 976.4
    });
  });
  it('handles missing fee fields', () => {
    expect(feeBreakdown({ amount: 5000 }).netSettlement).toBe(50);
  });
});

describe('priceFor (server-side pricing)', () => {
  it('adds 18% GST and converts to paise', () => {
    expect(priceFor('professional', 'monthly')).toEqual({
      baseAmount: 999,
      gstAmount: 180,
      totalAmount: 1179,
      amountInPaise: 117900
    });
  });
  it('rejects unknown plans and cycles', () => {
    expect(priceFor('free', 'monthly')).toBeNull();
    expect(priceFor('starter', 'weekly')).toBeNull();
  });
});

describe('evaluateStatus (server clock)', () => {
  const now = Date.parse('2026-12-21T00:00:00Z');
  const day = 86400000;
  it('keeps a live trial', () => {
    expect(evaluateStatus({ status: 'trialing', trial_expiry_date: new Date(now + day).toISOString() }, now)).toBe('trialing');
  });
  it('expires a lapsed trial', () => {
    expect(evaluateStatus({ status: 'trialing', trial_expiry_date: new Date(now - day).toISOString() }, now)).toBe('trial_expired');
  });
  it('expires a lapsed paid period', () => {
    expect(evaluateStatus({ status: 'active', current_period_end: new Date(now - day).toISOString() }, now)).toBe('expired');
  });
  it('only active and trialing grant access', () => {
    expect(canAccess('active')).toBe(true);
    expect(canAccess('trialing')).toBe(true);
    expect(canAccess('trial_expired')).toBe(false);
    expect(canAccess('expired')).toBe(false);
  });
});

describe('plans by business type', () => {
  it('half-yearly is 6 months at 15% off', () => {
    expect(priceFor('pharmacy', 'half_yearly')?.baseAmount).toBe(2034);
    expect(priceFor('hospital_single', 'half_yearly')?.baseAmount).toBe(5094);
    expect(priceFor('hospital_multi', 'half_yearly')?.baseAmount).toBe(10194);
  });
  it('prices pharmacy and lab at 399 and single-doctor hospital at 999, GST on top', () => {
    expect(priceFor('pharmacy', 'monthly')).toEqual({ baseAmount: 399, gstAmount: 72, totalAmount: 471, amountInPaise: 47100 });
    expect(priceFor('laboratory', 'monthly')?.baseAmount).toBe(399);
    expect(priceFor('hospital_single', 'monthly')?.baseAmount).toBe(999);
    expect(priceFor('hospital_multi', 'annual')?.baseAmount).toBe(19188);
  });
  it('admin overrides win over defaults', () => {
    const table = { ...PLAN_PRICES, pharmacy: { monthly: 299, quarterly: 800, half_yearly: 1500, annual: 2900 } };
    expect(priceFor('pharmacy', 'monthly', table)?.baseAmount).toBe(299);
  });
});
