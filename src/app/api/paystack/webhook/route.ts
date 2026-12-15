import { adminClient } from '@/lib/supabase';
import { configNeeded } from '@/lib/env';
import { settle, validSignature, type PaystackTx } from '@/lib/paystack';

export async function POST(req: Request) {
  try {
    const raw = await req.text(); // signature is computed over the exact raw body
    if (!validSignature(raw, req.headers.get('x-paystack-signature'))) return new Response('Invalid signature', { status: 401 });
    const evt = JSON.parse(raw) as { event: string; data: PaystackTx & { transaction_reference?: string } };
    const admin = adminClient();
    const key = `${evt.event}:${evt.data.id ?? evt.data.reference}`;

    const { error: dup } = await admin.from('payment_webhook_events').insert({ event_key: key, event_type: evt.event, payload: evt });
    if (dup?.code === '23505') return new Response('Duplicate', { status: 200 }); // already received
    if (dup) throw dup;

    try {
      if (evt.event === 'charge.success') await settle(admin, evt.data);
      if (evt.event === 'refund.processed') {
        const ref = evt.data.transaction_reference ?? evt.data.reference;
        const { data: p } = await admin.from('payments').update({ status: 'refunded' }).eq('reference', ref).select('order_id').maybeSingle();
        if (p) await admin.from('promotion_orders').update({ status: 'refunded' }).eq('id', p.order_id);
      }
      await admin.from('payment_webhook_events').update({ processed_at: new Date().toISOString() }).eq('event_key', key);
    } catch (e) {
      await admin.from('payment_webhook_events').delete().eq('event_key', key); // let Paystack retry
      throw e;
    }
    return new Response('ok', { status: 200 });
  } catch (e) {
    return configNeeded(e) ?? new Response('Error', { status: 500 });
  }
}
