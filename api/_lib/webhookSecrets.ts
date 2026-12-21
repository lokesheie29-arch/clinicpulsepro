import { supabaseAdmin } from './supabaseAdmin.js';
import { decryptSecret } from './crypto.js';

/**
 * Secrets that may validly sign a patient-payment webhook.
 *
 * The platform-wide RAZORPAY_WEBHOOK_SECRET is always a candidate. If the
 * (still unverified) payload names an invoice, the webhook secret that the
 * invoice's own facility saved in Settings is a candidate too. Parsing the
 * payload here only selects which secrets to try; the request is accepted
 * only if its signature matches one of them, so a caller cannot choose a
 * secret that is not already trusted for that invoice's owner.
 */
export async function webhookSecretCandidates(rawBody: string, envSecret?: string): Promise<string[]> {
  const secrets: string[] = [];
  if (envSecret) secrets.push(envSecret);

  let invoiceId: string | undefined;
  let orgType: string | undefined;
  try {
    const entity = JSON.parse(rawBody)?.payload?.payment?.entity;
    invoiceId = typeof entity?.notes?.invoice_id === 'string' ? entity.notes.invoice_id : undefined;
    orgType = typeof entity?.notes?.org_type === 'string' ? entity.notes.org_type : undefined;
  } catch {
    return secrets;
  }
  if (!invoiceId || !orgType) return secrets;

  try {
    const db = supabaseAdmin();
    const { data: inv } = await db.from('invoices').select('owner_id').eq('id', invoiceId).maybeSingle();
    if (!inv?.owner_id) return secrets;
    const { data: row } = await db
      .from('organization_payment_secrets')
      .select('webhook_secret_enc')
      .eq('owner_id', inv.owner_id)
      .eq('organization_type', orgType)
      .maybeSingle();
    if (row?.webhook_secret_enc) secrets.push(decryptSecret(row.webhook_secret_enc));
  } catch (err) {
    // Fall back to the platform secret rather than failing the webhook outright.
    console.error('[WEBHOOK] could not load facility webhook secret:', (err as Error).message);
  }
  return secrets;
}
