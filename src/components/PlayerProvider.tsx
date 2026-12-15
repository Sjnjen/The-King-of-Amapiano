'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Synth } from '@/lib/synth';
import { applyPalette } from '@/lib/palette';
import type { Track } from '@/lib/types';

export type Mode = 'amb' | 'viz' | 'cin';
type Ctx = {
  cur: Track | null; playing: boolean; error: string | null; mode: Mode; setMode: (m: Mode) => void;
  vol: number; setVol: (v: number) => void; muted: boolean; toggleMute: () => void;
  shuffle: boolean; toggleShuffle: () => void; rep: 0 | 1 | 2; cycleRep: () => void;
  queue: Track[]; addToQueue: (t: Track) => void; removeFromQueue: (i: number) => void; clearQueue: () => void;
  play: (t: Track, list?: Track[]) => void; toggle: () => void; next: () => void; prev: () => void;
  time: () => { elapsed: number; progress: number }; analyser: () => AnalyserNode | null;
  ytHost: RefObject<HTMLDivElement>; toast: (m: string) => void; reduceMotion: boolean;
};
const P = createContext<Ctx | null>(null);
export const usePlayer = () => { const c = useContext(P); if (!c) throw new Error('PlayerProvider missing'); return c; };

/* eslint-disable @typescript-eslint/no-explicit-any */
let ytLoading: Promise<any> | null = null;
function loadYT(): Promise<any> {
  const w = window as any; if (w.YT?.Player) return Promise.resolve(w.YT);
  return (ytLoading ??= new Promise(res => {
    const prev = w.onYouTubeIframeAPIReady; w.onYouTubeIframeAPIReady = () => { prev?.(); res(w.YT); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
  }));
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [cur, setCur] = useState<Track | null>(null), [playing, setPlaying] = useState(false), [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('amb'), [vol, setVolS] = useState(.7), [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false), [rep, setRep] = useState<0 | 1 | 2>(0);
  const [queue, setQueue] = useState<Track[]>([]), [list, setList] = useState<Track[]>([]), [msg, setMsg] = useState('');
  const [reduceMotion, setReduce] = useState(false);
  const synth = useRef<Synth>(), audio = useRef<HTMLAudioElement>(), yt = useRef<any>(), ytHost = useRef<HTMLDivElement>(null);
  const S = useRef({ cur, queue, list, shuffle, rep, playing }); S.current = { cur, queue, list, shuffle, rep, playing };
  const sy = () => (synth.current ??= new Synth());

  useEffect(() => { setReduce(matchMedia('(prefers-reduced-motion:reduce)').matches); }, []);
  useEffect(() => { document.body.className = 'm-' + mode + (playing ? ' on' : ''); }, [mode, playing]);
  useEffect(() => { applyPalette(cur?.art ?? null); }, [cur?.art]);
  useEffect(() => {
    if ('mediaSession' in navigator && cur) navigator.mediaSession.metadata = new MediaMetadata({ title: cur.title, artist: cur.artist, artwork: [{ src: cur.art }] });
  }, [cur]);

  const toast = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg(''), 1600); }, []);
  const halt = () => { synth.current?.stop(); audio.current?.pause(); try { yt.current?.pauseVideo?.(); } catch {} };

  const advanceRef = useRef<(auto: boolean) => void>(() => {});
  const play = useCallback(async (t: Track, l?: Track[]) => {
    if (l) setList(l); halt(); setCur(t); setError(null); setPlaying(true);
    try {
      if (t.source === 'demo') await sy().start(t, () => advanceRef.current(true));
      else if (t.source === 'audio' && t.audioUrl) {
        const el = (audio.current ??= Object.assign(new Audio(), { crossOrigin: 'anonymous' }));
        sy().attach(el); await sy().ensure().resume(); el.src = t.audioUrl; el.onended = () => advanceRef.current(true);
        el.onerror = () => { setError('This audio file could not be loaded.'); setPlaying(false); }; await el.play();
      } else if (t.source === 'youtube' && t.youtubeId) {
        const YT = await loadYT(); const id = t.youtubeId;
        if (yt.current?.loadVideoById) yt.current.loadVideoById(id);
        else {
          const inner = document.createElement('div'); ytHost.current?.appendChild(inner);
          yt.current = new YT.Player(inner, { videoId: id, playerVars: { playsinline: 1, rel: 0, autoplay: 1 }, events: {
            onReady: (e: any) => { e.target.setVolume(S.current ? 100 * vol : 70); e.target.playVideo(); },
            onStateChange: (e: any) => { if (e.data === 0) advanceRef.current(true); if (e.data === 1) setPlaying(true); if (e.data === 2) setPlaying(false); },
            onError: () => { setError('YouTube could not play this video (it may be private or not embeddable).'); setPlaying(false); },
          } });
        }
      } else throw new Error('No playable source');
    } catch (e) { setError(e instanceof Error && e.name === 'NotAllowedError' ? 'Press play to start audio (browser autoplay rule).' : 'Playback failed.'); setPlaying(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const advance = useCallback((auto: boolean) => {
    const s = S.current; if (!s.cur) return;
    if (auto && s.rep === 2) return void play(s.cur);
    if (s.queue.length) { const [n, ...rest] = s.queue; setQueue(rest); return void play(n); }
    const L = s.list.length ? s.list : [s.cur]; let i = L.findIndex(x => x.id === s.cur!.id);
    if (s.shuffle) i = Math.floor(Math.random() * L.length); else i++;
    if (i >= L.length) { if (auto && !s.rep) { setPlaying(false); return; } i = 0; }
    play(L[i], L);
  }, [play]);
  advanceRef.current = advance;

  const prev = () => {
    const s = S.current; if (!s.cur) return; if (time().elapsed > 3) return void play(s.cur);
    const L = s.list.length ? s.list : [s.cur], i = L.findIndex(x => x.id === s.cur!.id); play(L[(i - 1 + L.length) % L.length], L);
  };
  const toggle = async () => {
    const t = S.current.cur; if (!t) return;
    if (S.current.playing) { if (t.source === 'demo') await synth.current?.pause(); else if (t.source === 'audio') audio.current?.pause(); else yt.current?.pauseVideo?.(); setPlaying(false); }
    else if (t.source === 'demo') { await synth.current?.resume(); setPlaying(true); }
    else if (t.source === 'audio') { await audio.current?.play(); setPlaying(true); } else { yt.current?.playVideo?.(); setPlaying(true); }
  };
  const time = () => {
    const t = S.current.cur; if (!t) return { elapsed: 0, progress: 0 };
    if (t.source === 'demo') return { elapsed: synth.current?.elapsed() ?? 0, progress: synth.current?.progress() ?? 0 };
    if (t.source === 'audio') { const a = audio.current; return { elapsed: a?.currentTime ?? 0, progress: a && a.duration ? a.currentTime / a.duration : 0 }; }
    const y = yt.current; try { const d = y?.getDuration?.() || 0, c = y?.getCurrentTime?.() || 0; return { elapsed: c, progress: d ? c / d : 0 }; } catch { return { elapsed: 0, progress: 0 }; }
  };
  const setVol = (v: number) => { setVolS(v); setMuted(false); sy().vol = v; sy().muted = false; sy().apply(); try { yt.current?.setVolume?.(v * 100); yt.current?.unMute?.(); } catch {} };
  const toggleMute = () => { const m = !muted; setMuted(m); sy().muted = m; sy().apply(); try { m ? yt.current?.mute?.() : yt.current?.unMute?.(); } catch {} toast(m ? 'Muted' : 'Unmuted'); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement; if (/INPUT|TEXTAREA|SELECT/.test(el.tagName) || (el.tagName === 'BUTTON' && e.key === ' ')) return;
      if (e.key === ' ') { e.preventDefault(); toggle(); } else if (e.key === 'ArrowRight') advance(false); else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'm') toggleMute(); else if (e.key === '1') setMode('amb'); else if (e.key === '2') setMode('viz'); else if (e.key === '3') setMode('cin');
      else if (e.key === 'Escape') setMode('amb');
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const v: Ctx = {
    cur, playing, error, mode, setMode, vol, setVol, muted, toggleMute, shuffle, toggleShuffle: () => setShuffle(s => !s),
    rep, cycleRep: () => { const n = ((rep + 1) % 3) as 0 | 1 | 2; setRep(n); toast('Repeat ' + ['off', 'all', 'one'][n]); },
    queue, addToQueue: t => { setQueue(q => [...q, t]); toast('Added to queue'); }, removeFromQueue: i => setQueue(q => q.filter((_, k) => k !== i)), clearQueue: () => setQueue([]),
    play, toggle, next: () => advance(false), prev, time, analyser: () => synth.current?.an ?? null, ytHost, toast, reduceMotion,
  };
  return <P.Provider value={v}>{children}<div id="toast" role="status" className={msg ? 'on' : ''}>{msg}</div></P.Provider>;
}
