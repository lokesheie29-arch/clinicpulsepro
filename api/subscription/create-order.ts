import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireUser, sendError, HttpError } from '../_lib/auth.js';
import { priceForLive, PLAN_BUSINESS_TYPE } from '../_lib/plans.js';
import { ensureSubscription } from '../_lib/subscriptions.js';
import { isSandboxPaymentsAllowed } from '../_lib/env.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    const user = await requireUser(req);
    const { planId, billingFrequency, clinicName, userPhone, gstin } = req.body || {};

    const price = await priceForLive(String(planId), String(billingFrequency));
    if (!price) throw new HttpError(400, 'Invalid plan or billing frequency.');
    const planType = PLAN_BUSINESS_TYPE[String(planId)];
    const account = await ensureSubscription(user);
    if (planType && account.org_type_locked && account.org_type !== planType) {
      throw new HttpError(400, `Your account is registered as ${account.org_type}. Please choose a ${account.org_type} plan.`);
    }
    const { baseAmount, gstAmount, totalAmount, amountInPaise } = price;
    const breakdown = { baseAmount, gstAmount, totalAmount };

    const db = supabaseAdmin();
    const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    const saveOrder = async (orderId: string, mode: 'live' | 'sandbox') => {
      const { error } = await db.from('subscription_orders').insert({
        order_id: orderId,
        user_id: user.userId,
        user_email: user.email,
        clinic_name: clinicName || null,
        plan_id: planId,
        billing_frequency: billingFrequency,
        amount_paise: amountInPaise,
        currency: 'INR',
        mode,
        status: 'created'
      });
      if (error) throw error;
    };

    // Sandbox orders exist only outside production and only without live keys.
    if (isSandboxPaymentsAllowed()) {
      const orderId = `order_mock_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      await saveOrder(orderId, 'sandbox');
      return res.status(200).json({
        orderId,
        amount: amountInPaise,
        currency: 'INR',
        keyId: keyId || 'rzp_test_placeholder',
        mode: 'sandbox',
        breakdown
      });
    }

    if (!keyId || !keySecret) {
      throw new HttpError(503, 'Payments are not configured.');
    }

    const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const razorpayResponse = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${basicAuth}` },
      body: JSON.stringify({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `rcpt_sub_${Date.now()}`,
        notes: {
          userId: user.userId,
          planId,
          billingFrequency,
          clinicName: clinicName || '',
          userEmail: user.email,
          userPhone: userPhone || '',
          gstin: gstin || ''
        }
      })
    });

    if (!razorpayResponse.ok) {
      console.error('Razorpay Order API error:', await razorpayResponse.text());
      throw new HttpError(502, 'Failed to create payment order.');
    }

    const orderData = await razorpayResponse.json();
    await saveOrder(orderData.id, 'live');

    return res.status(200).json({
      orderId: orderData.id,
      amount: orderData.amount,
      currency: orderData.currency,
      keyId,
      mode: 'live',
      breakdown
    });
  } catch (err) {
    return sendError(res, err);
  }
}
