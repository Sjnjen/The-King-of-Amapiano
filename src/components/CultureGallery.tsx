import './culture.css';

// Culture visuals. Photos were supplied by the site owner; confirm credits and usage rights before public launch.
const PHOTOS = [
  { f: 'c08.webp', w: 480, h: 478, alt: "Collage artwork with Amapiano lettering, a sun, a megaphone and a minibus taxi on a vinyl record" },
  { f: 'c02.webp', w: 337, h: 511, alt: "Black and white portrait with fur coat, rings and long nails" },
  { f: 'c05.webp', w: 432, h: 658, alt: "DJ playing Pioneer decks in a dark club, black and white" },
  { f: 'c07.webp', w: 489, h: 633, alt: "Illustrated silhouette with afro, headphones and music notes on orange" },
  { f: 'c01.webp', w: 462, h: 508, alt: "Two people in statement sunglasses and chains, streetwear portrait" },
  { f: 'c04.webp', w: 340, h: 505, alt: "DJ in a cap at the decks under stage lights, black and white" },
  { f: 'c13.webp', w: 489, h: 358, alt: "I love Amapiano graphic" },
  { f: 'c03.webp', w: 342, h: 505, alt: "Black and white portrait in a hooded leather jacket, hands raised" },
  { f: 'c06.webp', w: 416, h: 499, alt: "Woman DJ in red headphones at Pioneer decks under warm lights" },
  { f: 'c09.webp', w: 437, h: 797, alt: "Collage of an Africa map over the South African flag, piano keys and a party crowd" },
  { f: 'c10.webp', w: 452, h: 474, alt: "Portrait with sunglasses and a green jacket in a cut-out wave effect" },
  { f: 'c11.webp', w: 417, h: 597, alt: "Portrait in a black cap and gloves with hands pressed together" },
  { f: 'c12.webp', w: 478, h: 492, alt: "Crouching pose in a black outfit and light sneakers" },
];

function Sunrise() {
  return (
    <svg viewBox="0 0 400 500" role="img" aria-label="Original artwork: a sunrise over log drum ripples">
      <defs>
        <linearGradient id="cg-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b1030" /><stop offset=".55" stopColor="#8B5CF6" /><stop offset="1" stopColor="#ff9a3c" /></linearGradient>
      </defs>
      <rect width="400" height="500" fill="url(#cg-sky)" />
      <circle cx="200" cy="360" r="86" fill="#ffd27a" />
      {[120, 160, 205, 250].map(r => <circle key={r} cx="200" cy="360" r={r} fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="2" />)}
      <rect y="360" width="400" height="140" fill="#08090D" />
      {[60, 100, 140, 180, 220, 260, 300, 340].map((x, i) => <rect key={x} x={x} y={400 + (i % 3) * 14} width="18" height={100 - (i % 3) * 14} rx="9" fill="#23D5E8" opacity={0.3 + (i % 4) * 0.15} />)}
    </svg>
  );
}
function Bars() {
  const h = [120, 210, 160, 300, 380, 250, 330, 180, 270, 140, 200];
  return (
    <svg viewBox="0 0 400 500" role="img" aria-label="Original artwork: sound bars in violet and cyan">
      <defs><linearGradient id="cg-bar" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#8B5CF6" /><stop offset="1" stopColor="#23D5E8" /></linearGradient></defs>
      <rect width="400" height="500" fill="#0B0C12" />
      {h.map((v, i) => <rect key={i} x={28 + i * 33} y={470 - v} width="20" height={v} rx="10" fill="url(#cg-bar)" />)}
    </svg>
  );
}

export function CultureGallery() {
  const tiles: React.ReactNode[] = PHOTOS.map(p => (
    <figure key={p.f}><img src={'/culture/' + p.f} width={p.w} height={p.h} alt={p.alt} loading="lazy" decoding="async" /></figure>
  ));
  tiles.splice(3, 0, <figure key="art-sunrise"><Sunrise /></figure>);
  tiles.splice(10, 0, <figure key="art-bars"><Bars /></figure>);
  return (
    <section className="cg" aria-labelledby="cg-title">
      <h2 id="cg-title">The look of Amapiano</h2>
      <p className="muted">DJs, artists, artwork and the sound that moves a room.</p>
      <div className="cg-grid">{tiles}</div>
    </section>
  );
}
