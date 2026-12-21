import { createClient } from '@supabase/supabase-js';
import { getSessionToken } from './api';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase URL or Key missing in environment variables');
}

/**
 * The Clerk session token is attached to every request (Supabase third-party
 * auth), so row-level security can identify the signed-in user via the JWT
 * `sub` claim. Without a session the request runs as `anon` and sees nothing.
 */
export const supabase = createClient(supabaseUrl || '', supabaseAnonKey || '', {
  accessToken: getSessionToken
});
