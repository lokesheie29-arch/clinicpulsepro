import type { VercelRequest, VercelResponse } from '../_types.js';
import { requireUser, sendError, HttpError } from '../_lib/auth.js';
import { supabaseAdmin } from '../_lib/supabaseAdmin.js';
import { encryptSecret } from '../_lib/crypto.js';
import {
  INSERT_DEFAULTS,
  isOrgType,
  mergeBankAccount,
  rowToClientConfig,
  sanitizeConfigPatch
} from '../_lib/paymentConfig.js';

/**
 * Organization payment settings.
 *  GET -> the caller's configs (never any secret, only has* flags)
 *  PUT -> save settings; gateway secrets are write-only and stored encrypted
 *         in a table the browser cannot read.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'PUT') {
    return res.status(405).json({ error: 'Method not allowed. Use GET or PUT.' });
  }

  try {
    const user = await requireUser(req);
    const db = supabaseAdmin();

    const loadFlags = async (orgType?: string) => {
      let q = db.from('organization_payment_secrets').select('organization_type, key_secret_enc, webhook_secret_enc').eq('owner_id', user.userId);
      if (orgType) q = q.eq('organization_type', orgType);
      const { data, error } = await q;
      if (error) throw error;
      const map: Record<string, { hasKeySecret: boolean; hasWebhookSecret: boolean }> = {};
      for (const r of data || []) {
        map[r.organization_type] = { hasKeySecret: !!r.key_secret_enc, hasWebhookSecret: !!r.webhook_secret_enc };
      }
      return map;
    };
    const noFlags = { hasKeySecret: false, hasWebhookSecret: false };

    if (req.method === 'GET') {
      const { data, error } = await db.from('organization_payment_configs').select('*').eq('owner_id', user.userId);
      if (error) throw error;
      const flags = await loadFlags();
      const configs: Record<string, any> = {};
      for (const row of data || []) {
        configs[row.organization_type] = rowToClientConfig(row, flags[row.organization_type] || noFlags);
      }
      return res.status(200).json({ configs });
    }

    // PUT
    const { organizationType, config, keySecret, webhookSecret } = req.body || {};
    if (!isOrgType(organizationType)) throw new HttpError(400, 'Invalid organizationType.');

    const patch = sanitizeConfigPatch(config);

    const { data: existing, error: readErr } = await db
      .from('organization_payment_configs')
      .select('*')
      .eq('owner_id', user.userId)
      .eq('organization_type', organizationType)
      .maybeSingle();
    if (readErr) throw readErr;

    const merged = { ...INSERT_DEFAULTS, ...(existing || {}), ...patch };
    merged.bank_account = mergeBankAccount(existing?.bank_account, patch.bank_account);

    const row = {
      owner_id: user.userId,
      organization_type: organizationType,
      organization_name: merged.organization_name,
      gateway_provider: merged.gateway_provider,
      environment_mode: merged.environment_mode,
      key_id: merged.key_id,
      merchant_vpa: merged.merchant_vpa,
      merchant_name: merged.merchant_name,
      bank_account: merged.bank_account,
      settlement_cycle: merged.settlement_cycle,
      auto_webhook_enabled: merged.auto_webhook_enabled,
      gateway_fee_percent: merged.gateway_fee_percent,
      gst_on_fee_percent: merged.gst_on_fee_percent,
      status: merged.status,
      last_tested_at: merged.last_tested_at ?? null,
      updated_at: new Date().toISOString()
    };

    const { data: saved, error: saveErr } = await db
      .from('organization_payment_configs')
      .upsert(row, { onConflict: 'owner_id,organization_type' })
      .select('*')
      .single();
    if (saveErr) throw saveErr;

    // Secrets: only written when the user typed a new value.
    const secretPatch: Record<string, string> = {};
    if (typeof keySecret === 'string' && keySecret.trim()) secretPatch.key_secret_enc = encryptSecret(keySecret.trim().slice(0, 500));
    if (typeof webhookSecret === 'string' && webhookSecret.trim()) secretPatch.webhook_secret_enc = encryptSecret(webhookSecret.trim().slice(0, 500));
    if (Object.keys(secretPatch).length > 0) {
      const { error: secErr } = await db.from('organization_payment_secrets').upsert(
        { owner_id: user.userId, organization_type: organizationType, ...secretPatch, updated_at: new Date().toISOString() },
        { onConflict: 'owner_id,organization_type' }
      );
      if (secErr) throw secErr;
    }

    const flags = (await loadFlags(organizationType))[organizationType] || noFlags;
    return res.status(200).json({ config: rowToClientConfig(saved, flags) });
  } catch (err) {
    return sendError(res, err);
  }
}
