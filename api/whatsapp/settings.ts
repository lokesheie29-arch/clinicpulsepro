import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireUser, sendError, HttpError } from '../_lib/auth.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';
import { encryptSecret } from '../_lib/crypto.js';
import { verifyCredentials } from '../_lib/whatsapp.js';

/** Connect / inspect / disconnect the caller's own WhatsApp Business API number. Token never leaves the server. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const user = await requireUser(req);
    const db = supabaseAdmin();

    if (req.method === 'GET') {
      const { data } = await db
        .from('whatsapp_settings')
        .select('phone_number_id, display_phone, template_name, template_lang')
        .eq('owner_id', user.userId)
        .maybeSingle();
      return res.status(200).json(
        data
          ? { connected: true, phoneNumberId: data.phone_number_id, displayPhone: data.display_phone, templateName: data.template_name, templateLang: data.template_lang }
          : { connected: false }
      );
    }

    if (req.method === 'PUT') {
      const b = (req.body || {}) as Record<string, unknown>;
      const phoneNumberId = String(b.phoneNumberId || '').trim();
      const accessToken = String(b.accessToken || '').trim();
      const templateName = String(b.templateName || 'bill_pdf').trim();
      const templateLang = String(b.templateLang || 'en').trim();
      if (!/^\d{8,20}$/.test(phoneNumberId)) throw new HttpError(400, 'Phone number ID must be digits only.');
      if (accessToken.length < 20) throw new HttpError(400, 'Enter the permanent access token from Meta.');
      if (!/^[a-z0-9_]{1,512}$/.test(templateName)) throw new HttpError(400, 'Template name: lowercase letters, numbers and underscores only.');

      let displayPhone = '';
      try {
        displayPhone = await verifyCredentials(phoneNumberId, accessToken);
      } catch (e: any) {
        throw new HttpError(400, `Meta rejected these details: ${e.message}`);
      }
      const { error } = await db.from('whatsapp_settings').upsert({
        owner_id: user.userId,
        phone_number_id: phoneNumberId,
        display_phone: displayPhone,
        access_token_enc: encryptSecret(accessToken),
        template_name: templateName,
        template_lang: templateLang,
        updated_at: new Date().toISOString()
      });
      if (error) throw new HttpError(500, 'Could not save settings.');
      return res.status(200).json({ connected: true, phoneNumberId, displayPhone, templateName, templateLang });
    }

    if (req.method === 'DELETE') {
      await db.from('whatsapp_settings').delete().eq('owner_id', user.userId);
      return res.status(200).json({ connected: false });
    }

    return res.status(405).json({ error: 'Method not allowed.' });
  } catch (err) {
    return sendError(res, err);
  }
}
