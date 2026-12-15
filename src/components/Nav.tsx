'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { usePlayer, type Mode } from './PlayerProvider';
import { useSession } from '@/lib/use-session';
import { supabase } from '@/lib/supabase-browser';
import { BrandMark } from './BrandMark';

export function Nav() {
  const { mode, setMode } = usePlayer(), { session } = useSession(), path = usePathname();
  const modes: [Mode, string][] = [['amb', 'Ambient'], ['viz', 'Visuals'], ['cin', 'Cinema']];
  const links = [{ href: '/', label: 'Discover' }, { href: '/promote', label: 'Promote music' }, { href: '/dashboard', label: 'My space' }];
  return <>
    <nav aria-label="Main" className="top-nav">
      <BrandMark />
      <div className="nav-links">{links.map(x => <Link key={x.href} href={x.href} className={path === x.href ? 'active' : ''}>{x.label}</Link>)}</div>
      <div className="nav-actions">
        <div className="mode-switch" role="group" aria-label="Visual mode">{modes.map(([m,l]) => <button key={m} className="mode-btn" aria-pressed={mode === m} onClick={() => setMode(m)}>{l}</button>)}</div>
        {session ? <><Link className="account-link" href="/dashboard"><span className="account-dot"/>{session.user.email?.split('@')[0] || 'Account'}</Link><button className="nav-login" onClick={() => supabase?.auth.signOut()}>Sign out</button></> : <Link className="nav-login" href="/login">Sign in <span aria-hidden="true">↗</span></Link>}
      </div>
    </nav>
    <div className="mobile-nav" aria-label="Quick navigation"><Link href="/">⌂<span>Discover</span></Link><Link href="/promote">✦<span>Promote</span></Link><Link href="/dashboard">◉<span>My space</span></Link><Link href="/login">↗<span>{session ? 'Account' : 'Sign in'}</span></Link></div>
  </>;
}
