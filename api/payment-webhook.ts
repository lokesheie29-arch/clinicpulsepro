import type { VercelRequest, VercelResponse } from './_types.js';
import { verifyWebhookSignature, feeBreakdown } from './_lib/razorpay.js';
import { readRawBody } from './_lib/rawBody.js';
import { supabaseAdmin } from './_lib/supabaseAdmin.js';
import { HttpError, sendError } from './_lib/auth.js';
import { webhookSecretCandidates } from './_lib/webhookSecrets.js';

export const config = { api: { bodyParser: false } };

/**
 * Razorpay webhook for patient invoice payments.
 * Requires a valid signature on every request, made with either the platform
 * secret or the invoice's own facility webhook secret; there is no default
 * secret and no unsigned path.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Webhooks only accept POST requests.' });
  }

  try {
    const envSecret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.PAYMENT_WEBHOOK_SECRET;

    const rawBody = await readRawBody(req);
    const secrets = await webhookSecretCandidates(rawBody, envSecret);
    if (secrets.length === 0) throw new Error('Webhook secret (RAZORPAY_WEBHOOK_SECRET) is not configured.');

    const signature = (req.headers['x-razorpay-signature'] || req.headers['x-webhook-signature']) as string | undefined;
    if (!signature || !secrets.some(s => verifyWebhookSignature(rawBody, signature, s))) {
      console.error('[WEBHOOK ERROR] Invalid or missing signature');
      throw new HttpError(400, 'Invalid webhook signature');
    }

    const payload = JSON.parse(rawBody);
    const event: string = payload.event;
    const payment = payload.payload?.payment?.entity;
    const invoiceId: string | undefined = payment?.notes?.invoice_id;

    // Events without an invoice reference (e.g. subscription purchases) are not ours.
    if (payment && invoiceId) {
      const db = supabaseAdmin();
      // Attribute the transaction to the tenant that owns the invoice (RLS owner).
      const { data: invoiceRow } = await db.from('invoices').select('owner_id').eq('id', invoiceId).maybeSingle();
      const baseTxn = {
        owner_id: invoiceRow?.owner_id ?? null,
        order_id: payment.order_id || `order_${payment.id}`,
        invoice_id: invoiceId,
        patient_name: payment.notes?.patient_name || 'Customer',
        patient_phone: payment.contact || '',
        organization_type: payment.notes?.org_type || 'hospital',
        organization_name: payment.notes?.org_name || 'ClinicPulse Facility',
        bill_category: payment.notes?.category || 'opd',
        currency: 'INR',
        payment_method: payment.method === 'upi' ? 'upi_intent' : 'card',
        gateway_provider: 'razorpay',
        gateway_payment_id: payment.id,
        signature_verified: true
      };

      if (event === 'payment.captured' || event === 'order.paid') {
        const fees = feeBreakdown(payment);
        const { error: invErr } = await db.from('invoices').update({ payment_status: 'Paid' }).eq('id', invoiceId);
        if (invErr) throw invErr;

        const { error } = await db.from('payment_transactions').upsert({
          ...baseTxn,
          id: `txn_${payment.id}`,
          amount: fees.amount,
          gateway_fee: fees.gatewayFee,
          gateway_fee_gst: fees.gatewayFeeGst,
          net_settlement_amount: fees.netSettlement,
          status: 'success',
          settlement_status: 'processing',
          created_at: new Date().toISOString(),
          completed_at: new Date().toISOString()
        });
        if (error) throw error;
      } else if (event === 'payment.failed') {
        const { error } = await db.from('payment_transactions').upsert({
          ...baseTxn,
          id: `txn_fail_${payment.id}`,
          amount: (payment.amount || 0) / 100,
          gateway_fee: 0,
          gateway_fee_gst: 0,
          net_settlement_amount: 0,
          status: 'failed',
          settlement_status: 'unsettled',
          failure_reason: payment.error_description || 'Transaction declined by bank',
          created_at: new Date().toISOString()
        });
        if (error) throw error;
      }
    }

    return res.status(200).json({ status: 'ok', receivedEvent: event });
  } catch (err) {
    return sendError(res, err);
  }
}
