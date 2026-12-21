import { describe, it, expect, beforeEach, vi } from 'vitest';
import crypto from 'crypto';
import { Readable } from 'stream';

const state: { secretRow: any; invoiceRow: any; writes: string[] } = { secretRow: null, invoiceRow: null, writes: [] };

// Minimal chainable stand-in for the Supabase client.
vi.mock('../_lib/supabaseAdmin', () => ({
  supabaseAdmin: () => ({
    from: (table: string) => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => ({
          data: table === 'invoices' ? state.invoiceRow : table === 'organization_payment_secrets' ? state.secretRow : null,
          error: null
        }),
        update: () => { state.writes.push(`update:${table}`); return chain; },
        upsert: async () => { state.writes.push(`upsert:${table}`); return { error: null }; },
        then: (resolve: any) => resolve({ error: null })
      };
      return chain;
    }
  })
}));

import paymentWebhook from '../payment-webhook.js';
import { encryptSecret } from '../_lib/crypto.js';

const ENV_SECRET = 'whsec_platform';
const TENANT_SECRET = 'whsec_facility_a';

const sign = (body: string, secret: string) => crypto.createHmac('sha256', secret).update(body).digest('hex');
const makeReq = (body: string, sig?: string) => {
  const s: any = Readable.from([Buffer.from(body)]);
  s.method = 'POST';
  s.headers = sig ? { 'x-razorpay-signature': sig } : {};
  return s;
};
const makeRes = () => {
  const res: any = { statusCode: 0, body: undefined };
  res.status = (c: number) => { res.statusCode = c; return res; };
  res.json = (b: any) => { res.body = b; return res; };
  return res;
};

const body = JSON.stringify({
  event: 'payment.captured',
  payload: { payment: { entity: { id: 'pay_1', amount: 50000, fee: 118, tax: 18, notes: { invoice_id: 'INV-1', org_type: 'hospital' } } } }
});

describe('payment-webhook per-facility secrets', () => {
  beforeEach(() => {
    process.env.CONFIG_ENCRYPTION_KEY = crypto.randomBytes(32).toString('base64');
    process.env.RAZORPAY_WEBHOOK_SECRET = ENV_SECRET;
    state.invoiceRow = { owner_id: 'user_A' };
    state.secretRow = { webhook_secret_enc: encryptSecret(TENANT_SECRET) };
    state.writes = [];
  });

  it('accepts a signature made with the invoice owner\'s own webhook secret', async () => {
    const res = makeRes();
    await (paymentWebhook as any)(makeReq(body, sign(body, TENANT_SECRET)), res);
    expect(res.statusCode).toBe(200);
    expect(state.writes).toContain('upsert:payment_transactions');
  });

  it('still accepts the platform secret', async () => {
    const res = makeRes();
    await (paymentWebhook as any)(makeReq(body, sign(body, ENV_SECRET)), res);
    expect(res.statusCode).toBe(200);
  });

  it('rejects a secret that belongs to no one trusted for this invoice', async () => {
    const res = makeRes();
    await (paymentWebhook as any)(makeReq(body, sign(body, 'whsec_someone_else')), res);
    expect(res.statusCode).toBe(400);
    expect(state.writes).toHaveLength(0);
  });

  it('does not let a facility secret sign for an invoice owned by a different facility', async () => {
    state.secretRow = null; // owner of INV-1 has no secret of their own
    const res = makeRes();
    await (paymentWebhook as any)(makeReq(body, sign(body, TENANT_SECRET)), res);
    expect(res.statusCode).toBe(400);
  });

  it('works with only a facility secret when no platform secret is set', async () => {
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    const res = makeRes();
    await (paymentWebhook as any)(makeReq(body, sign(body, TENANT_SECRET)), res);
    expect(res.statusCode).toBe(200);
  });
});
