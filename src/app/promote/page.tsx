'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api, supabase } from '@/lib/supabase-browser';
import { useSession } from '@/lib/use-session';

const AUDIO = ['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4'], IMG = ['image/jpeg', 'image/png', 'image/webp'];

export default function Promote() {
  const { session, ready } = useSession(), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const [f, setF] = useState({ artistName: '', email: '', phone: '', songTitle: '', genre: '', description: '', youtubeUrl: '', spotify: '', instagram: '', rights: false });
  const [audio, setAudio] = useState<File | null>(null), [cover, setCover] = useState<File | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function upload(file: File, kinds: string[], max: number, uid: string) {
    if (!kinds.includes(file.type)) throw new Error(`${file.name}: unsupported file type.`);
    if (file.size > max) throw new Error(`${file.name} is larger than ${Math.round(max / 1048576)} MB.`);
    const path = `${uid}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, '_')}`;
    const { error } = await supabase!.storage.from('submissions').upload(path, file, { contentType: file.type });
    if (error) throw new Error('Upload failed: ' + error.message); return path;
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const uid = session!.user.id;
      const audioPath = audio ? await upload(audio, AUDIO, 50 * 1048576, uid) : undefined, coverPath = cover ? await upload(cover, IMG, 5 * 1048576, uid) : undefined;
      const links: Record<string, string> = {}; if (f.spotify) links.spotify = f.spotify; if (f.instagram) links.instagram = f.instagram;
      const s = await api<{ id?: string; error?: string }>('/api/submissions', { method: 'POST', body: JSON.stringify({
        artistName: f.artistName, email: f.email, phone: f.phone || undefined, songTitle: f.songTitle, genre: f.genre || undefined, description: f.description || undefined,
        audioPath, coverPath, youtubeUrl: f.youtubeUrl || undefined, links, rightsConfirmed: f.rights }) });
      if (!s.ok || !s.data.id) throw new Error(s.data.error ?? 'Check the form and try again.');
      setDone(true);
    } catch (x) { setErr(x instanceof Error ? x.message : 'Something went wrong.'); setBusy(false); }
  }
  if (!ready) return <main className="page"><p className="muted">Loading...</p></main>;
  if (!supabase) return <main className="page"><h1>Promote your music</h1><p className="muted">This feature needs configuration (Supabase keys).</p></main>;
  if (!session) return <main className="page"><h1>Promote your music</h1><p>Sign in to submit your music. <Link href="/login" className="chip">Sign in</Link></p></main>;
  if (done) return <main className="page"><div className="panel"><span className="eyebrow">SUBMISSION RECEIVED</span><h1>Thank you for sharing your sound.</h1><p className="muted">Your song and cover artwork have been sent to the TKA team for review. Submissions are free during this launch period. You can track the review status in your dashboard.</p><Link href="/dashboard" className="btn">View my submissions</Link></div></main>;
  return (
    <main className="page">
      <h1>Promote your music</h1>
      <p className="muted">Submit your song and cover artwork directly to the TKA team. Every submission is free during our launch period and reviewed before anything is published.
      </p><div className="panel"><strong>FREE ARTIST SUBMISSIONS</strong><p className="muted">No payment. No package required. Send us your music and artwork for editorial consideration.</p></div>
      <form className="form" onSubmit={submit} style={{ marginTop: 16 }}>
        <label>Artist name<input required maxLength={120} value={f.artistName} onChange={set('artistName')} /></label>
        <label>Email<input type="email" required value={f.email} onChange={set('email')} /></label>
        <label>Phone<input type="tel" value={f.phone} onChange={set('phone')} /></label>
        <label>Song title<input required maxLength={160} value={f.songTitle} onChange={set('songTitle')} /></label>
        <label>Genre<input maxLength={60} value={f.genre} onChange={set('genre')} /></label>
        <label>Description<textarea rows={3} maxLength={2000} value={f.description} onChange={set('description')} /></label>
        <label>Song file (MP3, WAV or M4A, up to 50 MB)<input required type="file" accept={AUDIO.join(',')} onChange={e => setAudio(e.target.files?.[0] ?? null)} /></label>
        <label>Cover artwork (JPG, PNG or WebP, up to 5 MB)<input required type="file" accept={IMG.join(',')} onChange={e => setCover(e.target.files?.[0] ?? null)} /></label>
        <label>YouTube link<input type="url" placeholder="https://" value={f.youtubeUrl} onChange={set('youtubeUrl')} /></label>
        <label>Spotify or other music link<input type="url" placeholder="https://" value={f.spotify} onChange={set('spotify')} /></label>
        <label>Instagram link<input type="url" placeholder="https://" value={f.instagram} onChange={set('instagram')} /></label>
        <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><input type="checkbox" required checked={f.rights} onChange={e => setF({ ...f, rights: e.target.checked })} />I own or control the rights to this music and have permission to promote it.</label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Sending your music…' : 'Submit for free review'}</button>
      </form>
    </main>
  );
}
