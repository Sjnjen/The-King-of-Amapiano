'use client';
import { useEffect, useMemo, useState } from 'react';
import { Stage } from '@/components/Stage';
import { usePlayer } from '@/components/PlayerProvider';
import { demoTracks } from '@/lib/demo';
import { supabase } from '@/lib/supabase-browser';
import type { Track } from '@/lib/types';
import { CultureGallery } from '@/components/CultureGallery';

const UUID = /^[0-9a-f-]{36}$/;
type SongRow = { id: string; title: string; artwork_url: string | null; youtube_id: string | null; artists: { name: string } | null };

function Grid({ items, all, liked, toggleLike }: { items: Track[]; all: Track[]; liked: Set<string>; toggleLike: (t: Track) => void }) {
  const p = usePlayer();
  return (
    <div className="grid">
      {items.map(t => (
        <div key={t.id} className={'card' + (p.cur?.id === t.id ? ' cur' : '')}>
          <img src={t.art} alt={`Artwork for ${t.title}`} />
          <div className="eq" aria-hidden="true"><i /><i /><i /></div>
          <b>{t.title}</b><span>{t.source === 'demo' ? `Demo loop, ${t.bpm} bpm` : t.artist}</span>
          <button className="play" aria-label={`Play ${t.title}`} onClick={() => p.play(t, all)}><svg className="i" viewBox="0 0 24 24"><path fill="currentColor" d="M6 4l14 8-14 8z" /></svg></button>
          <div className="row">
            <button aria-pressed={liked.has(t.id)} aria-label={`Save ${t.title}`} onClick={() => toggleLike(t)}><svg className="i" viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" /></svg></button>
            <button aria-label={`Add ${t.title} to queue`} onClick={() => p.addToQueue(t)}><svg className="i" viewBox="0 0 24 24"><path d="M3 6h13M3 12h13M3 18h7M18 14v6M15 17h6" /></svg></button>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Discover() {
  const p = usePlayer(), [demo, setDemo] = useState<Track[]>([]), [real, setReal] = useState<Track[] | null>(null);
  const [q, setQ] = useState(''), [debounced, setDebounced] = useState(''), [liked, setLiked] = useState<Set<string>>(new Set());
  useEffect(() => { setDemo(demoTracks()); try { setLiked(new Set(JSON.parse(localStorage.getItem('tka-liked') || '[]'))); } catch {} }, []);
  useEffect(() => { const id = setTimeout(() => setDebounced(q.trim().toLowerCase()), 200); return () => clearTimeout(id); }, [q]);
  useEffect(() => {
    if (!supabase) { setReal([]); return; }
    supabase.from('songs').select('id,title,artwork_url,youtube_id,artists(name)').eq('published', true).eq('source', 'youtube').order('created_at', { ascending: false }).limit(24)
      .then(({ data }) => setReal(((data ?? []) as unknown as SongRow[]).filter(s => s.youtube_id).map(s => ({
        id: s.id, title: s.title, artist: s.artists?.name ?? 'Unknown artist', source: 'youtube' as const, youtubeId: s.youtube_id!,
        art: s.artwork_url ?? `https://i.ytimg.com/vi/${s.youtube_id}/hqdefault.jpg` }))));
  }, []);
  const toggleLike = async (t: Track) => {
    const next = new Set(liked), on = !next.has(t.id); on ? next.add(t.id) : next.delete(t.id); setLiked(next);
    try { localStorage.setItem('tka-liked', JSON.stringify([...next])); } catch {}
    if (supabase && UUID.test(t.id)) {
      const { data } = await supabase.auth.getSession(), uid = data.session?.user.id;
      if (uid) await (on ? supabase.from('user_favorites').upsert({ user_id: uid, song_id: t.id }) : supabase.from('user_favorites').delete().eq('user_id', uid).eq('song_id', t.id));
    }
    p.toast(on ? 'Saved' : 'Removed from saved');
  };
  const f = (l: Track[]) => l.filter(t => !debounced || (t.title + ' ' + t.artist).toLowerCase().includes(debounced));
  const all = useMemo(() => [...(real ?? []), ...demo], [real, demo]);
  const fr = f(real ?? []), fd = f(demo);
  return (<>
    <Stage fallback={demo[2] ?? null} list={all} />
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
      <h2 style={{ margin: 0 }}>Discover</h2>
      <input id="search" type="search" placeholder="Search tracks and artists" aria-label="Search tracks and artists" value={q} onChange={e => setQ(e.target.value)} />
    </div>
    {real === null && <p className="muted">Loading songs...</p>}
    {real && real.length > 0 && <><h2>Latest releases</h2><Grid items={fr} all={all} liked={liked} toggleLike={toggleLike} /></>}
    {real && real.length === 0 && supabase && <p className="muted">No songs are published yet. Songs added in your database appear here.</p>}
    <h2>Demo tracks</h2>
    <Grid items={fd} all={all} liked={liked} toggleLike={toggleLike} />
    {debounced && !fr.length && !fd.length && <p id="empty">Nothing matches that search. Clear the box to see everything.</p>}
    <section className="culture-intro"><div><span className="eyebrow">MORE THAN THE MUSIC</span><h2>The culture moves with us.</h2><p className="muted">The people, the places, the sound and the moments shaping Amapiano.</p></div><a className="text-link" href="/promote">Put your sound forward <span aria-hidden="true">↗</span></a></section>
    <CultureGallery />
    <footer>THE KING OF AMAPIANO · DISCOVER. EXPERIENCE. AMPLIFY.</footer>
  </>);
}
