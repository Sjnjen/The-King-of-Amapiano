import { adminClient, authUser } from '@/lib/supabase';
import { configNeeded } from '@/lib/env';
import { paystack, settle } from '@/lib/paystack';

/** Called when the buyer returns from Paystack. The redirect alone never marks anything paid: we ask Paystack. */
export async function GET(req: Request) {
  try {
    const a = await authUser(req);
    if (!a) return Response.json({ error: 'Sign in required.' }, { status: 401 });
    const reference = new URL(req.url).searchParams.get('reference') ?? '';
    if (!/^tka_[a-f0-9]{32}$/.test(reference)) return Response.json({ error: 'Invalid reference.' }, { status: 400 });

    const admin = adminClient();
    const { data: pay } = await admin.from('payments').select('id,promotion_orders!inner(user_id)').eq('reference', reference).maybeSingle();
    const owner = (pay as { promotion_orders: { user_id: string } } | null)?.promotion_orders.user_id;
    if (!pay || owner !== a.user.id) return Response.json({ error: 'Payment not found.' }, { status: 404 });

    const tx = await paystack(`/transaction/verify/${reference}`);
    if (tx.status !== 'success') return Response.json({ status: tx.status === 'failed' ? 'failed' : 'pending' });
    const result = await settle(admin, { id: tx.id, reference, amount: tx.amount, currency: tx.currency });
    return Response.json({ status: result === 'settled' || result === 'already_settled' ? 'paid' : 'failed', result });
  } catch (e) {
    return configNeeded(e) ?? Response.json({ error: 'Could not verify the payment.' }, { status: 500 });
  }
}
