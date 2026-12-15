import { createHmac, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { env } from './env';

export async function paystack(path: string, init?: RequestInit) {
  const r = await fetch('https://api.paystack.co' + path, {
    ...init, headers: { Authorization: `Bearer ${env('PAYSTACK_SECRET_KEY')}`, 'Content-Type': 'application/json' },
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.status) throw new Error(j?.message ?? `Paystack error ${r.status}`);
  return j.data;
}
export function validSignature(raw: string, signature: string | null) {
  if (!signature) return false;
  const expected = createHmac('sha512', env('PAYSTACK_SECRET_KEY')).update(raw).digest();
  const given = Buffer.from(signature, 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}
export type PaystackTx = { id: number; reference: string; amount: number; currency: string; status?: string };
/** Marks the order paid inside one database transaction. Safe to call repeatedly. */
export async function settle(admin: SupabaseClient, tx: PaystackTx) {
  const { data, error } = await admin.rpc('settle_payment', {
    p_reference: tx.reference, p_amount: tx.amount, p_currency: tx.currency, p_tx: tx.id, p_raw: tx,
  });
  if (error) throw error;
  return data as string;
}
