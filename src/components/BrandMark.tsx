import Link from 'next/link';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return <Link href="/" className={`brand-mark${compact ? ' compact' : ''}`} aria-label="The King of Amapiano home">
    <svg className="brand-crown" viewBox="0 0 100 76" role="img" aria-label="TKA crown">
      <defs><linearGradient id="tka-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff4d4"/><stop offset=".45" stopColor="#c9a85e"/><stop offset="1" stopColor="#fff0c2"/></linearGradient></defs>
      <path d="M9 20 28 37 49 7 71 37 91 20 82 61H18L9 20Z" fill="none" stroke="url(#tka-metal)" strokeWidth="4.5" strokeLinejoin="round"/>
      <path d="M18 68H82M21 54H79" stroke="url(#tka-metal)" strokeWidth="4" strokeLinecap="round"/>
      <circle cx="9" cy="17" r="4" fill="#f2d99b"/><circle cx="49" cy="7" r="4" fill="#f2d99b"/><circle cx="91" cy="17" r="4" fill="#f2d99b"/>
    </svg>
    <span className="brand-copy"><strong>TKA</strong><small>THE KING OF AMAPIANO</small></span>
  </Link>;
}
