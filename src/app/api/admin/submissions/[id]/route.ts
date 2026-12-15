import { z } from 'zod';
import { adminClient, requireRole, userClient } from '@/lib/supabase';
import { configNeeded } from '@/lib/env';

const Body = z.object({
  status: z.enum(['under_review', 'approved', 'scheduled', 'in_promotion', 'completed', 'rejected']),
  note: z.string().max(1000).optional(),
});
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const g = await requireRole(req, ['owner', 'administrator', 'moderator']);
    if ('error' in g && g.error) return g.error;
    const a = g as { user: { id: string }; token: string };
    const p = Body.safeParse(await req.json().catch(() => null));
    if (!p.success || !z.string().uuid().safeParse(params.id).success) return Response.json({ error: 'Invalid request.' }, { status: 400 });
    // Runs as the staff member, so RLS applies and the history trigger records who changed it.
    const { data, error } = await userClient(a.token).from('music_submissions').update({ status: p.data.status }).eq('id', params.id).select('id,status,user_id').single();
    if (error || !data) return Response.json({ error: 'Submission not found.' }, { status: 404 });
    const admin = adminClient();
    await admin.from('admin_activity_logs').insert({ actor_id: a.user.id, action: 'submission.status', target_type: 'music_submission', target_id: params.id, detail: p.data });
    await admin.from('notifications').insert({ user_id: data.user_id, title: 'Submission update', body: p.data.note ?? `Status: ${p.data.status.replaceAll('_', ' ')}` });
    return Response.json(data);
  } catch (e) {
    return configNeeded(e) ?? Response.json({ error: 'Could not update the submission.' }, { status: 500 });
  }
}
