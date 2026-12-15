'use client';
import { useEffect, useRef } from 'react';
import { usePlayer } from './PlayerProvider';
import type { Track } from '@/lib/types';

export function Stage({ fallback, list }: { fallback: Track | null; list: Track[] }) {
  const p = usePlayer(), cv = useRef<HTMLCanvasElement>(null), t = p.cur ?? fallback, yt = p.cur?.source === 'youtube';
  useEffect(() => {
    const c = cv.current; if (!c || p.reduceMotion) return; const x = c.getContext('2d')!; let raf = 0, data: Uint8Array<ArrayBuffer> | undefined;
    const draw = () => {
      raf = requestAnimationFrame(draw); const r = c.getBoundingClientRect(), dp = Math.min(devicePixelRatio || 1, 2);
      if (c.width !== r.width * dp) { c.width = r.width * dp; c.height = r.height * dp; }
      x.clearRect(0, 0, c.width, c.height); if (!p.playing || p.mode === 'amb') return;
      const an = p.analyser(), n = 48, w = c.width / n, cs = getComputedStyle(document.documentElement);
      const g = x.createLinearGradient(0, c.height, 0, 0); g.addColorStop(0, cs.getPropertyValue('--p')); g.addColorStop(1, cs.getPropertyValue('--s')); x.fillStyle = g;
      if (an && !yt) { data ??= new Uint8Array(new ArrayBuffer(an.frequencyBinCount)); an.getByteFrequencyData(data); }
      for (let k = 0; k < n; k++) {
        // YouTube exposes no audio data, so its bars are a decorative animation, not a measurement.
        const v = an && !yt && data ? data[Math.floor(k * data.length * .7 / n)] / 255 : .25 + .2 * Math.sin(Date.now() / 300 + k * .6);
        const h = Math.max(4, v * c.height * .55); x.globalAlpha = .25 + v * .6; x.fillRect(k * w + w * .15, c.height - h, w * .7, h);
      }
      x.globalAlpha = 1;
    };
    draw(); return () => cancelAnimationFrame(raf);
  }, [p, yt]);
  if (!t) return null;
  return (
    <section className="stage" aria-live="polite">
      <canvas id="viz" ref={cv} />
      <div className={'ytbox' + (yt ? '' : ' off')} ref={p.ytHost} />
      <img id="bigart" className={yt ? 'off' : ''} src={t.art} alt={`Artwork for ${t.title}`} />
      <div>
        <p className="by" style={{ margin: 0 }}>{p.cur ? 'Now playing' : 'Featured'}</p>
        <h1>{t.title}</h1>
        <p className="by" style={{ margin: 0 }}>{t.source === 'demo' ? 'Demo loop' : t.artist}</p>
        <button className="cta" onClick={() => (p.cur ? p.toggle() : p.play(t, list))}>
          <svg className="i" viewBox="0 0 24 24"><path fill="currentColor" d={p.cur && p.playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 4l14 8-14 8z'} /></svg>{p.cur && p.playing ? 'Pause' : 'Play'}
        </button>
        {t.source === 'demo' && <p className="note">Demo loops are synthesized in your browser, not real songs.</p>}
        {yt && <p className="note">Playing through the official YouTube player. Visual bars are decorative.</p>}
      </div>
    </section>
  );
}
