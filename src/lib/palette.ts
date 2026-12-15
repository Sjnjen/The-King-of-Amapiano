// Dynamic colour engine: extract dominant hues locally, build a balanced palette, cache per artwork, update CSS variables.
export type Palette = { p: string; s: string; k: string };
const cache = new Map<string, Palette>();
export const FALLBACK: Palette = { p: '#8B5CF6', s: '#23D5E8', k: '#F3F4F8' };
const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`;
function rgb2hsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
function luminance(css: string) {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const x = c.getContext('2d')!; x.fillStyle = css; x.fillRect(0, 0, 1, 1);
  const [r, g, b] = Array.from(x.getImageData(0, 0, 1, 1).data).slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b;
}
export function palette(src: string): Promise<Palette> {
  const hit = cache.get(src); if (hit) return Promise.resolve(hit);
  return new Promise(res => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 32;
        const x = c.getContext('2d')!; x.drawImage(im, 0, 0, 32, 32);
        const px = x.getImageData(0, 0, 32, 32).data;
        const B = Array.from({ length: 12 }, () => ({ w: 0, h: 0, s: 0 })); let sat = 0;
        for (let n = 0; n < px.length; n += 4) {
          const [h, s, l] = rgb2hsl(px[n], px[n + 1], px[n + 2]); sat += s;
          const w = s * (1 - Math.abs(l - .45) * 1.6);
          if (w > 0) { const k = Math.floor(h / 30) % 12; B[k].w += w; B[k].h += h * w; B[k].s += s * w; }
        }
        sat /= 1024; const top = [...B].sort((a, b) => b.w - a.w); let out: Palette;
        if (sat < .12 || top[0].w < 8) out = { p: '#7d8196', s: '#c8cad5', k: '#F3F4F8' };
        else {
          const h = top[0].h / top[0].w, s = Math.min(.85, Math.max(.5, top[0].s / top[0].w));
          const h2 = top[1].w > top[0].w * .25 ? top[1].h / top[1].w : (h + 38) % 360;
          const p = hsl(h, s * 100, 52); out = { p, s: hsl(h2, 70, 62), k: luminance(p) > .45 ? '#0B0C12' : '#F3F4F8' };
        }
        cache.set(src, out); res(out);
      } catch { res(FALLBACK); }
    };
    im.onerror = () => res(FALLBACK); im.src = src;
  });
}
export async function applyPalette(src: string | null) {
  const p = src ? await palette(src) : FALLBACK, r = document.documentElement.style;
  r.setProperty('--p', p.p); r.setProperty('--s', p.s); r.setProperty('--k', p.k);
  const amb = document.getElementById('amb'); if (amb && src) amb.style.backgroundImage = `url(${src})`;
}
