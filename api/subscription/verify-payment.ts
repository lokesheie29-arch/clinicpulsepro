import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireUser, sendError, HttpError } from '../_lib/auth.js';
import { isSandboxPaymentsAllowed } from '../_lib/env.js';
import { verifyPaymentSignature } from '../_lib/razorpay.js';
import { activateFromOrder } from '../_lib/subscriptions.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    const user = await requireUser(req);
    const { orderId, paymentId, signature } = req.body || {};
    if (!orderId || !paymentId) throw new HttpError(400, 'Missing paymentId or orderId.');

    // The order must exist (created server-side) and belong to this user.
    const { data: order, error } = await supabaseAdmin()
      .from('subscription_orders')
      .select('order_id, user_id, mode')
      .eq('order_id', String(orderId))
      .maybeSingle();
    if (error) throw error;
    if (!order || order.user_id !== user.userId) throw new HttpError(404, 'Unknown order.');

    let actor = 'razorpay_verified';
    if (order.mode === 'sandbox') {
      if (!isSandboxPaymentsAllowed()) throw new HttpError(400, 'Sandbox payments are disabled.');
      actor = 'sandbox_simulation';
    } else {
      const keySecret = process.env.RAZORPAY_KEY_SECRET;
      if (!keySecret) throw new HttpError(503, 'Payments are not configured.');
      if (!signature || !verifyPaymentSignature(String(orderId), String(paymentId), String(signature), keySecret)) {
        console.warn(`[SECURITY] Invalid payment signature for order ${orderId}`);
        throw new HttpError(400, 'Invalid payment signature. Verification failed.');
      }
    }

    const sub = await activateFromOrder({
      orderId: String(orderId),
      paymentId: String(paymentId),
      signature: signature ? String(signature) : null,
      actor
    });

    return res.status(200).json({ verified: true, mode: order.mode, subscription: sub });
  } catch (err) {
    return sendError(res, err);
  }
}
