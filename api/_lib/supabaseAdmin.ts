import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { requireEnv } from './env.js';

let client: SupabaseClient | null = null;

/**
 * Service-role client. Bypasses RLS, so it must only be used in server code
 * after the caller has been authenticated/authorised. No anon-key fallback:
 * if the service key is missing the function fails instead of silently
 * running with weaker credentials.
 */
export function supabaseAdmin(): SupabaseClient {
  if (!client) {
    const url = process.env.SUPABASE_URL || requireEnv('VITE_SUPABASE_URL');
    client = createClient(url, requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: { persistSession: false, autoRefreshToken: false }
    });
  }
  return client;
}
