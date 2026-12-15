import { z } from 'zod';
import { adminClient, authUser, userClient } from '@/lib/supabase';
import { configNeeded } from '@/lib/env';
import { limited, tooMany } from '@/lib/rate-limit';

const url = z.string().url().max(500).refine(u => u.startsWith('https://'), 'Use an https link');
const Body = z.object({
  artistName: z.string().trim().min(1).max(120),
  email: z.string().email().max(200),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/).optional(),
  songTitle: z.string().trim().min(1).max(160),
  genre: z.string().trim().max(60).optional(),
  description: z.string().trim().max(2000).optional(),
  audioPath: z.string().max(300).optional(),       // path inside the private "submissions" bucket
  coverPath: z.string().max(300).optional(),
  youtubeUrl: url.optional(),
  links: z.record(z.string().max(40), url).default({}),
  packageId: z.string().uuid().optional(),
  rightsConfirmed: z.literal(true),
}).refine(b => b.audioPath, { message: 'Upload the song audio file.' }).refine(b => b.coverPath, { message: 'Upload the cover artwork.' });

export async function POST(req: Request) {
  try {
    const a = await authUser(req);
    if (!a) return Response.json({ error: 'Sign in required.' }, { status: 401 });
    if (limited('sub:' + a.user.id, 5, 3_600_000)) return tooMany();
    const p = Body.safeParse(await req.json().catch(() => null));
    if (!p.success) return Response.json({ error: 'Check the form.', issues: p.error.flatten() }, { status: 400 });
    const b = p.data;
    // Uploaded files must live in this user's own folder.
    for (const path of [b.audioPath, b.coverPath] as (string | undefined)[]) if (path && !path.startsWith(a.user.id + '/')) return Response.json({ error: 'Invalid file reference.' }, { status: 400 });
    // Launch-period submissions are free. Packages and payment are intentionally not required.
    if (b.packageId) {
      const { data: pkg } = await adminClient().from('promotion_packages').select('id').eq('id', b.packageId).eq('active', true).maybeSingle();
      if (!pkg) return Response.json({ error: 'That package is not available.' }, { status: 409 });
    }

    const { data, error } = await userClient(a.token).from('music_submissions').insert({
      user_id: a.user.id, package_id: b.packageId ?? null, artist_name: b.artistName, email: b.email, phone: b.phone, song_title: b.songTitle,
      genre: b.genre, description: b.description, audio_path: b.audioPath, cover_path: b.coverPath, youtube_url: b.youtubeUrl,
      links: b.links, rights_confirmed: true, status: 'submitted',
    }).select('id').single();
    if (error) throw error;
    return Response.json({ id: data.id, status: 'submitted' }, { status: 201 });
  } catch (e) {
    return configNeeded(e) ?? Response.json({ error: 'Could not save your submission.' }, { status: 500 });
  }
}
