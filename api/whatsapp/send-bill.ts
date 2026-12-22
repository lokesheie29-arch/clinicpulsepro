import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireUser, sendError, HttpError } from '../_lib/auth.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';
import { decryptSecret } from '../_lib/crypto.js';
import { normalizeIndianNumber, sendBillPdf } from '../_lib/whatsapp.js';

/** Sends a PDF bill from the caller's connected WhatsApp Business number. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  try {
    const user = await requireUser(req);
    const b = (req.body || {}) as Record<string, unknown>;
    const to = normalizeIndianNumber(String(b.phone || ''));
    if (!to) throw new HttpError(400, 'Customer needs a valid 10-digit Indian mobile number.');
    const pdfB64 = String(b.pdfBase64 || '');
    if (!pdfB64 || pdfB64.length > 3_000_000) throw new HttpError(400, 'PDF missing or too large.');
    const pdf = Buffer.from(pdfB64, 'base64');
    if (pdf.subarray(0, 4).toString() !== '%PDF') throw new HttpError(400, 'File is not a PDF.');

    const { data } = await supabaseAdmin().from('whatsapp_settings').select('*').eq('owner_id', user.userId).maybeSingle();
    if (!data) throw new HttpError(409, 'WhatsApp auto-send is not connected.');

    const messageId = await sendBillPdf(
      { phoneNumberId: data.phone_number_id, accessToken: decryptSecret(data.access_token_enc), templateName: data.template_name, templateLang: data.template_lang },
      {
        to,
        pdf,
        filename: String(b.filename || 'bill.pdf').replace(/[^A-Za-z0-9._-]/g, '_'),
        customerName: String(b.customerName || 'Customer'),
        billNo: String(b.billNo || ''),
        amount: String(b.amount || '')
      }
    );
    return res.status(200).json({ sent: true, messageId });
  } catch (err: any) {
    if (err && err.status && !(err instanceof HttpError)) {
      return res.status(502).json({ error: `WhatsApp: ${err.message}` });
    }
    return sendError(res, err);
  }
}
