import type { Track } from './types';
// Demonstration content only: synthesized loops and generated artwork, clearly labelled in the UI.
const D = [
  { t: 'Sunrise Log Drum', h: [24, 6], bpm: 112, root: 55, sc: [0, 3, 7, 10] },
  { t: 'Midnight Lagoon', h: [214, 190], bpm: 108, root: 49, sc: [0, 5, 7, 12] },
  { t: 'Violet Crown', h: [268, 300], bpm: 114, root: 58.3, sc: [0, 3, 7, 12] },
  { t: 'Emerald Shaker', h: [150, 168], bpm: 110, root: 51.9, sc: [0, 2, 7, 9] },
  { t: 'Obsidian Hour', h: [240, 240], mono: 1, bpm: 104, root: 46.2, sc: [0, 3, 5, 10] },
  { t: 'Chrome Sunset', h: [345, 28], bpm: 116, root: 61.7, sc: [0, 4, 7, 11] },
];
const hs = (h: number, s: number, l: number) => `hsl(${h} ${s}% ${l}%)`;
function art(d: typeof D[number]) {
  const c = document.createElement('canvas'); c.width = c.height = 320; const x = c.getContext('2d')!;
  const [a, b] = d.h, sat = d.mono ? 4 : 78, g = x.createLinearGradient(0, 0, 320, 320);
  g.addColorStop(0, hs(a, sat, d.mono ? 9 : 46)); g.addColorStop(1, hs(b, sat, d.mono ? 22 : 18)); x.fillStyle = g; x.fillRect(0, 0, 320, 320);
  for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(60 + k * 50, 250 - k * 38, 40 + k * 14, 0, 7); x.fillStyle = hs(b, sat, d.mono ? 30 + k * 6 : 55 - k * 4); x.globalAlpha = .22; x.fill(); }
  x.globalAlpha = 1; x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 5; x.lineJoin = 'round'; x.beginPath();
  [[96, 214], [104, 140], [136, 176], [160, 110], [184, 176], [216, 140], [224, 214]].forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py));
  x.closePath(); x.stroke(); return c.toDataURL('image/jpeg', .9);
}
export const demoTracks = (): Track[] => D.map((d, i) => ({ id: 'demo-' + i, title: d.t, artist: 'Demo loop', art: art(d), source: 'demo', bpm: d.bpm, root: d.root, sc: d.sc }));
