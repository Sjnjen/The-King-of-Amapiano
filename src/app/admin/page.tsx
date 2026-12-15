'use client';
import { useEffect, useState } from 'react';
import { api, supabase } from '@/lib/supabase-browser';
import { useSession } from '@/lib/use-session';

type Row = { id: string; artist_name: string; song_title: string; status: string; email: string; created_at: string; genre: string | null; description: string | null; audio_path: string | null; cover_path: string | null; audioUrl?: string | null; coverUrl?: string | null };
const NEXT = ['under_review', 'approved', 'scheduled', 'in_promotion', 'completed', 'rejected'];

export default function Admin() {
  const { session, ready } = useSession(), [role, setRole] = useState<string | null>(null), [rows, setRows] = useState<Row[]>([]), [msg, setMsg] = useState('');
  const load = async () => {
    if (!supabase) return;
    const { data } = await supabase.from('music_submissions').select('id,artist_name,song_title,status,email,created_at,genre,description,audio_path,cover_path').order('created_at', { ascending: false }).limit(100);
    if (!supabase) {
  throw new Error('Supabase is not configured. Check your environment variables.');
}
    const enriched = await Promise.all((data ?? []).map(async (row: any) => {
      const [audio, cover] = await Promise.all([
        row.audio_path ? supabase.storage.from('submissions').createSignedUrl(row.audio_path, 3600) : Promise.resolve({ data: null }),
        row.cover_path ? supabase.storage.from('submissions').createSignedUrl(row.cover_path, 3600) : Promise.resolve({ data: null }),
      ]);
      return { ...row, audioUrl: audio.data?.signedUrl ?? null, coverUrl: cover.data?.signedUrl ?? null } as Row;
    }));
    setRows(enriched);
  };
  useEffect(() => {
    if (!supabase || !session) return;
    supabase.from('profiles').select('role').eq('id', session.user.id).single().then(({ data }) => { setRole(data?.role ?? 'listener'); if (['owner', 'administrator', 'moderator'].includes(data?.role)) load(); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);
  async function setStatus(id: string, status: string) {
    const r = await api<{ error?: string }>(`/api/admin/submissions/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setMsg(r.ok ? 'Status updated.' : r.data.error ?? 'Could not update.'); if (r.ok) load();
  }
  if (!ready || (session && role === null)) return <main className="page"><p className="muted">Loading...</p></main>;
  if (!session || !['owner', 'administrator', 'moderator'].includes(role ?? '')) return <main className="page"><h1>Admin</h1><p className="muted">You do not have access to this page.</p></main>;
  return (
    <main className="page"><h1>Review submissions</h1><p className="ok" role="status">{msg}</p>
      {!rows.length && <p className="muted">No submissions yet.</p>}
      {rows.map(r => (
        <div className="panel" key={r.id}>
          <h3>{r.song_title} by {r.artist_name} <span className="pill">{r.status.replaceAll('_', ' ')}</span></h3>
          <p className="muted">{r.email}, {new Date(r.created_at).toLocaleDateString()} {r.genre ? `· ${r.genre}` : ''}</p>
          {r.description && <p>{r.description}</p>}
          {r.coverUrl && <img src={r.coverUrl} alt={`${r.song_title} cover artwork`} style={{ width: 180, aspectRatio: '1', objectFit: 'cover', borderRadius: 14, margin: '12px 0' }} />}
          {r.audioUrl && <audio controls preload="none" src={r.audioUrl} style={{ display: 'block', width: '100%', maxWidth: 480, margin: '10px 0' }}>Audio preview</audio>}
          <select aria-label="Change status" value="" onChange={e => e.target.value && setStatus(r.id, e.target.value)} style={{ background: 'var(--glass)', color: 'var(--ink)', border: '1px solid var(--line)', borderRadius: 10, padding: 8 }}>
            <option value="">Change status</option>{NEXT.map(s => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}
          </select>
        </div>
      ))}
    </main>
  );
}
