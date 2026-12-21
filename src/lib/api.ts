/**
 * Calls the app's own serverless API with the signed-in user's Clerk session
 * token. The server verifies the token; nothing the client sends about who it
 * is or what it is entitled to is trusted.
 */
declare global {
  interface Window {
    Clerk?: { session?: { getToken: () => Promise<string | null> } | null };
  }
}

export async function getSessionToken(): Promise<string | null> {
  return (await window.Clerk?.session?.getToken()) ?? null;
}

export async function authedFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getSessionToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return fetch(path, { ...init, headers });
}

export async function authedJson<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await authedFetch(path, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data as T;
}
