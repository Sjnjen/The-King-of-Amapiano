import { createClient } from '@supabase/supabase-js';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
/** null when Supabase is not configured: the site then runs in demo mode instead of failing. */
export const supabase = url && key ? createClient(url, key) : null;
export async function api<T = any>(path: string, init: RequestInit = {}) {
  if (!supabase) throw new Error('Sign-in services are not configured yet.');
  const { data } = await supabase.auth.getSession();
  const r = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}), Authorization: `Bearer ${data.session?.access_token ?? ''}` } });
  const type = r.headers.get('content-type') ?? '';
  const raw = await r.text();
  let payload: unknown = {};
  if (type.includes('application/json')) { try { payload = JSON.parse(raw); } catch { payload = { error: 'The server returned invalid JSON. Please try again.' }; } }
  else if (!r.ok) payload = { error: `The server returned a page instead of data (HTTP ${r.status}). Check the API route and Render deployment.` };
  else payload = { error: 'Unexpected response from the server. Please try again.' };
  return { ok: r.ok, status: r.status, data: payload as T };
}
