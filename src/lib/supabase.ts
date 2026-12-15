import { createClient } from '@supabase/supabase-js';
import { env } from './env';

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const adminClient = () => createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), opts);
export const bearer = (req: Request) => req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null;
/** Client that acts as the signed-in user, so Row Level Security and auth.uid() apply. */
export const userClient = (token: string) =>
  createClient(env('NEXT_PUBLIC_SUPABASE_URL'), env('NEXT_PUBLIC_SUPABASE_ANON_KEY'), { ...opts, global: { headers: { Authorization: `Bearer ${token}` } } });

export async function authUser(req: Request) {
  const token = bearer(req);
  if (!token) return null;
  const { data, error } = await userClient(token).auth.getUser(token);
  return error || !data.user ? null : { user: data.user, token };
}
/** Server-side role check. Reads the role from the database, never from the request. */
export async function requireRole(req: Request, roles: string[]) {
  const a = await authUser(req);
  if (!a) return { error: Response.json({ error: 'Sign in required.' }, { status: 401 }) };
  const { data } = await adminClient().from('profiles').select('role,suspended').eq('id', a.user.id).single();
  if (!data || data.suspended || !roles.includes(data.role)) return { error: Response.json({ error: 'You do not have permission.' }, { status: 403 }) };
  return { ...a, role: data.role as string };
}
