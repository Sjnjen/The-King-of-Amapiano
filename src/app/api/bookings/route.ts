import { z } from 'zod';
import { adminClient } from '@/lib/supabase';
import { configNeeded } from '@/lib/env';
import { clientIp, limited, tooMany } from '@/lib/rate-limit';

const Body = z.object({
  name: z.string().trim().min(1).max(120), email: z.string().email().max(200),
  message: z.string().trim().min(5).max(4000), artistId: z.string().uuid().optional(),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  website: z.string().max(0).optional(), // honeypot: real people leave it empty
});
export async function POST(req: Request) {
  try {
    if (limited('book:' + clientIp(req), 3, 600_000)) return tooMany();
    const p = Body.safeParse(await req.json().catch(() => null));
    if (!p.success) return Response.json({ error: 'Check the form.' }, { status: 400 });
    const { website, ...b } = p.data; void website;
    const { error } = await adminClient().from('bookings').insert({ name: b.name, email: b.email, message: b.message, artist_id: b.artistId, event_date: b.eventDate });
    if (error) throw error;
    return Response.json({ ok: true }, { status: 201 });
  } catch (e) {
    return configNeeded(e) ?? Response.json({ error: 'Could not send your enquiry.' }, { status: 500 });
  }
}
