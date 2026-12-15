'use client';
import { useEffect, useState } from 'react';
import { usePlayer } from './PlayerProvider';

const Ic = ({ d }: { d: string }) => <svg className="i" viewBox="0 0 24 24"><path d={d} /></svg>;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function PlayerBar() {
  const p = usePlayer(), [t, setT] = useState({ elapsed: 0, progress: 0 }), [open, setOpen] = useState(false);
  useEffect(() => { const id = setInterval(() => setT(p.time()), 250); return () => clearInterval(id); }, [p]);
  return (<>
    <aside id="qp" hidden={!open} aria-label="Queue">
      <header>Up next<button id="qc" onClick={p.clearQueue}>Clear</button></header>
      <ul id="ql">
        {!p.queue.length && <li className="mt">Queue is empty. Use the + on a card to add tracks.</li>}
        {p.queue.map((q, i) => <li key={q.id + i}><img src={q.art} alt="" /><span>{q.title}</span><button aria-label={`Remove ${q.title} from queue`} onClick={() => p.removeFromQueue(i)}>Remove</button></li>)}
      </ul>
    </aside>
    <div id="bar"><div className="in">
      <div className="now">
        {p.cur && <img src={p.cur.art} alt="" />}
        <div style={{ minWidth: 0 }}><b>{p.cur?.title ?? 'Choose a track'}</b><span>{p.error ?? (p.cur ? `${p.cur.artist}${p.cur.source === 'demo' ? ', synthesized' : ''}` : '')}</span></div>
      </div>
      <div>
        <div className="ctl">
          <button aria-label="Shuffle" aria-pressed={p.shuffle} onClick={p.toggleShuffle}><Ic d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></button>
          <button aria-label="Previous" onClick={p.prev}><Ic d="M19 20 9 12l10-8zM5 19V5" /></button>
          <button className="pp" aria-label={p.playing ? 'Pause' : 'Play'} onClick={p.toggle}><svg className="i" viewBox="0 0 24 24"><path fill="currentColor" d={p.playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 4l14 8-14 8z'} /></svg></button>
          <button aria-label="Next" onClick={p.next}><Ic d="M5 4l10 8-10 8zM19 5v14" /></button>
          <button aria-label="Repeat" aria-pressed={p.rep > 0} onClick={p.cycleRep}><Ic d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" /></button>
        </div>
        <div className="prog"><span>{fmt(t.elapsed)}</span><div className="track"><i style={{ width: t.progress * 100 + '%' }} /></div><span>queue {p.queue.length}</span></div>
      </div>
      <div className="right">
        <button className="chip" onClick={() => setOpen(o => !o)}>Queue</button>
        <button className="chip hide" onClick={() => p.setMode(p.mode === 'cin' ? 'amb' : 'cin')}>{p.mode === 'cin' ? 'Exit' : 'Cinematic'}</button>
        <button className="chip" aria-label="Mute" aria-pressed={p.muted} onClick={p.toggleMute}>{p.muted ? 'Muted' : 'Mute'}</button>
        <input type="range" min={0} max={1} step={0.01} value={p.vol} aria-label="Volume" onChange={e => p.setVol(+e.target.value)} />
      </div>
    </div></div>
  </>);
}
