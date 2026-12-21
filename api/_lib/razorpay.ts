import crypto from 'crypto';

function safeEqualHex(a: string, b: string): boolean {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

/** Checkout signature: HMAC-SHA256(order_id|payment_id, key_secret) */
export function verifyPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string
): boolean {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqualHex(expected, signature);
}

/** Webhook signature: HMAC-SHA256(raw request body, webhook_secret) */
export function verifyWebhookSignature(rawBody: string, signature: string, webhookSecret: string): boolean {
  if (!rawBody || !signature || !webhookSecret) return false;
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}

/**
 * Razorpay payment entities report `fee` (including GST on the fee) and `tax`
 * (the GST part) in paise. Returns rupee values straight from the gateway
 * instead of guessing a flat percentage.
 */
export function feeBreakdown(payment: { amount?: number; fee?: number | null; tax?: number | null }) {
  const amount = (payment.amount || 0) / 100;
  const feeTotal = (payment.fee || 0) / 100;
  const tax = (payment.tax || 0) / 100;
  return {
    amount,
    gatewayFee: Number((feeTotal - tax).toFixed(2)),
    gatewayFeeGst: Number(tax.toFixed(2)),
    netSettlement: Number((amount - feeTotal).toFixed(2))
  };
}
