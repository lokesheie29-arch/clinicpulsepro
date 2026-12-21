import type { VercelRequest, VercelResponse } from '../_types.js';
import { verifyWebhookSignature } from '../_lib/razorpay.js';
import { readRawBody } from '../_lib/rawBody.js';
import { activateFromOrder } from '../_lib/subscriptions.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';
import { HttpError, sendError } from '../_lib/auth.js';

// Signature is computed over the exact raw bytes, so the body must not be pre-parsed.
export const config = { api: { bodyParser: false } };

/**
 * Razorpay webhook for subscription purchases.
 * - Always requires RAZORPAY_WEBHOOK_SECRET and a valid x-razorpay-signature.
 * - On payment.captured / order.paid, activates the subscription for the
 *   server-created order (idempotent with the browser verify-payment call).
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret) throw new Error('RAZORPAY_WEBHOOK_SECRET is not configured.');

    const rawBody = await readRawBody(req);
    const signature = req.headers['x-razorpay-signature'] as string | undefined;
    if (!signature || !verifyWebhookSignature(rawBody, signature, webhookSecret)) {
      console.error('Razorpay Webhook: invalid or missing signature');
      throw new HttpError(400, 'Invalid webhook signature.');
    }

    const body = JSON.parse(rawBody);
    const event: string = body.event;

    if (event === 'payment.captured' || event === 'order.paid') {
      const payment = body.payload?.payment?.entity;
      const orderId: string | undefined = payment?.order_id;
      if (orderId && payment?.id) {
        // Only handle orders this app created for subscriptions.
        const { data: order } = await supabaseAdmin()
          .from('subscription_orders')
          .select('order_id')
          .eq('order_id', orderId)
          .maybeSingle();
        if (order) {
          await activateFromOrder({
            orderId,
            paymentId: payment.id,
            amountPaise: payment.amount,
            actor: 'razorpay_webhook'
          });
        }
      }
    }
    // Other events (subscription.*) are acknowledged; the app sells fixed-term
    // orders, not Razorpay recurring subscriptions.

    return res.status(200).json({ status: 'success', received: true, event });
  } catch (err) {
    return sendError(res, err);
  }
}
