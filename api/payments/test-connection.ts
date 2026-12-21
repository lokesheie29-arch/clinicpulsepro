import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireUser, sendError, HttpError } from '../_lib/auth.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';
import { decryptSecret } from '../_lib/crypto.js';
import { isOrgType } from '../_lib/paymentConfig.js';

/**
 * POST { organizationType } -> really checks the saved Razorpay credentials by
 * making one read-only API call. The secret never leaves the server.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed. Use POST.' });

  try {
    const user = await requireUser(req);
    const { organizationType } = req.body || {};
    if (!isOrgType(organizationType)) throw new HttpError(400, 'Invalid organizationType.');

    const db = supabaseAdmin();
    const { data: cfg, error } = await db
      .from('organization_payment_configs')
      .select('key_id, gateway_provider, environment_mode')
      .eq('owner_id', user.userId)
      .eq('organization_type', organizationType)
      .maybeSingle();
    if (error) throw error;

    const fail = (message: string) => res.status(200).json({ success: false, message });

    if (!cfg?.key_id) return fail('Save your Gateway Key ID first.');
    if (cfg.gateway_provider !== 'razorpay') {
      return fail(`Live connection tests are only available for Razorpay (selected: ${cfg.gateway_provider}).`);
    }

    const keyIsTest = cfg.key_id.startsWith('rzp_test_');
    const keyIsLive = cfg.key_id.startsWith('rzp_live_');
    if (!keyIsTest && !keyIsLive) return fail('Key ID must start with rzp_test_ or rzp_live_.');
    if ((cfg.environment_mode === 'production') !== keyIsLive) {
      return fail(`Mode mismatch: environment is ${cfg.environment_mode} but the key is a ${keyIsLive ? 'live' : 'test'} key.`);
    }

    const { data: sec, error: secErr } = await db
      .from('organization_payment_secrets')
      .select('key_secret_enc')
      .eq('owner_id', user.userId)
      .eq('organization_type', organizationType)
      .maybeSingle();
    if (secErr) throw secErr;
    if (!sec?.key_secret_enc) return fail('Save your Gateway Key Secret first.');

    const keySecret = decryptSecret(sec.key_secret_enc);
    let status: number;
    try {
      const rp = await fetch('https://api.razorpay.com/v1/payments?count=1', {
        headers: { Authorization: 'Basic ' + Buffer.from(`${cfg.key_id}:${keySecret}`).toString('base64') },
        signal: AbortSignal.timeout(8000)
      });
      status = rp.status;
    } catch {
      return fail('Could not reach Razorpay. Try again in a moment.');
    }

    if (status === 401) return fail('Razorpay rejected these credentials. Check the Key ID and Key Secret.');
    if (status >= 400) return fail(`Razorpay returned an unexpected response (HTTP ${status}).`);

    const testedAt = new Date().toISOString();
    const { error: upErr } = await db
      .from('organization_payment_configs')
      .update({ last_tested_at: testedAt, status: 'active' })
      .eq('owner_id', user.userId)
      .eq('organization_type', organizationType);
    if (upErr) throw upErr;

    return res.status(200).json({
      success: true,
      testedAt,
      message: `Razorpay accepted the credentials in ${cfg.environment_mode.toUpperCase()} mode.`
    });
  } catch (err) {
    return sendError(res, err);
  }
}
