import { describe, it, expect, beforeEach, vi } from 'vitest';
import crypto from 'crypto';
import { Readable } from 'stream';

vi.mock('../_lib/supabaseAdmin', () => ({
  supabaseAdmin: () => {
    throw new Error('database must not be touched in these tests');
  }
}));

import paymentWebhook from '../payment-webhook.js';
import subscriptionWebhook from '../subscription/webhook.js';

const SECRET = 'whsec_test';

function makeReq(body: string, headers: Record<string, string> = {}, method = 'POST') {
  const stream: any = Readable.from([Buffer.from(body)]);
  stream.method = method;
  stream.headers = headers;
  return stream;
}

function makeRes() {
  const res: any = { statusCode: 0, body: undefined };
  res.status = (c: number) => { res.statusCode = c; return res; };
  res.json = (b: any) => { res.body = b; return res; };
  return res;
}

const sign = (body: string, secret = SECRET) => crypto.createHmac('sha256', secret).update(body).digest('hex');

describe.each([
  ['payment-webhook', paymentWebhook],
  ['subscription/webhook', subscriptionWebhook]
])('%s', (_name, handler) => {
  beforeEach(() => {
    process.env.RAZORPAY_WEBHOOK_SECRET = SECRET;
    delete process.env.PAYMENT_WEBHOOK_SECRET;
  });

  const body = JSON.stringify({ event: 'payment.authorized', payload: {} });

  it('rejects non-POST', async () => {
    const res = makeRes();
    await (handler as any)(makeReq('', {}, 'GET'), res);
    expect(res.statusCode).toBe(405);
  });

  it('rejects a request with no signature header', async () => {
    const res = makeRes();
    await (handler as any)(makeReq(body), res);
    expect(res.statusCode).toBe(400);
  });

  it('rejects a signature made with the old default secret', async () => {
    const res = makeRes();
    await (handler as any)(makeReq(body, { 'x-razorpay-signature': sign(body, 'whsec_clinicpulse_default') }), res);
    expect(res.statusCode).toBe(400);
  });

  it('fails closed (500) when no webhook secret is configured', async () => {
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    const res = makeRes();
    await (handler as any)(makeReq(body, { 'x-razorpay-signature': sign(body) }), res);
    expect(res.statusCode).toBe(500);
  });

  it('acknowledges a correctly signed, irrelevant event without touching the database', async () => {
    const res = makeRes();
    await (handler as any)(makeReq(body, { 'x-razorpay-signature': sign(body) }), res);
    expect(res.statusCode).toBe(200);
  });
});
