import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { adminClient, authUser } from '@/lib/supabase';
import { configNeeded, env } from '@/lib/env';
import { paystack } from '@/lib/paystack';
import { limited, tooMany } from '@/lib/rate-limit';

const Body = z.object({ submissionId: z.string().uuid() });

export async function POST(req: Request) {
  try {
    const a = await authUser(req);
    if (!a) return Response.json({ error: 'Sign in required.' }, { status: 401 });
    if (limited('pay:' + a.user.id, 5)) return tooMany();
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return Response.json({ error: 'Invalid request.' }, { status: 400 });

    const admin = adminClient();
    const { data: sub } = await admin.from('music_submissions').select('id,user_id,package_id,status').eq('id', parsed.data.submissionId).eq('user_id', a.user.id).maybeSingle();
    if (!sub || !sub.package_id || !['submitted', 'awaiting_payment'].includes(sub.status))
      return Response.json({ error: 'This submission cannot be paid for.' }, { status: 409 });
    // Price always comes from the database, never from the browser.
    const { data: pkg } = await admin.from('promotion_packages').select('id,price_cents,currency').eq('id', sub.package_id).eq('active', true).maybeSingle();
    if (!pkg) return Response.json({ error: 'That package is not available.' }, { status: 409 });

    const { data: order, error: oErr } = await admin.from('promotion_orders')
      .insert({ submission_id: sub.id, user_id: a.user.id, package_id: pkg.id, amount_cents: pkg.price_cents, currency: pkg.currency }).select('id').single();
    if (oErr || !order) throw oErr;
    const reference = 'tka_' + randomUUID().replaceAll('-', '');
    const { error: pErr } = await admin.from('payments').insert({ order_id: order.id, reference, amount_cents: pkg.price_cents, currency: pkg.currency });
    if (pErr) throw pErr;

    const tx = await paystack('/transaction/initialize', { method: 'POST', body: JSON.stringify({
      email: a.user.email, amount: pkg.price_cents, currency: pkg.currency, reference,
      callback_url: `${env('NEXT_PUBLIC_SITE_URL')}/dashboard/payment?reference=${reference}`, metadata: { order_id: order.id },
    }) });
    await admin.from('music_submissions').update({ status: 'awaiting_payment' }).eq('id', sub.id);
    return Response.json({ authorizationUrl: tx.authorization_url, reference });
  } catch (e) {
    return configNeeded(e) ?? Response.json({ error: 'Could not start the payment. Try again.' }, { status: 500 });
  }
}
